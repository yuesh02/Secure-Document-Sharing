
import { NavLink, useNavigate } from "react-router-dom";
import { ShieldCheck, LogOut, X } from "lucide-react";
import { navigation } from "../config/navigation";
import { useAuth } from "../context/AuthContext";

const roleNames = {
  USER: "Document Owner",
  PRINT_SHOP: "Print Shop",
  ADMIN: "Administrator",
};

export default function Sidebar({ mobileOpen, closeSidebar }) {
  const { role, logout } = useAuth();
  const navigate = useNavigate();

  const menuGroups = navigation[role] || [];

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <>
      {mobileOpen && (
        <div
          onClick={closeSidebar}
          className="fixed inset-0 z-40 bg-black/50 md:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col
        bg-slate-950 text-white transition-transform duration-300
        ${mobileOpen ? "translate-x-0" : "-translate-x-full"}
        md:translate-x-0`}
      >
        {/* Branding */}
        <div className="flex h-20 items-center justify-between border-b border-white/10 px-5">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-blue-600 p-2">
              <ShieldCheck size={25} />
            </div>

            <div>
              <h1 className="text-xl font-bold">SecurePrint</h1>
              <p className="text-xs text-slate-400">
                Secure Document Sharing
              </p>
            </div>
          </div>

          <button
            onClick={closeSidebar}
            className="text-slate-400 hover:text-white md:hidden"
            aria-label="Close sidebar"
          >
            <X size={22} />
          </button>
        </div>

        {/* Role */}
        <div className="mx-4 mt-5 rounded-xl border border-white/10 bg-white/5 p-3">
          <p className="text-xs text-slate-400">Logged in as</p>
          <p className="mt-1 text-sm font-semibold text-blue-300">
            {roleNames[role] || "User"}
          </p>
        </div>

        {/* Navigation */}
        <nav className="mt-5 flex-1 space-y-6 overflow-y-auto px-3 pb-4">
          {menuGroups.map((group) => (
            <div key={group.section}>
              <p className="mb-2 px-3 text-[11px] font-bold tracking-widest text-slate-500">
                {group.section}
              </p>

              <div className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;

                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      onClick={closeSidebar}
                      className={({ isActive }) =>
                        `flex items-center gap-3 rounded-lg px-3 py-3 text-sm transition-all ${
                          isActive
                            ? "bg-blue-600 font-semibold text-white shadow-lg shadow-blue-950/40"
                            : "text-slate-400 hover:bg-white/10 hover:text-white"
                        }`
                      }
                    >
                      <Icon size={19} strokeWidth={1.8} />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Logout */}
        <div className="border-t border-white/10 p-4">
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm text-red-400 transition hover:bg-red-500/10 hover:text-red-300"
          >
            <LogOut size={19} />
            Logout
          </button>
        </div>
      </aside>
    </>
  );
}
