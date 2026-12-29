import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
export default function DashboardSummary({ items }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map(([title, count, url, Icon]) => {
        const content = (
          <>
            <div className="metric">
              <span className="p-2 rounded-xl bg-teal-50 text-teal-800">
                <Icon size={20} />
              </span>
              <span className="grow">{title}</span>
              {url && <ArrowUpRight size={17} className="text-slate-500" />}
            </div>
            <strong className="block text-3xl mt-3 tracking-tight">{count}</strong>

          </>
        );
        return url ? (
          <Link
            key={title}
            className="panel hover:border-teal-600 hover:no-underline text-slate-800"
            to={url}
          >
            {content}
          </Link>
        ) : (
          <section key={title} className="panel">
            {content}
          </section>
        );
      })}
    </div>
  );
}
