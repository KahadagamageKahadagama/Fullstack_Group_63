import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api/client";
import type { Movie } from "../api/types";

export default function MoviesPage() {
  const [movies, setMovies] = useState<Movie[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest<Movie[]>("/movies?status=now_showing")
      .then(setMovies)
      .catch((err) => setError((err as Error).message));
  }, []);

  if (error) return <p className="error">{error}</p>;

  return (
    <div>
      <h1>Now Showing</h1>
      <div className="movie-grid">
        {movies.map((movie) => (
          <Link key={movie._id} to={`/movies/${movie._id}/screenings`} className="movie-card">
            <h3>{movie.title}</h3>
            <p>{movie.durationMinutes} min · {movie.classification || "Unrated"}</p>
            <p>{movie.genres.join(", ")}</p>
          </Link>
        ))}
        {movies.length === 0 && <p>No movies are currently showing.</p>}
      </div>
    </div>
  );
}