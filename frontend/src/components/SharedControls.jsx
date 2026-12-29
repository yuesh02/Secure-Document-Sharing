import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { Printer, Inbox, RefreshCw, X, ShieldCheck } from "lucide-react";
export function Brand() {
  return (
    <Link className="brand" to="/">
      <span className="rounded-xl bg-teal-700 text-white p-2">
        <Printer size={21} />
      </span>
      PrintShare
    </Link>
  );
}
export function Title({ title, detail, children }) {
  return (
    <div className="between mb-7 page-heading">
      <div>
        <h1>{title}</h1>
        {detail && <p className="mt-2 text-slate-600">{detail}</p>}
      </div>
      {children}
    </div>
  );
}
export function Modal({ title, close, children, busy }) {
  const ref = useRef();
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      aria-label={title}
      ref={ref}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) close();
      }}
    >
      <div className="between mb-5">
        <h2>{title}</h2>
        <button type="button" className="quiet" aria-label="Close" onClick={close} disabled={busy}>
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Badge({ value }) {
  const labels = {
    PENDING_APPROVAL: "Awaiting approval",
    SPOOLED: "Sent to printer",
    OUTCOME_UNKNOWN: "Needs review",
    CLAIMED: "Sending",
    REISSUE_REQUESTED: "Reissue requested",
    RELEASED: "Released to agent",
  };
  return (
    <span
      className={
        "badge " +
          (/PENDING|QUEUED|CLAIMED|REJECT|DISABLED|UNKNOWN|EXPIRED|FAILED|ACCESS_CLOSED|INSUFFICIENT_COPIES/.test(value)
          ? "bg-slate-100 text-slate-700"
          : "")
      }
    >
      {labels[value] ||
        value
          ?.replaceAll("_", " ")
          .toLowerCase()
          .replace(/^./, (c) => c.toUpperCase())}
    </span>
  );
}
export function State({ query, empty, children }) {
  if (query.error)
    return (
      <div role="alert" className="between">
        {query.error}
        <button onClick={query.reload}>Retry</button>
      </div>
    );
  if (query.data === undefined)
    return (
      <p className="empty" role="status">
        Loading…
      </p>
    );
  if (empty)
    return (
      <div className="empty">
        <Inbox />
        {empty}
      </div>
    );
  return children;
}
export function Reload({ query }) {
  return (
    <button type="button" disabled={query.loading} onClick={query.reload}>
      <RefreshCw size={16} />
      Refresh
    </button>
  );
}
export function Table({ columns, rows }) {
  return (
    <table className="gridtable">
      <thead>
        <tr>
          {columns.map((c) => (
            <th key={c} scope="col">
              {c}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(([key, ...cells]) => (
          <tr key={key}>
            {cells.map((cell, i) => (
              <td key={columns[i]} data-label={columns[i]}>
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
export function Pager({ page, setPage, data }) {
  return data?.totalPages > 1 || page > 0 ? (
    <div className="between line">
      <button disabled={!page} onClick={() => setPage(page - 1)}>
        Previous
      </button>
      <small>
        Page {page + 1} of {data?.totalPages || 1}
      </small>
      <button disabled={page + 1 >= data?.totalPages} onClick={() => setPage(page + 1)}>
        Next
      </button>
    </div>
  ) : null;
}
export function Notice({ children }) {
  return (
    <div className="note flex gap-3">
      <ShieldCheck size={21} />
      <div>{children}</div>
    </div>
  );
}
export function LegalLinks() {
  return (
    <footer className="actions justify-center py-6 text-sm">
      <Link to="/privacy">Privacy notice</Link>
      <span aria-hidden>·</span>
      <Link to="/terms">Terms of use</Link>
    </footer>
  );
}
export function AuthCard({ title, detail, children }) {
  return (
    <main className="mx-auto max-w-[490px] py-10 md:py-16 px-5">
      <div className="text-center mb-7">
        <Brand />
      </div>
      <section className="panel">
        <Title title={title} detail={detail} />
        {children}
      </section>
      <LegalLinks />
    </main>
  );
}
