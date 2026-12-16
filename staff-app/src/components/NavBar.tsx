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
            <Link to="/">Ticketing</Link>
            <span>{user.name} ({user.role})</span>
            <button onClick={logout}>Log out</button>
          </>
        )}
      </div>
    </nav>
  );
}