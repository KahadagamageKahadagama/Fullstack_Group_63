import { useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api/client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiRequest<{ message: string }>("/auth/forgot-password", { method: "POST", body: { email } });
      setMessage(res.message);
    } catch {
      setMessage("If that email is registered, a reset link has been sent.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-form">
      <h1>Forgot Password</h1>
      <form onSubmit={handleSubmit}>
        <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
        <button type="submit" disabled={submitting}>{submitting ? "Sending..." : "Send Reset Link"}</button>
      </form>
      {message && <p className="success">{message}</p>}
      <p><Link to="/login">Back to login</Link></p>
    </div>
  );
}