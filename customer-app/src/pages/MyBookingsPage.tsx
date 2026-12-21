import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { apiRequest, ApiError } from "../api/client";
import { useAuth } from "../context/AuthContext";
import type { Booking } from "../api/types";

export default function MyBookingsPage() {
  const { token, user, loading } = useAuth();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [error, setError] = useState("");
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  function load() {
    if (!token) return;
    apiRequest<Booking[]>("/bookings/mine", { token })
      .then(setBookings)
      .catch((err) => setError((err as Error).message));
  }
  useEffect(load, [token]);

  async function cancelBooking(id: string) {
    if (!window.confirm("Cancel this booking? Seats will be released and a refund simulated.")) return;
    setCancellingId(id);
    setError("");
    try {
      await apiRequest(`/bookings/${id}/cancel`, { method: "PATCH", token });
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Cancel failed");
    } finally {
      setCancellingId(null);
    }
  }

  if (!loading && !user) return <Navigate to="/login?redirect=/my-bookings" replace />;
  if (error && bookings.length === 0) return <p className="error">{error}</p>;

  return (
    <div>
      <h1>My Tickets</h1>
      {error && <p className="error">{error}</p>}
      <ul className="screening-list">
        {bookings.map((b) => {
          const screeningTime = typeof b.screeningId === "object" ? b.screeningId.startTime : null;
          const canCancel =
            b.status === "confirmed" &&
            !b.usedAt &&
            screeningTime &&
            new Date(screeningTime).getTime() - Date.now() > 2 * 3600 * 1000;
          return (
            <li key={b._id}>
              <Link to={`/bookings/${b._id}/ticket`}>
                {screeningTime ? new Date(screeningTime).toLocaleString() : "Screening"} · Seats:{" "}
                {b.seatLabels.join(", ")} · Rs. {b.totalAmount}
                {b.status === "cancelled" && " (cancelled)"}
                {b.usedAt && " (used)"}
              </Link>
              {canCancel && (
                <button onClick={() => cancelBooking(b._id)} disabled={cancellingId === b._id}>
                  {cancellingId === b._id ? "Cancelling..." : "Cancel"}
                </button>
              )}
            </li>
          );
        })}
        {bookings.length === 0 && <p>You have no bookings yet.</p>}
      </ul>
    </div>
  );
}