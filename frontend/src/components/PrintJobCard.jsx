import { printerLabel } from "../printerLabel";
import { date } from "../api/useData";
import { Badge } from "./SharedControls";
export default function PrintJobCard({ job, children }) {
  const [colour, sides, paper, pages] = job.settings?.split("/") || [];
  const labels = {
    DEFAULT: "Printer default",
    SIMPLEX: "One-sided",
    DUPLEX: "Two-sided",
    MONO: "Black and white",
    COLOR: "Colour",
    ALL: "All pages",
  };
  return (
    <article className="stack line">
      <div className="between">
        <div>
          <h2>{printerLabel(job.printer) || "Printer not assigned"}</h2>
          <small>
            Requested {date(job.requestedAt)} · Shop #{job.requestedBy}
          </small>
        </div>
        <Badge value={job.status} />
      </div>
      <dl className="grid grid-cols-2 sm:grid-cols-5 gap-3 bg-slate-50 p-4 rounded-xl">
        {[
          ["Copies", job.copies],
          ["Colour", colour],
          ["Sides", sides],
          ["Paper", paper],
          ["Pages", pages],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="muted">{label}</dt>
            <dd className="font-semibold text-sm">{labels[value] || value || "—"}</dd>
          </div>
        ))}
      </dl>
      <details>
        <summary>Job details</summary>
        <p className="muted">
          Request {job.id}
          <br />
          Document {job.documentId}
          <br />
          Version {job.version}
          <br />
          Workstation {job.device}
        </p>
      </details>
      {children}
    </article>
  );
}
