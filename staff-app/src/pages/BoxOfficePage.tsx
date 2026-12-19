import { useEffect, useState } from "react";
import { apiRequest, ApiError } from "../api/client";
import { useAuth } from "../context/AuthContext";
import type { Screening, SeatMapResponse, Seat } from "../api/types";

export default function BoxOfficePage() {
  const { token, user } = useAuth();
  const [screenings, setScreenings] = useState<Screening[]>([]);
  const [screeningId, setScreeningId] = useState("");
  const [seats, setSeats] = useState<Seat[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [customerEmail, setCustomerEmail] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState<{ seats: string[]; total: number } | null>(null);
  const [selling, setSelling] = useState(false);

  useEffect(() => {
    apiRequest<Screening[]>(`/screenings?branchId=${user?.branchId}`).then(setScreenings);
  }, [user?.branchId]);

  function loadSeatMap(id: string) {
    setScreeningId(id);
    setSelected([]);
    setSuccess(null);
    setError("");
    if (!id) {
      setSeats([]);
      return;
    }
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
      const res = await apiRequest<{ booking: { _id: string }; qrDataUrl: string }>("/bookings/walk-in", {
        method: "POST",
        token,
        body: { screeningId, seatLabels: selected, customerEmail: customerEmail || undefined },
      });
      setSuccess({ seats: selected, total });
      setSelected([]);
      setCustomerEmail("");
      loadSeatMap(screeningId);
      void res;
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

      <select value={screeningId} onChange={(e) => loadSeatMap(e.target.value)}>
        <option value="">Select a screening</option>
        {screenings.map((s) => {
          const movie = typeof s.movieId === "object" ? s.movieId.title : s.movieId;
          return (
            <option key={s._id} value={s._id}>
              {movie} - {new Date(s.startTime).toLocaleString()}
            </option>
          );
        })}
      </select>

      {seats.length > 0 && (
        <>
          <div className="seat-map">
            {Object.entries(rows).map(([rowLabel, rowSeats]) => (
              <div key={rowLabel} className="seat-row">
                <span className="row-label">{rowLabel}</span>
                {rowSeats.map((seat) => (
                  <button
                    key={seat.label}
                    className={`seat seat-${selected.includes(seat.label) ? "held_by_me" : seat.status} seat-${seat.seatClass}`}
                    disabled={seat.status === "booked" || seat.status === "held"}
                    onClick={() => toggleSeat(seat.label, seat.status)}
                  >
                    {seat.label}
                  </button>
                ))}
              </div>
            ))}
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
    const rowLabel = seat.label.match(/^[A-Z]+/)?.[0] || "?";
    if (!rows[rowLabel]) rows[rowLabel] = [];
    rows[rowLabel].push(seat);
  }
  return rows;
}