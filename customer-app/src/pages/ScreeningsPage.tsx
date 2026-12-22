import { useEffect, useMemo, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { apiRequest } from "../api/client";
import type { Branch, Screening } from "../api/types";

function dayKey(iso: string) {
  return new Date(iso).toISOString().slice(0, 10);
}

export default function ScreeningsPage() {
  const { movieId } = useParams<{ movieId: string }>();
  const [branches, setBranches] = useState<Branch[]>([]);
  const [branchId, setBranchId] = useState("");
  const [screenings, setScreenings] = useState<Screening[]>([]);
  const [selectedDay, setSelectedDay] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest<Branch[]>("/branches").then(setBranches).catch((err) => setError((err as Error).message));
  }, []);

  useEffect(() => {
    if (!movieId) return;
    const query = branchId ? `?movieId=${movieId}&branchId=${branchId}` : `?movieId=${movieId}`;
    apiRequest<Screening[]>(`/screenings${query}`)
      .then((res) => {
        setScreenings(res);
        setSelectedDay(res[0] ? dayKey(res[0].startTime) : "");
      })
      .catch((err) => setError((err as Error).message));
  }, [movieId, branchId]);

  const days = useMemo(() => {
    const seen = new Map<string, Date>();
    for (const s of screenings) {
      const key = dayKey(s.startTime);
      if (!seen.has(key)) seen.set(key, new Date(s.startTime));
    }
    return [...seen.entries()].sort((a, b) => a[1].getTime() - b[1].getTime());
  }, [screenings]);

  const dayScreenings = screenings.filter((s) => dayKey(s.startTime) === selectedDay);

  if (error) return <p className="error">{error}</p>;

  return (
    <div>
      <h1>Showtimes</h1>

      <h2 className="rack-title">Branch</h2>
      <div className="branch-pills">
        <button className={branchId === "" ? "branch-pill active" : "branch-pill"} onClick={() => setBranchId("")}>
          All branches
        </button>
        {branches.map((b) => (
          <button
            key={b._id}
            className={branchId === b._id ? "branch-pill active" : "branch-pill"}
            onClick={() => setBranchId(b._id)}
          >
            <strong>{b.name}</strong>
            <span>{b.city}</span>
          </button>
        ))}
      </div>

      <div className="date-pills">
        {days.map(([key, date]) => (
          <button
            key={key}
            className={key === selectedDay ? "date-pill active" : "date-pill"}
            onClick={() => setSelectedDay(key)}
          >
            <span>{date.toLocaleDateString(undefined, { weekday: "short" })}</span>
            <strong>{date.getDate()}</strong>
          </button>
        ))}
      </div>

      <div className="time-chip-groups">
        {dayScreenings.length === 0 && <p>No showtimes for this day.</p>}
        {dayScreenings.map((s) => {
          const branch = typeof s.branchId === "object" ? s.branchId : null;
          const auditorium = typeof s.auditoriumId === "object" ? s.auditoriumId : null;
          return (
            <Link key={s._id} to={`/screenings/${s._id}/seats`} className="time-chip">
              <strong>{new Date(s.startTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</strong>
              <span>{auditorium?.name}{branch ? ` · ${branch.name}` : ""}</span>
              <span className="time-chip-price">from Rs. {s.prices.standard}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}