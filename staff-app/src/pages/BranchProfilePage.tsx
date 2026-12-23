import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { apiRequest, ApiError } from "../api/client";
import { useAuth } from "../context/AuthContext";
import type { Branch } from "../api/types";

export default function BranchProfilePage() {
  const { token, user } = useAuth();
  const [branch, setBranch] = useState<Branch | null>(null);
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user?.branchId) return;
    apiRequest<Branch>(`/branches/${user.branchId}`)
      .then((res) => {
        setBranch(res);
        setAddress(res.address);
        setPhone(res.phone || "");
      })
      .catch((err) => setError((err as Error).message));
  }, [user?.branchId]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!user?.branchId) return;
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const res = await apiRequest<Branch>(`/branches/${user.branchId}`, {
        method: "PATCH",
        token,
        body: { address, phone },
      });
      setBranch(res);
      setSuccess("Branch details updated.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Update failed");
    } finally {
      setSaving(false);
    }
  }

  if (error && !branch) return <p className="error">{error}</p>;
  if (!branch) return <p>Loading...</p>;

  return (
    <div>
      <h1>Branch Profile</h1>

      <div className="branch-readonly">
        <p><strong>Name:</strong> {branch.name}</p>
        <p><strong>City:</strong> {branch.city}</p>
        <p className="hint">Name and city are fixed by head office. You can update the address and phone number below.</p>
      </div>

      <form onSubmit={handleSubmit} className="auth-form">
        <label>
          Address
          <input value={address} onChange={(e) => setAddress(e.target.value)} required />
        </label>
        <label>
          Phone
          <input value={phone} onChange={(e) => setPhone(e.target.value)} />
        </label>
        {error && <p className="error">{error}</p>}
        {success && <p className="success">{success}</p>}
        <button type="submit" disabled={saving}>{saving ? "Saving..." : "Save Changes"}</button>
      </form>
    </div>
  );
}