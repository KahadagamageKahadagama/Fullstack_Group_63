const TMDB_BASE = "https://api.themoviedb.org/3";
const IMG_BASE = "https://image.tmdb.org/t/p/w500";
const PROFILE_BASE = "https://image.tmdb.org/t/p/w185";

function tmdbHeaders() {
  return { Authorization: `Bearer ${process.env.TMDB_READ_TOKEN}`, Accept: "application/json" };
}

async function search(query) {
  const res = await fetch(`${TMDB_BASE}/search/movie?query=${encodeURIComponent(query)}&include_adult=false`, {
    headers: tmdbHeaders(),
  });
  if (!res.ok) throw new Error(`TMDB search failed (${res.status})`);
  const data = await res.json();
  return data.results.map((m) => ({
    tmdbId: m.id,
    title: m.title,
    releaseDate: m.release_date || null,
    posterUrl: m.poster_path ? `${IMG_BASE}${m.poster_path}` : null,
    synopsis: m.overview,
  }));
}

async function getDetails(tmdbId) {
  const res = await fetch(`${TMDB_BASE}/movie/${tmdbId}?append_to_response=videos,credits`, { headers: tmdbHeaders() });
  if (!res.ok) throw new Error(`TMDB lookup failed (${res.status})`);
  const m = await res.json();
  const trailer = (m.videos?.results || []).find((v) => v.site === "YouTube" && v.type === "Trailer");

  const cast = (m.credits?.cast || [])
    .sort((a, b) => a.order - b.order)
    .slice(0, 10)
    .map((c) => ({
      name: c.name,
      character: c.character || "",
      photoUrl: c.profile_path ? `${PROFILE_BASE}${c.profile_path}` : null,
    }));

  const director = (m.credits?.crew || []).find((c) => c.job === "Director")?.name || "";

  return {
    tmdbId: m.id,
    title: m.title,
    synopsis: m.overview,
    durationMinutes: m.runtime || 100,
    genres: (m.genres || []).map((g) => g.name),
    cast,
    director,
    language: m.original_language === "en" ? "English" : m.original_language,
    releaseDate: m.release_date || null,
    posterUrl: m.poster_path ? `${IMG_BASE}${m.poster_path}` : null,
    trailerUrl: trailer ? `https://www.youtube.com/watch?v=${trailer.key}` : null,
  };
}

module.exports = { search, getDetails };