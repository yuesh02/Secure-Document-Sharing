
import {
  Routes,
  Route,
  Navigate,
} from "react-router-dom";

import { useAuth } from "./context/AuthContext";

import ProtectedRoute from "./components/ProtectedRoute";
import DashboardHome from "./components/DashboardHome";
import { SubmitEdit, DocumentRecords, AccountSettings } from "./pages/ProjectPages";


import AccountRecovery from "./pages/auth/AccountRecovery";
import Login from "./pages/auth/Login";
import Register from "./pages/auth/Register";

import UserDashboard from "./pages/user/UserDashboard";
import MyDocuments from "./pages/user/MyDocuments";
import AuditHistory from "./pages/user/AuditHistory";

import ShopDashboard from "./pages/shop/ShopDashboard";

// Admin pages
import PrintShops from "./pages/admin/PrintShops";
import AdminDashboard from "./pages/admin/AdminDashboard";
import UserManagement from "./pages/admin/Users";

// Layouts
import UserLayout from "./layouts/UserLayout";
import ShopLayout from "./layouts/ShopLayout";
import AdminLayout from "./layouts/AdminLayout";
import ScanToken from "./pages/shop/ScanToken";
import ShopRequests from "./pages/shop/ShopRequests";
import ShopApprovedJobs from "./pages/shop/ShopApprovedJobs";
import PendingApprovals from "./pages/user/PendingApprovals";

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
    <Routes>

      {/* PUBLIC AUTHENTICATION ROUTES */}
      <Route path="/account/reset" element={<AccountRecovery key="reset" purpose="reset"/>}/>
      <Route path="/account/verify" element={<AccountRecovery key="verify" purpose="verify"/>}/>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      {/* ================= USER PORTAL ================= */}
      <Route
        path="/user"
        element={
          <ProtectedRoute allowedRoles={["USER"]}>
            <UserLayout />
          </ProtectedRoute>
        }
      >
        <Route
          index
          element={<Navigate to="dashboard" replace />}
        />

        <Route
          path="dashboard"
          element={<UserDashboard />}
        />

        <Route
          path="documents"
          element={<MyDocuments />}
        />

        <Route
          path="upload"
          element={<Navigate to="/user/documents" replace />}
        />

        <Route
          path="policies"
          element={<Navigate to="/user/documents" replace />}
        />

        <Route
          path="qr-access"
          element={<Navigate to="/user/documents" replace />}
        />

        <Route path="approvals" element={<PendingApprovals />} />

        <Route
          path="versions"
          element={<DocumentRecords key="owner" />}
        />

        {/* REAL USER AUDIT HISTORY */}
        <Route
          path="audit"
          element={<AuditHistory />}
        />

        <Route
          path="settings"
          element={<AccountSettings />}
        />
      </Route>

      {/* ================= PRINT SHOP PORTAL ================= */}
      <Route
        path="/shop"
        element={
          <ProtectedRoute allowedRoles={["PRINT_SHOP"]}>
            <ShopLayout />
          </ProtectedRoute>
        }
      >
        <Route
          index
          element={<Navigate to="dashboard" replace />}
        />

        <Route
          path="dashboard"
          element={<ShopDashboard />}
        />
        <Route
          path="scan-token"
          element={<ScanToken />}
        />

        <Route
          path="requests"
          element={<ShopRequests />}
        />

        <Route
  path="approved-jobs"
  element={<ShopApprovedJobs />}
/>

        <Route
          path="submit-edit"
          element={<SubmitEdit />}
        />

        <Route
          path="history"
          element={<ShopRequests />}
        />

        <Route
          path="settings"
          element={<AccountSettings />}
        />
      </Route>

      {/* ================= ADMIN PORTAL ================= */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute allowedRoles={["ADMIN"]}>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route
          index
          element={<Navigate to="dashboard" replace />}
        />

        <Route
          path="dashboard"
          element={<AdminDashboard />}
        />

        <Route
          path="users"
          element={<UserManagement />}
        />

        <Route
          path="print-shops"
          element={<PrintShops />}
        />

        <Route
          path="documents"
          element={<DocumentRecords key="admin" admin />}
        />

        <Route
          path="audit-logs"
          element={<AuditHistory endpoint="/admin/audit" />}
        />

        <Route
          path="settings"
          element={<AccountSettings />}
        />
      </Route>

      {/* DEFAULT ROUTES */}
      <Route path="/" element={<HomeRedirect />} />
      <Route path="*" element={<HomeRedirect />} />

    </Routes>
  );
}

export default App;
