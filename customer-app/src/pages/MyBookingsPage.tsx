import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";
import type { Booking } from "../api/types";

export default function MyBookingsPage() {
  const { token, user, loading } = useAuth();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) return;
    apiRequest<Booking[]>("/bookings/mine", { token })
      .then(setBookings)
      .catch((err) => setError((err as Error).message));
  }, [token]);

  if (!loading && !user) return <Navigate to="/login?redirect=/my-bookings" replace />;
  if (error) return <p className="error">{error}</p>;

  return (
    <div>
      <h1>My Tickets</h1>
      <ul className="screening-list">
        {bookings.map((b) => {
          const screeningTime = typeof b.screeningId === "object" ? b.screeningId.startTime : null;
          return (
            <li key={b._id}>
              <Link to={`/bookings/${b._id}/ticket`}>
                {screeningTime ? new Date(screeningTime).toLocaleString() : "Screening"} · Seats:{" "}
                {b.seatLabels.join(", ")} · Rs. {b.totalAmount}
                {b.status === "cancelled" && " (cancelled)"}
                {b.usedAt && " (used)"}
              </Link>
            </li>
          );
        })}
        {bookings.length === 0 && <p>You have no bookings yet.</p>}
      </ul>
    </div>
  );
}