import { Link } from "react-router-dom";
import { Clock, Printer, ScanQrCode, Send } from "lucide-react";
import { Title, State, Table, Badge, Reload } from "../../components/UI";
import Overview from "../../components/Overview";
import { date, useData } from "../../api/useData";
export default function ShopDashboard() {
  const q = useData("/requests/mine?size=5", 15000),
    pending = useData("/requests/mine?status=PENDING&size=1", 15000),
    approved = useData("/requests/mine?status=APPROVED&size=1", 15000),
    released = useData("/requests/mine?status=RELEASED&size=1", 15000);
  return (
    <>
      <Title title="Print shop" detail="Follow requests from customer approval to delivery.">
        <Link className="btn primary" to="/shop/scan-token">
          <ScanQrCode size={18} />
          Start request
        </Link>
      </Title>
      <div className="stack">
        <State query={[pending, approved, released].find((x) => x.error || !x.data) || approved}>
          <Overview
            items={[
              ["Awaiting approval", pending.data?.totalElements, "/shop/requests", Clock],
              ["Ready to send", approved.data?.totalElements, "/shop/approved-jobs", Printer],
              ["Released to agent", released.data?.totalElements, "/shop/approved-jobs", Send],
            ]}
          />
        </State>
        <section className="panel stack">
          <div className="between">
            <h2>Recent requests</h2>
            <Reload query={q} />
          </div>
          <State query={q} empty={!q.data?.content.length && "Start a request with a customer code."}>
            <Table
              columns={["Printer", "Copies", "Requested", "Status"]}
              rows={q.data?.content.map((r) => [
                r.id,
                r.printer,
                r.copies,
                date(r.requestedAt),
                <Badge value={r.status} />,
              ])}
            />
          </State>
          <Link to="/shop/requests">View all requests</Link>
        </section>
      </div>
    </>
  );
}
