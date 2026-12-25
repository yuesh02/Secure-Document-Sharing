import { Navigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";

export default function ProtectedRoute({ allowedRoles, children }) {
  const { isAuthenticated, role } = useAuth();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (!allowedRoles.includes(role)) {
    const dashboardRoutes = {
      USER: "/user/dashboard",
      PRINT_SHOP: "/shop/dashboard",
      ADMIN: "/admin/dashboard",
    };

    return <Navigate to={dashboardRoutes[role] || "/login"} replace />;
  }

  return children;
}
