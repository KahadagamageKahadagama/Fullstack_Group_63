import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import "./index.css";
import App from "./App";
import { AuthProvider } from "./context/AuthContext";
import MoviesPage from "./pages/MoviesPage";
import ScreeningsPage from "./pages/ScreeningsPage";
import SeatMapPage from "./pages/SeatMapPage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<App />}>
            <Route index element={<MoviesPage />} />
            <Route path="movies/:movieId/screenings" element={<ScreeningsPage />} />
            <Route path="screenings/:screeningId/seats" element={<SeatMapPage />} />
            <Route path="login" element={<LoginPage />} />
            <Route path="register" element={<RegisterPage />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>
);