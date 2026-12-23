import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { apiRequest, ApiError } from "../api/client";
import { useAuth } from "../context/AuthContext";
import type { Movie, Auditorium, Screening } from "../api/types";

const EMPTY_FORM = { movieId: "", auditoriumId: "", startTime: "", standard: "", premium: "" };

export default function ScreeningsPage() {
  const { token, user } = useAuth();
  const [movies, setMovies] = useState<Movie[]>([]);
  const [auditoriums, setAuditoriums] = useState<Auditorium[]>([]);
  const [screenings, setScreenings] = useState<Screening[]>([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState("");

  function load() {
    apiRequest<Movie[]>("/movies").then(setMovies);
    apiRequest<Auditorium[]>("/auditoriums", { token }).then(setAuditoriums);
    apiRequest<Screening[]>(`/screenings?branchId=${user?.branchId}`).then(setScreenings);
  }
  useEffect(load, [token, user?.branchId]);

  const selectedAud = auditoriums.find((a) => a._id === form.auditoriumId);
  const hasPremium = selectedAud?.rows.some((r) => r.seatClass === "premium");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    try {
      await apiRequest("/screenings", {
        method: "POST",
        token,
        body: {
          movieId: form.movieId,
          branchId: user?.branchId,
          auditoriumId: form.auditoriumId,
          startTime: `${form.startTime}:00+05:30`,
          prices: {
            standard: Number(form.standard),
            premium: hasPremium ? Number(form.premium) : undefined,
          },
        },
      });
      setForm(EMPTY_FORM);
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Save failed");
    }
  }

  async function handleCancel(id: string) {
    setError("");
    try {
      await apiRequest(`/screenings/${id}/cancel`, { method: "PATCH", token });
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Cancel failed");
    }
  }

  return (
    <div>
      <h1>Screenings</h1>

      <form onSubmit={handleSubmit} className="form-grid">
        <select value={form.movieId} onChange={(e) => setForm({ ...form, movieId: e.target.value })} required>
          <option value="">Select movie</option>
          {movies.filter((m) => m.status !== "archived").map((m) => (
            <option key={m._id} value={m._id}>{m.title}</option>
          ))}
        </select>
        <select value={form.auditoriumId} onChange={(e) => setForm({ ...form, auditoriumId: e.target.value })} required>
          <option value="">Select auditorium</option>
          {auditoriums.map((a) => (
            <option key={a._id} value={a._id}>{a.name}</option>
          ))}
        </select>
        <input
          type="datetime-local"
          value={form.startTime}
          onChange={(e) => setForm({ ...form, startTime: e.target.value })}
          required
        />
        <input
          type="number"
          placeholder="Standard price"
          value={form.standard}
          onChange={(e) => setForm({ ...form, standard: e.target.value })}
          required
        />
        {hasPremium && (
          <input
            type="number"
            placeholder="Premium price"
            value={form.premium}
            onChange={(e) => setForm({ ...form, premium: e.target.value })}
            required
          />
        )}
        <button type="submit">Add Screening</button>
      </form>

      {error && <p className="error">{error}</p>}

      <table className="data-table">
        <thead>
          <tr><th>Movie</th><th>Auditorium</th><th>Time</th><th>Status</th><th></th></tr>
        </thead>
        <tbody>
          {screenings.map((s) => {
            const movie = typeof s.movieId === "object" ? s.movieId.title : s.movieId;
            const aud = typeof s.auditoriumId === "object" ? s.auditoriumId.name : s.auditoriumId;
            return (
              <tr key={s._id}>
                <td><Link to={`/screenings/${s._id}/bookings`} className="row-link">{movie}</Link></td>
                <td>{aud}</td>
                <td>{new Date(s.startTime).toLocaleString()}</td>
                <td>{s.status}</td>
                <td>
                  {s.status === "scheduled" && <button onClick={() => handleCancel(s._id)}>Cancel</button>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}