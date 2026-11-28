
import { useState } from "react";
import {
  ChevronDown,
  Menu,
  UserCircle,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function Topbar({ title, onMenuClick }) {
  const { user, role } = useAuth();
  const [profileOpen, setProfileOpen] = useState(false);

  const roleNames = {
    USER: "Document Owner",
    PRINT_SHOP: "Print Shop",
    ADMIN: "Administrator",
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">

      {/* Left section */}
      <div className="flex items-center gap-3">
        <button
          onClick={onMenuClick}
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden"
          aria-label="Open navigation"
        >
          <Menu size={22} />
        </button>

        <div>
          <h1 className="text-lg font-bold capitalize text-slate-800">
            {title}
          </h1>
          <p className="hidden text-xs text-slate-400 sm:block">
            SecurePrint / {roleNames[role] || "Dashboard"}
          </p>
        </div>
      </div>

      {/* Right section */}
      <div className="flex items-center gap-3">

        <div className="relative">
          <button
            onClick={() => setProfileOpen(!profileOpen)}
            className="flex items-center gap-2 rounded-lg p-2 hover:bg-slate-100"
          >
            <UserCircle size={29} className="text-blue-600" />

            <div className="hidden text-left sm:block">
              <p className="max-w-32 truncate text-sm font-semibold text-slate-800">
                {user?.email || roleNames[role]}
              </p>
              <p className="text-xs text-slate-400">
                {roleNames[role]}
              </p>
            </div>

            <ChevronDown size={16} className="text-slate-400" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 top-12 z-50 w-52 rounded-xl border border-slate-200 bg-white p-3 shadow-xl">
              <p className="truncate text-sm font-semibold text-slate-800">
                {user?.email || roleNames[role]}
              </p>

              <p className="mt-1 truncate text-xs text-slate-500">
                {user?.email}
              </p>

              <div className="my-3 border-t border-slate-100" />

              <button
                onClick={() => setProfileOpen(false)}
                className="w-full rounded-lg px-3 py-2 text-left text-sm text-slate-600 hover:bg-slate-100"
              >
                Close menu
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
