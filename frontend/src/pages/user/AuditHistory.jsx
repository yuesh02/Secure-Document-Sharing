import { useState } from "react";
import {
  Activity, CheckCircle2, ChevronDown, CircleX, Eye, FileUp, KeyRound,
  LockKeyhole, Printer, Search, Settings, Stamp, Trash2,
} from "lucide-react";
import { Title, State, Pager, Reload } from "../../components/SharedControls";
import { useData } from "../../api/useData";
const labels = {
  PRINT: "Sent to printer",
  PRINT_RELEASED: "Sent to printer",
  UPLOAD: "Document uploaded",
  POLICY_CREATED: "Print code created",
  POLICY_REVOKED: "Access closed",
  AUTO_DELETED: "Automatically deleted",
  SHOP_PREVIEWED: "Shop opened preview",
};
const icons = {
  UPLOAD: FileUp, VERSION_VIEWED: Eye, SHOP_PREVIEWED: Eye, VIEW_RELEASED: Eye,
  POLICY_CREATED: KeyRound, POLICY_REVOKED: LockKeyhole, PRINT_RELEASED: Printer,
  AUTO_DELETED: Trash2, DOCUMENT_DELETED: Trash2, REQUEST_APPROVED: Stamp,
  REQUEST_REJECTED: CircleX, REQUEST_CREATED: Printer,
};
const results = {
  SUCCESS: [CheckCircle2, "Success"],
  SYSTEM: [Settings, "System"],
  REJECTED: [CircleX, "Rejected"],
};
const day = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" });
const time = new Intl.DateTimeFormat("en-IN", { timeStyle: "short" });
const actionName = (action) => action.replaceAll("_", " ").toLowerCase().replace(/^./, (c) => c.toUpperCase());

function ActivityRow({ event, admin }) {
  const { action, status, timestamp, details, documentId, actorId } = event;
  const Icon = icons[action] || Activity;
  const [ResultIcon, result] = results[status] || [Activity, status];
  const title = status === "REJECTED" ? actionName(action) : labels[action] || actionName(action);
  const description = details?.trim();
  const repeated = [title, actionName(action)].some(
    (text) => text.toLowerCase() === description?.toLowerCase().replace(/\.$/, ""),
  );
  return (
    <li className="activity-row">
      <span className="activity-icon"><Icon size={17} aria-hidden /></span>
      <div className="activity-body">
        <div className="activity-heading">
          <strong>{title}</strong>
          <span className="activity-result" data-result={status}>
            <ResultIcon size={13} aria-hidden />{result}
          </span>
        </div>
        {description && !repeated && <p>{description}</p>}
        {documentId && (
          <details>
            <summary>Document #{documentId.slice(0, 8)} <ChevronDown size={13} aria-hidden /></summary>
            <code>{documentId}</code>
          </details>
        )}
        {admin && actorId != null && <small>Account #{actorId}</small>}
      </div>
      <time dateTime={timestamp}>{time.format(new Date(timestamp))}</time>
    </li>
  );
}
export default function AuditHistory({ endpoint = "/audit" }) {
  const [page, setPage] = useState(0),
    [search, find] = useState(""),
    [status, filter] = useState("");
  const q = useData(endpoint + "?page=" + page + "&size=20");
  const rows = q.data?.content.filter(
    (l) =>
      (!status || l.status === status) &&
      [l.action, actionName(l.action), labels[l.action], l.details, l.documentId, l.documentId && "Document #" + l.documentId]
        .join(" ")
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  const groups = new Map();
  for (const event of rows ?? []) {
    const date = day.format(new Date(event.timestamp));
    if (!groups.has(date)) groups.set(date, []);
    groups.get(date).push(event);
  }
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
        <div className="activity-filters">
          <label>
            <span className="sr-only">Search this page</span>
            <Search size={17} aria-hidden />
            <input
              type="search"
              placeholder="Search this page by action or document ID"
              value={search}
              onChange={(e) => find(e.target.value)}
            />
          </label>
          <label>
            <span className="sr-only">Result</span>
            <select value={status} onChange={(e) => filter(e.target.value)}>
              <option value="">All results</option>
              <option value="SUCCESS">Success</option>
              <option value="REJECTED">Rejected</option>
              <option value="SYSTEM">System</option>
            </select>
          </label>
        </div>
        <State query={q} empty={!rows?.length && "No matching activity on this page."}>
          {Array.from(groups, ([date, events]) => (
            <section className="activity-day" key={date}>
              <h2>{date}</h2>
              <ul>
                {events.map((event) => (
                  <ActivityRow key={event.id} event={event} admin={endpoint === "/admin/audit"} />
                ))}
              </ul>
            </section>
          ))}
        </State>
        <Pager page={page} setPage={setPage} data={q.data} />
      </section>
    </>
  );
}
