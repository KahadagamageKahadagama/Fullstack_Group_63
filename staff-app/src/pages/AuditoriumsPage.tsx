import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { apiRequest, ApiError } from "../api/client";
import { useAuth } from "../context/AuthContext";
import type { Auditorium } from "../api/types";

interface RowForm {
  label: string;
  seatCount: string;
  seatClass: "standard" | "premium";
  layout: "standard" | "center-aisle" | "couples";
}

interface PreviewSeat {
  label: string;
  seatClass: "standard" | "premium";
  groupStart: boolean;
}

const EMPTY_ROW: RowForm = { label: "", seatCount: "10", seatClass: "standard", layout: "standard" };

// Mirrors backend/src/utils/expandSeats.js so the preview matches exactly
// what the real seat map will look like once this auditorium is saved.
function previewRow(row: RowForm): PreviewSeat[] {
  const count = Math.max(0, Number(row.seatCount) || 0);
  const label = row.label.toUpperCase() || "?";
  const seats: PreviewSeat[] = [];

  if (row.layout === "couples") {
    const pairCount = Math.ceil(count / 2);
    for (let pair = 1; pair <= pairCount; pair++) {
      const remaining = count - (pair - 1) * 2;
      const seatsInPair = Math.min(2, remaining);
      for (let s = 1; s <= seatsInPair; s++) {
        seats.push({ label: `${label}${pair}-${s}`, seatClass: row.seatClass, groupStart: s === 1 });
      }
    }
  } else if (row.layout === "center-aisle") {
    const half = Math.ceil(count / 2);
    for (let n = 1; n <= count; n++) {
      seats.push({ label: `${label}${n}`, seatClass: row.seatClass, groupStart: n === half + 1 });
    }
  } else {
    for (let n = 1; n <= count; n++) {
      seats.push({ label: `${label}${n}`, seatClass: row.seatClass, groupStart: false });
    }
  }
  return seats;
}

export default function AuditoriumsPage() {
  const { token, user } = useAuth();
  const [auditoriums, setAuditoriums] = useState<Auditorium[]>([]);
  const [name, setName] = useState("");
  const [type, setType] = useState("standard");
  const [rows, setRows] = useState<RowForm[]>([{ ...EMPTY_ROW }]);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  function load() {
    apiRequest<Auditorium[]>("/auditoriums", { token }).then(setAuditoriums).catch((err) => setError((err as Error).message));
  }
  useEffect(load, [token]);

  function updateRow(index: number, patch: Partial<RowForm>) {
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  }
  function addRow() {
    setRows((prev) => [...prev, { ...EMPTY_ROW, label: "" }]);
  }
  function removeRow(index: number) {
    setRows((prev) => prev.filter((_, i) => i !== index));
  }

  const previewRows = rows.filter((r) => r.label.trim()).map((r) => ({ label: r.label.toUpperCase(), seats: previewRow(r) }));
  const totalCapacity = rows.reduce((sum, r) => sum + (Number(r.seatCount) || 0), 0);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess("");
    try {
      await apiRequest("/auditoriums", {
        method: "POST",
        token,
        body: {
          branchId: user?.branchId,
          name,
          type,
          rows: rows.map((r) => ({
            label: r.label.toUpperCase(),
            seatCount: Number(r.seatCount),
            seatClass: r.seatClass,
            layout: r.layout,
          })),
        },
      });
      setSuccess(`Created "${name}" with ${totalCapacity} seats.`);
      setName("");
      setRows([{ ...EMPTY_ROW }]);
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Save failed");
    }
  }

  return (
    <div>
      <h1>Auditoriums</h1>

      <div className="aud-builder">
        <form onSubmit={handleSubmit} className="auth-form aud-form">
          <label>
            Name
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Screen 1" required />
          </label>
          <label>
            Type
            <select value={type} onChange={(e) => setType(e.target.value)}>
              <option value="standard">Standard</option>
              <option value="premium">Premium</option>
              <option value="vip">VIP</option>
              <option value="large_format">Large format (IMAX-style)</option>
            </select>
          </label>

          <h3>Rows</h3>
          <p className="hint">
            Add one row per physical seating row. The preview on the right updates live as you edit.
          </p>

          {rows.map((row, i) => (
            <div key={i} className="row-editor">
              <input
                className="row-label-input"
                value={row.label}
                onChange={(e) => updateRow(i, { label: e.target.value })}
                placeholder="Label (A)"
                maxLength={3}
                required
              />
              <input
                type="number"
                min={1}
                max={40}
                value={row.seatCount}
                onChange={(e) => updateRow(i, { seatCount: e.target.value })}
                required
              />
              <select value={row.seatClass} onChange={(e) => updateRow(i, { seatClass: e.target.value as RowForm["seatClass"] })}>
                <option value="standard">Standard</option>
                <option value="premium">Premium</option>
              </select>
              <select value={row.layout} onChange={(e) => updateRow(i, { layout: e.target.value as RowForm["layout"] })}>
                <option value="standard">Standard</option>
                <option value="center-aisle">Center Aisle</option>
                <option value="couples">Couples</option>
              </select>
              {rows.length > 1 && (
                <button type="button" onClick={() => removeRow(i)} className="remove-row">Remove</button>
              )}
            </div>
          ))}

          <button type="button" onClick={addRow} className="add-row">+ Add Row</button>

          <p className="capacity-preview">Total capacity: {totalCapacity} seats</p>

          {error && <p className="error">{error}</p>}
          {success && <p className="success">{success}</p>}
          <button type="submit">Create Auditorium</button>
        </form>

        <div className="live-preview">
          <h3>Live Preview</h3>
          {previewRows.length === 0 && <p className="hint">Add a row label to see the seat map preview.</p>}
          <div className="preview-seat-map">
            {previewRows.map((row) => (
              <div key={row.label} className="preview-row">
                <span className="row-label">{row.label}</span>
                {row.seats.map((seat, idx) => (
                  <span key={seat.label} className="seat-cell">
                    {seat.groupStart && idx !== 0 && <span className="aisle-gap" />}
                    <span className={`seat seat-available seat-${seat.seatClass}`} title={seat.label} />
                  </span>
                ))}
              </div>
            ))}
          </div>
          {previewRows.length > 0 && <div className="screen-arc">Theater Screen</div>}
        </div>
      </div>

      <h2>Existing Auditoriums</h2>
      <table className="data-table">
        <thead>
          <tr><th>Name</th><th>Type</th><th>Capacity</th><th>Rows</th></tr>
        </thead>
        <tbody>
          {auditoriums.map((a) => (
            <tr key={a._id}>
              <td>{a.name}</td>
              <td>{a.type}</td>
              <td>{a.capacity}</td>
              <td>{a.rows.map((r) => `${r.label}(${r.seatCount}${r.layout !== "standard" ? `, ${r.layout}` : ""})`).join(", ")}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}