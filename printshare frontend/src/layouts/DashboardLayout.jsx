
import { useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import Topbar from "../components/Topbar";

export default function DashboardLayout({ role }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  const currentPage = location.pathname
    .split("/")
    .filter(Boolean)
    .pop()
    ?.replaceAll("-", " ");

  return (
    <div className="min-h-screen bg-slate-50">

      <Sidebar
        role={role}
        mobileOpen={mobileOpen}
        closeSidebar={() => setMobileOpen(false)}
      />

      <div className="min-h-screen md:pl-64">

        <Topbar
          title={currentPage || "Dashboard"}
          onMenuClick={() => setMobileOpen(true)}
        />

        <main className="p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>

      </div>
    </div>
  );
}
