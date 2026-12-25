export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: string;
  branchId: string | null;
}

export interface Branch {
  _id: string;
  name: string;
  city: string;
  address: string;
  phone?: string;
  isActive: boolean;
}

export interface CastMember {
  name: string;
  character?: string;
  photoUrl?: string | null;
}

export interface Movie {
  _id: string;
  title: string;
  synopsis?: string;
  durationMinutes: number;
  genres: string[];
  cast?: CastMember[];
  director?: string;
  language: string;
  classification?: string;
  posterUrl?: string;
  trailerUrl?: string;
  status: "coming_soon" | "now_showing" | "archived";
}

export interface StaffUser {
  id: string;
  name: string;
  email: string;
  role: string;
  branchId: string | null;
  isActive: boolean;
}

export interface TmdbResult {
  tmdbId: number;
  title: string;
  releaseDate: string | null;
  posterUrl: string | null;
  synopsis: string;
}
export interface TmdbDetails extends TmdbResult {
  durationMinutes: number;
  genres: string[];
  cast: CastMember[];
  director: string;
  language: string;
  trailerUrl: string | null;
}