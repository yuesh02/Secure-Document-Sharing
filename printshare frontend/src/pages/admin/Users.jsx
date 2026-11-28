import {
  Users as UsersIcon,
  Search,
  RefreshCw,
  UserRound,
  Printer,
  ShieldCheck,
  CheckCircle,
  Ban,
  ChevronLeft,
  ChevronRight,
  Mail,
  Calendar,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { useAuth } from "../../context/AuthContext";
import api from "../../api/axios";

export default function Users() {
  const { role } = useAuth();

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState(null);

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);

  const fetchUsers = useCallback(async () => {
    try {
      setLoading(true);

      const response = await api.get("/admin/users", {
        params: {
          role: roleFilter || undefined,
          status: statusFilter || undefined,
          page,
          size: 10,
        },
      });

      setUsers(response.data.content || []);
      setTotalPages(response.data.totalPages || 0);
      setTotalElements(response.data.totalElements || 0);
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
        "Unable to load users."
      );
    } finally {
      setLoading(false);
    }
  }, [roleFilter, statusFilter, page]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const updateStatus = async (user, newStatus) => {
    const action =
      newStatus === "ACTIVE" ? "activate" : "disable";

    const confirmed = window.confirm(
      `Are you sure you want to ${action} ${user.name}'s account?`
    );

    if (!confirmed) return;

    try {
      setActionId(user.id);

      await api.patch(`/admin/users/${user.id}/status`, {
        status: newStatus,
      });

      toast.success(
        newStatus === "ACTIVE"
          ? "User account activated successfully."
          : "User account disabled successfully."
      );

      await fetchUsers();
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
        `Unable to ${action} this account.`
      );
    } finally {
      setActionId(null);
    }
  };

  const filteredUsers = users.filter((user) => {
    const query = search.toLowerCase();

    return (
      user.name?.toLowerCase().includes(query) ||
      user.email?.toLowerCase().includes(query)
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

  const getRoleStyle = (userRole) => {
    switch (userRole) {
      case "USER":
        return "bg-blue-50 text-blue-700";
      case "PRINT_SHOP":
        return "bg-emerald-50 text-emerald-700";
      case "ADMIN":
        return "bg-violet-50 text-violet-700";
      default:
        return "bg-slate-100 text-slate-600";
    }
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

  const getRoleIcon = (userRole) => {
    switch (userRole) {
      case "PRINT_SHOP":
        return Printer;
      case "ADMIN":
        return ShieldCheck;
      default:
        return UserRound;
    }
  };

  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">

        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            User Management
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            View and manage all SecurePrint accounts.
          </p>
        </div>

        <button
          onClick={fetchUsers}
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

      {/* Total Users Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">

          <div className="rounded-lg bg-blue-50 p-3 text-blue-600">
            <UsersIcon size={24} />
          </div>

          <div>
            <p className="text-sm text-slate-500">
              Total Matching Accounts
            </p>

            <h2 className="text-2xl font-bold text-slate-900">
              {loading ? "..." : totalElements.toLocaleString("en-IN")}
            </h2>
          </div>

        </div>
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 lg:flex-row">

        <div className="relative flex-1">

          <Search
            size={18}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />

          <input
            type="text"
            placeholder="Search by name or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg border border-slate-200 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />

        </div>

        <select
          value={roleFilter}
          onChange={(e) => {
            setRoleFilter(e.target.value);
            setPage(0);
          }}
          className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-blue-500"
        >
          <option value="">All Roles</option>
          <option value="USER">Document Owner</option>
          <option value="PRINT_SHOP">Print Shop</option>
          <option value="ADMIN">Administrator</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(0);
          }}
          className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-blue-500"
        >
          <option value="">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="PENDING_APPROVAL">Pending Approval</option>
          <option value="DISABLED">Disabled</option>
        </select>

      </div>

      {/* Users Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">

        <div className="overflow-x-auto">

          <table className="w-full text-left text-sm">

            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-6 py-4 font-semibold">User</th>
                <th className="px-6 py-4 font-semibold">Email</th>
                <th className="px-6 py-4 font-semibold">Role</th>
                <th className="px-6 py-4 font-semibold">Status</th>
                <th className="px-6 py-4 font-semibold">Joined Date</th>
                <th className="px-6 py-4 text-center font-semibold">Action</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">

              {loading ? (
                <tr>
                  <td colSpan="6" className="px-6 py-12 text-center text-slate-500">
                    Loading users...
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan="6" className="px-6 py-12 text-center">

                    <UsersIcon
                      size={32}
                      className="mx-auto mb-3 text-slate-300"
                    />

                    <p className="font-medium text-slate-700">
                      No users found
                    </p>

                    <p className="mt-1 text-xs text-slate-400">
                      Try changing your search or filters.
                    </p>

                  </td>
                </tr>
              ) : (
                filteredUsers.map((user) => {
                  const RoleIcon = getRoleIcon(user.role);

                  return (
                    <tr
                      key={user.id}
                      className="transition hover:bg-slate-50"
                    >

                      {/* User */}
                      <td className="px-6 py-4">

                        <div className="flex items-center gap-3">

                          <div className="rounded-lg bg-slate-100 p-2 text-slate-600">
                            <RoleIcon size={19} />
                          </div>

                          <div>
                            <p className="font-semibold text-slate-800">
                              {user.name}
                            </p>

                            <p className="text-xs text-slate-400">
                              ID: {user.id}
                            </p>
                          </div>

                        </div>

                      </td>

                      {/* Email */}
                      <td className="px-6 py-4 text-slate-600">
                        <div className="flex items-center gap-2">
                          <Mail size={15} className="text-slate-400" />
                          {user.email}
                        </div>
                      </td>

                      {/* Role */}
                      <td className="px-6 py-4">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${getRoleStyle(user.role)}`}
                        >
                          {user.role?.replaceAll("_", " ")}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="px-6 py-4">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${getStatusStyle(user.status)}`}
                        >
                          {user.status?.replaceAll("_", " ")}
                        </span>
                      </td>

                      {/* Created Date */}
                      <td className="px-6 py-4 text-slate-600">
                        <div className="flex items-center gap-2">
                          <Calendar size={15} className="text-slate-400" />
                          {formatDate(user.createdAt)}
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="px-6 py-4">

                        {user.role === "ADMIN" ? (
                          <p className="text-center text-xs text-slate-400">
                            Protected account
                          </p>
                        ) : user.status === "ACTIVE" ? (
                          <div className="flex justify-center">

                            <button
                              onClick={() => updateStatus(user, "DISABLED")}
                              disabled={
                                actionId === user.id ||
                                (user.id === undefined)
                              }
                              title="Disable account"
                              className="flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                            >
                              <Ban size={15} />
                              Disable
                            </button>

                          </div>
                        ) : (
                          <div className="flex justify-center">

                            <button
                              onClick={() => updateStatus(user, "ACTIVE")}
                              disabled={actionId === user.id}
                              title="Activate account"
                              className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                            >
                              <CheckCircle size={15} />
                              Activate
                            </button>

                          </div>
                        )}

                      </td>

                    </tr>
                  );
                })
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
