import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { apiRequest, ApiError } from "../api/client";
import { useAuth } from "../context/AuthContext";
import type { StaffUser, Branch } from "../api/types";

const ROLES = ["ticketing", "inventory", "branch_manager", "admin"];
const EMPTY_FORM = { name: "", email: "", password: "", role: "ticketing", branchId: "" };

export default function UsersPage() {
  const { token } = useAuth();
  const [users, setUsers] = useState<StaffUser[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState("");

  function load() {
    apiRequest<StaffUser[]>("/users", { token }).then(setUsers).catch((err) => setError((err as Error).message));
    apiRequest<Branch[]>("/branches").then(setBranches);
  }
  useEffect(load, [token]);

  const needsBranch = form.role !== "admin";

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    try {
      await apiRequest("/users", {
        method: "POST",
        token,
        body: {
          name: form.name,
          email: form.email,
          password: form.password,
          role: form.role,
          branchId: needsBranch ? form.branchId : undefined,
        },
      });
      setForm(EMPTY_FORM);
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Save failed");
    }
  }

  async function toggleActive(user: StaffUser) {
    setError("");
    try {
      await apiRequest(`/users/${user.id}`, { method: "PATCH", token, body: { isActive: !user.isActive } });
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Update failed");
    }
  }

  return (
    <div>
      <h1>Staff Users</h1>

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
          {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
        {needsBranch && (
          <select value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })} required>
            <option value="">Select branch</option>
            {branches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
          </select>
        )}
        <button type="submit">Create Staff Account</button>
      </form>

      {error && <p className="error">{error}</p>}

      <table className="data-table">
        <thead>
          <tr><th>Name</th><th>Email</th><th>Role</th><th>Branch</th><th>Status</th><th></th></tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id}>
              <td>{u.name}</td>
              <td>{u.email}</td>
              <td>{u.role}</td>
              <td>{branches.find((b) => b._id === u.branchId)?.name || "-"}</td>
              <td>{u.isActive ? "Active" : "Deactivated"}</td>
              <td><button onClick={() => toggleActive(u)}>{u.isActive ? "Deactivate" : "Activate"}</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}