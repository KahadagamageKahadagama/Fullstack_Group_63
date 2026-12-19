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
  language: string;
  classification?: string;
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