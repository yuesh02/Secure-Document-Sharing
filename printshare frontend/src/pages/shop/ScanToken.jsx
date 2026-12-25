import { useRef, useState, lazy, Suspense } from "react";
import { Link } from "react-router-dom";
import { ScanQrCode, Keyboard } from "lucide-react";
import { Title, State, Notice, Reload } from "../../components/UI";
import Job from "../../components/Job";
import DocumentPreview from "../../components/DocumentPreview";
import PrintSettings, { Copies } from "../../components/PrintSettings";
import { useData, message } from "../../api/useData";
import api from "../../api/axios";
const Scanner = lazy(() => import("./QrScanner"));
export default function ScanToken() {
  const retry = useRef(null);
  const q = useData("/shop/devices");
  const [scan, camera] = useState(false),
    [token, enter] = useState(""),
    [device, select] = useState(""),
    [copies, count] = useState(1),
    [settings, update] = useState("DEFAULT/DEFAULT/DEFAULT/ALL");
  const [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [job, saved] = useState(null);
  const profile = q.data?.find((d) => d.id === device)?.profile;
  async function submit(e) {
    e.preventDefault();
    wait(true);
    fail("");
    try {
      const payload = {
        token: token.trim(),
        device,
        copies: Number(copies),
        settings,
        type: "PRINT",
      };
      const fingerprint = JSON.stringify(payload);
      if (retry.current?.fingerprint !== fingerprint)
        retry.current = { fingerprint, key: crypto.randomUUID() };
      const r = await api.post("/requests", payload, {
        headers: { "Idempotency-Key": retry.current.key },
      });
      retry.current = null;
      saved(r.data);
      enter("");
    } catch (e) {
      fail(message(e));
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <Title
        title="Start a print request"
        detail="Use the customer’s code and match their print settings."
      />
      <div className="split">
        {job ? (
          <section className="panel stack">
            <p role="status" className="note">
              {job.status === "APPROVED"
                ? "Approved in advance. This job is ready to send."
                : "Request sent. Wait for the owner to approve it."}
            </p>
            <Job job={job} />
            <div className="between">
              <button
                onClick={() => {
                  saved(null);
                  count(1);
                  update("DEFAULT/DEFAULT/DEFAULT/ALL");
                  select("");
                }}
              >
                New request
              </button>
              <Link
                className="btn primary"
                to={job.status === "APPROVED" ? "/shop/approved-jobs" : "/shop/requests"}
              >
                {job.status === "APPROVED" ? "View print jobs" : "Track requests"}
              </Link>
            </div>
          </section>
        ) : (
          <form className="panel stack" onSubmit={submit}>
            <div className="actions">
              <button
                type="button"
                aria-pressed={!scan}
                className={!scan ? "primary" : ""}
                onClick={() => {
                  camera(false);
                  fail("");
                }}
              >
                <Keyboard size={17} />
                Enter code
              </button>
              <button
                type="button"
                aria-pressed={scan}
                className={scan ? "primary" : ""}
                onClick={() => {
                  camera(true);
                  fail("");
                }}
              >
                <ScanQrCode size={17} />
                Scan QR Code
              </button>
            </div>
            {scan ? (
              <Suspense fallback={<p role="status">Starting camera…</p>}>
                <Scanner
                  onScan={(t) => {
                    enter(t.trim());
                    camera(false);
                    fail("");
                  }}
                  onError={(e) => {
                    fail(e);
                    camera(false);
                  }}
                />
              </Suspense>
            ) : (
              <>
                <label>
                  Customer code
                  <textarea
                    rows={2}
                    required
                    placeholder="Enter the manual code or QR token"
                    value={token}
                    onChange={(e) => enter(e.target.value)}
                  />
                </label>
                {token.trim() && <DocumentPreview key={token} token={token.trim()} />}
              </>
            )}
            <State
              query={q}
              empty={!q.data?.length && "No registered printer. Contact your administrator."}
            >
              <div className="pair">
                <label>
                  Workstation printer
                  <select required value={device} onChange={(e) => { select(e.target.value); update("DEFAULT/DEFAULT/DEFAULT/ALL"); }}>
                    <option value="">Select a printer</option>
                    {q.data?.map((d) => (
                      <option disabled={!d.online} value={d.id} key={d.id}>
                        {d.printer} · {d.online ? "Online" : "Offline"} · {d.id.slice(0, 8)}
                      </option>
                    ))}
                  </select>
                </label>
                <Copies max={profile?.maxCopies || 1} value={copies} onChange={count} />
              </div>
            </State>
            <PrintSettings profile={profile} value={settings} onChange={update} />
            {error && <p role="alert">{error}</p>}
            <button className="primary" disabled={busy || scan || !token.trim() || !device}>
              {busy ? "Sending…" : "Submit print request"}
            </button>
          </form>
        )}
        <aside className="stack">
          <Notice>
            <strong>Print without a download</strong>
            <p className="mt-1">
              Only the enrolled workstation receives the print file. A first-page preview needs
              permission from the owner.
            </p>
          </Notice>
          <section className="panel stack">
            <div className="between">
              <h2>Workstations</h2>
              <Reload query={q} />
            </div>
            <State query={q} empty={!q.data?.length && "No workstations enrolled."}>
              {q.data?.map((d) => (
                <div key={d.id}>
                  <strong>{d.printer}</strong>
                  <p className="muted">
                    {d.online ? "Online" : "Offline"} · {d.id.slice(0, 8)}
                  </p>
                </div>
              ))}
            </State>
          </section>
        </aside>
      </div>
    </>
  );
}
