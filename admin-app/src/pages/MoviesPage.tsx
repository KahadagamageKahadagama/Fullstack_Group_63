import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { apiRequest, ApiError } from "../api/client";
import { useAuth } from "../context/AuthContext";
import type { Movie, TmdbResult, TmdbDetails } from "../api/types";

const EMPTY_FORM = {
  title: "", durationMinutes: "", genres: "", cast: "", classification: "",
  status: "coming_soon" as Movie["status"], posterUrl: "", synopsis: "", trailerUrl: "",
};

export default function MoviesPage() {
  const { token } = useAuth();
  const [movies, setMovies] = useState<Movie[]>([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<TmdbResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [importing, setImporting] = useState<number | null>(null);

  function load() {
    apiRequest<Movie[]>("/movies").then(setMovies).catch((err) => setError((err as Error).message));
  }
  useEffect(load, []);

  function startEdit(movie: Movie) {
    setEditingId(movie._id);
    setForm({
      title: movie.title,
      durationMinutes: String(movie.durationMinutes),
      genres: movie.genres.join(", "),
      cast: (movie.cast || []).join(", "),
      classification: movie.classification || "",
      status: movie.status,
      posterUrl: movie.posterUrl || "",
      synopsis: movie.synopsis || "",
      trailerUrl: movie.trailerUrl || "",
    });
  }
  function resetForm() {
    setEditingId(null);
    setForm(EMPTY_FORM);
  }

  async function handleSearch(e: FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    setError("");
    try {
      const res = await apiRequest<TmdbResult[]>(`/movies/tmdb/search?query=${encodeURIComponent(query)}`, { token });
      setResults(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Search failed");
    } finally {
      setSearching(false);
    }
  }

  async function handleImport(tmdbId: number) {
    setImporting(tmdbId);
    setError("");
    try {
      const details = await apiRequest<TmdbDetails>(`/movies/tmdb/${tmdbId}`, { token });
      setForm({
        title: details.title,
        durationMinutes: String(details.durationMinutes),
        genres: details.genres.join(", "),
        cast: "",
        classification: "",
        status: "coming_soon",
        posterUrl: details.posterUrl || "",
        synopsis: details.synopsis,
        trailerUrl: details.trailerUrl || "",
      });
      setResults([]);
      setQuery("");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Import failed");
    } finally {
      setImporting(null);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    const body = {
      title: form.title,
      durationMinutes: Number(form.durationMinutes),
      genres: form.genres.split(",").map((g) => g.trim()).filter(Boolean),
      cast: form.cast.split(",").map((c) => c.trim()).filter(Boolean),
      classification: form.classification,
      status: form.status,
      posterUrl: form.posterUrl,
      synopsis: form.synopsis,
      trailerUrl: form.trailerUrl,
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

      <section className="tmdb-panel">
        <h2>Import from TMDB</h2>
        <form onSubmit={handleSearch} className="form-grid">
          <input placeholder="Search a movie title..." value={query} onChange={(e) => setQuery(e.target.value)} />
          <button type="submit" disabled={searching}>{searching ? "Searching..." : "Search"}</button>
        </form>
        {results.length > 0 && (
          <div className="tmdb-results">
            {results.slice(0, 8).map((r) => (
              <div key={r.tmdbId} className="tmdb-result">
                {r.posterUrl && <img src={r.posterUrl} alt={r.title} />}
                <div>
                  <strong>{r.title}</strong>
                  <p>{r.releaseDate?.slice(0, 4)}</p>
                </div>
                <button onClick={() => handleImport(r.tmdbId)} disabled={importing === r.tmdbId}>
                  {importing === r.tmdbId ? "Importing..." : "Import"}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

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
        <input placeholder="Cast (comma separated)" value={form.cast} onChange={(e) => setForm({ ...form, cast: e.target.value })} />
        <input placeholder="Classification (PG, 18, ...)" value={form.classification} onChange={(e) => setForm({ ...form, classification: e.target.value })} />
        <input placeholder="Poster URL" value={form.posterUrl} onChange={(e) => setForm({ ...form, posterUrl: e.target.value })} />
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