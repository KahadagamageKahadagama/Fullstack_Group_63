import { useEffect, useState } from "react";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";
import type { DashboardData } from "../api/types";

export default function DashboardPage() {
  const { token, user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user?.branchId) return;
    apiRequest<DashboardData>(`/dashboard/${user.branchId}`, { token })
      .then(setData)
      .catch((err) => setError((err as Error).message));
  }, [token, user?.branchId]);

  if (error) return <p className="error">{error}</p>;
  if (!data) return <p>Loading dashboard...</p>;

  return (
    <div>
      <h1>Branch Dashboard</h1>

      <div className="stat-grid">
        <div className="stat-card">
          <span className="stat-value">{data.todayCount}</span>
          <span className="stat-label">Screenings today</span>
        </div>
        <div className="stat-card">
          <span className="stat-value">{data.upcomingCount}</span>
          <span className="stat-label">Upcoming (7 days)</span>
        </div>
        <div className="stat-card">
          <span className="stat-value">{data.weekBookingsCount}</span>
          <span className="stat-label">Bookings this week</span>
        </div>
        <div className="stat-card stat-card-accent">
          <span className="stat-value">Rs. {data.weekRevenue.toLocaleString()}</span>
          <span className="stat-label">Revenue this week</span>
        </div>
      </div>

      <h2>Upcoming Screenings</h2>
      <table className="data-table">
        <thead>
          <tr><th>Movie</th><th>Auditorium</th><th>Time</th><th>Occupancy</th><th>Revenue</th></tr>
        </thead>
        <tbody>
          {data.screenings.map((s) => (
            <tr key={s.screeningId}>
              <td>{s.movieTitle}</td>
              <td>{s.auditoriumName}</td>
              <td>{new Date(s.startTime).toLocaleString()}</td>
              <td>
                <div className="occupancy-bar">
                  <div className="occupancy-fill" style={{ width: `${s.occupancyPct}%` }} />
                </div>
                <span className="occupancy-label">{s.seatsSold}/{s.capacity} ({s.occupancyPct}%)</span>
              </td>
              <td>Rs. {s.revenue.toLocaleString()}</td>
            </tr>
          ))}
          {data.screenings.length === 0 && (
            <tr><td colSpan={5}>No upcoming screenings in the next 7 days.</td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
}