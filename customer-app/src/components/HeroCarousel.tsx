import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { Movie } from "../api/types";

function initials(title: string) {
  return title.split(" ").slice(0, 2).map((w) => w[0]).join("").toUpperCase();
}

const AUTO_ADVANCE_MS = 6000;

export default function HeroCarousel({ movies }: { movies: Movie[] }) {
  const [index, setIndex] = useState(0);
  const slides = movies.slice(0, 5);

  useEffect(() => {
    if (slides.length < 2) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % slides.length), AUTO_ADVANCE_MS);
    return () => clearInterval(timer);
  }, [slides.length]);

  if (slides.length === 0) return null;
  const movie = slides[index];

  return (
    <section className="hero-carousel">
      {movie.posterUrl ? (
        <img src={movie.posterUrl} alt="" className="hero-bg" key={movie._id} />
      ) : (
        <div className="hero-bg hero-bg-fallback">{initials(movie.title)}</div>
      )}
      <div className="hero-scrim" />

      <div className="hero-content">
        <p className="eyebrow-free">Now showing</p>
        <h1>{movie.title}</h1>
        <p>{movie.genres.join(", ")} · {movie.durationMinutes} min</p>
        <Link to={`/movies/${movie._id}`} className="hero-cta">View details</Link>
      </div>

      {slides.length > 1 && (
        <>
          <button className="hero-nav hero-nav-prev" onClick={() => setIndex((i) => (i - 1 + slides.length) % slides.length)} aria-label="Previous">
            ‹
          </button>
          <button className="hero-nav hero-nav-next" onClick={() => setIndex((i) => (i + 1) % slides.length)} aria-label="Next">
            ›
          </button>
          <div className="hero-dots">
            {slides.map((_, i) => (
              <button
                key={i}
                className={i === index ? "hero-dot active" : "hero-dot"}
                onClick={() => setIndex(i)}
                aria-label={`Go to slide ${i + 1}`}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}