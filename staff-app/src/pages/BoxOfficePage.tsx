import { useEffect, useMemo, useState } from "react";
import { apiRequest, ApiError } from "../api/client";
import { useAuth } from "../context/AuthContext";
import ZoomPanStage from "../components/ZoomPanStage";
import type { Screening, SeatMapResponse, Seat } from "../api/types";

function dayKey(iso: string) {
  return new Date(iso).toISOString().slice(0, 10);
}

export default function BoxOfficePage() {
  const { token, user } = useAuth();
  const [screenings, setScreenings] = useState<Screening[]>([]);
  const [selectedDay, setSelectedDay] = useState("");
  const [screeningId, setScreeningId] = useState("");
  const [seats, setSeats] = useState<Seat[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [customerEmail, setCustomerEmail] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState<{ seats: string[]; total: number } | null>(null);
  const [selling, setSelling] = useState(false);

  useEffect(() => {
    apiRequest<Screening[]>(`/screenings?branchId=${user?.branchId}`).then((res) => {
      setScreenings(res);
      if (res[0]) setSelectedDay(dayKey(res[0].startTime));
    });
  }, [user?.branchId]);

  const days = useMemo(() => {
    const seen = new Map<string, Date>();
    for (const s of screenings) {
      const key = dayKey(s.startTime);
      if (!seen.has(key)) seen.set(key, new Date(s.startTime));
    }
    return [...seen.entries()].sort((a, b) => a[1].getTime() - b[1].getTime());
  }, [screenings]);

  const dayScreenings = screenings.filter((s) => dayKey(s.startTime) === selectedDay);

  function loadSeatMap(id: string) {
    setScreeningId(id);
    setSelected([]);
    setSuccess(null);
    setError("");
    apiRequest<SeatMapResponse>(`/screenings/${id}/seats`, { token })
      .then((res) => setSeats(res.seats))
      .catch((err) => setError((err as Error).message));
  }

  function toggleSeat(label: string, status: string) {
    if (status === "booked" || status === "held") return;
    setSelected((prev) => (prev.includes(label) ? prev.filter((l) => l !== label) : [...prev, label]));
  }

  const screening = screenings.find((s) => s._id === screeningId);
  const total = selected.reduce((sum, label) => {
    const seat = seats.find((s) => s.label === label);
    const price = seat?.seatClass === "premium" ? screening?.prices.premium ?? 0 : screening?.prices.standard ?? 0;
    return sum + price;
  }, 0);

  async function sellTicket() {
    if (!screeningId || selected.length === 0) return;
    setSelling(true);
    setError("");
    try {
      await apiRequest("/bookings/walk-in", {
        method: "POST",
        token,
        body: { screeningId, seatLabels: selected, customerEmail: customerEmail || undefined },
      });
      setSuccess({ seats: selected, total });
      setSelected([]);
      setCustomerEmail("");
      loadSeatMap(screeningId);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Sale failed");
    } finally {
      setSelling(false);
    }
  }

  const rows = groupByRow(seats);

  return (
    <div>
      <h1>Box Office</h1>

      <div className="date-pills">
        {days.map(([key, date]) => (
          <button
            key={key}
            className={key === selectedDay ? "date-pill active" : "date-pill"}
            onClick={() => { setSelectedDay(key); setScreeningId(""); setSeats([]); }}
          >
            <span>{date.toLocaleDateString(undefined, { weekday: "short" })}</span>
            <strong>{date.getDate()}</strong>
          </button>
        ))}
      </div>

      <div className="screening-card-grid">
        {dayScreenings.length === 0 && <p>No screenings for this day.</p>}
        {dayScreenings.map((s) => {
          const movie = typeof s.movieId === "object" ? s.movieId.title : s.movieId;
          const aud = typeof s.auditoriumId === "object" ? s.auditoriumId.name : s.auditoriumId;
          return (
            <button
              key={s._id}
              className={screeningId === s._id ? "screening-card active" : "screening-card"}
              onClick={() => loadSeatMap(s._id)}
            >
              <strong>{movie}</strong>
              <span>{new Date(s.startTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} · {aud}</span>
              <span className="screening-card-price">from Rs. {s.prices.standard}</span>
            </button>
          );
        })}
      </div>

      {seats.length > 0 && (
        <>
          <ZoomPanStage>
            <div className="seat-map">
              {Object.entries(rows).map(([rowLabel, rowSeats]) => (
                <div key={rowLabel} className="seat-row">
                  <span className="row-label">{rowLabel}</span>
                  {rowSeats.map((seat, idx) => (
                    <span key={seat.label} className="seat-cell">
                      {seat.groupStart && idx !== 0 && <span className="aisle-gap" />}
                      <button
                        className={`seat seat-${selected.includes(seat.label) ? "held_by_me" : seat.status} seat-${seat.seatClass}`}
                        disabled={seat.status === "booked" || seat.status === "held"}
                        onClick={() => toggleSeat(seat.label, seat.status)}
                        title={seat.label}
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
            <span className="seat seat-held" /> Held
            <span className="seat seat-held_by_me" /> Selected
            <span className="seat seat-booked" /> Booked
          </div>

          <div className="checkout-panel">
            <p>Selected: {selected.join(", ") || "none"}</p>
            <p>Total: Rs. {total}</p>
            <label>
              Customer email (optional, to email the ticket)
              <input value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} type="email" />
            </label>
            <button onClick={sellTicket} disabled={selected.length === 0 || selling}>
              {selling ? "Processing..." : "Confirm Sale (cash/card at counter)"}
            </button>
          </div>
        </>
      )}

      {error && <p className="error">{error}</p>}
      {success && (
        <div className="result result-ok">
          Sold seats {success.seats.join(", ")} for Rs. {success.total}.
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