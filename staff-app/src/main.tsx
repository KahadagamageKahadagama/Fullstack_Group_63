import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import "./index.css";
import App from "./App";
import { AuthProvider } from "./context/AuthContext";
import RequireAuth from "./components/RequireAuth";
import RequireRole from "./components/RequireRole";
import LoginPage from "./pages/LoginPage";
import HomePage from "./pages/HomePage";
import TicketingPage from "./pages/TicketingPage";
import BoxOfficePage from "./pages/BoxOfficePage";
import ScreeningsPage from "./pages/ScreeningsPage";
import ScreeningBookingsPage from "./pages/ScreeningBookingsPage";
import AuditoriumsPage from "./pages/AuditoriumsPage";
import StaffPage from "./pages/StaffPage";
import DashboardPage from "./pages/DashboardPage";
import RevenuePage from "./pages/RevenuePage";
import BranchProfilePage from "./pages/BranchProfilePage";
import AccountPage from "./pages/AccountPage";
import ReviewsPage from "./pages/ReviewsPage";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<App />}>
            <Route element={<RequireAuth />}>
              <Route index element={<HomePage />} />
              <Route path="account" element={<AccountPage />} />
              <Route element={<RequireRole roles={["ticketing", "admin"]} />}>
                <Route path="ticketing" element={<TicketingPage />} />
                <Route path="box-office" element={<BoxOfficePage />} />
              </Route>
              <Route element={<RequireRole roles={["branch_manager", "admin"]} />}>
                <Route path="dashboard" element={<DashboardPage />} />
                <Route path="revenue" element={<RevenuePage />} />
                <Route path="screenings" element={<ScreeningsPage />} />
                <Route path="screenings/:screeningId/bookings" element={<ScreeningBookingsPage />} />
                <Route path="auditoriums" element={<AuditoriumsPage />} />
                <Route path="staff" element={<StaffPage />} />
                <Route path="branch" element={<BranchProfilePage />} />
                <Route path="reviews" element={<ReviewsPage />} />
              </Route>
            </Route>
            <Route path="login" element={<LoginPage />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>
);