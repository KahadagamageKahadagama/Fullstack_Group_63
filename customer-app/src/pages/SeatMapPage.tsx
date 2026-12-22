import { useEffect, useState, useCallback, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { apiRequest, ApiError } from "../api/client";
import { getSocket } from "../socket";
import { useAuth } from "../context/AuthContext";
import { getGuestId } from "../guest";
import ZoomPanStage from "../components/ZoomPanStage";
import type { Seat, SeatMapResponse, Screening, Booking } from "../api/types";

const MAX_SEATS = 8;

export default function SeatMapPage() {
  const { screeningId } = useParams<{ screeningId: string }>();
  const { token, user } = useAuth();
  const navigate = useNavigate();
  const guestId = getGuestId();

  const [seats, setSeats] = useState<Seat[]>([]);
  const [auditoriumName, setAuditoriumName] = useState("");
  const [screening, setScreening] = useState<Screening | null>(null);
  const [error, setError] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [paying, setPaying] = useState(false);
  const [paymentError, setPaymentError] = useState("");
  const [, forceTick] = useState(0);

  const releasingRef = useRef<Set<string>>(new Set());

  const loadSeats = useCallback(() => {
    if (!screeningId) return;
    apiRequest<SeatMapResponse>(`/screenings/${screeningId}/seats`, { token, guestId })
      .then((res) => {
        setSeats(res.seats);
        setAuditoriumName(res.auditorium.name);
      })
      .catch((err) => setError((err as Error).message));
  }, [screeningId, token, guestId]);

  useEffect(() => {
    loadSeats();
  }, [loadSeats]);

  useEffect(() => {
    if (!screeningId) return;
    apiRequest<Screening>(`/screenings/${screeningId}`).catch(() => undefined).then((res) => {
      if (res) setScreening(res);
    });
  }, [screeningId]);

  useEffect(() => {
    if (!screeningId) return;
    const socket = getSocket();
    socket.emit("join-screening", screeningId);

    function onLocked({ seatLabel }: { seatLabel: string }) {
      setSeats((prev) => prev.map((s) => (s.label === seatLabel && s.status === "available" ? { ...s, status: "held" } : s)));
    }
    function onUnlocked({ seatLabel }: { seatLabel: string }) {
      setSeats((prev) => prev.map((s) => (s.label === seatLabel && s.status === "held" ? { ...s, status: "available" } : s)));
    }
    function onBooked({ seatLabels }: { seatLabels: string[] }) {
      setSeats((prev) => prev.map((s) => (seatLabels.includes(s.label) ? { ...s, status: "booked" } : s)));
    }
    function onReleased({ seatLabels }: { seatLabels: string[] }) {
      setSeats((prev) => prev.map((s) => (seatLabels.includes(s.label) && s.status !== "booked" ? { ...s, status: "available" } : s)));
    }

    socket.on("seat-locked", onLocked);
    socket.on("seat-unlocked", onUnlocked);
    socket.on("seats-booked", onBooked);
    socket.on("seats-released", onReleased);

    return () => {
      socket.emit("leave-screening", screeningId);
      socket.off("seat-locked", onLocked);
      socket.off("seat-unlocked", onUnlocked);
      socket.off("seats-booked", onBooked);
      socket.off("seats-released", onReleased);
    };
  }, [screeningId]);

  useEffect(() => {
    const interval = setInterval(() => {
      forceTick((n) => n + 1);
      const now = Date.now();
      for (const seat of seats) {
        if (
          seat.status === "held_by_me" &&
          seat.expiresAt &&
          new Date(seat.expiresAt).getTime() <= now &&
          !releasingRef.current.has(seat.label)
        ) {
          releasingRef.current.add(seat.label);
          apiRequest(`/screenings/${screeningId}/seats/${seat.label}/hold`, { method: "DELETE", token, guestId })
            .catch(() => undefined)
            .finally(() => releasingRef.current.delete(seat.label));
          setSeats((prev) => prev.map((s) => (s.label === seat.label ? { ...s, status: "available" } : s)));
        }
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [seats, screeningId, token, guestId]);

  const mySeats = seats.filter((s) => s.status === "held_by_me");

  async function holdSeat(label: string) {
    if (mySeats.length >= MAX_SEATS) {
      setError(`You can hold up to ${MAX_SEATS} seats at once.`);
      return;
    }
    try {
      const res = await apiRequest<{ seatLabel: string; expiresAt: string }>(
        `/screenings/${screeningId}/seats/${label}/hold`,
        { method: "POST", token, guestId }
      );
      setSeats((prev) => prev.map((s) => (s.label === label ? { ...s, status: "held_by_me", expiresAt: res.expiresAt } : s)));
      setError("");
      setPaymentError("");
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setError("That seat was just taken. Refreshing the seat map.");
        loadSeats();
      } else {
        setError((err as Error).message);
      }
    }
  }

  async function releaseSeat(label: string) {
    try {
      await apiRequest(`/screenings/${screeningId}/seats/${label}/hold`, { method: "DELETE", token, guestId });
      setSeats((prev) => prev.map((s) => (s.label === label ? { ...s, status: "available" } : s)));
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function payForSeats() {
    if (mySeats.length === 0 || !screeningId) return;
    if (!user && (!guestName.trim() || !guestEmail.trim())) {
      setPaymentError("Enter your name and email to continue as a guest.");
      return;
    }
    setPaying(true);
    setPaymentError("");
    try {
      const booking = await apiRequest<Booking>("/bookings", {
        method: "POST",
        token,
        guestId,
        body: {
          screeningId,
          seatLabels: mySeats.map((s) => s.label),
          cardNumber,
          guestName: user ? undefined : guestName,
          guestEmail: user ? undefined : guestEmail,
        },
      });
      navigate(`/bookings/${booking._id}/ticket`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 402) {
        setPaymentError(err.message);
        setSeats((prev) => prev.map((s) => (mySeats.some((m) => m.label === s.label) ? { ...s, status: "available" } : s)));
      } else {
        setPaymentError((err as Error).message);
      }
    } finally {
      setPaying(false);
    }
  }

  if (error && seats.length === 0) return <p className="error">{error}</p>;

  const rows = groupByRow(seats);
  const priceFor = (seat: Seat) =>
    seat.seatClass === "premium" ? screening?.prices.premium ?? screening?.prices.standard ?? 0 : screening?.prices.standard ?? 0;
  const total = mySeats.reduce((sum, s) => sum + priceFor(s), 0);

  return (
    <div>
      <h1>{auditoriumName || "Seat Map"}</h1>
      {error && <p className="error">{error}</p>}

      <ZoomPanStage>
        <div className="seat-map">
          {Object.entries(rows).map(([rowLabel, rowSeats]) => (
            <div key={rowLabel} className="seat-row">
              <span className="row-label">{rowLabel}</span>
              {rowSeats.map((seat, idx) => (
                <span key={seat.label} className="seat-cell">
                  {seat.groupStart && idx !== 0 && <span className="aisle-gap" />}
                  <button
                  key={seat.label}
                    className={`seat seat-${seat.status} seat-${seat.seatClass}`}
                    disabled={seat.status === "booked" || seat.status === "held"}
                    onClick={() => (seat.status === "held_by_me" ? releaseSeat(seat.label) : holdSeat(seat.label))}
                    title={`${seat.label} (${seat.seatClass})`}
                  >
                    {seat.label}
                  </button>
                </span>
              ))}
            </div>
          ))}
        </div>
        <div className="screen-arc">Theater Screen</div>
      </ZoomPanStage>
      <div className="legend">
        <span className="seat seat-available" /> Available
        <span className="seat seat-held" /> Held by someone else
        <span className="seat seat-held_by_me" /> Your seat (click to release)
        <span className="seat seat-booked" /> Booked
      </div>

      {mySeats.length > 0 && (
        <div className="checkout-panel">
          <h2>Checkout</h2>
          <ul className="selected-seats-list">
            {mySeats.map((seat) => {
              const secondsLeft = seat.expiresAt
                ? Math.max(0, Math.round((new Date(seat.expiresAt).getTime() - Date.now()) / 1000))
                : null;
              return (
                <li key={seat.label}>
                  <strong>{seat.label}</strong> ({seat.seatClass}) · Rs. {priceFor(seat)}
                  {secondsLeft !== null && (
                    <span className={secondsLeft <= 20 ? "countdown countdown-urgent" : "countdown"}> · {secondsLeft}s</span>
                  )}
                  <button className="remove-seat" onClick={() => releaseSeat(seat.label)}>Remove</button>
                </li>
              );
            })}
          </ul>
          <p className="total-line">Total: Rs. {total}</p>

          {!user && (
            <>
              <p className="guest-note">Booking as a guest - we'll email your ticket.</p>
              <label>Name<input value={guestName} onChange={(e) => setGuestName(e.target.value)} required /></label>
              <label>Email<input type="email" value={guestEmail} onChange={(e) => setGuestEmail(e.target.value)} required /></label>
            </>
          )}

          <label>
            Card number
            <input
              value={cardNumber}
              onChange={(e) => setCardNumber(e.target.value)}
              placeholder="Any number, or 4000000000000002 to test a decline"
            />
          </label>
          {paymentError && <p className="error">{paymentError}</p>}
          <button onClick={payForSeats} disabled={paying}>
            {paying ? "Processing..." : `Pay Rs. ${total}`}
          </button>
        </div>
      )}
    </div>
  );
}

function groupByRow(seats: Seat[]): Record<string, Seat[]> {
  const rows: Record<string, Seat[]> = {};
  for (const seat of seats) {
    if (!rows[seat.rowLabel]) rows[seat.rowLabel] = [];
    rows[seat.rowLabel].push(seat);
  }
  return rows;
}