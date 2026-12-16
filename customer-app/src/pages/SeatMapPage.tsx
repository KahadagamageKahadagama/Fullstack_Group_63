import { useEffect, useState, useCallback, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { apiRequest, ApiError } from "../api/client";
import { getSocket } from "../socket";
import { useAuth } from "../context/AuthContext";
import type { Seat, SeatMapResponse, Screening, Booking } from "../api/types";

export default function SeatMapPage() {
  const { screeningId } = useParams<{ screeningId: string }>();
  const { token, user } = useAuth();
  const navigate = useNavigate();

  const [seats, setSeats] = useState<Seat[]>([]);
  const [auditoriumName, setAuditoriumName] = useState("");
  const [screening, setScreening] = useState<Screening | null>(null);
  const [error, setError] = useState("");
  const [mySeat, setMySeat] = useState<string | null>(null);
  const [holdExpiresAt, setHoldExpiresAt] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [cardNumber, setCardNumber] = useState("");
  const [paying, setPaying] = useState(false);
  const [paymentError, setPaymentError] = useState("");

  // Avoids auto-releasing the same seat twice if the countdown fires again
  // before the DELETE request completes.
  const releasingRef = useRef(false);

  const loadSeats = useCallback(() => {
    if (!screeningId) return;
    apiRequest<SeatMapResponse>(`/screenings/${screeningId}/seats`, { token })
      .then((res) => {
        setSeats(res.seats);
        setAuditoriumName(res.auditorium.name);
        const mine = res.seats.find((s) => s.status === "held_by_me");
        setMySeat(mine ? mine.label : null);
        setHoldExpiresAt(mine?.expiresAt || null);
      })
      .catch((err) => setError((err as Error).message));
  }, [screeningId, token]);

  useEffect(() => {
    loadSeats();
  }, [loadSeats]);

  useEffect(() => {
    if (!screeningId) return;
    apiRequest<Screening>(`/screenings/${screeningId}`).catch(() => undefined).then((res) => {
      if (res) setScreening(res);
    });
  }, [screeningId]);

  // Real-time: join this screening's room and react to other clients'
  // hold/release/book events without re-fetching the whole seat map.
  useEffect(() => {
    if (!screeningId) return;
    const socket = getSocket();
    socket.emit("join-screening", screeningId);

    function onLocked({ seatLabel }: { seatLabel: string }) {
      setSeats((prev) =>
        prev.map((s) => (s.label === seatLabel && s.status === "available" ? { ...s, status: "held" } : s))
      );
    }
    function onUnlocked({ seatLabel }: { seatLabel: string }) {
      setSeats((prev) =>
        prev.map((s) => (s.label === seatLabel && s.status === "held" ? { ...s, status: "available" } : s))
      );
    }
    function onBooked({ seatLabels }: { seatLabels: string[] }) {
      setSeats((prev) => prev.map((s) => (seatLabels.includes(s.label) ? { ...s, status: "booked" } : s)));
    }
    function onReleased({ seatLabels }: { seatLabels: string[] }) {
      setSeats((prev) =>
        prev.map((s) => (seatLabels.includes(s.label) && s.status !== "booked" ? { ...s, status: "available" } : s))
      );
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

  // Local countdown, ticking down from the hold's real expiresAt. When it
  // reaches zero, proactively release the hold ourselves instead of
  // waiting for MongoDB's TTL sweep (which can lag up to ~60s).
  useEffect(() => {
    if (!holdExpiresAt) {
      setSecondsLeft(null);
      return;
    }
    const expiry = new Date(holdExpiresAt).getTime();
    const tick = () => {
      const remaining = Math.max(0, Math.round((expiry - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (remaining === 0 && mySeat && !releasingRef.current) {
        releasingRef.current = true;
        apiRequest(`/screenings/${screeningId}/seats/${mySeat}/hold`, { method: "DELETE", token }).catch(() => undefined);
        setSeats((prev) => prev.map((s) => (s.label === mySeat ? { ...s, status: "available" } : s)));
        setMySeat(null);
        setHoldExpiresAt(null);
        releasingRef.current = false;
      }
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [holdExpiresAt, mySeat, screeningId, token]);

  async function holdSeat(label: string) {
    if (!user) {
      navigate(`/login?redirect=/screenings/${screeningId}/seats`);
      return;
    }
    if (mySeat) {
      setError("Release your current seat before holding another one.");
      return;
    }
    try {
      const res = await apiRequest<{ seatLabel: string; expiresAt: string }>(
        `/screenings/${screeningId}/seats/${label}/hold`,
        { method: "POST", token }
      );
      setMySeat(label);
      setHoldExpiresAt(res.expiresAt);
      setSeats((prev) => prev.map((s) => (s.label === label ? { ...s, status: "held_by_me" } : s)));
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
      await apiRequest(`/screenings/${screeningId}/seats/${label}/hold`, { method: "DELETE", token });
      setMySeat(null);
      setHoldExpiresAt(null);
      setSeats((prev) => prev.map((s) => (s.label === label ? { ...s, status: "available" } : s)));
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function payForSeat() {
    if (!mySeat || !screeningId) return;
    setPaying(true);
    setPaymentError("");
    try {
      const booking = await apiRequest<Booking>("/bookings", {
        method: "POST",
        token,
        body: { screeningId, seatLabels: [mySeat], cardNumber },
      });
      navigate(`/bookings/${booking._id}/ticket`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 402) {
        setPaymentError(err.message);
        setHoldExpiresAt(null);
        setSeats((prev) => prev.map((s) => (s.label === mySeat ? { ...s, status: "available" } : s)));
      } else {
        setPaymentError((err as Error).message);
      }
    } finally {
      setPaying(false);
    }
  }

  if (error && seats.length === 0) return <p className="error">{error}</p>;

  const rows = groupByRow(seats);
  const mySeatInfo = seats.find((s) => s.label === mySeat);
  const myPrice =
    screening && mySeatInfo
      ? mySeatInfo.seatClass === "premium"
        ? screening.prices.premium ?? screening.prices.standard
        : screening.prices.standard
      : 0;

  return (
    <div>
      <h1>{auditoriumName || "Seat Map"}</h1>
      {error && <p className="error">{error}</p>}
      <div className="seat-map">
        {Object.entries(rows).map(([rowLabel, rowSeats]) => (
          <div key={rowLabel} className="seat-row">
            <span className="row-label">{rowLabel}</span>
            {rowSeats.map((seat) => (
              <button
                key={seat.label}
                className={`seat seat-${seat.status} seat-${seat.seatClass}`}
                disabled={seat.status === "booked" || seat.status === "held"}
                onClick={() => (seat.status === "held_by_me" ? releaseSeat(seat.label) : holdSeat(seat.label))}
                title={`${seat.label} (${seat.seatClass})`}
              >
                {seat.label}
              </button>
            ))}
          </div>
        ))}
      </div>
      <div className="legend">
        <span className="seat seat-available" /> Available
        <span className="seat seat-held" /> Held by someone else
        <span className="seat seat-held_by_me" /> Your seat (click to release)
        <span className="seat seat-booked" /> Booked
      </div>

      {mySeat && (
        <div className="checkout-panel">
          <h2>Checkout</h2>
          <p>
            Seat <strong>{mySeat}</strong> ({mySeatInfo?.seatClass}) · Rs. {myPrice}
          </p>
          {secondsLeft !== null && (
            <p className={secondsLeft <= 20 ? "countdown countdown-urgent" : "countdown"}>
              Hold expires in {secondsLeft}s
            </p>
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
          {paymentError && (
            <button onClick={() => { setMySeat(null); setPaymentError(""); }}>
              Choose another seat
            </button>
          )}
          <button onClick={payForSeat} disabled={paying}>
            {paying ? "Processing..." : `Pay Rs. ${myPrice}`}
          </button>
        </div>
      )}
    </div>
  );
}

function groupByRow(seats: Seat[]): Record<string, Seat[]> {
  const rows: Record<string, Seat[]> = {};
  for (const seat of seats) {
    const rowLabel = seat.label.match(/^[A-Z]+/)?.[0] || "?";
    if (!rows[rowLabel]) rows[rowLabel] = [];
    rows[rowLabel].push(seat);
  }
  return rows;
}