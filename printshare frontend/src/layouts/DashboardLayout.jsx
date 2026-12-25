import { useState } from "react";
import { NavLink, Outlet, useLocation, Link } from "react-router-dom";
import { Settings, Menu } from "lucide-react";
import { Brand, Modal } from "../components/UI";
import { useAuth } from "../context/useAuth";
const links = {
  user: { dashboard: "Overview", documents: "My documents", approvals: "Approvals", audit: "Activity" },
  shop: {
    dashboard: "Overview",
    "scan-token": "Scan or enter code",
    requests: "Requests",
    "approved-jobs": "Print jobs",
  },
  admin: {
    dashboard: "Overview",
    "print-shops": "Print shops",
    users: "Users",
    documents: "Documents",
    "audit-logs": "Audit log",
  },
};
export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const base = pathname.split("/")[1];
  const [open, show] = useState(false);
  const close = () => show(false);
  const nav = Object.entries(links[base]).map(([path, text]) => (
    <NavLink className="navlink" key={path} to={"/" + base + "/" + path} onClick={close}>
      {text}
    </NavLink>
  ));
  return (
    <>
      <a className="sr-only focus:not-sr-only" href="#content">
        Skip to content
      </a>
      <header className="bg-white border-b border-slate-200">
        <div className="flex items-center max-w-[1192px] mx-auto px-5 h-[72px] gap-10">
          <Brand />
          <nav className="hidden lg:flex gap-7 h-full">{nav}</nav>
          <div className="ml-auto actions">
            <Link
              aria-label="Account settings"
              to={"/" + base + "/settings"}
              className="hidden sm:block p-2 text-slate-600"
            >
              <Settings size={20} />
            </Link>
            <button
              className="rounded-full bg-teal-50 text-teal-800 size-10 p-0 border-0"
              aria-label="Account menu"
              onClick={() => show(true)}
            >
              {user.email?.slice(0, 2).toUpperCase()}
            </button>
            <button className="quiet lg:hidden" aria-label="Navigation" onClick={() => show(true)}>
              <Menu size={21} />
            </button>
          </div>
        </div>
      </header>
      {open && (
        <Modal
          close={close}
          title={{ user: "Personal account", shop: "Print shop", admin: "Administrator" }[base]}
        >
          <nav className="stack">
            <p className="muted">{user.email}</p>
            {nav}
            <Link onClick={close} to={"/" + base + "/settings"}>
              Settings
            </Link>
            <button onClick={logout}>Sign out</button>
          </nav>
        </Modal>
      )}
      <main className="frame" id="content" tabIndex={-1}>
        <div className="pt-8 md:pt-11 pb-16">
          <Outlet />
        </div>
      </main>
    </>
  );
}
