import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { apiRequest, ApiError } from "../api/client";
import { useAuth } from "../context/AuthContext";
import type { Movie, MovieReviewsResponse } from "../api/types";

export default function MovieDetailPage() {
  const { movieId } = useParams<{ movieId: string }>();
  const { token, user } = useAuth();
  const [movie, setMovie] = useState<Movie | null>(null);
  const [reviewData, setReviewData] = useState<MovieReviewsResponse | null>(null);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState("");
  const [reviewSuccess, setReviewSuccess] = useState("");
  const [error, setError] = useState("");

  function loadReviews() {
    if (!movieId) return;
    apiRequest<MovieReviewsResponse>(`/reviews/movie/${movieId}`).then(setReviewData);
  }

  useEffect(() => {
    if (!movieId) return;
    apiRequest<Movie>(`/movies/${movieId}`).then(setMovie).catch((err) => setError((err as Error).message));
    loadReviews();
  }, [movieId]);

  async function submitReview() {
    if (!movieId || rating === 0) return;
    setSubmitting(true);
    setReviewError("");
    setReviewSuccess("");
    try {
      await apiRequest("/reviews", { method: "POST", token, body: { movieId, rating, comment } });
      setReviewSuccess("Thanks for your review!");
      setRating(0);
      setComment("");
      loadReviews();
    } catch (err) {
      setReviewError(err instanceof ApiError ? err.message : "Could not submit review");
    } finally {
      setSubmitting(false);
    }
  }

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
          {reviewData?.average !== null && reviewData && (
            <span className="rating-pill">★ {reviewData.average} ({reviewData.count})</span>
          )}
        </div>
        <h1>{movie.title}</h1>
        <p className="movie-meta-line">
          {movie.genres.join(", ")} · {movie.durationMinutes} min · {movie.language}
        </p>
        {movie.director && <p className="director-line">Directed by <strong>{movie.director}</strong></p>}
        {movie.synopsis && <p className="movie-synopsis">{movie.synopsis}</p>}

        <div className="movie-detail-actions">
          <Link to={`/movies/${movie._id}/screenings`} className="hero-cta">Book Tickets</Link>
          {movie.trailerUrl && (
            <a href={movie.trailerUrl} target="_blank" rel="noreferrer" className="trailer-link">Watch Trailer</a>
          )}
        </div>
      </div>

      {movie.cast && movie.cast.length > 0 && (
        <div className="cast-section">
          <h2>Cast</h2>
          <div className="cast-scroll">
            {movie.cast.map((member) => (
              <div key={member.name} className="cast-chip">
                {member.photoUrl ? (
                  <img src={member.photoUrl} alt={member.name} className="cast-avatar-img" />
                ) : (
                  <div className="cast-avatar">
                    {member.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}
                  </div>
                )}
                <span className="cast-name">{member.name}</span>
                {member.character && <span className="cast-role">{member.character}</span>}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="reviews-section">
        <h2>Reviews</h2>

        {user && (
          <div className="review-form">
            <div className="star-picker">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  className={n <= rating ? "star active" : "star"}
                  onClick={() => setRating(n)}
                  type="button"
                  aria-label={`Rate ${n} stars`}
                >
                  ★
                </button>
              ))}
            </div>
            <textarea
              placeholder="Share your thoughts (optional)"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={3}
            />
            {reviewError && <p className="error">{reviewError}</p>}
            {reviewSuccess && <p className="success">{reviewSuccess}</p>}
            <button onClick={submitReview} disabled={rating === 0 || submitting} className="hero-cta review-submit">
              {submitting ? "Submitting..." : "Submit Review"}
            </button>
          </div>
        )}
        {!user && <p className="hint">Log in with a confirmed booking for this movie to leave a review.</p>}

        <div className="review-list">
          {reviewData?.reviews.map((r) => (
            <div key={r._id} className="review-card">
              <div className="review-card-top">
                <strong>{r.reviewerName}</strong>
                <span className="review-stars">{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</span>
              </div>
              {r.comment && <p>{r.comment}</p>}
              <span className="review-date">{new Date(r.createdAt).toLocaleDateString()}</span>
            </div>
          ))}
          {reviewData && reviewData.reviews.length === 0 && <p>No reviews yet. Be the first!</p>}
        </div>
      </div>
    </div>
  );
}