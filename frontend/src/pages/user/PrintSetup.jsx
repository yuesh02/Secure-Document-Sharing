import { printerLabel } from "../../printerLabel";
import { useEffect, useState } from "react";
import { ArrowRight, Check, LockKeyhole, FileText, Copy, Upload, SlidersHorizontal } from "lucide-react";
import { Link } from "react-router-dom";
import { Title, State, Notice } from "../../components/SharedControls";
import DocumentPreview from "../../components/DocumentPreview";
import PrintSettings, { Copies } from "../../components/PrintSettings";
import { useData, date, message } from "../../api/useData";
import api from "../../api/apiClient";
export function Code({ policy }) {
  const [qr, set] = useState(""),
    [error, fail] = useState(false),
    [copied, notify] = useState("");
  useEffect(() => {
    let active = true,
      url;
    api
      .get("/policies/" + policy.id + "/qr", { responseType: "blob" })
      .then((r) => {
        if (active) {
          url = URL.createObjectURL(r.data);
          set(url);
        }
      })
      .catch(() => {
        if (active) fail(true);
      });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [policy.id, policy.manualCode]);
  async function copy(value) {
    try {
      await navigator.clipboard.writeText(value);
      notify("Copied to clipboard.");
    } catch {
      notify("Select the code to copy it manually.");
    }
  }
  return (
    <div className="stack text-center">
      {error ? (
        <p role="alert">QR image unavailable. Use the manual code.</p>
      ) : qr ? (
        <img className="mx-auto w-52" src={qr} alt="Print QR code" />
      ) : (
        <p role="status">Loading QR code…</p>
      )}
      <div>
        <span className="muted">Manual code</span>
        <p className="font-mono font-semibold text-lg tracking-wider select-all">{policy.manualCode}</p>
      </div>
      <button onClick={() => copy(policy.manualCode)}>
        <Copy size={16} />
        Copy code
      </button>
      <details>
        <summary>QR access token</summary>
        <code className="block select-all text-sm">{policy.token}</code>
        <button className="quiet" onClick={() => copy(policy.token)}>
          Copy token
        </button>
      </details>
      {copied && <p role="status">{copied}</p>}
      <p className="muted">
        {policy.maxPrintCount - policy.currentPrintCount}{" "}
        {policy.maxPrintCount - policy.currentPrintCount === 1 ? "copy" : "copies"} remaining · Expires{" "}
        {date(policy.expiryTimestamp)}
      </p>
    </div>
  );
}
export default function PrintSetup({ initial, existing, exit }) {
  const [doc, setDoc] = useState(initial),
    [file, setFile] = useState(null),
    [retryKey, setRetryKey] = useState(null),
    [policy, save] = useState(existing),
    [done, finish] = useState(false);
  const [exact, toggle] = useState(!!existing),
    [device, select] = useState(""),
    [shop, choose] = useState("");
  const [copies, count] = useState(1),
    [expiry, limit] = useState("30"),
    [preview, allow] = useState(false),
    [settings, update] = useState("DEFAULT/DEFAULT/DEFAULT/ALL");
  const [busy, wait] = useState(false),
    [error, fail] = useState("");
  const limits = useData("/owners/me/limits");
  const q = useData(exact && !done ? "/print-directory" : null, 10000);
  const [destination, remember] = useState("");
  const shops = [...new Set(q.data?.map((p) => p.shop))];
  const devices = q.data?.filter((p) => p.shop === shop) || [];
  const step = done ? 2 : doc ? 1 : 0;
  const profile = devices.find((d) => d.id === device)?.profile;
  async function submit(e) {
    e.preventDefault();
    wait(true);
    fail("");
    try {
      if (!doc) {
        const body = new FormData();
        body.append("file", file);
        setDoc((await api.post("/documents", body, { headers: { "Idempotency-Key": retryKey } })).data);
        return;
      }
      let current = policy;
      if (!current) {
        current = (
          await api.post("/documents/" + doc.id + "/policy", {
            allowedActions: ["PRINT"],
            shopPreview: preview,
            maxPrintCount: Number(copies),
            expiryMinutes: Number(expiry),
          })
        ).data;
        save(current);
      }
      if (exact)
        await api.post("/policies/" + current.id + "/exact-grant", {
          device,
          copies: Number(copies),
          settings,
        });
      if (exact) remember(printerLabel(devices.find(d=>d.id===device)?.printer));
      finish(true);
    } catch (e) {
      fail(message(e));
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <ol className="progress flex items-center gap-2 mb-6 text-xs sm:text-sm font-medium">
        {["Upload", "Print settings", "Share code"].map((title, i) => (
          <li
            aria-current={step === i ? "step" : undefined}
            className={"flex items-center gap-1.5 " + (step >= i ? "text-teal-800" : "text-slate-500")}
            key={title}
          >
            {i > 0 && <span className="h-px bg-slate-300 w-3 sm:w-14 sm:mx-2" />}
            <span
              className={
                "grid place-items-center size-6 sm:size-7 rounded-full " +
                (step === i
                  ? "bg-teal-700 text-white"
                  : step > i
                    ? "bg-teal-100"
                    : "border border-slate-300")
              }
            >
              {step > i ? <Check size={15} /> : i + 1}
            </span>
            {title}
          </li>
        ))}
      </ol>
      <Title
        title={["Upload a document", "Print settings", "Your print code is ready"][step]}
        detail={
          [
            "Upload your file, check its pages, then choose who can print.",
            existing
              ? "Authorize a specific job within your remaining allowance."
              : "Choose how to approve printing and how long the code will work.",
            exact
              ? "Matching requests are approved once. You review any changes in Approvals."
              : "Review the shop’s request in Approvals before printing.",
          ][step]
        }
      />
      <div className="split setup">
        {done ? (
          <section className="panel stack">
            <Code policy={policy} />
            {exact && (
              <p className="note">
                {shop} · {destination} · {copies} copies · {settings}
              </p>
            )}
            <div className="between">
              <button onClick={exit}>My documents</button>
              <Link className="btn primary" to={exact ? "/user/dashboard" : "/user/approvals"}>
                {exact ? "Track activity" : "View approvals"}
              </Link>
            </div>
          </section>
        ) : (
          <form className="panel stack" onSubmit={submit}>
            {!doc ? (
              <label className="grid justify-items-center text-center gap-4 rounded-xl border border-dashed border-teal-600 bg-teal-50/50 p-8 cursor-pointer focus-within:ring-2">
                <Upload className="text-teal-700" size={32} />
                <span className="text-lg">{file?.name || "Choose a document"}</span>
                <span className="muted">PDF, DOCX, PNG or JPEG</span>
                <input
                  className="sr-only"
                  type="file"
                  aria-label="Choose file"
                  required
                  accept=".pdf,.docx,.png,.jpg,.jpeg"
                  onChange={(e) => { setFile(e.target.files[0]); setRetryKey(crypto.randomUUID()); }}
                />
                <span className="btn">{file ? "Change file" : "Browse files"}</span>
              </label>
            ) : (
              <>
                {existing && <h2>Print destination</h2>}
                {!existing && (
                  <fieldset disabled={!!policy || busy}>
                    <legend className="mb-3">Who approves the print job?</legend>
                    <div className="pair modes">
                      {[false, true].map((advance) => (
                        <label className="mode" key={String(advance)}>
                          <input type="radio" name="authorization" checked={exact === advance}
                            onChange={() => toggle(advance)} />
                          <span>
                            {advance ? "Approve in advance" : "Review each request"}
                            <small>{advance ? "Choose the shop, printer and exact settings now." : "Check the shop’s settings before you approve."}</small>
                          </span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                )}
                {exact ? (
                  <State
                    query={q}
                    empty={
                      !shops.length &&
                      "No approved printers available. Ask the shop to enroll a workstation."
                    }
                  >
                    <div className="pair">
                      <label>
                        Print shop
                        <select
                          name="shop"
                          aria-label="Print shop"
                          required
                          value={shop}
                          onChange={(e) => {
                            choose(e.target.value);
                            select("");
                          }}
                        >
                          <option value="">Select a shop</option>
                          {shops.map((name) => (
                            <option key={name}>{name}</option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Printer
                        <select
                          name="device"
                          aria-label="Printer"
                          required
                          value={device}
                          onChange={(e) => { select(e.target.value); update("DEFAULT/DEFAULT/DEFAULT/ALL"); }}
                        >
                          <option value="">Select a printer</option>
                          {devices.map((d) => (
                            <option key={d.id} value={d.id}>
                              {printerLabel(d.printer)} · {d.id.slice(0, 8)}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  </State>
                ) : (
                  <p className="muted">
                    The shop chooses a printer and settings. You approve the exact job before it can be
                    sent.
                  </p>
                )}
                <h2 className="line">Access limits</h2>
                <div className="pair">
                  <Copies
                    value={copies}
                    onChange={count}
                    max={Math.min(profile?.maxCopies ?? Infinity, policy ? policy.maxPrintCount - policy.currentPrintCount : limits.data?.copies ?? 1)}
                  />
                  {policy ? (
                    <p className="muted">
                      Expires {date(policy.expiryTimestamp)}
                      <br />
                      {policy.maxPrintCount - policy.currentPrintCount} copies available
                    </p>
                  ) : (
                    <label>
                      Code expires in (minutes)
                      <input
                        required
                        type="number"
                        min="1"
                        max={limits.data?.minutes}
                        value={expiry}
                        onChange={(e) => limit(e.target.value)}
                      />
                    </label>
                  )}
                </div>
                {exact && (
                  <details className="line">
                    <summary>
                      <SlidersHorizontal className="inline mr-2" size={16} />
                      Print options
                    </summary>
                    <PrintSettings profile={profile} value={settings} onChange={update} />
                  </details>
                )}
                {!policy && (
                  <label className="permission line">
                    <input
                      className="mt-1"
                      type="checkbox"
                      checked={preview}
                      onChange={(e) => allow(e.target.checked)}
                    />
                    <span>
                      Allow a first-page preview
                      <small className="block font-normal mt-1">
                        {exact
                          ? "The selected shop can preview the watermarked first page before submitting a request."
                          : "The shop can preview the watermarked first page only after you approve its request."}
                      </small>
                    </span>
                  </label>
                )}
              </>
            )}
            {limits.error && <button type="button" onClick={limits.reload}>Retry loading print limits</button>}
            {error && (
              <p role="alert">
                {policy && !existing
                  ? "Code created, but advance approval failed. Retry before sharing. "
                  : ""}
                {error}
              </p>
            )}
            <div className="between setup-actions">
              <button type="button" disabled={busy} className="quiet" onClick={exit}>
                Back to documents
              </button>
              <button className="primary" disabled={busy || (!doc && !file) || (doc && !limits.data) || (exact && !profile)}>
                {busy
                  ? "Saving…"
                  : !doc
                    ? "Upload & Continue"
                    : policy
                      ? "Approve job"
                      : "Create print code"}
                <ArrowRight size={17} />
              </button>
            </div>
          </form>
        )}
        <aside className="stack">
          {doc && (
            <section className="panel stack">
              <div className="between">
                <h2>Your document</h2>
                <span className="badge">
                  <LockKeyhole size={13} />
                  Encrypted
                </span>
              </div>
              <div className="file-card">
                <FileText className="text-teal-700" />
                <strong>{doc.filename}</strong>
                <p className="muted">{Math.ceil(doc.sizeBytes / 1024)} KB</p>
              </div>
              <DocumentPreview documentId={doc.id} />
            </section>
          )}
          <Notice>
            <strong>Your document stays private</strong>
            <p className="mt-1">
              The shop can’t download the PDF. Temporary files are deleted after access ends and
              outstanding deliveries are resolved.
            </p>
          </Notice>
        </aside>
      </div>
    </>
  );
}
