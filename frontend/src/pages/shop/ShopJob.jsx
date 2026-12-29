import { printerLabel } from "../../printerLabel";
import { Clock, Copy, Printer } from "lucide-react";
import { date } from "../../api/useData";
import { ShopProgress } from "../../components/PrintProgress";

const settings = {
  MONO: "Black and white", COLOR: "Colour", DUPLEX: "Two-sided", SIMPLEX: "One-sided",
};

export function Availability({ online }) {
  return <span className="shop-availability" data-online={!!online}>{online ? "Online" : "Offline"}</span>;
}

export default function ShopJob({ job, children }) {
  const [colour, sides, paper, pages] = job.settings?.split("/") ?? [];
  const options = [colour, sides, paper].filter((v) => v && v !== "DEFAULT");
  const summary = options.map((v) => settings[v] || v);
  if (!summary.length) summary.push("Printer defaults");
  if (pages) summary.push(pages === "ALL" ? "All pages" : "Pages " + pages);
  return (
    <article className="shop-job">
      <div className="between">
        <div className="shop-printer">
          <span className="activity-icon"><Printer size={18} aria-hidden /></span>
          <div>
            <strong>{printerLabel(job.printer) || "Printer not assigned"}</strong>
            <small title={job.id}>Request #{job.id.slice(0, 8)}</small>
          </div>
        </div>
        <ShopProgress status={job.approvalIssue || job.status} />
      </div>
      <div className="shop-specs">
        <span><Copy size={14} aria-hidden />{job.copies} {job.copies === 1 ? "copy" : "copies"}</span>
        <span>{summary.join(" · ")}</span>
        <time dateTime={job.requestedAt}><Clock size={14} aria-hidden />{date(job.requestedAt)}</time>
      </div>
      {children}
    </article>
  );
}
