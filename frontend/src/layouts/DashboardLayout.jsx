import { printerLabel } from "../printerLabel";
import { useData } from "../api/useData";
import { useState, useEffect } from "react";
import { NavLink, Outlet, useLocation, Link } from "react-router-dom";
import { Settings, Menu, ChevronDown, LayoutGrid, Files, History, Users, Store, ClipboardCheck, ScanLine, Printer } from "lucide-react";
import { Brand, Modal, LegalLinks } from "../components/SharedControls";
import { useAuth } from "../context/useAuth";
const icons = {
  history: Printer, dashboard: LayoutGrid, documents: Files, approvals: ClipboardCheck, audit: History,
  "scan-token": ScanLine, requests: ClipboardCheck, "approved-jobs": Printer,
  "print-shops": Store, users: Users, "audit-logs": History,
};
const links = {
  user: { dashboard: "Overview", documents: "My documents", approvals: "Approvals", history: "Print history", audit: "Activity" },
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
function ApprovalNotice({ email }) {
  const { pathname } = useLocation();
  const [, refresh] = useState(0);
  useEffect(() => {
    const update = () => refresh(n=>n+1);
    window.addEventListener("approval-preferences",update);
    window.addEventListener("storage",update);
    return () => {
      window.removeEventListener("approval-preferences",update);
      window.removeEventListener("storage",update);
    };
  }, []);
  const enabled = localStorage.getItem("approvalAlerts:"+email) !== "off";
  const q = useData(enabled && pathname !== "/user/approvals" ? "/owners/me/pending-requests?size=1" : null, 4000);
  const job = q.data?.content[0];
  const details = enabled && localStorage.getItem("alertDetails:"+email) === "on";
  const doc = useData(details && job ? "/documents/"+job.documentId : null);
  const directory = useData(details && job ? "/print-directory" : null);
  if (!enabled || !job) return null;
  return <div role="status" className="note between mb-5">
    <div><strong>{q.data.totalElements} awaiting approval</strong>
      {details && <p>{directory.data?.find(d=>d.id===job.device)?.shop || printerLabel(job.printer)} · {doc.data?.filename} · {job.copies} {job.copies===1?"copy":"copies"}</p>}
    </div>
    <Link className="btn" to="/user/approvals">Review requests</Link>
  </div>;
}

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const base = pathname.split("/")[1];
  const [open, show] = useState(false);
  const close = () => show(false);
  const nav = Object.entries(links[base]).map(([path, text]) => {
    const Icon = icons[path];
    return (
    <NavLink className="navlink" key={path} to={"/" + base + "/" + path} onClick={close}>
      <Icon size={17} aria-hidden />{text}
    </NavLink>
    );
  });
  return (
    <>
      <a className="sr-only focus:not-sr-only" href="#content">
        Skip to content
      </a>
      <header className="bg-white border-b border-slate-200">
        <div className="flex items-center max-w-[1300px] mx-auto px-5 h-[72px] gap-6">
          <Brand />
          <nav className="hidden lg:flex gap-5 h-full">{nav}</nav>
          <div className="ml-auto actions">
            <Link
              aria-label="Account settings"
              to={"/" + base + "/settings"}
              className="hidden sm:block p-2 text-slate-600"
            >
              <Settings size={20} />
            </Link>
            <button
              className="account"
              aria-label="Account menu"
              onClick={() => show(true)}
            >
              <span>{user.email?.slice(0, 2).toUpperCase()}</span>
              <span className="hidden xl:block">{ { user: "Personal", shop: "Print shop", admin: "Admin" }[base] }</span>
              <ChevronDown size={16} className="hidden lg:block" />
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
          {base === "user" && <ApprovalNotice key={pathname} email={user.email} />}
          <Outlet />
        </div>
      </main>
      <LegalLinks />
    </>
  );
}
