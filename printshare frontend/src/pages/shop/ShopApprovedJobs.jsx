import { useState } from "react";
import { Printer } from "lucide-react";
import { Title, State, Reload, Pager, Badge } from "../../components/UI";
import Job from "../../components/Job";
import { message, useData } from "../../api/useData";
import api from "../../api/axios";
export default function ShopApprovedJobs() {
  const [page, set] = useState(0),
    [error, fail] = useState(""),
    [notice, notify] = useState(""),
    [busy, wait] = useState("");
  const q = useData("/requests/mine?status=APPROVED&size=10&page=" + page, 12000),
    jobs = useData("/shop/device-jobs", 5000),
    devices = useData("/shop/devices", 12000);
  async function send(job) {
    wait(job.id);
    fail("");
    notify("");
    try {
      const { data } = await api.post("/requests/" + job.id + "/dispatch", { device: job.device });
      notify(
        (data.state === "QUEUED"
          ? "Queued for two minutes."
          : data.state === "SPOOLED"
            ? "Sent to printer."
            : "Delivery status: " + data.state) +
          " Job " +
          data.id,
      );
      jobs.reload();
      q.reload();
    } catch (e) {
      fail(message(e));
    } finally {
      wait("");
    }
  }
  return (
    <>
      <Title title="Print jobs" detail="Send approved jobs to their authorized workstation.">
        <Reload query={q} />
      </Title>
      <div className="split">
        <section className="panel stack">
          <h2>Approved requests</h2>
          {error && <p role="alert">{error}</p>}
          {notice && (
            <p className="note" role="status">
              {notice}
            </p>
          )}
          <State query={devices}>
            <State query={q} empty={!q.data?.content.length && "No approved requests waiting."}>
              {q.data?.content.map((j) => {
                const d = devices.data?.find((d) => d.id === j.device);
                return (
                  <Job key={j.id} job={j}>
                    <div className="between">
                      <small>
                        {!d
                          ? "Printer unavailable"
                          : d.online
                            ? "Online"
                            : "Offline · The queue expires after two minutes."}
                      </small>
                      <button
                        className="primary"
                        disabled={!d || !!busy || j.type !== "PRINT"}
                        onClick={() => send(j)}
                      >
                        <Printer size={17} />
                        {busy === j.id ? "Sending…" : "Send to printer"}
                      </button>
                    </div>
                  </Job>
                );
              })}
            </State>
          </State>
          <Pager page={page} setPage={set} data={q.data} />
        </section>
        <section className="panel stack">
          <h2>Recent deliveries</h2>
          <p className="muted">
            Sent means the printer queue accepted the job. Ask an administrator to review uncertain
            deliveries.
          </p>
          <State query={jobs} empty={!jobs.data?.length && "No deliveries yet."}>
            {jobs.data?.map((j) => (
              <div className="line" key={j.id}>
                <Badge value={j.state} />
                <p className="muted mt-1">{j.id}</p>
              </div>
            ))}
          </State>
        </section>
      </div>
    </>
  );
}
