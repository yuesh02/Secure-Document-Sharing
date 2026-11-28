
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Files,
  Clock,
  Printer,
  ShieldCheck,
  PlusCircle,
  ClipboardCheck,
  ArrowUpRight,
  FileText,
  History,
  CalendarClock,
  Activity,
  RefreshCw,
} from "lucide-react";

import { toast } from "react-toastify";
import api from "../../api/axios";

const colorStyles = {
  blue: "bg-blue-100 text-blue-600",
  green: "bg-green-100 text-green-600",
  amber: "bg-amber-100 text-amber-600",
  purple: "bg-purple-100 text-purple-600",
};

function formatDate(date) {
  if (!date) return "N/A";

  return new Date(date).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatFileSize(bytes) {
  if (bytes === undefined || bytes === null) return "N/A";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function UserDashboard() {
  const navigate = useNavigate();

  const [documents, setDocuments] = useState([]);
  const [totalDocuments, setTotalDocuments] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/documents", {
        params: {
          page: 0,
          size: 5,
        },
      });

      const data = response.data;

      setDocuments(data.content || []);
      setTotalDocuments(data.totalElements || 0);
    } catch (err) {
      console.error("Dashboard document loading failed:", err);

      const message =
        err.response?.data?.message ||
        "Unable to load your documents.";

      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const stats = [
    {
      title: "Total Documents",
      value: loading ? "..." : totalDocuments.toString(),
      description: "Documents uploaded",
      icon: Files,
      color: "blue",
    },
    {
      title: "Active Policies",
      value: "—",
      description: "Policy data not connected",
      icon: ShieldCheck,
      color: "green",
    },
    {
      title: "Pending Approvals",
      value: "—",
      description: "Approval data not connected",
      icon: Clock,
      color: "amber",
    },
    {
      title: "Copies Used",
      value: "—",
      description: "Print statistics not connected",
      icon: Printer,
      color: "purple",
    },
  ];

  return (
    <div className="space-y-8">

      {/* Welcome Section */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            Welcome back!
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Monitor your documents, access policies and print activities.
          </p>
        </div>

        <button
          onClick={() => navigate("/user/documents")}
          className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700"
        >
          <PlusCircle size={19} />
          Create Secure Document
        </button>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div
              key={stat.title}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <div className={`rounded-lg p-3 ${colorStyles[stat.color]}`}>
                  <Icon size={22} />
                </div>
              </div>

              <h2 className="mt-4 text-sm font-medium text-slate-500">
                {stat.title}
              </h2>

              <p className="mt-1 text-2xl font-bold text-slate-800">
                {stat.value}
              </p>

              <p className="mt-1 text-xs text-slate-400">
                {stat.description}
              </p>
            </div>
          );
        })}
      </div>

      {/* Quick Actions */}
      <div>
        <h2 className="mb-4 text-lg font-semibold text-slate-800">
          Quick Actions
        </h2>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">

          <button
            onClick={() => navigate("/user/documents")}
            className="flex items-center justify-between rounded-xl bg-blue-600 p-5 text-left text-white shadow-sm transition hover:bg-blue-700"
          >
            <div>
              <PlusCircle size={25} />
              <h3 className="mt-3 font-semibold">
                Create Secure Document
              </h3>
              <p className="mt-1 text-xs text-blue-100">
                Upload and configure temporary access
              </p>
            </div>
            <ArrowUpRight size={20} />
          </button>

          <button
            onClick={() => navigate("/user/approvals")}
            className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-5 text-left transition hover:border-blue-300 hover:shadow-sm"
          >
            <div>
              <ClipboardCheck size={25} className="text-blue-600" />
              <h3 className="mt-3 font-semibold text-slate-800">
                Review Approvals
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Approve or reject access requests
              </p>
            </div>
            <ArrowUpRight size={20} className="text-slate-400" />
          </button>

          <button
            onClick={() => navigate("/user/audit")}
            className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-5 text-left transition hover:border-blue-300 hover:shadow-sm"
          >
            <div>
              <History size={25} className="text-blue-600" />
              <h3 className="mt-3 font-semibold text-slate-800">
                Security Activity
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Review document access history
              </p>
            </div>
            <ArrowUpRight size={20} className="text-slate-400" />
          </button>

        </div>
      </div>

      {/* Recent Documents */}
      {/* <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">

        <div className="flex items-center justify-between border-b border-slate-100 p-5">
          <div>
            <h2 className="font-semibold text-slate-800">
              Recent Documents
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Your recently uploaded documents
            </p>
          </div>

          <button
            onClick={() => navigate("/user/documents")}
            className="text-sm font-medium text-blue-600 hover:text-blue-700"
          >
            View all
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left">

            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-4">Document</th>
                <th className="px-5 py-4">Upload Date</th>
                <th className="px-5 py-4">File Size</th>
                <th className="px-5 py-4">Status</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">

              {loading ? (
                <tr>
                  <td colSpan="4" className="px-5 py-10 text-center text-slate-500">
                    Loading your documents...
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan="4" className="px-5 py-10 text-center text-red-500">
                    Unable to load documents. Try refreshing.
                  </td>
                </tr>
              ) : documents.length === 0 ? (
                <tr>
                  <td colSpan="4" className="px-5 py-10 text-center">
                    <FileText size={32} className="mx-auto mb-3 text-slate-300" />
                    <p className="font-medium text-slate-700">
                      No documents uploaded yet
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Upload your first secure document to get started.
                    </p>
                  </td>
                </tr>
              ) : (
                documents.map((doc) => (
                  <tr key={doc.id} className="transition hover:bg-slate-50">

                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="rounded-lg bg-blue-50 p-2 text-blue-600">
                          <FileText size={21} />
                        </div>

                        <span className="text-sm font-medium text-slate-800">
                          {doc.filename}
                        </span>
                      </div>
                    </td>

                    <td className="px-5 py-4 text-sm text-slate-500">
                      {formatDate(doc.uploadedAt)}
                    </td>

                    <td className="px-5 py-4 text-sm text-slate-500">
                      {formatFileSize(doc.sizeBytes)}
                    </td>

                    <td className="px-5 py-4">
                      <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-medium text-blue-700">
                        Uploaded
                      </span>
                    </td>

                  </tr>
                ))
              )}

            </tbody>
          </table>
        </div>
      </div> */}

      {/* Information Panels */}
      {/* <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-slate-800">
                Recent Activity
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Document activity information
              </p>
            </div>
            <Activity size={21} className="text-slate-400" />
          </div>

          <p className="text-sm text-slate-500">
            Activity history will appear here once the audit API is connected.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-slate-800">
                Security Overview
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Temporary document access
              </p>
            </div>
            <ShieldCheck size={22} className="text-green-600" />
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <ShieldCheck size={19} className="text-green-600" />
                <span className="text-sm text-slate-600">
                  Active access policies
                </span>
              </div>
              <span className="text-sm text-slate-400">Not connected</span>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Clock size={19} className="text-amber-500" />
                <span className="text-sm text-slate-600">
                  Pending approvals
                </span>
              </div>
              <span className="text-sm text-slate-400">Not connected</span>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <CalendarClock size={19} className="text-blue-600" />
                <span className="text-sm text-slate-600">
                  Expiry information
                </span>
              </div>
              <span className="text-sm text-slate-400">Not connected</span>
            </div>
          </div>

          <button
            onClick={() => navigate("/user/documents")}
            className="mt-6 w-full rounded-lg border border-blue-200 py-3 text-sm font-semibold text-blue-600 transition hover:bg-blue-50"
          >
            Manage Secure Documents
          </button>
        </div>

      </div> */}

      {/* Refresh */}
      {/* <div className="flex justify-end">
        <button
          onClick={fetchDashboardData}
          disabled={loading}
          className="flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-blue-600 disabled:opacity-50"
        >
          <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
          Refresh Dashboard
        </button>
      </div> */}

    </div>
  );
}

export default UserDashboard;
