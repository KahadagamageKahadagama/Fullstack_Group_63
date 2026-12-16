import { useState, useCallback } from "react";
import type { FormEvent } from "react";
import { apiRequest, ApiError } from "../api/client";
import { useAuth } from "../context/AuthContext";
import QrScanner from "../components/QrScanner";
import type { ValidateResult } from "../api/types";

interface QrPayload {
  bookingId: string;
  token: string;
}

export default function TicketingPage() {
  const { token } = useAuth();
  const [mode, setMode] = useState<"camera" | "manual">("camera");
  const [raw, setRaw] = useState("");
  const [result, setResult] = useState<ValidateResult | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const validate = useCallback(
    async (text: string) => {
      setResult(null);
      setError("");

      let payload: QrPayload;
      try {
        payload = JSON.parse(text);
        if (!payload.bookingId || !payload.token) throw new Error();
      } catch {
        setError("That doesn't look like a valid ticket QR payload.");
        return;
      }

      setLoading(true);
      try {
        const res = await apiRequest<ValidateResult>("/bookings/validate", {
          method: "POST",
          token,
          body: payload,
        });
        setResult(res);
        setRaw("");
      } catch (err) {
        setError(err instanceof ApiError ? err.message : "Validation failed");
      } finally {
        setLoading(false);
      }
    },
    [token]
  );

  function handleManualSubmit(e: FormEvent) {
    e.preventDefault();
    validate(raw);
  }

  return (
    <div>
      <h1>Ticket Validation</h1>

      <div className="mode-toggle">
        <button className={mode === "camera" ? "active" : ""} onClick={() => setMode("camera")}>Scan camera</button>
        <button className={mode === "manual" ? "active" : ""} onClick={() => setMode("manual")}>Manual entry</button>
      </div>

      {mode === "camera" ? (
        <QrScanner onDecode={validate} />
      ) : (
        <form onSubmit={handleManualSubmit} className="auth-form">
          <label>
            QR payload
            <textarea
              value={raw}
              onChange={(e) => setRaw(e.target.value)}
              rows={3}
              placeholder='{"bookingId":"...","token":"..."}'
              required
            />
          </label>
          <button type="submit" disabled={loading}>{loading ? "Checking..." : "Validate"}</button>
        </form>
      )}

      {loading && mode === "camera" && <p>Checking...</p>}
      {result && (
        <div className="result result-ok">
          <strong>{result.message}</strong>
          <p>Seats: {result.seatLabels.join(", ")}</p>
        </div>
      )}
      {error && <div className="result result-error">{error}</div>}
    </div>
  );
}