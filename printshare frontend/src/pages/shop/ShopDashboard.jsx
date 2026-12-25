
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  Clock,
  CheckCircle2,
  XCircle,
  Printer,
  ScanQrCode,
  RefreshCw,
  ArrowRight,
  FileText,
} from "lucide-react";
import api from "../../api/axios";

const statusStyles = {
  PENDING: "bg-amber-100 text-amber-700",
  APPROVED: "bg-green-100 text-green-700",
  REJECTED: "bg-red-100 text-red-700",
  RELEASED: "bg-blue-100 text-blue-700",
};

function StatCard({ title, value, icon: Icon, color }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-slate-500">{title}</p>
          <h2 className="mt-2 text-3xl font-bold text-slate-800">
            {value}
          </h2>
        </div>

        <div className={`rounded-xl p-3 ${color}`}>
          <Icon size={24} />
        </div>
      </div>
    </div>
  );
}

export default function ShopDashboard() {
  const [stats, setStats] = useState({
    pending: 0,
    approved: 0,
    released: 0,
    rejected: 0,
  });

  const [recentRequests, setRecentRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [pending, approved, released, rejected, recent] =
        await Promise.all([
          api.get("/requests/mine", {
            params: { status: "PENDING", page: 0, size: 1 },
          }),
          api.get("/requests/mine", {
            params: { status: "APPROVED", page: 0, size: 1 },
          }),
          api.get("/requests/mine", {
            params: { status: "RELEASED", page: 0, size: 1 },
          }),
          api.get("/requests/mine", {
            params: { status: "REJECTED", page: 0, size: 1 },
          }),
          api.get("/requests/mine", {
            params: { page: 0, size: 5 },
          }),
        ]);

      setStats({
        pending: pending.data.totalElements || 0,
        approved: approved.data.totalElements || 0,
        released: released.data.totalElements || 0,
        rejected: rejected.data.totalElements || 0,
      });

      setRecentRequests(recent.data.content || []);
    } catch (err) {
      console.error("Shop dashboard loading failed:", err);
      setError(
        err.response?.data?.message ||
        "Unable to load dashboard information."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(loadDashboard, 0);
    return () => clearTimeout(timer);
  }, [loadDashboard]);

  const formatDate = (value) => {
    if (!value) return "—";
    return new Date(value).toLocaleString();
  };

  return (
    <div className="space-y-6">

      {/* Welcome */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            Print Shop Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage document access and secure printing requests.
          </p>
        </div>

        <button
          onClick={loadDashboard}
          disabled={loading}
          className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw size={17} />
          Refresh
        </button>
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Statistics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Pending Requests"
          value={loading ? "—" : stats.pending}
          icon={Clock}
          color="bg-amber-50 text-amber-600"
        />

        <StatCard
          title="Approved Jobs"
          value={loading ? "—" : stats.approved}
          icon={CheckCircle2}
          color="bg-green-50 text-green-600"
        />

        <StatCard
          title="Completed Prints"
          value={loading ? "—" : stats.released}
          icon={Printer}
          color="bg-blue-50 text-blue-600"
        />

        <StatCard
          title="Rejected Requests"
          value={loading ? "—" : stats.rejected}
          icon={XCircle}
          color="bg-red-50 text-red-600"
        />
      </div>

      {/* Quick Actions */}
      <div>
        <h2 className="mb-4 text-lg font-semibold text-slate-800">
          Quick Actions
        </h2>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Link
            to="/shop/scan-token"
            className="flex items-center justify-between rounded-xl bg-blue-600 p-5 text-white transition hover:bg-blue-700"
          >
            <div className="flex items-center gap-4">
              <div className="rounded-lg bg-white/15 p-3">
                <ScanQrCode size={26} />
              </div>

              <div>
                <h3 className="font-semibold">
                  Scan QR / Enter Token
                </h3>
                <p className="mt-1 text-sm text-blue-100">
                  Start a new document request
                </p>
              </div>
            </div>

            <ArrowRight size={20} />
          </Link>

          <Link
            to="/shop/requests"
            className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-5 transition hover:bg-slate-50"
          >
            <div className="flex items-center gap-4">
              <div className="rounded-lg bg-green-50 p-3 text-green-600">
                <Printer size={26} />
              </div>

              <div>
                <h3 className="font-semibold text-slate-800">
                  View Requests
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  Track your submitted requests
                </p>
              </div>
            </div>

            <ArrowRight size={20} className="text-slate-400" />
          </Link>
        </div>
      </div>

      {/* Recent Requests */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-100 p-5">
          <div>
            <h2 className="font-semibold text-slate-800">
              Recent Requests
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Your latest document access requests
            </p>
          </div>

          <Link
            to="/shop/requests"
            className="flex items-center gap-1 text-sm font-medium text-blue-600 hover:text-blue-700"
          >
            View requests
            <ArrowRight size={16} />
          </Link>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Loading requests...
          </div>
        ) : recentRequests.length === 0 ? (
          <div className="p-10 text-center">
            <FileText
              size={36}
              className="mx-auto text-slate-300"
            />
            <p className="mt-3 font-medium text-slate-600">
              No requests yet
            </p>
            <p className="mt-1 text-sm text-slate-400">
              Scan a customer's QR code or enter an access token to begin.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {recentRequests.map((request) => (
              <div
                key={request.id}
                className="flex flex-col justify-between gap-3 p-5 sm:flex-row sm:items-center"
              >
                <div className="flex items-start gap-3">
                  <div className="rounded-lg bg-blue-50 p-3 text-blue-600">
                    <Activity size={20} />
                  </div>

                  <div>
                    <p className="font-medium text-slate-800">
                      {request.type || "Document Request"}
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      Request ID: {request.id}
                    </p>

                    <p className="mt-1 text-xs text-slate-400">
                      {formatDate(request.requestedAt)}
                    </p>
                  </div>
                </div>

                <span
                  className={`w-fit rounded-full px-3 py-1 text-xs font-semibold ${
                    statusStyles[request.status] ||
                    "bg-slate-100 text-slate-600"
                  }`}
                >
                  {request.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
