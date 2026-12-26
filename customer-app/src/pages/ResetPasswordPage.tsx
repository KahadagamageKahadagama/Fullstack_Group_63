import { useState } from "react";
import type { FormEvent } from "react";
import { useSearchParams, useNavigate, Link } from "react-router-dom";
import { apiRequest, ApiError } from "../api/client";

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";
  const navigate = useNavigate();
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest("/auth/reset-password", { method: "POST", body: { token, newPassword } });
      setSuccess(true);
      setTimeout(() => navigate("/login"), 2500);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not reset password");
    } finally {
      setSubmitting(false);
    }
  }

  if (!token) return <p className="error">This reset link is missing its token.</p>;

  return (
    <div className="auth-form">
      <h1>Reset Password</h1>
      {success ? (
        <p className="success">Password reset. Redirecting to login...</p>
      ) : (
        <form onSubmit={handleSubmit}>
          <label>New password<input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required minLength={8} /></label>
          <label>Confirm new password<input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required minLength={8} /></label>
          <p className="hint">Minimum 8 characters, with at least one letter and one number.</p>
          {error && <p className="error">{error}</p>}
          <button type="submit" disabled={submitting}>{submitting ? "Resetting..." : "Reset Password"}</button>
        </form>
      )}
      <p><Link to="/login">Back to login</Link></p>
    </div>
  );
}