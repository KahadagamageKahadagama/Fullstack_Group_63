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