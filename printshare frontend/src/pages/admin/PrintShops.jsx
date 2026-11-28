
import { useCallback, useEffect, useState } from "react";
import {
  Search,
  RefreshCw,
  Printer,
  CheckCircle,
  XCircle,
  Clock,
  ChevronLeft,
  ChevronRight,
  Mail,
  Calendar,
} from "lucide-react";
import { toast } from "react-toastify";
import api from "../../api/axios";

export default function PrintShops() {
  const [shops, setShops] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [statusFilter, setStatusFilter] = useState("PENDING_APPROVAL");

  const fetchShops = useCallback(async () => {
    try {
      setLoading(true);

      const response = await api.get("/admin/users", {
        params: {
          role: "PRINT_SHOP",
          status: statusFilter || undefined,
          page,
          size: 10,
        },
      });

      setShops(response.data.content || []);
      setTotalPages(response.data.totalPages || 0);
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
        "Unable to load print shops."
      );
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    fetchShops();
  }, [fetchShops]);

  const [pairing, setPairing] = useState(null);
  async function registerPrinter(shop) {
    const printer = window.prompt("Exact printer name listed by Print-Agent.ps1");
    if (!printer?.trim()) return;
    try {
      const response = await api.post("/admin/print-devices", { shopId: shop.id, printer: printer.trim() });
      setPairing(response.data);
    } catch (error) { toast.error(error.response?.data?.message || "Registration failed"); }
  }
  async function resolveJob() {
    const id=window.prompt("Job ID from the shop’s delivery history");
    if (!id?.trim()) return;
    const reason=window.prompt("Record the printer-queue check and the operator’s findings");
    if (!reason?.trim()) return;
    const decision=window.prompt("Enter REISSUE to request fresh owner approval, or CLOSE to record resolution.");
    if (!["REISSUE","CLOSE"].includes(decision)) return;
    try {
      await api.post(`/admin/device-jobs/${encodeURIComponent(id.trim())}/resolve`, {reissue:decision==="REISSUE",reason});
      toast.success(decision==="REISSUE"?"Replacement request sent for owner approval":"Delivery marked resolved");
    } catch(e) { toast.error(e.response?.data?.message || "Unable to resolve delivery"); }
  }
  async function revokeDevice() {
    const id=window.prompt("Registered device ID to revoke");
    if (!id?.trim() || !window.confirm("Revoke this device credential?")) return;
    try { await api.delete(`/admin/print-devices/${encodeURIComponent(id.trim())}`); toast.success("Device revoked"); }
    catch(e){toast.error(e.response?.data?.message || "Unable to revoke device");}
  }
  const updateStatus = async (shop, newStatus) => {
    const action = newStatus === "ACTIVE" ? "approve" : "reject";

    const confirmed = window.confirm(
      `Are you sure you want to ${action} ${shop.name}?`
    );

    if (!confirmed) return;

    try {
      setActionId(shop.id);

      await api.patch(`/admin/users/${shop.id}/status`, {
        status: newStatus,
      });

      toast.success(
        newStatus === "ACTIVE"
          ? "Print shop approved successfully!"
          : "Print shop rejected successfully!"
      );

      await fetchShops();
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
        `Failed to ${action} print shop.`
      );
    } finally {
      setActionId(null);
    }
  };

  const filteredShops = shops.filter((shop) => {
    const query = search.toLowerCase();

    return (
      shop.name?.toLowerCase().includes(query) ||
      shop.email?.toLowerCase().includes(query)
    );
  });

  const formatDate = (date) => {
    if (!date) return "N/A";

    return new Date(date).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  const getStatusStyle = (status) => {
    switch (status) {
      case "ACTIVE":
        return "bg-emerald-50 text-emerald-700";

      case "PENDING_APPROVAL":
        return "bg-amber-50 text-amber-700";

      case "DISABLED":
        return "bg-red-50 text-red-700";

      default:
        return "bg-slate-100 text-slate-600";
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex gap-4"><button onClick={resolveJob}>Resolve printer delivery</button><button onClick={revokeDevice}>Revoke device</button></div>
      {pairing && <section className="rounded border bg-white p-4"><h2>Workstation pairing secret</h2>
        <p>Enter this secret in the local print agent.</p><p>Device ID: {pairing.id}</p><code>{pairing.secret}</code>
        <button className="ml-4" onClick={() => setPairing(null)}>Dismiss</button></section>}

      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">

        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Print Shop Management
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Manage print shop registrations and account approvals.
          </p>
        </div>

        <button
          onClick={fetchShops}
          disabled={loading}
          className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw
            size={16}
            className={loading ? "animate-spin" : ""}
          />
          Refresh
        </button>

      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2">

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3">

            <div className="rounded-lg bg-amber-50 p-3 text-amber-600">
              <Clock size={22} />
            </div>

            <div>
              <p className="text-sm text-slate-500">
                {statusFilter === "PENDING_APPROVAL"
                  ? "Pending Approvals"
                  : "Filtered Print Shops"}
              </p>

              <h2 className="text-2xl font-bold text-slate-900">
                {loading ? "..." : shops.length}
              </h2>
            </div>

          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3">

            <div className="rounded-lg bg-blue-50 p-3 text-blue-600">
              <Printer size={22} />
            </div>

            <div>
              <p className="text-sm text-slate-500">
                Total Matching Records
              </p>

              <h2 className="text-2xl font-bold text-slate-900">
                {loading ? "..." : totalPages === 0 ? 0 : "See list"}
              </h2>
            </div>

          </div>
        </div>

      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row">

        <div className="relative flex-1">

          <Search
            size={18}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />

          <input
            type="text"
            placeholder="Search by shop name or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg border border-slate-200 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />

        </div>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(0);
          }}
          className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-blue-500"
        >
          <option value="PENDING_APPROVAL">Pending Approval</option>
          <option value="ACTIVE">Active</option>
          <option value="DISABLED">Disabled</option>
          <option value="">All Statuses</option>
        </select>

      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">

        <div className="overflow-x-auto">

          <table className="w-full text-left text-sm">

            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-6 py-4 font-semibold">Print Shop</th>
                <th className="px-6 py-4 font-semibold">Email</th>
                <th className="px-6 py-4 font-semibold">Registration Date</th>
                <th className="px-6 py-4 font-semibold">Status</th>
                <th className="px-6 py-4 text-center font-semibold">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">

              {loading ? (
                <tr>
                  <td colSpan="5" className="px-6 py-12 text-center text-slate-500">
                    Loading print shops...
                  </td>
                </tr>
              ) : filteredShops.length === 0 ? (
                <tr>
                  <td colSpan="5" className="px-6 py-12 text-center">
                    <Printer size={32} className="mx-auto mb-3 text-slate-300" />

                    <p className="font-medium text-slate-700">
                      No print shops found
                    </p>

                    <p className="mt-1 text-xs text-slate-400">
                      Try changing the status filter or search.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredShops.map((shop) => (
                  <tr key={shop.id} className="transition hover:bg-slate-50">

                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">

                        <div className="rounded-lg bg-blue-50 p-2 text-blue-600">
                          <Printer size={19} />
                        </div>

                        <div>
                          <p className="font-semibold text-slate-800">
                            {shop.name}
                          </p>

                          <p className="text-xs text-slate-400">
                            ID: {shop.id}
                          </p>
                        </div>

                      </div>
                    </td>

                    <td className="px-6 py-4 text-slate-600">
                      <div className="flex items-center gap-2">
                        <Mail size={15} className="text-slate-400" />
                        {shop.email}
                      </div>
                    </td>

                    <td className="px-6 py-4 text-slate-600">
                      <div className="flex items-center gap-2">
                        <Calendar size={15} className="text-slate-400" />
                        {formatDate(shop.createdAt)}
                      </div>
                    </td>

                    <td className="px-6 py-4">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${getStatusStyle(shop.status)}`}
                      >
                        {shop.status?.replaceAll("_", " ")}
                      </span>
                    </td>

                    <td className="px-6 py-4">

                      {shop.status === "PENDING_APPROVAL" ? (
                        <div className="flex justify-center gap-2">

                          <button
                            onClick={() => updateStatus(shop, "ACTIVE")}
                            disabled={actionId === shop.id}
                            title="Approve"
                            className="rounded-lg bg-emerald-50 p-2 text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                          >
                            <CheckCircle size={18} />
                          </button>

                          <button
                            onClick={() => updateStatus(shop, "DISABLED")}
                            disabled={actionId === shop.id}
                            title="Reject"
                            className="rounded-lg bg-red-50 p-2 text-red-700 hover:bg-red-100 disabled:opacity-50"
                          >
                            <XCircle size={18} />
                          </button>

                        </div>
                      ) : (
                        <p className="text-center text-xs text-slate-400">
                          {shop.status === "ACTIVE" ? <button onClick={() => registerPrinter(shop)}>Register printer</button> : "Disabled"}
                        </p>
                      )}

                    </td>

                  </tr>
                ))
              )}

            </tbody>

          </table>

        </div>

        {/* Pagination */}
        <div className="flex flex-col justify-between gap-3 border-t border-slate-100 px-6 py-4 sm:flex-row sm:items-center">

          <p className="text-xs text-slate-500">
            Page {page + 1} of {Math.max(totalPages, 1)}
          </p>

          <div className="flex items-center gap-2">

            <button
              onClick={() => setPage((prev) => Math.max(prev - 1, 0))}
              disabled={page === 0 || loading}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft size={18} />
            </button>

            <button
              onClick={() => setPage((prev) => prev + 1)}
              disabled={page + 1 >= totalPages || loading}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronRight size={18} />
            </button>

          </div>

        </div>

      </div>

    </div>
  );
}
