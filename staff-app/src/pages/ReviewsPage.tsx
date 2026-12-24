import { useEffect, useState } from "react";
import { apiRequest, ApiError } from "../api/client";
import { useAuth } from "../context/AuthContext";
import type { BranchReview } from "../api/types";

export default function ReviewsPage() {
  const { token, user } = useAuth();
  const [reviews, setReviews] = useState<BranchReview[]>([]);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  function load() {
    if (!user?.branchId) return;
    apiRequest<BranchReview[]>(`/reviews/branch/${user.branchId}`, { token })
      .then(setReviews)
      .catch((err) => setError((err as Error).message));
  }
  useEffect(load, [token, user?.branchId]);

  async function toggleHidden(review: BranchReview) {
    setBusyId(review._id);
    setError("");
    try {
      await apiRequest(`/reviews/${review._id}/visibility`, {
        method: "PATCH",
        token,
        body: { isHidden: !review.isHidden },
      });
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Update failed");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <h1>Reviews & Moderation</h1>
      <p className="hint">Customer reviews left for movies watched at your branch.</p>
      {error && <p className="error">{error}</p>}

      <table className="data-table">
        <thead>
          <tr><th>Movie</th><th>Customer</th><th>Rating</th><th>Comment</th><th>Status</th><th></th></tr>
        </thead>
        <tbody>
          {reviews.map((r) => (
            <tr key={r._id} className={r.isHidden ? "row-hidden" : ""}>
              <td>{r.movieTitle}</td>
              <td>{r.reviewerName}<br /><span className="hint-inline">{r.reviewerEmail}</span></td>
              <td>{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</td>
              <td>{r.comment || "—"}</td>
              <td>{r.isHidden ? "Hidden" : "Visible"}</td>
              <td>
                <button onClick={() => toggleHidden(r)} disabled={busyId === r._id}>
                  {busyId === r._id ? "..." : r.isHidden ? "Unhide" : "Hide"}
                </button>
              </td>
            </tr>
          ))}
          {reviews.length === 0 && <tr><td colSpan={6}>No reviews yet.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}