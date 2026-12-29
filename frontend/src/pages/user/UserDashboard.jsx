import { printerLabel } from "../../printerLabel";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Files, Clock, ClipboardCheck, Plus, Store, Printer, Copy, LockKeyhole, LockKeyholeOpen } from "lucide-react";
import { Title, State, Reload } from "../../components/SharedControls";
import PrintProgress from "../../components/PrintProgress";
import DashboardSummary from "../../components/DashboardSummary";
import { date, useData } from "../../api/useData";
export function Receipts({ history = false }) {
  const [page, setPage] = useState(0);
  const size = history ? 15 : 4;
  const q = useData("/owners/me/print-receipts?page="+page+"&size="+size, 6000);
  return (
    <section className="panel stack">
      <div className="between">
        <h2>Print receipts</h2>
        {!history && <Link className="btn" to="/user/history">View history</Link>}
        <Reload query={q} />
      </div>
      <State query={q} empty={!q.data?.length && "Receipts appear after a workstation collects a job."}>
        <div>
          {q.data?.map((r) => (
            <article className="row receipt" key={r.transactionId}>
              <div className="receipt-summary">
                <div className="receipt-heading">
                  <strong>{r.filename}</strong>
                  <span className={r.accessClosed ? "receipt-access" : "receipt-access active"}>
                    {r.accessClosed ? <LockKeyhole size={12} aria-hidden /> : <LockKeyholeOpen size={12} aria-hidden />}
                    {r.accessClosed ? "Access closed" : "Access active"}
                  </span>
                </div>
                <div className="receipt-location">
                  <span><Store size={15} aria-hidden />{r.shop}</span>
                  <span><Printer size={15} aria-hidden />{printerLabel(r.printer)}</span>
                </div>
                <div className="receipt-meta">
                  <time dateTime={r.releasedAt}><Clock size={14} aria-hidden />{date(r.releasedAt)}</time>
                  <span>
                    <Copy size={14} aria-hidden />
                    {r.copies} {r.copies === 1 ? "copy" : "copies"}
                    {!r.accessClosed && <span>({r.remaining} remaining)</span>}
                  </span>
                </div>
                {r.status === "REISSUE_REQUESTED" && (
                  <p>A replacement needs a new authorization from you.</p>
                )}
              </div>
              <PrintProgress status={r.status} accessClosed={r.accessClosed} cleanupComplete={r.cleanupComplete} />
            </article>
          ))}
        </div>
      </State>
      {history && <div className="between">
        <button disabled={!page || q.loading} onClick={()=>setPage(page-1)}>Previous</button>
        <span>Page {page+1}</span>
        <button disabled={q.data?.length!==size || q.loading} onClick={()=>setPage(page+1)}>Next</button>
      </div>}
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
          <DashboardSummary
            items={[
              ["Active documents", s?.activeDocuments, "/user/documents", Files],
              ["Expiring within 24 hours", s?.expiringWithin24Hours, "/user/documents", Clock],
              ["Awaiting approval", s?.pendingRequestCount, "/user/approvals", ClipboardCheck],
            ]}
          />
        </State>
        <section className="panel between">
          <div>
            <h2>Continue a print</h2>
            <p className="muted">Finish setup, share a code or change access for an uploaded file.</p>
          </div>
          <Link className="btn" to="/user/documents">Open my documents</Link>
        </section>
        <Receipts />
      </div>
    </>
  );
}
