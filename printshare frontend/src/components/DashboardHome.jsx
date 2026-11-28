
import {
  FileText,
  ShieldCheck,
  Clock,
  Printer,
  Users,
  Store,
  CheckCircle,
  AlertCircle,
  Activity,
} from "lucide-react";

const dashboardData = {
  USER: {
    title: "Owner Dashboard",
    description: "Manage your documents and control temporary access.",
    stats: [
      { label: "Total Documents", value: "24", icon: FileText, color: "blue" },
      { label: "Active Documents", value: "18", icon: ShieldCheck, color: "emerald" },
      { label: "Pending Approvals", value: "03", icon: Clock, color: "amber" },
      { label: "Expired Documents", value: "04", icon: AlertCircle, color: "rose" },
    ],
    activities: [
      { name: "Research_Paper.pdf", action: "Print request received", status: "Pending", time: "2 minutes ago" },
      { name: "Project_Report.pdf", action: "Access policy created", status: "Completed", time: "25 minutes ago" },
      { name: "Thesis.pdf", action: "Document uploaded", status: "Completed", time: "1 hour ago" },
    ],
  },

  PRINT_SHOP: {
    title: "Print Shop Dashboard",
    description: "Manage document requests and approved print jobs.",
    stats: [
      { label: "Total Requests", value: "12", icon: FileText, color: "blue" },
      { label: "Pending Requests", value: "03", icon: Clock, color: "amber" },
      { label: "Approved Jobs", value: "06", icon: CheckCircle, color: "emerald" },
      { label: "Rejected Requests", value: "02", icon: AlertCircle, color: "rose" },
    ],
    activities: [
      { name: "Research_Paper.pdf", action: "Print request submitted", status: "Pending", time: "5 minutes ago" },
      { name: "Project_Report.pdf", action: "Print approved", status: "Completed", time: "30 minutes ago" },
      { name: "Thesis.pdf", action: "Request rejected", status: "Rejected", time: "1 hour ago" },
    ],
  },

  ADMIN: {
    title: "Admin Dashboard",
    description: "Monitor users, print shops and system activity.",
    stats: [
      { label: "Total Users", value: "56", icon: Users, color: "blue" },
      { label: "Print Shops", value: "08", icon: Store, color: "emerald" },
      { label: "Total Documents", value: "124", icon: FileText, color: "violet" },
      { label: "Expired Documents", value: "17", icon: AlertCircle, color: "rose" },
    ],
    activities: [
      { name: "John Doe", action: "New user registered", status: "Completed", time: "10 minutes ago" },
      { name: "City Print Shop", action: "Print shop login", status: "Completed", time: "25 minutes ago" },
      { name: "Research_Paper.pdf", action: "Print request created", status: "Pending", time: "40 minutes ago" },
    ],
  },
};

const colorStyles = {
  blue: "bg-blue-50 text-blue-600",
  emerald: "bg-emerald-50 text-emerald-600",
  amber: "bg-amber-50 text-amber-600",
  rose: "bg-rose-50 text-rose-600",
  violet: "bg-violet-50 text-violet-600",
};

export default function DashboardHome({ role }) {
  const data = dashboardData[role] || dashboardData.USER;

  return (
    <div className="space-y-7">

      {/* Welcome */}
      <section>
        <h2 className="text-2xl font-bold text-slate-900">
          Welcome to {data.title}
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          {data.description}
        </p>
      </section>

      {/* Statistics */}
      <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {data.stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div
              key={stat.label}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-md"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">
                  {stat.label}
                </p>

                <div className={`rounded-lg p-3 ${colorStyles[stat.color]}`}>
                  <Icon size={21} />
                </div>
              </div>

              <h3 className="mt-4 text-3xl font-bold text-slate-900">
                {stat.value}
              </h3>
            </div>
          );
        })}
      </section>

      {/* Recent Activity */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 p-5">
          <div>
            <h3 className="font-bold text-slate-800">
              Recent Activity
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              Latest activity in SecurePrint
            </p>
          </div>

          <Activity className="text-blue-600" size={21} />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-4">Document / User</th>
                <th className="px-5 py-4">Activity</th>
                <th className="px-5 py-4">Status</th>
                <th className="px-5 py-4">Time</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {data.activities.map((activity, index) => (
                <tr key={index} className="hover:bg-slate-50">
                  <td className="px-5 py-4 font-medium text-slate-800">
                    {activity.name}
                  </td>

                  <td className="px-5 py-4 text-slate-500">
                    {activity.action}
                  </td>

                  <td className="px-5 py-4">
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      activity.status === "Pending"
                        ? "bg-amber-50 text-amber-700"
                        : activity.status === "Rejected"
                        ? "bg-rose-50 text-rose-700"
                        : "bg-emerald-50 text-emerald-700"
                    }`}>
                      {activity.status}
                    </span>
                  </td>

                  <td className="px-5 py-4 text-slate-400">
                    {activity.time}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

    </div>
  );
}
