import { useEffect, useState } from "react";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";
import type { PerformanceData } from "../api/types";

const RANGES = [7, 30, 90];

export default function PerformancePage() {
  const { token } = useAuth();
  const [days, setDays] = useState(30);
  const [data, setData] = useState<PerformanceData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest<PerformanceData>(`/dashboard/admin/overview?days=${days}`, { token })
      .then(setData)
      .catch((err) => setError((err as Error).message));
  }, [token, days]);

  if (error) return <p className="error">{error}</p>;
  if (!data) return <p>Loading...</p>;

  const maxBranchRevenue = Math.max(1, ...data.branchPerformance.map((b) => b.revenue));

  return (
    <div>
      <h1>Franchise Performance</h1>

      <div className="range-pills">
        {RANGES.map((r) => (
          <button key={r} className={days === r ? "range-pill active" : "range-pill"} onClick={() => setDays(r)}>
            Last {r} days
          </button>
        ))}
      </div>

      <div className="stat-grid">
        <div className="stat-card stat-card-accent">
          <span className="stat-value">Rs. {data.totalRevenue.toLocaleString()}</span>
          <span className="stat-label">Total revenue ({data.days}d)</span>
        </div>
        <div className="stat-card">
          <span className="stat-value">{data.totalBookings}</span>
          <span className="stat-label">Bookings ({data.days}d)</span>
        </div>
        <div className="stat-card">
          <span className="stat-value">{data.branchCount}</span>
          <span className="stat-label">Active branches</span>
        </div>
      </div>

      <h2>Revenue by Branch</h2>
      <div className="branch-bars">
        {data.branchPerformance.map((b) => (
          <div key={b.branchId} className="branch-bar-row">
            <span className="branch-bar-label">{b.branchName}</span>
            <div className="branch-bar-track">
              <div className="branch-bar-fill" style={{ width: `${(b.revenue / maxBranchRevenue) * 100}%` }} />
            </div>
            <span className="branch-bar-value">Rs. {b.revenue.toLocaleString()} ({b.bookings})</span>
          </div>
        ))}
        {data.branchPerformance.length === 0 && <p>No branch data yet.</p>}
      </div>

      <h2>Top Movies Across the Franchise</h2>
      <table className="data-table">
        <thead>
          <tr><th>Movie</th><th>Seats Sold</th><th>Revenue</th></tr>
        </thead>
        <tbody>
          {data.topMovies.map((m) => (
            <tr key={m.movieTitle}>
              <td>{m.movieTitle}</td>
              <td>{m.seatsSold}</td>
              <td>Rs. {m.revenue.toLocaleString()}</td>
            </tr>
          ))}
          {data.topMovies.length === 0 && <tr><td colSpan={3}>No data yet.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}