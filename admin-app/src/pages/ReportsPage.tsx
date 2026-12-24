import { useEffect, useState } from "react";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";
import type { PerformanceData } from "../api/types";

export default function ReportsPage() {
  const { token } = useAuth();
  const [data, setData] = useState<PerformanceData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest<PerformanceData>("/dashboard/admin/overview?days=30", { token })
      .then(setData)
      .catch((err) => setError((err as Error).message));
  }, [token]);

  if (error) return <p className="error">{error}</p>;
  if (!data) return <p>Loading...</p>;

  function downloadCsv() {
    const rows = [
      ["Report", "Franchise Analytics (last 30 days)"],
      [],
      ["Branch", "Revenue", "Bookings"],
      ...data!.branchPerformance.map((b) => [b.branchName, String(b.revenue), String(b.bookings)]),
      [],
      ["Movie", "Seats Sold", "Revenue"],
      ...data!.topMovies.map((m) => [m.movieTitle, String(m.seatsSold), String(m.revenue)]),
    ];
    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "franchise-analytics-30d.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <h1>Reports & Analytics</h1>
      <p className="hint">Summary analytics over the last 30 days, exportable as CSV for further analysis.</p>
      <button onClick={downloadCsv} className="export-btn">Export CSV</button>

      <h2>Branch Summary</h2>
      <table className="data-table">
        <thead>
          <tr><th>Branch</th><th>Revenue</th><th>Bookings</th></tr>
        </thead>
        <tbody>
          {data.branchPerformance.map((b) => (
            <tr key={b.branchId}>
              <td>{b.branchName}</td>
              <td>Rs. {b.revenue.toLocaleString()}</td>
              <td>{b.bookings}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>Movie Summary</h2>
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
        </tbody>
      </table>
    </div>
  );
}