import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { apiRequest, ApiError } from "../api/client";
import { useAuth } from "../context/AuthContext";
import type { Movie } from "../api/types";

const EMPTY_FORM = { title: "", durationMinutes: "", genres: "", classification: "", status: "coming_soon" as Movie["status"] };

export default function MoviesPage() {
  const { token } = useAuth();
  const [movies, setMovies] = useState<Movie[]>([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  function load() {
    apiRequest<Movie[]>("/movies?status=coming_soon").then(setMovies).catch((err) => setError((err as Error).message));
    apiRequest<Movie[]>("/movies?status=now_showing").then((res) =>
      setMovies((prev) => [...prev.filter((m) => m.status !== "now_showing"), ...res])
    );
  }

  useEffect(load, []);

  function startEdit(movie: Movie) {
    setEditingId(movie._id);
    setForm({
      title: movie.title,
      durationMinutes: String(movie.durationMinutes),
      genres: movie.genres.join(", "),
      classification: movie.classification || "",
      status: movie.status,
    });
  }

  function resetForm() {
    setEditingId(null);
    setForm(EMPTY_FORM);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    const body = {
      title: form.title,
      durationMinutes: Number(form.durationMinutes),
      genres: form.genres.split(",").map((g) => g.trim()).filter(Boolean),
      classification: form.classification,
      status: form.status,
    };
    try {
      if (editingId) {
        await apiRequest(`/movies/${editingId}`, { method: "PUT", token, body });
      } else {
        await apiRequest("/movies", { method: "POST", token, body });
      }
      resetForm();
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Save failed");
    }
  }

  async function handleDelete(id: string) {
    setError("");
    try {
      await apiRequest(`/movies/${id}`, { method: "DELETE", token });
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Delete failed");
    }
  }

  return (
    <div>
      <h1>Movies</h1>

      <form onSubmit={handleSubmit} className="form-grid">
        <input placeholder="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
        <input
          type="number"
          placeholder="Duration (min)"
          value={form.durationMinutes}
          onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })}
          required
        />
        <input placeholder="Genres (comma separated)" value={form.genres} onChange={(e) => setForm({ ...form, genres: e.target.value })} />
        <input placeholder="Classification (PG, 18, ...)" value={form.classification} onChange={(e) => setForm({ ...form, classification: e.target.value })} />
        <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as Movie["status"] })}>
          <option value="coming_soon">Coming soon</option>
          <option value="now_showing">Now showing</option>
          <option value="archived">Archived</option>
        </select>
        <div>
          <button type="submit">{editingId ? "Update" : "Add"} Movie</button>
          {editingId && <button type="button" onClick={resetForm}>Cancel</button>}
        </div>
      </form>

      {error && <p className="error">{error}</p>}

      <table className="data-table">
        <thead>
          <tr><th>Title</th><th>Duration</th><th>Genres</th><th>Status</th><th></th></tr>
        </thead>
        <tbody>
          {movies.map((m) => (
            <tr key={m._id}>
              <td>{m.title}</td>
              <td>{m.durationMinutes} min</td>
              <td>{m.genres.join(", ")}</td>
              <td>{m.status}</td>
              <td>
                <button onClick={() => startEdit(m)}>Edit</button>
                <button onClick={() => handleDelete(m._id)}>Delete</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}