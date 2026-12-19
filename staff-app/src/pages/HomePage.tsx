import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function HomePage() {
  const { user } = useAuth();
  if (user?.role === "branch_manager") return <Navigate to="/screenings" replace />;
  return <Navigate to="/ticketing" replace />;
}