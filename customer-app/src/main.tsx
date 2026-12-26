import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import "./index.css";
import App from "./App";
import { AuthProvider } from "./context/AuthContext";
import MoviesPage from "./pages/MoviesPage";
import MovieDetailPage from "./pages/MovieDetailPage";
import ScreeningsPage from "./pages/ScreeningsPage";
import SeatMapPage from "./pages/SeatMapPage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import ForgotPasswordPage from "./pages/ForgotPasswordPage";
import ResetPasswordPage from "./pages/ResetPasswordPage";
import TicketPage from "./pages/TicketPage";
import MyBookingsPage from "./pages/MyBookingsPage";
import AccountPage from "./pages/AccountPage";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<App />}>
            <Route index element={<MoviesPage />} />
            <Route path="movies/:movieId" element={<MovieDetailPage />} />
            <Route path="movies/:movieId/screenings" element={<ScreeningsPage />} />
            <Route path="screenings/:screeningId/seats" element={<SeatMapPage />} />
            <Route path="bookings/:bookingId/ticket" element={<TicketPage />} />
            <Route path="my-bookings" element={<MyBookingsPage />} />
            <Route path="account" element={<AccountPage />} />
            <Route path="login" element={<LoginPage />} />
            <Route path="register" element={<RegisterPage />} />
            <Route path="forgot-password" element={<ForgotPasswordPage />} />
            <Route path="reset-password" element={<ResetPasswordPage />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>
);