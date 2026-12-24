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

export interface Movie {
  _id: string;
  title: string;
  synopsis?: string;
  durationMinutes: number;
  genres: string[];
  cast?: string[];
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
  language: string;
  trailerUrl: string | null;
}

export interface BranchPerformance {
  branchId: string;
  branchName: string;
  revenue: number;
  bookings: number;
}
export interface PerformanceMovie {
  movieTitle: string;
  revenue: number;
  seatsSold: number;
}
export interface PerformanceData {
  days: number;
  totalRevenue: number;
  totalBookings: number;
  branchCount: number;
  branchPerformance: BranchPerformance[];
  topMovies: PerformanceMovie[];
}