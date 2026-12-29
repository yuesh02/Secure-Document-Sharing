import { useState } from "react";
import { Title, State, Modal, Pager, Reload } from "../../components/SharedControls";
import PrintJobCard from "../../components/PrintJobCard";
import { message, useData } from "../../api/useData";
import api from "../../api/apiClient";
function Request({ job, choose }) {
  const doc = useData("/documents/" + job.documentId);
  const directory = useData("/print-directory", 10000);
  const shop = directory.data?.find((p) => p.id === job.device);
  return (
    <PrintJobCard job={job}>
      <div>
        <strong>{doc.data?.filename || job.documentId}</strong>
        <p className="muted">
          {shop?.shop || directory.error || "Check the shop ID and printer before approving."}
        </p>
      </div>
      <div className="actions">
        <button
          className="primary"
          disabled={!shop || !doc.data || job.type !== "PRINT"}
          onClick={() => choose({ job, approve: true, shop: shop.shop, name: doc.data.filename })}
        >
          Approve
        </button>
        <button onClick={() => choose({ job, name: doc.data?.filename })}>Reject</button>
      </div>
    </PrintJobCard>
  );
}
export default function PendingApprovals() {
  const [page, setPage] = useState(0),
    [action, set] = useState(null),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [notice, notify] = useState("");
  const q = useData("/owners/me/pending-requests?page=" + page, 4000);
  async function submit() {
    wait(true);
    fail("");
    try {
      const verb = action.approve ? "approve" : "reject";
      await api.post("/requests/" + action.job.id + "/" + verb, {
        note: action.approve ? "Approved by document owner" : "Rejected by document owner",
      });
      notify("Print request " + (action.approve ? "approved" : "rejected") + " successfully.");
      set(null);
      q.reload();
    } catch (e) {
      fail(message(e));
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <Title title="Approvals" detail="Check the shop, printer and copies before releasing a job.">
        <Reload query={q} />
      </Title>
      <section className="panel stack">
        {notice && (
          <p className="note" role="status">
            {notice}
          </p>
        )}
        <State query={q} empty={!q.data?.content.length && "No requests awaiting your decision."}>
          {q.data?.content.map((job) => (
            <Request key={job.id} job={job} choose={set} />
          ))}
        </State>
        <Pager page={page} setPage={setPage} data={q.data} />
      </section>
      {action && (
        <Modal
          title={action.approve ? "Approve this job?" : "Reject this request?"}
          busy={busy}
          close={() => {
            set(null);
            fail("");
          }}
        >
          <div className="stack">
            <strong>
              {action.name} · {action.shop || "Shop #" + action.job.requestedBy}
            </strong>
            <PrintJobCard job={action.job} />
            {error && <p role="alert">{error}</p>}
            <button className="primary" disabled={busy} onClick={submit}>
              {busy ? "Saving…" : action.approve ? "Confirm approval" : "Confirm rejection"}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
