import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { apiRequest, ApiError } from "../api/client";
import { useAuth } from "../context/AuthContext";
import type { Movie, TmdbResult, TmdbDetails, CastMember } from "../api/types";

const EMPTY_FORM = {
  title: "", durationMinutes: "", genres: "", castText: "", director: "", classification: "",
  status: "coming_soon" as Movie["status"], posterUrl: "", synopsis: "", trailerUrl: "",
};

function castToText(cast: CastMember[]) {
  return cast.map((c) => (c.character ? `${c.name} | ${c.character}` : c.name)).join("\n");
}

function textToCast(text: string, photoMap: Record<string, string>): CastMember[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [name, character] = line.split("|").map((s) => s.trim());
      return { name, character: character || undefined, photoUrl: photoMap[name] || undefined };
    });
}

export default function MoviesPage() {
  const { token } = useAuth();
  const [movies, setMovies] = useState<Movie[]>([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [castPhotoMap, setCastPhotoMap] = useState<Record<string, string>>({});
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
    const photoMap: Record<string, string> = {};
    (movie.cast || []).forEach((c) => {
      if (c.photoUrl) photoMap[c.name] = c.photoUrl;
    });
    setCastPhotoMap(photoMap);
    setForm({
      title: movie.title,
      durationMinutes: String(movie.durationMinutes),
      genres: movie.genres.join(", "),
      castText: castToText(movie.cast || []),
      director: movie.director || "",
      classification: movie.classification || "",
      status: movie.status,
      posterUrl: movie.posterUrl || "",
      synopsis: movie.synopsis || "",
      trailerUrl: movie.trailerUrl || "",
    });
  }
  function resetForm() {
    setEditingId(null);
    setCastPhotoMap({});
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
      const photoMap: Record<string, string> = {};
      details.cast.forEach((c) => {
        if (c.photoUrl) photoMap[c.name] = c.photoUrl;
      });
      setCastPhotoMap(photoMap);
      setForm({
        title: details.title,
        durationMinutes: String(details.durationMinutes),
        genres: details.genres.join(", "),
        castText: castToText(details.cast),
        director: details.director,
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
      cast: textToCast(form.castText, castPhotoMap),
      director: form.director,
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

      <form onSubmit={handleSubmit} className="form-grid movie-form-grid">
        <input placeholder="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
        <input
          type="number"
          placeholder="Duration (min)"
          value={form.durationMinutes}
          onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })}
          required
        />
        <input placeholder="Genres (comma separated)" value={form.genres} onChange={(e) => setForm({ ...form, genres: e.target.value })} />
        <input placeholder="Director" value={form.director} onChange={(e) => setForm({ ...form, director: e.target.value })} />
        <input placeholder="Classification (PG, 18, ...)" value={form.classification} onChange={(e) => setForm({ ...form, classification: e.target.value })} />
        <input placeholder="Poster URL" value={form.posterUrl} onChange={(e) => setForm({ ...form, posterUrl: e.target.value })} />
        <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as Movie["status"] })}>
          <option value="coming_soon">Coming soon</option>
          <option value="now_showing">Now showing</option>
          <option value="archived">Archived</option>
        </select>

        <label className="cast-field-label">
          Cast (one per line: Name | Character — character is optional)
          <textarea
            value={form.castText}
            onChange={(e) => setForm({ ...form, castText: e.target.value })}
            rows={6}
            placeholder={"Dwayne Johnson | Dr. Smolder Bravestone\nKevin Hart | Franklin Finbar"}
          />
        </label>

        <div>
          <button type="submit">{editingId ? "Update" : "Add"} Movie</button>
          {editingId && <button type="button" onClick={resetForm}>Cancel</button>}
        </div>
      </form>

      {error && <p className="error">{error}</p>}

      <table className="data-table">
        <thead>
          <tr><th>Title</th><th>Duration</th><th>Director</th><th>Cast</th><th>Status</th><th></th></tr>
        </thead>
        <tbody>
          {movies.map((m) => (
            <tr key={m._id}>
              <td>{m.title}</td>
              <td>{m.durationMinutes} min</td>
              <td>{m.director || "—"}</td>
              <td>{(m.cast || []).length} member(s)</td>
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