import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Files, Clock, ClipboardCheck, PlusCircle } from "lucide-react";
import api from "../../api/axios";

const metrics = [
  ["Documents", "activeDocuments", Files, "/user/documents"],
  ["Expiring within 24 hours", "expiringWithin24Hours", Clock, "/user/documents"],
  ["Pending approvals", "pendingRequestCount", ClipboardCheck, "/user/approvals"],
];

export default function UserDashboard() {
  const [summary, setSummary] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };
    let timer;
    async function refresh() {
      try {
        const [counts, receipts] = await Promise.all([
          api.get("/documents/summary", options),
          api.get("/owners/me/print-receipts", options),
        ]);
        setSummary(counts.data);
        setJobs(receipts.data.slice(0, 5));
        setError("");
      } catch {
        if (!controller.signal.aborted) setError("Could not refresh the dashboard. Retrying shortly.");
      } finally {
        if (!controller.signal.aborted) timer = setTimeout(refresh, 20000);
      }
    }
    refresh();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, []);

  return <main className="space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-4">
      <h1 className="text-2xl font-bold text-slate-900">Your print activity</h1>
      <Link className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-3 text-white" to="/user/documents?upload=1">
        <PlusCircle size={18}/>Upload document
      </Link>
    </div>
    {error && <p role="alert">{error}</p>}
    <div className="grid gap-4 sm:grid-cols-3">
      {metrics.map(([label, key, Icon, path]) => <Link key={key} to={path}
        className="rounded-xl border border-slate-200 bg-white p-5 hover:border-blue-400">
        <Icon className="text-blue-600" size={22}/>
        <span className="mt-4 block text-3xl font-semibold">{summary?.[key] ?? "…"}</span>
        <span className="text-sm text-slate-600">{label}</span>
      </Link>)}
    </div>
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="mb-3 text-lg font-semibold">Recent print releases</h2>
      {!summary && !error && <p>Loading receipts…</p>}
      {summary && !jobs.length && <p>Your first release will appear here.</p>}
      {jobs.map(job => <article key={job.transactionId} className="border-t border-slate-100 py-4">
        <strong className="break-all">{job.filename}</strong>
        <p>{job.shop} · {job.printer} · {job.copies} {job.copies === 1 ? "copy" : "copies"}</p>
        <p className="text-sm text-slate-600">{job.status === "REISSUE_REQUESTED" ? "Reissue requested. A new owner authorization is required." : job.status === "SPOOLED" ? "Submitted to printer" : job.status.replaceAll("_", " ")} · {job.remaining} remaining</p>
      </article>)}
      <Link className="mt-4 inline-block text-blue-700" to="/user/audit">View audit history</Link>
    </section>
  </main>;
}
