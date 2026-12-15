import { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { apiRequest, ApiError } from "../api/client";
import { getSocket } from "../socket";
import { useAuth } from "../context/AuthContext";
import type { Seat, SeatMapResponse } from "../api/types";

export default function SeatMapPage() {
  const { screeningId } = useParams<{ screeningId: string }>();
  const { token, user } = useAuth();
  const navigate = useNavigate();

  const [seats, setSeats] = useState<Seat[]>([]);
  const [auditoriumName, setAuditoriumName] = useState("");
  const [error, setError] = useState("");
  const [mySeat, setMySeat] = useState<string | null>(null);

  const loadSeats = useCallback(() => {
    if (!screeningId) return;
    apiRequest<SeatMapResponse>(`/screenings/${screeningId}/seats`, { token })
      .then((res) => {
        setSeats(res.seats);
        setAuditoriumName(res.auditorium.name);
        const mine = res.seats.find((s) => s.status === "held_by_me");
        setMySeat(mine ? mine.label : null);
      })
      .catch((err) => setError((err as Error).message));
  }, [screeningId, token]);

  useEffect(() => {
    loadSeats();
  }, [loadSeats]);

  // Real-time: join this screening's room and react to other clients'
  // hold/release events without re-fetching the whole seat map each time.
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

    socket.on("seat-locked", onLocked);
    socket.on("seat-unlocked", onUnlocked);

    return () => {
      socket.emit("leave-screening", screeningId);
      socket.off("seat-locked", onLocked);
      socket.off("seat-unlocked", onUnlocked);
    };
  }, [screeningId]);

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
      await apiRequest(`/screenings/${screeningId}/seats/${label}/hold`, { method: "POST", token });
      setMySeat(label);
      setSeats((prev) => prev.map((s) => (s.label === label ? { ...s, status: "held_by_me" } : s)));
      setError("");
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
      setSeats((prev) => prev.map((s) => (s.label === label ? { ...s, status: "available" } : s)));
    } catch (err) {
      setError((err as Error).message);
    }
  }

  if (error && seats.length === 0) return <p className="error">{error}</p>;

  const rows = groupByRow(seats);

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