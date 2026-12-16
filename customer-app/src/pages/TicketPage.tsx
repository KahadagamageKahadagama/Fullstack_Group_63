import { useEffect, useState } from "react";
import { useParams, Navigate } from "react-router-dom";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";
import type { Booking } from "../api/types";

export default function TicketPage() {
  const { bookingId } = useParams<{ bookingId: string }>();
  const { token, user, loading } = useAuth();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!bookingId || !token) return;
    apiRequest<Booking>(`/bookings/${bookingId}`, { token })
      .then(setBooking)
      .catch((err) => setError((err as Error).message));
    apiRequest<{ qrDataUrl: string }>(`/bookings/${bookingId}/ticket`, { token })
      .then((res) => setQrDataUrl(res.qrDataUrl))
      .catch((err) => setError((err as Error).message));
  }, [bookingId, token]);

  if (!loading && !user) return <Navigate to={`/login?redirect=/bookings/${bookingId}/ticket`} replace />;
  if (error) return <p className="error">{error}</p>;
  if (!booking) return <p>Loading ticket...</p>;

  return (
    <div className="ticket-page">
      <h1>Your Ticket</h1>
      <p>Seats: <strong>{booking.seatLabels.join(", ")}</strong></p>
      <p>Total paid: Rs. {booking.totalAmount}</p>
      <p>Payment reference: {booking.paymentReference}</p>
      {booking.usedAt && <p className="error">This ticket has already been used for entry.</p>}
      {qrDataUrl && (
        <div>
          <img src={qrDataUrl} alt="Ticket QR code" className="qr-code" />
          <p>Show this QR code at the entrance.</p>
        </div>
      )}
    </div>
  );
}