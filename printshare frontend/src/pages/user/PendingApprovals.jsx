
import { useCallback, useEffect, useState } from "react";
import { CheckCircle, XCircle, Clock, RefreshCw, FileText } from "lucide-react";
import api from "../../api/axios";

export default function PendingApprovals() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const size = 10;

  const loadRequests = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/owners/me/pending-requests", {
        params: { page, size },
      });

      setRequests(response.data.content || []);
      setTotalPages(response.data.totalPages || 0);
    } catch (err) {
      console.error("Failed to load pending requests:", err);
      setError(
        err.response?.data?.message ||
        "Unable to load pending approval requests."
      );
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    const timer = setTimeout(loadRequests, 0);
    return () => clearTimeout(timer);
  }, [loadRequests]);

  const handleDecision = async (requestId, decision) => {
    const action = decision === "approve" ? "approve" : "reject";

    const confirmed = window.confirm(
      `Are you sure you want to ${action} this print request?`
    );

    if (!confirmed) return;

    try {
      setActionId(requestId);
      setError("");
      setMessage("");

      await api.post(`/requests/${requestId}/${action}`, {
        note:
          decision === "approve"
            ? "Approved by document owner"
            : "Rejected by document owner",
      });

      setMessage(
        decision === "approve"
          ? "Print request approved successfully."
          : "Print request rejected successfully."
      );

      await loadRequests();
    } catch (err) {
      console.error(`Failed to ${action} request:`, err);
      setError(
        err.response?.data?.message ||
        `Unable to ${action} this request. Please try again.`
      );
    } finally {
      setActionId(null);
    }
  };

  const formatDate = (date) => {
    if (!date) return "—";

    return new Date(date).toLocaleString();
  };

  return (
    <div className="space-y-6">
      {/* Page heading */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            Pending Approvals
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Review print requests and decide whether to approve or reject them.
          </p>
        </div>

        <button
          onClick={loadRequests}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {/* Feedback */}
      {message && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">
          {message}
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Requests */}
      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-slate-500">
          Loading pending requests...
        </div>
      ) : requests.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
          <CheckCircle className="mx-auto mb-3 text-green-500" size={40} />
          <h2 className="text-lg font-semibold text-slate-800">
            No pending approvals
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            You have no print requests waiting for your decision.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {requests.map((request) => (
            <div
              key={request.id}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex gap-3">
                  <div className="rounded-lg bg-blue-50 p-3">
                    <FileText className="text-blue-600" size={23} />
                  </div>

                  <div>
                    <h3 className="font-semibold text-slate-800">
                      Print Request
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      Request ID: {request.id}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Document ID: {request.documentId}
                    </p>
                  </div>
                </div>

                <span className="inline-flex w-fit items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
                  <Clock size={13} />
                  {request.status}
                </span>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-3 rounded-lg bg-slate-50 p-4 sm:grid-cols-3">
                <div>
                  <p className="text-xs text-slate-500">Request type</p>
                  <p className="mt-1 text-sm font-medium text-slate-800">
                    {request.type} - {request.copies} copies · {request.settings} · {request.printer || "Unbound printer"} · Version {request.version || "unbound"}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-slate-500">Print shop user ID</p>
                  <p className="mt-1 text-sm font-medium text-slate-800">
                    {request.requestedBy}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-slate-500">Requested at</p>
                  <p className="mt-1 text-sm font-medium text-slate-800">
                    {formatDate(request.requestedAt)}
                  </p>
                </div>
              </div>

              <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:justify-end">
                <button
                  onClick={() => handleDecision(request.id, "reject")}
                  disabled={actionId !== null}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-red-200 px-5 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                >
                  <XCircle size={17} />
                  {actionId === request.id ? "Processing..." : "Reject"}
                </button>

                <button
                  onClick={() => handleDecision(request.id, "approve")}
                  disabled={actionId !== null}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  <CheckCircle size={17} />
                  {actionId === request.id ? "Processing..." : "Approve"}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {!loading && totalPages > 1 && (
        <div className="flex items-center justify-between">
          <button
            onClick={() => setPage((current) => Math.max(0, current - 1))}
            disabled={page === 0}
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm disabled:opacity-40"
          >
            Previous
          </button>

          <span className="text-sm text-slate-500">
            Page {page + 1} of {totalPages}
          </span>

          <button
            onClick={() =>
              setPage((current) => Math.min(totalPages - 1, current + 1))
            }
            disabled={page >= totalPages - 1}
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}

