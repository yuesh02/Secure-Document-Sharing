import { Store, Users, Files, Printer, Trash2, ShieldAlert } from "lucide-react";
import DashboardSummary from "../../components/DashboardSummary";
import { Title, State, Reload } from "../../components/SharedControls";
import { useData } from "../../api/useData";
export default function AdminDashboard() {
  const q = useData("/admin/stats"),
    s = q.data || {};
  return (
    <>
      <Title
        title="Administrator overview"
        detail="Manage accounts, document retention and printer access."
      >
        <Reload query={q} />
      </Title>
      <State query={q}>
        <DashboardSummary
          items={[
            ["Personal accounts", s.userAccounts, "/admin/users", Users],
            ["Print shops", s.printShops, "/admin/print-shops", Store],
            ["Active documents", s.activeDocuments, "/admin/documents", Files],
            ["Deleted documents", s.deletedDocuments, "/admin/documents", Trash2],
            ["Jobs released in 24 hours", s.printsReleased, "/admin/audit-logs", Printer],
            [
              "Rejected attempts in 24 hours",
              s.rejectedAttemptsLast24Hours,
              "/admin/audit-logs",
              ShieldAlert,
            ],
          ]}
        />
        <section className="panel mt-6 between">
          <div>
            <h2>Print requests</h2>
            <p className="muted">{s.pendingRequests} awaiting owner approval</p>
          </div>
          <span className="muted">
            {s.admins} administrator accounts · {s.users} accounts in total
          </span>
        </section>
      </State>
    </>
  );
}
