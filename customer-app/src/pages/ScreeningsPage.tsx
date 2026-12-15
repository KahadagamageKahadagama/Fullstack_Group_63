import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { apiRequest } from "../api/client";
import type { Branch, Screening } from "../api/types";

export default function ScreeningsPage() {
  const { movieId } = useParams<{ movieId: string }>();
  const [branches, setBranches] = useState<Branch[]>([]);
  const [branchId, setBranchId] = useState<string>("");
  const [screenings, setScreenings] = useState<Screening[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest<Branch[]>("/branches").then(setBranches).catch((err) => setError((err as Error).message));
  }, []);

  useEffect(() => {
    if (!movieId) return;
    const query = branchId ? `?movieId=${movieId}&branchId=${branchId}` : `?movieId=${movieId}`;
    apiRequest<Screening[]>(`/screenings${query}`)
      .then(setScreenings)
      .catch((err) => setError((err as Error).message));
  }, [movieId, branchId]);

  if (error) return <p className="error">{error}</p>;

  return (
    <div>
      <h1>Screenings</h1>
      <label>
        Branch:{" "}
        <select value={branchId} onChange={(e) => setBranchId(e.target.value)}>
          <option value="">All branches</option>
          {branches.map((b) => (
            <option key={b._id} value={b._id}>{b.name} ({b.city})</option>
          ))}
        </select>
      </label>

      <ul className="screening-list">
        {screenings.map((s) => {
          const branch = typeof s.branchId === "object" ? s.branchId : null;
          const auditorium = typeof s.auditoriumId === "object" ? s.auditoriumId : null;
          return (
            <li key={s._id}>
              <Link to={`/screenings/${s._id}/seats`}>
                {new Date(s.startTime).toLocaleString()} · {branch?.name} · {auditorium?.name} · Rs. {s.prices.standard}
              </Link>
            </li>
          );
        })}
        {screenings.length === 0 && <p>No upcoming screenings found.</p>}
      </ul>
    </div>
  );
}