import { printerLabel } from "../../printerLabel";
import { useRef, useState } from "react";
import { toast } from "react-toastify";
import api from "../../api/apiClient";

export default function DeliveryReview() {
  const dialog = useRef(null);
  const [jobs, setJobs] = useState([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function open() {
    setJobs([]);
    setError("");
    setBusy(true);
    dialog.current.showModal();
    try {
      const { data } = await api.get("/admin/device-jobs/review");
      setJobs(data);
    } catch {
      setError("Could not load printer deliveries. Close and retry.");
    } finally {
      setBusy(false);
    }
  }

  async function resolve(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const reason = form.get("reason").trim();
    if (!reason) return setError("Describe what you checked.");
    const reissue = form.get("decision") === "request";
    setBusy(true);
    setError("");
    try {
      await api.post(`/admin/device-jobs/${form.get("job")}/resolve`, { reissue, reason });
      dialog.current.close();
      toast.success(reissue ? "Reissue requested on the owner’s receipt" : "Delivery resolved");
    } catch (e) {
      setError(e.response?.data?.message || "Could not save the decision.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button onClick={open}>Resolve printer delivery</button>
      <dialog
        ref={dialog}
        aria-labelledby="review-title"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
        aria-label="Review a printer delivery"
        className="m-auto w-[min(95vw,32rem)] rounded-xl p-6 backdrop:bg-black/40"
      >
        <h2 id="review-title" className="text-xl font-semibold">
          Review a printer delivery
        </h2>
        {error && (
          <p role="alert" className="my-3 text-red-700">
            {error}
          </p>
        )}
        {!jobs.length && !error && (
          <p role="status" className="my-4">
            {busy ? "Loading deliveries…" : "No deliveries need review."}
          </p>
        )}
        {jobs.length > 0 && (
          <form onSubmit={resolve} className="my-4 grid gap-4">
            <label>
              Delivery
              <select name="job" required defaultValue="" className="block w-full rounded border p-2">
                <option value="" disabled>
                  Select a delivery
                </option>
                {jobs.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.shop} / {printerLabel(j.printer)} · {j.copies} copies · {new Date(j.updated).toLocaleString()} ·{" "}
                    {j.id}
                  </option>
                ))}
              </select>
            </label>
            <label>
              What did the printer queue show?
              <textarea
                className="block w-full rounded border p-2"
                name="reason"
                required
                maxLength={500}
              />
            </label>
            <fieldset className="grid gap-2">
              <legend>Decision</legend>
              <label>
                <input type="radio" name="decision" required value="close" /> Close without reissue
              </label>
              <label>
                <input type="radio" name="decision" value="request" /> Request reissue from the owner
              </label>
            </fieldset>
            <p className="text-sm">
              Used copies stay consumed. A reissue request appears on the receipt. The owner must
              authorize a new job.
            </p>
            <button disabled={busy} className="primary">
              {busy ? "Saving…" : "Save decision"}
            </button>
          </form>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={() => dialog.current.close()}
          className="rounded border px-4 py-2"
        >
          Close
        </button>
      </dialog>
    </>
  );
}
