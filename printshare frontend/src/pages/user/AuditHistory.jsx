
import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  Search,
  RefreshCw,
  FileText,
  CheckCircle2,
  XCircle,
  Clock,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import api from "../../api/axios";

const actionLabels = {
  UPLOAD: "Document Uploaded",
  POLICY_CREATED: "Security Policy Created",
  POLICY_REVOKED: "Policy Revoked",
  PRINT: "Sent to printer",
  PRINT_RELEASED: "Sent to printer",
  DOCUMENT_DELETED: "Document Deleted",
};

function AuditHistory({ endpoint = "/audit" }) {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);

  const loadAuditHistory = useCallback(async () => {
  setLoading(true);
  setError("");

  try {
    const response = await api.get(endpoint, {
      params: { page, size: 20 },
    });

    setLogs(response.data.content || []);
    setTotalPages(response.data.totalPages || 0);
    setTotalElements(response.data.totalElements || 0);
  } catch (err) {
    console.error("Audit history loading failed:", err);
    setError(
      err.response?.data?.message ||
      "Unable to load audit history."
    );
  } finally {
    setLoading(false);
  }
}, [endpoint,page]);

  useEffect(() => {
    const timer = setTimeout(loadAuditHistory, 0);
    return () => clearTimeout(timer);
  }, [loadAuditHistory]);

  const filteredLogs = logs.filter((log) => {
    const action = log.action || "";
    const details = log.details || "";

    const matchesSearch =
      action.toLowerCase().includes(search.toLowerCase()) ||
      details.toLowerCase().includes(search.toLowerCase());

    const matchesStatus =
      statusFilter === "ALL" || log.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const successfulCount = logs.filter(
    (log) => log.status === "SUCCESS"
  ).length;

  const rejectedCount = logs.filter(
    (log) => log.status === "REJECTED"
  ).length;

  const formatDate = (value) => {
    if (!value) return "—";
    return new Date(value).toLocaleString();
  };

  const statusStyle = (status) => {
    if (status === "SUCCESS") {
      return "bg-green-100 text-green-700";
    }
    if (status === "REJECTED") {
      return "bg-red-100 text-red-700";
    }
    return "bg-slate-100 text-slate-600";
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            Audit History
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Track activities performed on your secure documents.
          </p>
        </div>

        <button
          onClick={loadAuditHistory}
          disabled={loading}
          className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm hover:bg-slate-50"
        >
          <RefreshCw size={17} />
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SummaryCard
          title="Total Activities"
          value={totalElements}
          icon={Activity}
        />
        <SummaryCard
          title="Successful"
          value={successfulCount}
          icon={CheckCircle2}
        />
        <SummaryCard
          title="Rejected"
          value={rejectedCount}
          icon={XCircle}
        />
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row">
        <div className="relative flex-1">
          <Search
            size={18}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search activities..."
            className="w-full rounded-lg border border-slate-200 py-3 pl-10 pr-4 text-sm outline-none focus:border-blue-500"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm"
        >
          <option value="ALL">All statuses</option>
          <option value="SUCCESS">Success</option>
          <option value="REJECTED">Rejected</option>
          <option value="SYSTEM">System</option>
        </select>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 p-5">
          <h2 className="font-semibold text-slate-800">
            Activity Records
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            {filteredLogs.length} records on this page
          </p>
        </div>

        {loading ? (
          <div className="p-10 text-center text-slate-500">
            Loading audit history...
          </div>
        ) : error ? (
          <div className="p-10 text-center text-sm text-red-600">
            {error}
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="p-10 text-center">
            <FileText
              size={36}
              className="mx-auto text-slate-300"
            />
            <p className="mt-3 font-medium text-slate-600">
              No audit records found
            </p>
            <p className="mt-1 text-sm text-slate-400">
              Activities will appear here when recorded by the backend.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredLogs.map((log) => (
              <div
                key={log.id}
                className="flex flex-col justify-between gap-3 p-5 sm:flex-row sm:items-center"
              >
                <div className="flex items-start gap-3">
                  <div className="rounded-lg bg-blue-50 p-3 text-blue-600">
                    <Activity size={20} />
                  </div>

                  <div>
                    <h3 className="font-semibold text-slate-800">
                      {actionLabels[log.action] || log.action}
                    </h3>
                    <p className="mt-1 text-sm text-slate-500">
                      {log.details || "No additional details"}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Document ID: {log.documentId || "—"}
                    </p>
                    <p className="mt-1 flex items-center gap-1 text-xs text-slate-400">
                      <Clock size={13} />
                      {formatDate(log.timestamp)}
                    </p>
                  </div>
                </div>

                <span
                  className={`w-fit rounded-full px-3 py-1 text-xs font-semibold ${statusStyle(log.status)}`}
                >
                  {log.status}
                </span>
              </div>
            ))}
          </div>
        )}

        {!loading && !error && totalPages > 0 && (
          <div className="flex items-center justify-between border-t border-slate-100 p-4">
            <span className="text-xs text-slate-500">
              Page {page + 1} of {totalPages}
            </span>

            <div className="flex gap-2">
              <button
                disabled={page === 0}
                onClick={() => setPage((p) => p - 1)}
                className="rounded-lg border p-2 disabled:opacity-40"
              >
                <ChevronLeft size={18} />
              </button>

              <button
                disabled={page + 1 >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-lg border p-2 disabled:opacity-40"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function SummaryCard({ title, value, icon: Icon }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-center gap-3">
        <div className="rounded-lg bg-blue-50 p-3 text-blue-600">
          <Icon size={22} />
        </div>
        <div>
          <p className="text-sm text-slate-500">{title}</p>
          <h2 className="text-2xl font-bold text-slate-800">
            {value}
          </h2>
        </div>
      </div>
    </div>
  );
}

export default AuditHistory;
