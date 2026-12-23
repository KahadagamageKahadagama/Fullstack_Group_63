import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { apiRequest, ApiError } from "../api/client";
import { useAuth } from "../context/AuthContext";
import type { StaffUser } from "../api/types";

const EMPTY_FORM = { name: "", email: "", password: "", role: "ticketing" };

export default function StaffPage() {
  const { token, user } = useAuth();
  const [staff, setStaff] = useState<StaffUser[]>([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  function load() {
    apiRequest<StaffUser[]>("/users", { token }).then(setStaff).catch((err) => setError((err as Error).message));
  }
  useEffect(load, [token]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess("");
    try {
      await apiRequest("/users", {
        method: "POST",
        token,
        body: { ...form, branchId: user?.branchId },
      });
      setSuccess(`Account created for ${form.name}.`);
      setForm(EMPTY_FORM);
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Save failed");
    }
  }

  async function toggleActive(member: StaffUser) {
    setBusyId(member.id);
    setError("");
    try {
      await apiRequest(`/users/${member.id}`, { method: "PATCH", token, body: { isActive: !member.isActive } });
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Update failed");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <h1>My Staff</h1>
      <p className="hint">Ticketing and inventory staff in your branch. New accounts can only be created for your own branch.</p>

      <form onSubmit={handleSubmit} className="form-grid">
        <input placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
        <input type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
        <input
          type="password"
          placeholder="Password (min 8 chars)"
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          required
          minLength={8}
        />
        <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
          <option value="ticketing">Ticketing</option>
          <option value="inventory">Inventory</option>
        </select>
        <button type="submit">Create Staff Account</button>
      </form>

      {error && <p className="error">{error}</p>}
      {success && <p className="success">{success}</p>}

      <table className="data-table">
        <thead>
          <tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th></th></tr>
        </thead>
        <tbody>
          {staff.map((s) => (
            <tr key={s.id}>
              <td>{s.name}</td>
              <td>{s.email}</td>
              <td>{s.role}</td>
              <td>{s.isActive ? "Active" : "Deactivated"}</td>
              <td>
                <button onClick={() => toggleActive(s)} disabled={busyId === s.id}>
                  {busyId === s.id ? "..." : s.isActive ? "Deactivate" : "Activate"}
                </button>
              </td>
            </tr>
          ))}
          {staff.length === 0 && (
            <tr><td colSpan={5}>No staff accounts yet.</td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
}