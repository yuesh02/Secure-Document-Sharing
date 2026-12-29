import { useState } from "react";
import { Link } from "react-router-dom";
import { Printer } from "lucide-react";
import { Title, State, Reload, Pager } from "../../components/SharedControls";
import { ShopProgress } from "../../components/PrintProgress";
import ShopJob, { Availability } from "./ShopJob";
import { message, useData } from "../../api/useData";
import api from "../../api/apiClient";
export default function ShopApprovedJobs() {
  const [page, set] = useState(0),
    [error, fail] = useState(""),
    [unavailable, setUnavailable] = useState(null),
    [dispatch, notify] = useState(null),
    [busy, wait] = useState("");
  const q = useData("/requests/mine?status=APPROVED&size=10&page=" + page, 12000),
    jobs = useData("/shop/device-jobs", 5000),
    devices = useData("/shop/devices", 12000);
  const delivery = jobs.data?.find((item) => item.id === dispatch?.id) ?? dispatch;
  const ready = q.data?.content.filter((job) => !job.approvalIssue && job.id !== unavailable);
  function refresh() {
    fail("");
    q.reload();
    jobs.reload();
    devices.reload();
  }
  async function send(job) {
    wait(job.id);
    fail("");
    notify(null);
    try {
      const { data } = await api.post("/requests/" + job.id + "/dispatch", { device: job.device });
      notify(data);
      jobs.reload();
      q.reload();
    } catch (e) {
      if (e.response?.data?.code === "APPROVAL_UNAVAILABLE" ||
          (e.response?.status === 409 && message(e) === "Approval expired, revoked or insufficient copies")) {
        setUnavailable(job.id);
        refresh();
      } else {
        fail(message(e));
      }
    } finally {
      wait("");
    }
  }
  return (
    <>
      <Title title="Print jobs" detail="Send approved jobs to their authorized workstation.">
        <Reload query={{ loading: q.loading || devices.loading || jobs.loading, reload: refresh }} />
      </Title>
      <div className="split">
        <section className="panel stack">
          <h2>Approved requests</h2>
          {unavailable && (
            <div className="note" role="status">
              <p>Request #{unavailable.slice(0, 8)} can no longer be printed. Access ended or too few copies remain.</p>
              <p>Ask the customer for a new print code.</p>
              <div className="between">
                <Link to="/shop/scan-token">Start a new request</Link>
                <button onClick={() => setUnavailable(null)}>Dismiss</button>
              </div>
            </div>
          )}
          {error && <p role="alert">{error}</p>}
          {delivery?.state === "QUEUED" && (
            <p className="note" role="status">
              Queued for two minutes. Job #{delivery.id.slice(0, 8)}
            </p>
          )}
          <State query={devices}>
            <State query={q} empty={!ready?.length && !unavailable && "No approved requests waiting."}>
              {ready?.map((j) => {
                const d = devices.data?.find((d) => d.id === j.device);
                return (
                  <ShopJob key={j.id} job={j}>
                    <div className="between">
                      {!d ? <small>Printer unavailable</small> : <Availability online={d.online} />}
                      <button
                        className="primary"
                        disabled={q.loading || !d?.online || !!busy || j.type !== "PRINT"}
                        onClick={() => send(j)}
                      >
                        <Printer size={17} />
                        {busy === j.id ? "Sending…" : "Send to printer"}
                      </button>
                    </div>
                    {d && !d.online && <small>Check the workstation and refresh.</small>}
                  </ShopJob>
                );
              })}
            </State>
          </State>
          <Pager page={page} setPage={set} data={q.data} />
        </section>
        <section className="panel stack">
          <div className="between"><h2>Recent deliveries</h2><Reload query={jobs} /></div>
          <p className="muted">
            Sent means the printer queue accepted the job. Ask an administrator to review uncertain
            deliveries.
          </p>
          <State query={jobs} empty={!jobs.data?.length && "No deliveries yet."}>
            <div>{jobs.data?.map((j) => (
              <div className="row shop-delivery" key={j.id}>
                <details className="shop-reference">
                  <summary>Job #{j.id.slice(0, 8)}</summary>
                  <code>{j.id}</code>
                </details>
                <ShopProgress delivery status={j.state} />
              </div>
            ))}</div>
          </State>
        </section>
      </div>
    </>
  );
}
