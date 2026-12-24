export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: string;
  branchId: string | null;
}

export interface ValidateResult {
  message: string;
  seatLabels: string[];
}

export interface Movie {
  _id: string;
  title: string;
  status: string;
}

export interface Auditorium {
  _id: string;
  name: string;
  type: string;
  branchId: string;
  rows: { label: string; seatCount: number; seatClass: "standard" | "premium"; layout: "standard" | "center-aisle" | "couples" }[];
  capacity: number;
  isActive: boolean;
}

export interface Screening {
  _id: string;
  startTime: string;
  status: "scheduled" | "cancelled";
  prices: { standard: number; premium?: number };
  movieId: { _id: string; title: string } | string;
  auditoriumId: { _id: string; name: string } | string;
}

export interface Seat {
  label: string;
  rowLabel: string;
  seatClass: "standard" | "premium";
  status: "available" | "held" | "held_by_me" | "booked";
  groupStart?: boolean;
}

export interface SeatMapResponse {
  screeningId: string;
  auditorium: { name: string; type: string };
  seats: Seat[];
}

export interface StaffUser {
  id: string;
  name: string;
  email: string;
  role: string;
  branchId: string | null;
  isActive: boolean;
}

export interface DashboardScreening {
  screeningId: string;
  movieTitle: string;
  auditoriumName: string;
  startTime: string;
  capacity: number;
  seatsSold: number;
  occupancyPct: number;
  revenue: number;
}

export interface DashboardData {
  todayCount: number;
  upcomingCount: number;
  weekBookingsCount: number;
  weekRevenue: number;
  screenings: DashboardScreening[];
}

export interface ScreeningBooking {
  _id: string;
  customerName: string;
  customerEmail: string;
  isGuest: boolean;
  seatLabels: string[];
  totalAmount: number;
  status: "confirmed" | "cancelled";
  paymentReference: string;
  usedAt: string | null;
  createdAt: string;
}

export interface Branch {
  _id: string;
  name: string;
  city: string;
  address: string;
  phone?: string;
  isActive: boolean;
}

export interface RevenueDay {
  date: string;
  revenue: number;
  bookings: number;
}
export interface RevenueMovie {
  movieTitle: string;
  revenue: number;
  seatsSold: number;
}
export interface RevenueData {
  days: number;
  totalRevenue: number;
  totalBookings: number;
  daily: RevenueDay[];
  topMovies: RevenueMovie[];
}

export interface BranchReview {
  _id: string;
  movieTitle: string;
  reviewerName: string;
  reviewerEmail: string;
  rating: number;
  comment?: string;
  isHidden: boolean;
  createdAt: string;
}