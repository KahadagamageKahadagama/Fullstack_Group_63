import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { apiRequest, ApiError } from "../api/client";
import { useAuth } from "../context/AuthContext";
import type { Branch } from "../api/types";

const EMPTY_FORM = { name: "", city: "", address: "", phone: "" };

export default function BranchesPage() {
  const { token } = useAuth();
  const [branches, setBranches] = useState<Branch[]>([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  function load() {
    apiRequest<Branch[]>("/branches").then(setBranches).catch((err) => setError((err as Error).message));
  }
  useEffect(load, []);

  function startEdit(b: Branch) {
    setEditingId(b._id);
    setForm({ name: b.name, city: b.city, address: b.address, phone: b.phone || "" });
  }
  function resetForm() {
    setEditingId(null);
    setForm(EMPTY_FORM);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    try {
      if (editingId) {
        await apiRequest(`/branches/${editingId}`, { method: "PUT", token, body: form });
      } else {
        await apiRequest("/branches", { method: "POST", token, body: form });
      }
      resetForm();
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Save failed");
    }
  }

  async function handleDelete(id: string) {
    setError("");
    try {
      await apiRequest(`/branches/${id}`, { method: "DELETE", token });
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Delete failed");
    }
  }

  return (
    <div>
      <h1>Branches</h1>

      <form onSubmit={handleSubmit} className="form-grid">
        <input placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
        <input placeholder="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} required />
        <input placeholder="Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} required />
        <input placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        <div>
          <button type="submit">{editingId ? "Update" : "Add"} Branch</button>
          {editingId && <button type="button" onClick={resetForm}>Cancel</button>}
        </div>
      </form>

      {error && <p className="error">{error}</p>}

      <table className="data-table">
        <thead>
          <tr><th>Name</th><th>City</th><th>Address</th><th></th></tr>
        </thead>
        <tbody>
          {branches.map((b) => (
            <tr key={b._id}>
              <td>{b.name}</td>
              <td>{b.city}</td>
              <td>{b.address}</td>
              <td>
                <button onClick={() => startEdit(b)}>Edit</button>
                <button onClick={() => handleDelete(b._id)}>Delete</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}