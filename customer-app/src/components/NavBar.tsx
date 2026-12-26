import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function NavBar() {
  const { user, logout } = useAuth();
  return (
    <nav className="navbar">
      <Link to="/" className="brand">Cinema</Link>
      <div className="nav-links">
        {user ? (
          <>
            <Link to="/my-bookings">My Tickets</Link>
            <Link to="/account">Account</Link>
            <span>Hi, {user.name}</span>
            <button onClick={logout}>Log out</button>
          </>
        ) : (
          <Link to="/login">Log in</Link>
        )}
      </div>
    </nav>
  );
}