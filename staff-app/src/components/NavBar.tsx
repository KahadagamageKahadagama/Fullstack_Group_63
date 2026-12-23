import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function NavBar() {
  const { user, logout } = useAuth();
  return (
    <nav className="navbar">
      <Link to="/" className="brand">Cinema Staff</Link>
      <div className="nav-links">
        {user && (
          <>
            {(user.role === "ticketing" || user.role === "admin") && <Link to="/ticketing">Ticketing</Link>}
            {(user.role === "ticketing" || user.role === "admin") && <Link to="/box-office">Box Office</Link>}
            {(user.role === "branch_manager" || user.role === "admin") && <Link to="/dashboard">Dashboard</Link>}
            {(user.role === "branch_manager" || user.role === "admin") && <Link to="/screenings">Screenings</Link>}
            {(user.role === "branch_manager" || user.role === "admin") && <Link to="/auditoriums">Auditoriums</Link>}
            {(user.role === "branch_manager" || user.role === "admin") && <Link to="/staff">Staff</Link>}
            {(user.role === "branch_manager" || user.role === "admin") && <Link to="/branch">Branch</Link>}
            <span>{user.name} ({user.role})</span>
            <button onClick={logout}>Log out</button>
          </>
        )}
      </div>
    </nav>
  );
}