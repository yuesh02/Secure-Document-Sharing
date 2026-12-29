import { printerLabel } from "../../printerLabel";
import { useRef, useState, lazy, Suspense } from "react";
import { Link } from "react-router-dom";
import { ScanQrCode, Keyboard, Printer } from "lucide-react";
import { Title, State, Notice, Reload } from "../../components/SharedControls";
import ShopJob, { Availability } from "./ShopJob";
import DocumentPreview from "../../components/DocumentPreview";
import PrintSettings, { Copies } from "../../components/PrintSettings";
import { useData, message } from "../../api/useData";
import api from "../../api/apiClient";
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
  const progress = useData(job ? "/requests/" + job.id : null, 5000);
  const current = progress.data ?? job;
  const ready = current?.status === "APPROVED" && !current.approvalIssue && !progress.error;
  function requestMessage() {
    if (progress.error) return "Couldn’t refresh this request. Check Requests for its latest status.";
    if (current.approvalIssue) return "This approval is no longer usable. Ask the customer for a new code.";
    if (current.status === "REJECTED") return "This request was declined or cancelled.";
    if (current.status === "RELEASED") return "Released to the workstation. Check recent deliveries for the outcome.";
    if (ready) return job.status === "APPROVED" ? "Approved in advance. This job is ready to send." : "Customer approved. This job is ready to send.";
    return "Request sent. Wait for the owner to approve it.";
  }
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
              {requestMessage()}
            </p>
            <ShopJob job={current} />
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
                to={ready || current.status === "RELEASED" ? "/shop/approved-jobs" : "/shop/requests"}
              >
                {ready || current.status === "RELEASED" ? "View print jobs" : "Track requests"}
              </Link>
            </div>
          </section>
        ) : (
          <form className="panel stack" onSubmit={submit}>
            <div className="segments">
              <button
                type="button"
                aria-pressed={!scan}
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
                        {printerLabel(d.printer)} · {d.online ? "Online" : "Offline"} · {d.id.slice(0, 8)}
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
          <section className="panel stack">
            <div className="between">
              <h2>Workstations</h2>
              <Reload query={q} />
            </div>
            <State query={q} empty={!q.data?.length && "No workstations enrolled."}>
              <div>{q.data?.map((d) => (
                <div className="row" key={d.id}>
                  <div className="shop-printer">
                    <span className="activity-icon"><Printer size={18} aria-hidden /></span>
                    <div><strong>{printerLabel(d.printer)}</strong><small>Workstation #{d.id.slice(0, 8)}</small></div>
                  </div>
                  <Availability online={d.online} />
                </div>
              ))}</div>
            </State>
          </section>
          <Notice>
            <strong>Private printing</strong>
            <p className="mt-1">Only the selected workstation receives the print file. A first-page preview requires the owner’s permission and approval.</p>
          </Notice>
        </aside>
      </div>
    </>
  );
}
