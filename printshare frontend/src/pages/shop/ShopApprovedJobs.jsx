
import { useEffect, useState } from "react";
import {
  Printer,
  RefreshCw,
  Clock,
  CheckCircle2,
  FileText,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Activity,
} from "lucide-react";
import api from "../../api/axios";

export default function ShopApprovedJobs() {
  const [jobs, setJobs] = useState([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadJobs = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await api.get("/requests/mine", {
        params: {
          status: "APPROVED",
          page,
          size: 10,
        },
      });

      setJobs(response.data.content || []);
      setTotalPages(response.data.totalPages || 0);
      setTotalElements(response.data.totalElements || 0);
    } catch (err) {
      console.error("Approved jobs loading failed:", err);

      setError(
        err.response?.data?.message ||
        "Unable to load approved print jobs."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadJobs();
  }, [page]);

  const [releaseBusy, setReleaseBusy] = useState(false);
  const [releaseMessage, setReleaseMessage] = useState("");
  const [devices,setDevices] = useState([]);
  const [deliveries,setDeliveries] = useState([]);
  const [device,setDevice] = useState("");
  useEffect(() => { api.get("/shop/devices").then(({data}) => setDevices(data)).catch(() => setReleaseMessage("Unable to load registered printers.")); }, []);
  useEffect(() => {
    if (!devices.length) return;
    let active=true;
    const refresh=()=>api.get("/shop/device-jobs").then(({data})=>{if(active)setDeliveries(data);}).catch(()=>{});
    refresh();
    const timer=setInterval(refresh,5000);
    return ()=>{active=false;clearInterval(timer);};
  }, [devices]);
  async function dispatch(job) {
    setReleaseBusy(true);
    try {
      await api.post(`/requests/${job.id}/dispatch`, { device });
      setReleaseMessage("Queued for two minutes. Start the paired workstation agent to collect the job.");
    } catch(error) { setReleaseMessage(error.response?.data?.message || "Unable to queue job."); }
    finally { setReleaseBusy(false); }
  }
  const formatDate = (value) => {
    if (!value) return "—";
    return new Date(value).toLocaleString();
  };

  return (
    <div className="space-y-6">

      {releaseMessage && <p role="alert">{releaseMessage}</p>}
      {devices.length > 0 && <label>Registered printer <select value={device} onChange={e=>setDevice(e.target.value)}>
        <option value="">Choose printer</option>{devices.map(d=><option key={d.id} value={d.id}>{d.printer}</option>)}</select></label>}
      {deliveries.length > 0 && <section className="rounded-xl border bg-white p-4"><h2>Recent printer deliveries</h2>
        {deliveries.map(item=><p key={item.id} className="text-sm">{item.id} · {item.state}</p>)}</section>}
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            Approved Print Jobs
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            View print requests approved by document owners.
          </p>
        </div>

        <button
          onClick={loadJobs}
          disabled={loading}
          className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw size={17} />
          Refresh
        </button>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500">
                Approved Jobs
              </p>
              <h2 className="mt-2 text-3xl font-bold text-slate-800">
                {loading ? "—" : totalElements}
              </h2>
            </div>

            <div className="rounded-xl bg-green-50 p-3 text-green-600">
              <CheckCircle2 size={25} />
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500">
                Current Page
              </p>
              <h2 className="mt-2 text-3xl font-bold text-slate-800">
                {loading ? "—" : `${page + 1} / ${Math.max(totalPages, 1)}`}
              </h2>
            </div>

            <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
              <Activity size={25} />
            </div>
          </div>
        </div>
      </div>

      {/* Security Notice */}
      <div className="flex items-start gap-3 rounded-xl border border-blue-100 bg-blue-50 p-4">
        <ShieldCheck
          size={22}
          className="mt-0.5 shrink-0 text-blue-600"
        />
        <div>
          <h3 className="text-sm font-semibold text-blue-800">
            Secure Document Protection
          </h3>
          <p className="mt-1 text-xs leading-5 text-blue-700">
            Approved job information is displayed here. Document
            contents are not downloaded, previewed, or exposed to
            this browser.
          </p>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Jobs */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">

        <div className="border-b border-slate-100 p-5">
          <h2 className="font-semibold text-slate-800">
            Approved Job Records
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            {jobs.length} approved jobs on this page
          </p>
        </div>

        {loading ? (
          <div className="p-10 text-center text-slate-500">
            Loading approved jobs...
          </div>
        ) : error ? (
          <div className="p-10 text-center text-slate-500">
            Approved jobs could not be loaded.
          </div>
        ) : jobs.length === 0 ? (
          <div className="p-10 text-center">
            <FileText
              size={40}
              className="mx-auto text-slate-300"
            />

            <p className="mt-3 font-medium text-slate-600">
              No approved jobs available
            </p>

            <p className="mt-1 text-sm text-slate-400">
              Jobs will appear here after document owners approve
              your print requests.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {jobs.map((job) => (
              <div
                key={job.id}
                className="p-5 transition hover:bg-slate-50"
              >
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">

                  <div className="flex items-start gap-3">
                    <div className="rounded-lg bg-green-50 p-3 text-green-600">
                      <Printer size={22} />
                    </div>

                    <div className="min-w-0">
                      <h3 className="font-semibold text-slate-800">
                        {job.type || "Print Job"}
                      </h3>

                      <p className="mt-2 break-all text-xs text-slate-500">
                        Request ID: {job.id}
                      </p>

                      <p className="mt-1 break-all text-xs text-slate-500">
                        Document ID: {job.documentId}
                      </p>

                      <p className="mt-2 flex items-center gap-1 text-xs text-slate-400">
                        <Clock size={13} />
                        Requested: {formatDate(job.requestedAt)}
                      </p>

                      <p className="mt-1 text-xs text-slate-400">
                        Approved: {formatDate(job.decidedAt)}
                      </p>
                    </div>
                  </div>

                  <span className="w-fit rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-700">
                    APPROVED
                  </span>
                </div>

                <div className="mt-4 flex items-center gap-2 rounded-lg border border-slate-100 bg-slate-50 p-3">
                  <ShieldCheck
                    size={17}
                    className="shrink-0 text-green-600"
                  />
                  <p className="text-xs text-slate-600">
                    {job.type === "PRINT" ? (devices.length ? "Select a registered printer to dispatch this job." : "Ask your administrator to register a printer for this shop.") : "Edit approved"}
                      {device && job.type === "PRINT" && <button disabled={releaseBusy} className="ml-4 text-blue-700" onClick={() => dispatch(job)}>Send to printer</button>}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Pagination */}
        {!loading && !error && totalPages > 0 && (
          <div className="flex items-center justify-between border-t border-slate-100 p-4">
            <span className="text-xs text-slate-500">
              Page {page + 1} of {totalPages}
            </span>

            <div className="flex gap-2">
              <button
                disabled={page === 0}
                onClick={() => setPage((p) => p - 1)}
                className="rounded-lg border border-slate-200 p-2 disabled:opacity-40"
                aria-label="Previous page"
              >
                <ChevronLeft size={18} />
              </button>

              <button
                disabled={page + 1 >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-lg border border-slate-200 p-2 disabled:opacity-40"
                aria-label="Next page"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
