import { useState } from "react";
import { Link } from "react-router-dom";
import { Title, State, Reload, Pager } from "../../components/UI";
import Job from "../../components/Job";
import { useData } from "../../api/useData";
export default function ShopRequests() {
  const [status, filter] = useState(""),
    [search, find] = useState(""),
    [page, set] = useState(0);
  const q = useData("/requests/mine?size=10&page=" + page + (status ? "&status=" + status : ""), 12000);
  const jobs = q.data?.content.filter((j) =>
    [j.printer, j.id, j.documentId, j.status].join(" ").toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <>
      <Title title="Requests" detail="Check decisions and review previous jobs.">
        <Reload query={q} />
      </Title>
      <section className="panel stack">
        <div className="pair">
          <label>
            Search this page
            <input
              type="search"
              placeholder="Printer or request ID"
              value={search}
              onChange={(e) => find(e.target.value)}
            />
          </label>
          <label>
            Status
            <select
              value={status}
              onChange={(e) => {
                filter(e.target.value);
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
          {jobs?.map((j) => (
            <Job key={j.id} job={j}>
              {j.status === "APPROVED" && <Link to="/shop/approved-jobs">View approved jobs</Link>}
            </Job>
          ))}
        </State>
        <Pager page={page} setPage={set} data={q.data} />
      </section>
    </>
  );
}
