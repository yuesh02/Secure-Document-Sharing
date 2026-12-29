import { printerLabel } from "../../printerLabel";
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Search } from "lucide-react";
import { Title, State, Reload, Pager } from "../../components/SharedControls";
import ShopJob from "./ShopJob";
import { useData } from "../../api/useData";
export default function ShopRequests() {
  const [params, setParams] = useSearchParams();
  const status = ["PENDING", "APPROVED", "REJECTED", "RELEASED"].includes(params.get("status")) ? params.get("status") : "";
  const [search, find] = useState(""),
    [page, set] = useState(0);
  const q = useData("/requests/mine?size=10&page=" + page + (status ? "&status=" + status : ""), 12000);
  const jobs = q.data?.content.filter((j) =>
    [printerLabel(j.printer), j.printer, "Request #" + j.id, j.documentId, j.status].join(" ").toLowerCase().includes(search.trim().toLowerCase()),
  );
  return (
    <>
      <Title title="Requests" detail="Check decisions and review previous jobs.">
        <Reload query={q} />
      </Title>
      <section className="panel stack">
        <div className="activity-filters">
          <label>
            <span className="sr-only">Search this page</span>
            <Search size={17} aria-hidden />
            <input
              type="search"
              placeholder="Search this page by printer or request ID"
              value={search}
              onChange={(e) => find(e.target.value)}
            />
          </label>
          <label>
            <span className="sr-only">Status</span>
            <select
              value={status}
              onChange={(e) => {
                setParams(e.target.value ? { status: e.target.value } : {}, { replace: true });
                set(0);
              }}
            >
              <option value="">All requests</option>
              <option value="PENDING">Pending</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
              <option value="RELEASED">Released</option>
            </select>
          </label>
        </div>
        <State query={q} empty={!jobs?.length && "No matching requests."}>
          <div>{jobs?.map((j) => (
            <ShopJob key={j.id} job={j}>
              {j.approvalIssue ? <Link to="/shop/scan-token">Start a new request</Link> :
                j.status === "APPROVED" && <Link to="/shop/approved-jobs">View approved jobs</Link>}
            </ShopJob>
          ))}</div>
        </State>
        <Pager page={page} setPage={set} data={q.data} />
      </section>
    </>
  );
}
