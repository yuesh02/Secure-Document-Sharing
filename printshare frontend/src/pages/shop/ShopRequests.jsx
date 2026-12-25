
import { useCallback, useEffect, useState } from "react";
import {
  RefreshCw,
  Search,
  Clock,
  CheckCircle2,
  Printer,
  FileText,
  ChevronLeft,
  ChevronRight,
  Activity,
} from "lucide-react";
import api from "../../api/axios";

const filters = [
  { label: "All Requests", value: "ALL" },
  { label: "Pending", value: "PENDING" },
  { label: "Approved", value: "APPROVED" },
  { label: "Rejected", value: "REJECTED" },
  { label: "Released", value: "RELEASED" },
];

const statusStyles = {
  PENDING: "bg-amber-100 text-amber-700",
  APPROVED: "bg-green-100 text-green-700",
  REJECTED: "bg-red-100 text-red-700",
  RELEASED: "bg-blue-100 text-blue-700",
};

function formatDate(value) {
  if (!value) return "—";
  return new Date(value).toLocaleString();
}

export default function ShopRequests() {
  const [requests, setRequests] = useState([]);
  const [status, setStatus] = useState("ALL");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = {
        page,
        size: 10,
      };

      if (status !== "ALL") {
        params.status = status;
      }

      const response = await api.get("/requests/mine", { params });

      setRequests(response.data.content || []);
      setTotalPages(response.data.totalPages || 0);
      setTotalElements(response.data.totalElements || 0);
    } catch (err) {
      console.error("Request loading failed:", err);

      setError(
        err.response?.data?.message ||
        "Unable to load your requests."
      );
    } finally {
      setLoading(false);
    }
  }, [page, status]);

  useEffect(() => {
    const timer = setTimeout(loadRequests, 0);
    return () => clearTimeout(timer);
  }, [loadRequests]);

  const changeStatus = (value) => {
    setStatus(value);
    setPage(0);
  };

  const filteredRequests = requests.filter((request) => {
    const query = search.toLowerCase();

    return (
      String(request.id || "").toLowerCase().includes(query) ||
      String(request.documentId || "").toLowerCase().includes(query) ||
      String(request.transactionId || "").toLowerCase().includes(query)
    );
  });

  const summary = [
    {
      label: "Requests",
      value: totalElements,
      icon: Activity,
      color: "bg-blue-50 text-blue-600",
    },
    {
      label: "Pending",
      value: requests.filter((r) => r.status === "PENDING").length,
      icon: Clock,
      color: "bg-amber-50 text-amber-600",
    },
    {
      label: "Approved",
      value: requests.filter((r) => r.status === "APPROVED").length,
      icon: CheckCircle2,
      color: "bg-green-50 text-green-600",
    },
  ];

  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            My Print Requests
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Track document requests submitted by your print shop.
          </p>
        </div>

        <button
          onClick={loadRequests}
          disabled={loading}
          className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw size={17} />
          Refresh
        </button>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {summary.map((item) => {
          const Icon = item.icon;

          return (
            <div
              key={item.label}
              className="rounded-xl border border-slate-200 bg-white p-5"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">
                    {item.label}
                  </p>
                  <h2 className="mt-2 text-2xl font-bold text-slate-800">
                    {loading ? "—" : item.value}
                  </h2>
                </div>

                <div className={`rounded-xl p-3 ${item.color}`}>
                  <Icon size={23} />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-col gap-4">

          <div className="flex flex-wrap gap-2">
            {filters.map((filter) => (
              <button
                key={filter.value}
                onClick={() => changeStatus(filter.value)}
                className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                  status === filter.value
                    ? "bg-blue-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {filter.label}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />

            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search request ID, document ID or transaction ID..."
              className="w-full rounded-lg border border-slate-200 py-3 pl-10 pr-4 text-sm outline-none focus:border-blue-500"
            />
          </div>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Request List */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">

        <div className="border-b border-slate-100 p-5">
          <h2 className="font-semibold text-slate-800">
            Request Records
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            {filteredRequests.length} records displayed on this page
          </p>
        </div>

        {loading ? (
          <div className="p-10 text-center text-slate-500">
            Loading requests...
          </div>
        ) : error ? (
          <div className="p-10 text-center text-slate-500">
            Request records could not be loaded.
          </div>
        ) : filteredRequests.length === 0 ? (
          <div className="p-10 text-center">
            <FileText
              size={38}
              className="mx-auto text-slate-300"
            />

            <p className="mt-3 font-medium text-slate-600">
              No requests found
            </p>

            <p className="mt-1 text-sm text-slate-400">
              Your submitted print requests will appear here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredRequests.map((request) => (
              <div
                key={request.id}
                className="p-5 transition hover:bg-slate-50"
              >
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">

                  <div className="flex items-start gap-3">
                    <div className="rounded-lg bg-blue-50 p-3 text-blue-600">
                      <Printer size={21} />
                    </div>

                    <div className="min-w-0">
                      <h3 className="font-semibold text-slate-800">
                        {request.type || "Print Request"}
                      </h3>

                      <p className="mt-1 break-all text-xs text-slate-500">
                        Request ID: {request.id}
                      </p>

                      <p className="mt-1 break-all text-xs text-slate-500">
                        Document ID: {request.documentId}
                      </p>

                      <p className="mt-2 flex items-center gap-1 text-xs text-slate-400">
                        <Clock size={13} />
                        Requested: {formatDate(request.requestedAt)}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`w-fit shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                      statusStyles[request.status] ||
                      "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {request.status}
                  </span>
                </div>

                {(request.decidedAt || request.releasedAt) && (
                  <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
                    {request.decidedAt && (
                      <span>
                        Decision: {formatDate(request.decidedAt)}
                      </span>
                    )}

                    {request.releasedAt && (
                      <span>
                        Released: {formatDate(request.releasedAt)}
                      </span>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Pagination */}
        {!loading && !error && totalPages > 0 && (
          <div className="flex items-center justify-between border-t border-slate-100 p-4">
            <span className="text-xs text-slate-500">
              Page {page + 1} of {totalPages}
            </span>

            <div className="flex gap-2">
              <button
                disabled={page === 0}
                onClick={() => setPage((p) => p - 1)}
                className="rounded-lg border border-slate-200 p-2 disabled:opacity-40"
                aria-label="Previous page"
              >
                <ChevronLeft size={18} />
              </button>

              <button
                disabled={page + 1 >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-lg border border-slate-200 p-2 disabled:opacity-40"
                aria-label="Next page"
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
