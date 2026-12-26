import { useState } from "react";
import type { FormEvent } from "react";
import { Navigate } from "react-router-dom";
import { apiRequest, ApiError } from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function AccountPage() {
  const { token, user, loading, refreshToken } = useAuth();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess("");
    if (newPassword !== confirmPassword) {
      setError("New password and confirmation do not match.");
      return;
    }
    setSaving(true);
    try {
      const res = await apiRequest<{ message: string; token: string }>("/auth/password", {
        method: "PATCH",
        token,
        body: { currentPassword, newPassword },
      });
      refreshToken(res.token);
      setSuccess("Password updated.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Update failed");
    } finally {
      setSaving(false);
    }
  }

  if (!loading && !user) return <Navigate to="/login?redirect=/account" replace />;
  if (!user) return <p>Loading...</p>;

  return (
    <div className="account-page">
      <h1>My Account</h1>
      <div className="account-readonly">
        <p><strong>Name:</strong> {user.name}</p>
        <p><strong>Email:</strong> {user.email}</p>
      </div>

      <h2>Change Password</h2>
      <form onSubmit={handleSubmit} className="auth-form">
        <label>Current password<input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required /></label>
        <label>New password<input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required minLength={8} /></label>
        <label>Confirm new password<input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required minLength={8} /></label>
        <p className="hint">Minimum 8 characters, with at least one letter and one number.</p>
        {error && <p className="error">{error}</p>}
        {success && <p className="success">{success}</p>}
        <button type="submit" disabled={saving}>{saving ? "Saving..." : "Update Password"}</button>
      </form>
    </div>
  );
}