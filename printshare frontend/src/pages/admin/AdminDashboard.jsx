
import { useCallback, useEffect, useState } from "react";
import {
  Users,
  UserRound,
  Printer,
  ShieldCheck,
  FileCheck,
  Trash2,
  Clock,
  PrinterCheck,
  ShieldAlert,
  RefreshCw,
} from "lucide-react";
import { toast } from "react-toastify";
import api from "../../api/axios";

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchStats = useCallback(async () => {
    try {
      setLoading(true);

      const response = await api.get("/admin/stats");

      setStats(response.data);
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
        "Unable to load dashboard statistics."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(fetchStats, 0);
    return () => clearTimeout(timer);
  }, [fetchStats]);

  const statCards = [
    {
      title: "Total Users",
      value: stats?.users,
      icon: Users,
      color: "blue",
      description: "All registered accounts",
    },
    {
      title: "User Accounts",
      value: stats?.userAccounts,
      icon: UserRound,
      color: "indigo",
      description: "Document owner accounts",
    },
    {
      title: "Print Shops",
      value: stats?.printShops,
      icon: Printer,
      color: "emerald",
      description: "Registered print shops",
    },
    {
      title: "Administrators",
      value: stats?.admins,
      icon: ShieldCheck,
      color: "violet",
      description: "Admin accounts",
    },
    {
      title: "Active Documents",
      value: stats?.activeDocuments,
      icon: FileCheck,
      color: "green",
      description: "Currently active documents",
    },
    {
      title: "Deleted Documents",
      value: stats?.deletedDocuments,
      icon: Trash2,
      color: "red",
      description: "Deleted document records",
    },
    {
      title: "Pending Requests",
      value: stats?.pendingRequests,
      icon: Clock,
      color: "amber",
      description: "Awaiting processing",
    },
    {
      title: "Prints Released",
      value: stats?.printsReleased,
      icon: PrinterCheck,
      color: "cyan",
      description: "Successfully released prints",
    },
    {
      title: "Rejected Attempts",
      value: stats?.rejectedAttemptsLast24Hours,
      icon: ShieldAlert,
      color: "rose",
      description: "During the last 24 hours",
    },
  ];

  const colorStyles = {
    blue: "bg-blue-50 text-blue-600",
    indigo: "bg-indigo-50 text-indigo-600",
    emerald: "bg-emerald-50 text-emerald-600",
    violet: "bg-violet-50 text-violet-600",
    green: "bg-green-50 text-green-600",
    red: "bg-red-50 text-red-600",
    amber: "bg-amber-50 text-amber-600",
    cyan: "bg-cyan-50 text-cyan-600",
    rose: "bg-rose-50 text-rose-600",
  };

  return (
    <div className="space-y-7">

      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">

        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Admin Dashboard
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Monitor your SecurePrint system and activities.
          </p>
        </div>

        <button
          onClick={fetchStats}
          disabled={loading}
          className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw
            size={16}
            className={loading ? "animate-spin" : ""}
          />
          Refresh
        </button>

      </div>

      {/* Welcome Section */}
      <div className="rounded-2xl bg-gradient-to-r from-blue-950 via-blue-900 to-indigo-800 p-6 text-white shadow-lg sm:p-8">

        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-white/10 p-3">
            <ShieldCheck size={30} />
          </div>

          <div>
            <h2 className="text-xl font-bold">
              Welcome, Administrator!
            </h2>

            <p className="mt-1 text-sm text-blue-100">
              Manage users, monitor documents and maintain system security.
            </p>
          </div>
        </div>

      </div>

      {/* Statistics */}
      <div>
        <div className="mb-4">
          <h2 className="text-lg font-bold text-slate-900">
            System Overview
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Live statistics from your SecurePrint backend.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">

          {statCards.map((item) => {
            const Icon = item.icon;

            return (
              <div
                key={item.title}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-md"
              >
                <div className="flex items-start justify-between">

                  <div>
                    <p className="text-sm font-medium text-slate-500">
                      {item.title}
                    </p>

                    <h3 className="mt-3 text-3xl font-bold text-slate-900">
                      {loading
                        ? "..."
                        : (item.value ?? 0).toLocaleString("en-IN")}
                    </h3>

                    <p className="mt-2 text-xs text-slate-400">
                      {item.description}
                    </p>
                  </div>

                  <div className={`rounded-xl p-3 ${colorStyles[item.color]}`}>
                    <Icon size={23} />
                  </div>

                </div>
              </div>
            );
          })}

        </div>
      </div>

      {/* Footer Information */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">

        <div className="flex items-center gap-3">
          <ShieldCheck className="text-emerald-600" size={22} />

          <div>
            <h3 className="font-semibold text-slate-800">
              Security Monitoring
            </h3>

            <p className="mt-1 text-sm text-slate-500">
              Review rejected attempts and monitor system activity
              through the Global Audit Logs section.
            </p>
          </div>
        </div>

      </div>

    </div>
  );
}
