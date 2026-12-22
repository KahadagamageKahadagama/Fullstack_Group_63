import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { apiRequest } from "../api/client";
import type { Movie } from "../api/types";

export default function MovieDetailPage() {
  const { movieId } = useParams<{ movieId: string }>();
  const [movie, setMovie] = useState<Movie | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!movieId) return;
    apiRequest<Movie>(`/movies/${movieId}`)
      .then(setMovie)
      .catch((err) => setError((err as Error).message));
  }, [movieId]);

  if (error) return <p className="error">{error}</p>;
  if (!movie) return <p>Loading...</p>;

  return (
    <div className="movie-detail">
      <div className="movie-detail-poster">
        {movie.posterUrl ? (
          <img src={movie.posterUrl} alt={movie.title} />
        ) : (
          <div className="poster-art poster-art-large">
            <span>{movie.title.split(" ").slice(0, 2).map((w) => w[0]).join("").toUpperCase()}</span>
          </div>
        )}
      </div>
      <div className="movie-detail-info">
        <div className="movie-detail-header">
          {movie.classification && <span className="cert-badge">{movie.classification}</span>}
          <span className={`status-pill status-${movie.status}`}>
            {movie.status === "now_showing" ? "Now Showing" : movie.status === "coming_soon" ? "Coming Soon" : "Archived"}
          </span>
        </div>
        <h1>{movie.title}</h1>
        <p className="movie-meta-line">
          {movie.genres.join(", ")} · {movie.durationMinutes} min · {movie.language}
        </p>
        {movie.synopsis && <p className="movie-synopsis">{movie.synopsis}</p>}
        <div className="movie-detail-actions">
          <Link to={`/movies/${movie._id}/screenings`} className="hero-cta">Book Tickets</Link>
          {movie.trailerUrl && (
            <a href={movie.trailerUrl} target="_blank" rel="noreferrer" className="trailer-link">
              Watch Trailer
            </a>
          )}
        </div>
      </div>
    </div>
  );
}