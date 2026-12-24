import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import "./index.css";
import App from "./App";
import { AuthProvider } from "./context/AuthContext";
import RequireAuth from "./components/RequireAuth";
import LoginPage from "./pages/LoginPage";
import MoviesPage from "./pages/MoviesPage";
import BranchesPage from "./pages/BranchesPage";
import UsersPage from "./pages/UsersPage";
import PerformancePage from "./pages/PerformancePage";
import ReportsPage from "./pages/ReportsPage";
import AccountPage from "./pages/AccountPage";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<App />}>
            <Route element={<RequireAuth />}>
              <Route index element={<MoviesPage />} />
              <Route path="movies" element={<MoviesPage />} />
              <Route path="branches" element={<BranchesPage />} />
              <Route path="users" element={<UsersPage />} />
              <Route path="performance" element={<PerformancePage />} />
              <Route path="reports" element={<ReportsPage />} />
              <Route path="account" element={<AccountPage />} />
            </Route>
            <Route path="login" element={<LoginPage />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>
);