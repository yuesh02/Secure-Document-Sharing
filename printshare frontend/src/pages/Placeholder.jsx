
import { Construction } from "lucide-react";

export default function Placeholder({ title }) {
  return (
    <div className="flex min-h-[350px] flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
      <div className="rounded-2xl bg-blue-50 p-4 text-blue-600">
        <Construction size={36} />
      </div>

      <h2 className="mt-5 text-2xl font-bold capitalize text-slate-800">
        {title}
      </h2>

      <p className="mt-2 max-w-md text-sm leading-6 text-slate-500">
        This SecurePrint module is under development.
        Its functionality will be added in the next stages.
      </p>

      <span className="mt-5 rounded-full bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-700">
        Coming Soon
      </span>
    </div>
  );
}
