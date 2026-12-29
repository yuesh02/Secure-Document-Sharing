import { lazy, Suspense } from "react";
import DashboardLayout from "./layouts/DashboardLayout";
import { ToastContainer } from "react-toastify";

import { Routes, Route, Navigate } from "react-router-dom";

import { useAuth } from "./context/useAuth";

import ProtectedRoute from "./components/ProtectedRoute";
const DocumentRecords = lazy(() =>
  import("./pages/AccountAndDocumentPages").then((m) => ({ default: m.DocumentRecords })),
);
const AccountSettings = lazy(() =>
  import("./pages/AccountAndDocumentPages").then((m) => ({ default: m.AccountSettings })),
);

const AccountRecovery = lazy(() => import("./pages/auth/AccountRecovery"));
const Legal = lazy(() => import("./pages/Legal"));
const Login = lazy(() => import("./pages/auth/Login"));
const Register = lazy(() => import("./pages/auth/Register"));

const PrintHistory = lazy(() => import("./pages/user/PrintHistory"));
const UserDashboard = lazy(() => import("./pages/user/UserDashboard"));
const MyDocuments = lazy(() => import("./pages/user/MyDocuments"));
const AuditHistory = lazy(() => import("./pages/user/AuditHistory"));

const ShopDashboard = lazy(() => import("./pages/shop/ShopDashboard"));

// Admin pages
const PrintShops = lazy(() => import("./pages/admin/PrintShops"));
const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard"));
const UserManagement = lazy(() => import("./pages/admin/Users"));

// Layouts

const ScanToken = lazy(() => import("./pages/shop/ScanToken"));
const ShopRequests = lazy(() => import("./pages/shop/ShopRequests"));
const ShopApprovedJobs = lazy(() => import("./pages/shop/ShopApprovedJobs"));
const PendingApprovals = lazy(() => import("./pages/user/PendingApprovals"));

// Redirect users based on login status and role
function HomeRedirect() {
  const { isAuthenticated, role } = useAuth();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  const routes = {
    USER: "/user/dashboard",
    PRINT_SHOP: "/shop/dashboard",
    ADMIN: "/admin/dashboard",
  };

  return <Navigate to={routes[role] || "/login"} replace />;
}

function App() {
  return (
    <>
      <ToastContainer position="bottom-right" theme="light" />
      <Suspense
        fallback={
          <div role="status" className="empty">
            Loading…
          </div>
        }
      >
        <Routes>
          <Route path="/privacy" element={<Legal privacy />} />
          <Route path="/terms" element={<Legal />} />
          {/* PUBLIC AUTHENTICATION ROUTES */}
          <Route path="/account/reset" element={<AccountRecovery key="reset" purpose="reset" />} />
          <Route path="/account/verify" element={<AccountRecovery key="verify" purpose="verify" />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          {/* ================= USER PORTAL ================= */}
          <Route
            path="/user"
            element={
              <ProtectedRoute allowedRoles={["USER"]}>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="dashboard" replace />} />

            <Route path="dashboard" element={<UserDashboard />} />

            <Route path="documents" element={<MyDocuments />} />

            <Route path="history" element={<PrintHistory />} />
            <Route path="approvals" element={<PendingApprovals />} />

            {/* REAL USER AUDIT HISTORY */}
            <Route path="audit" element={<AuditHistory />} />

            <Route path="settings" element={<AccountSettings />} />
          </Route>

          {/* ================= PRINT SHOP PORTAL ================= */}
          <Route
            path="/shop"
            element={
              <ProtectedRoute allowedRoles={["PRINT_SHOP"]}>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="dashboard" replace />} />

            <Route path="dashboard" element={<ShopDashboard />} />
            <Route path="scan-token" element={<ScanToken />} />

            <Route path="requests" element={<ShopRequests />} />

            <Route path="approved-jobs" element={<ShopApprovedJobs />} />

            <Route path="settings" element={<AccountSettings />} />
          </Route>

          {/* ================= ADMIN PORTAL ================= */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={["ADMIN"]}>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="dashboard" replace />} />

            <Route path="dashboard" element={<AdminDashboard />} />

            <Route path="users" element={<UserManagement />} />

            <Route path="print-shops" element={<PrintShops />} />

            <Route path="documents" element={<DocumentRecords key="admin" admin />} />

            <Route path="audit-logs" element={<AuditHistory endpoint="/admin/audit" />} />

            <Route path="settings" element={<AccountSettings />} />
          </Route>

          {/* DEFAULT ROUTES */}
          <Route path="/" element={<HomeRedirect />} />
          <Route path="*" element={<HomeRedirect />} />
        </Routes>
      </Suspense>
    </>
  );
}

export default App;
