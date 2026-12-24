import { useEffect, useState } from "react";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";
import type { RevenueData } from "../api/types";

const RANGES = [7, 30, 90];

export default function RevenuePage() {
  const { token, user } = useAuth();
  const [days, setDays] = useState(30);
  const [data, setData] = useState<RevenueData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user?.branchId) return;
    apiRequest<RevenueData>(`/dashboard/${user.branchId}/revenue?days=${days}`, { token })
      .then(setData)
      .catch((err) => setError((err as Error).message));
  }, [token, user?.branchId, days]);

  if (error) return <p className="error">{error}</p>;
  if (!data) return <p>Loading...</p>;

  const maxDayRevenue = Math.max(1, ...data.daily.map((d) => d.revenue));

  return (
    <div>
      <h1>Sales & Revenue</h1>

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
          <span className="stat-value">
            Rs. {data.totalBookings ? Math.round(data.totalRevenue / data.totalBookings).toLocaleString() : 0}
          </span>
          <span className="stat-label">Avg. per booking</span>
        </div>
      </div>

      <h2>Daily Revenue</h2>
      {data.daily.length === 0 && <p>No bookings in this period.</p>}
      <div className="revenue-chart">
        {data.daily.map((d) => (
          <div key={d.date} className="revenue-bar-col">
            <div className="revenue-bar" style={{ height: `${Math.max(4, (d.revenue / maxDayRevenue) * 140)}px` }} title={`Rs. ${d.revenue}`} />
            <span className="revenue-bar-label">{d.date.slice(5)}</span>
          </div>
        ))}
      </div>

      <h2>Top Movies by Revenue</h2>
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