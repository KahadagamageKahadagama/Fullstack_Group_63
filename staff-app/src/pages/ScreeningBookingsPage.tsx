import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";
import type { ScreeningBooking } from "../api/types";

export default function ScreeningBookingsPage() {
  const { screeningId } = useParams<{ screeningId: string }>();
  const { token } = useAuth();
  const [bookings, setBookings] = useState<ScreeningBooking[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!screeningId) return;
    apiRequest<ScreeningBooking[]>(`/screenings/${screeningId}/bookings`, { token })
      .then(setBookings)
      .catch((err) => setError((err as Error).message));
  }, [screeningId, token]);

  if (error) return <p className="error">{error}</p>;

  const total = bookings.filter((b) => b.status === "confirmed").reduce((sum, b) => sum + b.totalAmount, 0);

  return (
    <div>
      <Link to="/screenings" className="back-link">← Back to Screenings</Link>
      <h1>Bookings</h1>
      <p className="hint">{bookings.length} booking(s) · Rs. {total.toLocaleString()} total (confirmed)</p>

      <table className="data-table">
        <thead>
          <tr><th>Customer</th><th>Seats</th><th>Amount</th><th>Reference</th><th>Status</th><th>Entry</th></tr>
        </thead>
        <tbody>
          {bookings.map((b) => (
            <tr key={b._id}>
              <td>{b.customerName} {b.isGuest && <span className="guest-tag">Guest</span>}<br /><span className="hint-inline">{b.customerEmail}</span></td>
              <td>{b.seatLabels.join(", ")}</td>
              <td>Rs. {b.totalAmount}</td>
              <td>{b.paymentReference}</td>
              <td>{b.status}</td>
              <td>{b.usedAt ? `Used ${new Date(b.usedAt).toLocaleString()}` : "Not yet"}</td>
            </tr>
          ))}
          {bookings.length === 0 && (
            <tr><td colSpan={6}>No bookings for this screening yet.</td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
}