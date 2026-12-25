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

export interface Branch {
  _id: string;
  name: string;
  city: string;
  address: string;
}

export interface Screening {
  _id: string;
  startTime: string;
  endTime: string;
  status: "scheduled" | "cancelled";
  prices: { standard: number; premium?: number };
  movieId: { _id: string; title: string; posterUrl?: string; durationMinutes: number } | string;
  auditoriumId: { _id: string; name: string; type: string } | string;
  branchId: { _id: string; name: string; city: string } | string;
}

export type SeatStatus = "available" | "held" | "held_by_me" | "booked";

export interface Seat {
  label: string;
  rowLabel: string;
  seatClass: "standard" | "premium";
  status: SeatStatus;
  expiresAt?: string;
  groupStart?: boolean;
}

export interface SeatMapResponse {
  screeningId: string;
  auditorium: { name: string; type: string };
  seats: Seat[];
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: string;
  branchId: string | null;
}

export interface Booking {
  _id: string;
  screeningId: { _id: string; startTime: string } | string;
  seatLabels: string[];
  totalAmount: number;
  status: "confirmed" | "cancelled";
  paymentReference: string;
  usedAt: string | null;
  createdAt: string;
  guestName?: string | null;
  guestEmail?: string | null;
}

export interface Review {
  _id: string;
  rating: number;
  comment?: string;
  reviewerName: string;
  createdAt: string;
}

export interface MovieReviewsResponse {
  average: number | null;
  count: number;
  reviews: Review[];
}

export interface CastMember {
  name: string;
  character?: string;
  photoUrl?: string;
}