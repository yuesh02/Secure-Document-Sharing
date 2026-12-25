import { Link } from "react-router-dom";
import { Files, Clock, ClipboardCheck, Plus } from "lucide-react";
import { Title, State, Badge, Reload } from "../../components/UI";
import Overview from "../../components/Overview";
import { useData } from "../../api/useData";
export function Receipts() {
  const q = useData("/owners/me/print-receipts", 12000);
  return (
    <section className="panel stack">
      <div className="between">
        <h2>Print receipts</h2>
        <Reload query={q} />
      </div>
      <State query={q} empty={!q.data?.length && "Receipts appear after a workstation collects a job."}>
        <div>
          {q.data?.map((r) => (
            <article className="row" key={r.transactionId}>
              <div className="grow basis-60">
                <strong>{r.filename}</strong>
                <p className="muted">
                  {r.shop} · {r.printer} · {r.copies} {r.copies === 1 ? "copy" : "copies"}
                </p>
                <small>
                  {r.remaining} remaining · {r.accessClosed ? "Access closed" : "Access active"}
                </small>
                {r.status === "REISSUE_REQUESTED" && (
                  <p>A replacement needs a new authorization from you.</p>
                )}
                <details>
                  <summary>Receipt details</summary>
                  <small>
                    Transaction {r.transactionId}
                    <br />
                    Version {r.version}
                  </small>
                </details>
              </div>
              <div className="grid justify-items-start gap-2">
                <Badge value={r.status} />
                <small>
                  {r.cleanupComplete
                    ? "Deletion complete"
                    : r.accessClosed
                      ? "Deletion not confirmed"
                      : "Waiting for access to end"}
                </small>
              </div>
            </article>
          ))}
        </div>
      </State>
    </section>
  );
}
export default function UserDashboard() {
  const q = useData("/documents/summary", 15000),
    s = q.data;
  return (
    <>
      <Title title="Your print activity" detail="Track approvals, copy limits and deletion receipts.">
        <Link className="btn primary" to="/user/documents?upload=1">
          <Plus size={17} />
          New print
        </Link>
      </Title>
      <div className="stack">
        <State query={q}>
          <Overview
            items={[
              ["Active documents", s?.activeDocuments, "/user/documents", Files],
              ["Expiring within 24 hours", s?.expiringWithin24Hours, "/user/documents", Clock],
              ["Awaiting approval", s?.pendingRequestCount, "/user/approvals", ClipboardCheck],
            ]}
          />
        </State>
        <Receipts />
      </div>
    </>
  );
}
