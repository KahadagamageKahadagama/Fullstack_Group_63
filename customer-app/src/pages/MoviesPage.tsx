import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api/client";
import type { Movie } from "../api/types";

function initials(title: string) {
  return title.split(" ").slice(0, 2).map((w) => w[0]).join("").toUpperCase();
}

function PosterCard({ movie }: { movie: Movie }) {
  return (
    <Link to={`/movies/${movie._id}/screenings`} className="poster-card">
      <div className="poster-art">
        {movie.posterUrl ? <img src={movie.posterUrl} alt={movie.title} /> : <span>{initials(movie.title)}</span>}
      </div>
      <div className="poster-meta">
        <h3>{movie.title}</h3>
        <p>{movie.genres.slice(0, 2).join(" · ")}</p>
        <p className="poster-sub">{movie.durationMinutes} min · {movie.classification || "Unrated"}</p>
      </div>
    </Link>
  );
}

export default function MoviesPage() {
  const [movies, setMovies] = useState<Movie[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest<Movie[]>("/movies")
      .then(setMovies)
      .catch((err) => setError((err as Error).message));
  }, []);

  if (error) return <p className="error">{error}</p>;

  const nowShowing = movies.filter((m) => m.status === "now_showing");
  const comingSoon = movies.filter((m) => m.status === "coming_soon");
  const featured = nowShowing[0];

  return (
    <div>
      {featured && (
        <section className="hero">
          <div className="hero-art">{initials(featured.title)}</div>
          <div className="hero-copy">
            <p className="eyebrow-free">Now showing</p>
            <h1>{featured.title}</h1>
            <p>{featured.genres.join(", ")} · {featured.durationMinutes} min</p>
            <Link to={`/movies/${featured._id}/screenings`} className="hero-cta">Book tickets</Link>
          </div>
        </section>
      )}

      <section>
        <h2 className="rack-title">Now Showing</h2>
        <div className="poster-rack">
          {nowShowing.map((m) => <PosterCard key={m._id} movie={m} />)}
          {nowShowing.length === 0 && <p>No movies are currently showing.</p>}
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