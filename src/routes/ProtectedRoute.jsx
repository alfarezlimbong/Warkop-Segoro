import { Navigate } from "react-router-dom";
import { getToken, getRole } from "../services/auth";

export default function ProtectedRoute({ roles, children }) {
  const token = getToken();
  const role = getRole();

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  if (roles && !roles.includes(role)) {
    return <Navigate to={role === "kasir" ? "/pos" : "/dashboard"} replace />;
  }

  return children;
}