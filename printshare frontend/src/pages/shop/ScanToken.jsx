
import { useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { useNavigate, Link } from "react-router-dom";
import {
  ScanQrCode,
  Keyboard,
  Camera,
  CameraOff,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowRight,
  RefreshCw,
} from "lucide-react";
import api from "../../api/axios";

function QrScanner({ onScan, onError }) {
  const handlers = useRef({onScan, onError});
  useEffect(() => { handlers.current = {onScan, onError}; }, [onScan, onError]);
  useEffect(() => {
    let closed = false;
    let decoded = false;
    const scanner = new Html5Qrcode("secureprint-qr-reader");
    const started = Promise.resolve().then(async () => {
      if (closed) return;
      try {
        await scanner.start({ facingMode: "environment" }, { fps: 10, qrbox: 250 }, text => {
          if (!closed && !decoded) { decoded = true; handlers.current.onScan(text); }
        }, () => {});
      } catch {
        if (!closed) handlers.current.onError("Camera unavailable. Allow camera access or enter the token manually.");
      }
    });
    return () => {
      closed = true;
      started.then(async () => {
        if (scanner.isScanning) await scanner.stop();
      }).catch(() => {});
    };
  }, []);

  return (
    <div
      id="secureprint-qr-reader"
      className="w-full overflow-hidden rounded-xl"
    />
  );
}

export default function ScanToken() {
  const navigate = useNavigate();

  const [mode, setMode] = useState("manual");
  const [token, setToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(null);
  const [scannerError, setScannerError] = useState("");

  const [accessPdf, setAccessPdf] = useState("");
  const [accessAction, setAccessAction] = useState("");
  useEffect(() => () => { if (accessPdf) URL.revokeObjectURL(accessPdf); }, [accessPdf]);
  async function accessDocument(action) {
    setLoading(true);
    setError("");
    setAccessPdf("");
    try {
      const response = await api.post("/access/" + action, { token: token.trim() }, { responseType: "blob" });
      setAccessAction(action);
      setAccessPdf(URL.createObjectURL(response.data));
    } catch (err) {
      let message = "Unable to access the document.";
      try { message = JSON.parse(await err.response.data.text()).message || message; } catch { /* Connection failed */ }
      setError(message);
    } finally { setLoading(false); }
  }

  const handleScan = (decodedText) => {
    setToken(decodedText.trim());
    setMode("manual");
    setScannerError("");
    setError("");
  };

  const handleScannerError = (message) => {
    setScannerError(message);
  };

  const submitRequest = async (e) => {
    e.preventDefault();

    if (!token.trim()) {
      setError("Please scan a QR code or enter an access token.");
      return;
    }

    setLoading(true);
    setError("");
    setSuccess(null);

    try {
      const response = await api.post("/requests", {
        token: token.trim(),
        type: "PRINT",
      });

      setSuccess(response.data);
      setToken("");
    } catch (err) {
      console.error("Print request failed:", err);

      setError(
        err.response?.data?.message ||
        err.response?.data?.detail ||
        "Unable to submit the print request. Please check the token and try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">

      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-800">
          Scan QR / Enter Token
        </h1>

        <p className="mt-1 text-sm text-slate-500">
          Scan the customer's secure access QR code or manually enter
          their access token to request printing.
        </p>
      </div>

      {/* Success Message */}
      {success && (
        <div className="rounded-xl border border-green-200 bg-green-50 p-5">
          <div className="flex items-start gap-3">
            <CheckCircle2
              className="mt-1 text-green-600"
              size={23}
            />

            <div className="flex-1">
              <h3 className="font-semibold text-green-800">
                Print request submitted!
              </h3>

              <p className="mt-1 text-sm text-green-700">
                Your request has been sent to the document owner.
                Wait for their approval before releasing the document.
              </p>

              <p className="mt-2 break-all text-xs text-green-700">
                Request ID: {success.id}
              </p>

              <Link
                to="/shop/requests"
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700"
              >
                View Requests
                <ArrowRight size={16} />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Main Card */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">

        {/* Mode Selector */}
        <div className="grid grid-cols-2 border-b border-slate-200">
          <button
            type="button"
            onClick={() => {
              setMode("scan");
              setScannerError("");
              setError("");
            }}
            className={`flex items-center justify-center gap-2 p-4 text-sm font-semibold transition ${
              mode === "scan"
                ? "border-b-2 border-blue-600 bg-blue-50 text-blue-600"
                : "text-slate-500 hover:bg-slate-50"
            }`}
          >
            <ScanQrCode size={19} />
            Scan QR Code
          </button>

          <button
            type="button"
            onClick={() => setMode("manual")}
            className={`flex items-center justify-center gap-2 p-4 text-sm font-semibold transition ${
              mode === "manual"
                ? "border-b-2 border-blue-600 bg-blue-50 text-blue-600"
                : "text-slate-500 hover:bg-slate-50"
            }`}
          >
            <Keyboard size={19} />
            Enter Token
          </button>
        </div>

        <div className="space-y-6 p-5 sm:p-8">

          {/* QR Scanner */}
          {mode === "scan" && (
            <div className="space-y-4">
              <div className="text-center">
                <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-blue-50 text-blue-600">
                  <Camera size={27} />
                </div>

                <h2 className="font-semibold text-slate-800">
                  Scan Customer QR Code
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Allow camera access and position the QR code
                  inside the scanning area.
                </p>
              </div>

              <div className="mx-auto max-w-md overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-3">
                <QrScanner
                  onScan={handleScan}
                  onError={handleScannerError}
                />
              </div>

              {scannerError && (
                <div className="flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-700">
                  <CameraOff size={18} className="shrink-0" />
                  {scannerError}
                </div>
              )}

              <p className="text-center text-xs text-slate-400">
                Camera access generally requires localhost or HTTPS.
              </p>
            </div>
          )}

          {/* Manual Token */}
          {mode === "manual" && (
            <form onSubmit={submitRequest} className="space-y-5">

              <div className="text-center">
                <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-blue-50 text-blue-600">
                  <Keyboard size={27} />
                </div>

                <h2 className="font-semibold text-slate-800">
                  Enter Access Token
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Enter the secure token provided by the customer
                  or obtained by scanning their QR code.
                </p>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Customer Access Token
                </label>

                <textarea
                  value={token}
                  onChange={(e) => {
                    setToken(e.target.value);
                    setError("");
                  }}
                  placeholder="Paste or enter access token here..."
                  rows={4}
                  className="w-full resize-none rounded-lg border border-slate-300 p-4 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />

                <p className="mt-2 text-xs text-slate-400">
                  Keep the access token private. Do not share it with
                  unauthorized people.
                </p>
              </div>

              {error && (
                <div className="flex items-start gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                  <AlertCircle size={18} className="shrink-0" />
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading || !token.trim()}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <Loader2 size={19} className="animate-spin" />
                    Submitting Request...
                  </>
                ) : (
                  <>
                    <PrinterIcon />
                    Submit Print Request
                  </>
                )}
              </button>
              <div className="flex gap-4">{["view", "download"].map(action =>
                <button type="button" key={action} disabled={loading || !token.trim()} className="rounded-lg border px-4 py-2 capitalize" onClick={() => accessDocument(action)}>{action} PDF</button>)}</div>
              {accessPdf && <section className="space-y-3">
                {accessAction === "download" ? <a href={accessPdf} download="watermarked.pdf" className="text-blue-700 underline">Save watermarked PDF</a> :
                  <iframe title="Watermarked document" src={accessPdf} className="h-96 w-full" />}
                <button type="button" onClick={() => setAccessPdf("")}>Close document</button>
              </section>}
            </form>
          )}

          {/* QR scan result */}
          {mode === "scan" && token && (
            <div className="rounded-lg border border-green-200 bg-green-50 p-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-green-700">
                <CheckCircle2 size={18} />
                QR code scanned successfully
              </p>

              <p className="mt-2 break-all text-xs text-green-700">
                Token captured. Switch to Enter Token to submit your request.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Security Notice */}
      <div className="flex items-start gap-3 rounded-xl border border-blue-100 bg-blue-50 p-4">
        <AlertCircle
          size={21}
          className="mt-0.5 shrink-0 text-blue-600"
        />

        <div>
          <h3 className="text-sm font-semibold text-blue-800">
            Secure Printing Notice
          </h3>

          <p className="mt-1 text-xs leading-5 text-blue-700">
            Submitting a request does not authorize document release.
            The document owner must approve the request first.
            Document content is not displayed on this page.
          </p>
        </div>
      </div>

      <div className="flex justify-end">
        <Link
          to="/shop/dashboard"
          className="text-sm text-slate-500 hover:text-blue-600"
        >
          Back to Dashboard
        </Link>
      </div>
    </div>
  );
}

function PrinterIcon() {
  return <RefreshCw size={18} />;
}
