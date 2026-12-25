import { useState } from "react";
import { Title, State, Badge, Pager, Reload } from "../../components/UI";
import { useData, date } from "../../api/useData";
const labels = {
  PRINT: "Sent to printer",
  PRINT_RELEASED: "Sent to printer",
  UPLOAD: "Document uploaded",
  POLICY_CREATED: "Print code created",
  POLICY_REVOKED: "Access closed",
  AUTO_DELETED: "Automatically deleted",
  SHOP_PREVIEWED: "Shop opened preview",
};
export default function AuditHistory({ endpoint = "/audit" }) {
  const [page, setPage] = useState(0),
    [search, find] = useState(""),
    [status, filter] = useState("");
  const q = useData(endpoint + "?page=" + page + "&size=20");
  const rows = q.data?.content.filter(
    (l) =>
      (!status || l.status === status) &&
      [l.action, labels[l.action], l.details, l.documentId]
        .join(" ")
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  return (
    <>
      <Title
        title={endpoint === "/audit" ? "Document activity" : "Audit log"}
        detail={
          endpoint === "/audit"
            ? "Access and printing events for your documents."
            : "Review access, account changes and print events."
        }
      >
        <Reload query={q} />
      </Title>
      <section className="panel stack">
        <div className="flex flex-wrap gap-4">
          <label className="grow">
            Search this page
            <input
              type="search"
              placeholder="Action or document ID"
              value={search}
              onChange={(e) => find(e.target.value)}
            />
          </label>
          <label>
            Result
            <select value={status} onChange={(e) => filter(e.target.value)}>
              <option value="">All results</option>
              <option value="SUCCESS">Success</option>
              <option value="REJECTED">Rejected</option>
              <option value="SYSTEM">System</option>
            </select>
          </label>
        </div>
        <State query={q} empty={!rows?.length && "No matching activity on this page."}>
          <div>
            {rows?.map((l) => (
              <article className="row" key={l.id}>
                <div className="flex-1 basis-64">
                  <div className="actions">
                    <strong>
                      {l.status === "REJECTED"
                        ? "Rejected · " + l.action.replaceAll("_", " ").toLowerCase()
                        : labels[l.action] ||
                          l.action
                            .replaceAll("_", " ")
                            .toLowerCase()
                            .replace(/^./, (c) => c.toUpperCase())}
                    </strong>
                    <Badge value={l.status} />
                  </div>
                  <p className="muted mt-1">{l.details}</p>
                  {l.documentId && <small>Document {l.documentId}</small>}
                  {endpoint === "/admin/audit" && l.actorId && <small> · Account #{l.actorId}</small>}
                </div>
                <small>{date(l.timestamp)}</small>
              </article>
            ))}
          </div>
        </State>
        <Pager page={page} setPage={setPage} data={q.data} />
      </section>
    </>
  );
}
