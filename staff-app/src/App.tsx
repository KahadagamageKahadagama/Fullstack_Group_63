import { Outlet } from "react-router-dom";
import Sidebar from "./components/Sidebar";
import { useAuth } from "./context/AuthContext";
import "./App.css";

export default function App() {
  const { user, logout } = useAuth();

  if (!user) {
    return (
      <div className="app-shell">
        <main className="content">
          <Outlet />
        </main>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <span className="brand">Cinema Staff</span>
        <div className="topbar-right">
          <span>{user.name} ({user.role})</span>
          <button onClick={logout}>Log out</button>
        </div>
      </header>
      <div className="app-body">
        <Sidebar />
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}