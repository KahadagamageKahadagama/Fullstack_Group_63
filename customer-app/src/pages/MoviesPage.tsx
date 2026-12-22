import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api/client";
import HeroCarousel from "../components/HeroCarousel";
import type { Movie } from "../api/types";

function initials(title: string) {
  return title.split(" ").slice(0, 2).map((w) => w[0]).join("").toUpperCase();
}

function PosterCard({ movie }: { movie: Movie }) {
  return (
    <Link to={`/movies/${movie._id}`} className="poster-card">
      <div className="poster-art">
        {movie.posterUrl ? <img src={movie.posterUrl} alt={movie.title} /> : <span>{initials(movie.title)}</span>}
        {movie.classification && <span className="cert-badge cert-badge-overlay">{movie.classification}</span>}
      </div>
      <div className="poster-meta">
        <h3>{movie.title}</h3>
        <p>{movie.genres.slice(0, 2).join(" · ")}</p>
        <p className="poster-sub">{movie.durationMinutes} min</p>
      </div>
    </Link>
  );
}

export default function MoviesPage() {
  const [movies, setMovies] = useState<Movie[]>([]);
  const [genreFilter, setGenreFilter] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest<Movie[]>("/movies")
      .then(setMovies)
      .catch((err) => setError((err as Error).message));
  }, []);

  const genres = useMemo(() => {
    const set = new Set<string>();
    movies.forEach((m) => m.genres.forEach((g) => set.add(g)));
    return [...set].sort();
  }, [movies]);

  if (error) return <p className="error">{error}</p>;

  const filtered = genreFilter ? movies.filter((m) => m.genres.includes(genreFilter)) : movies;
  const nowShowing = filtered.filter((m) => m.status === "now_showing");
  const comingSoon = filtered.filter((m) => m.status === "coming_soon");
  const heroMovies = movies.filter((m) => m.status === "now_showing");

  return (
    <div>
      <HeroCarousel movies={heroMovies} />

      {genres.length > 0 && (
        <div className="genre-filter">
          <button className={genreFilter === "" ? "genre-chip active" : "genre-chip"} onClick={() => setGenreFilter("")}>
            All
          </button>
          {genres.map((g) => (
            <button
              key={g}
              className={genreFilter === g ? "genre-chip active" : "genre-chip"}
              onClick={() => setGenreFilter(g)}
            >
              {g}
            </button>
          ))}
        </div>
      )}

      <section>
        <h2 className="rack-title">Now Showing</h2>
        <div className="poster-rack">
          {nowShowing.map((m) => <PosterCard key={m._id} movie={m} />)}
          {nowShowing.length === 0 && <p>No movies match this filter.</p>}
        </div>
      </section>

      {comingSoon.length > 0 && (
        <section>
          <h2 className="rack-title">Coming Soon</h2>
          <div className="poster-rack">
            {comingSoon.map((m) => <PosterCard key={m._id} movie={m} />)}
          </div>
        </section>
      )}
    </div>
  );
}