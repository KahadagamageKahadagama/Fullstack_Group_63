import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function NavBar() {
  const { user, logout } = useAuth();
  return (
    <nav className="navbar">
      <Link to="/" className="brand">Cinema Admin</Link>
      <div className="nav-links">
        {user && (
          <>
            <Link to="/movies">Movies</Link>
            <Link to="/branches">Branches</Link>
            <Link to="/users">Users</Link>
            <span>{user.name}</span>
            <button onClick={logout}>Log out</button>
          </>
        )}
      </div>
    </nav>
  );
}