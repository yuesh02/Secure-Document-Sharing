
import { useEffect, useMemo, useState } from "react";
import api from "../../api/axios";
import {
  Search,
  Plus,
  FileText,
  Trash2,
  ShieldCheck,
  Clock,
  ChevronLeft,
  ChevronRight,
  UploadCloud,
  CheckCircle2,
  Copy,
  Download,
  X,
  LockKeyhole,
  RefreshCw,
} from "lucide-react";

const initialPolicy = {
  permissions: ["PRINT"],
  maxCopies: "3",
  maxEdits: "1",
  expiry: "",
};

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
}

function formatDateTime(value) {
  if (!value) return "—";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString();
}

function formatSize(bytes) {
  if (bytes === undefined || bytes === null) return "—";
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getDocumentStatus(policy) {
  if (!policy) return "Unprotected";
  if (policy.revoked) return "Revoked";

  if (new Date(policy.expiryTimestamp) <= new Date()) {
    return "Expired";
  }

  return "Protected";
}

function MyDocuments() {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState("");

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");

  const [wizardOpen, setWizardOpen] = useState(false);
  const [step, setStep] = useState(1);
  const [file, setFile] = useState(null);
  const [policy, setPolicy] = useState(initialPolicy);

  const [uploadedDocument, setUploadedDocument] = useState(null);
  const [createdPolicy, setCreatedPolicy] = useState(null);
  const [accessToken, setAccessToken] = useState("");
  const [qrImageUrl, setQrImageUrl] = useState("");

  const [uploading, setUploading] = useState(false);
  const [creatingPolicy, setCreatingPolicy] = useState(false);
  const [error, setError] = useState("");

  // Load the owner's documents and their current policies.
  const loadDocuments = async () => {
    setLoading(true);
    setPageError("");

    try {
      const response = await api.get("/documents", {
        params: { page: 0, size: 100 },
      });

      const items = response.data?.content ?? [];

      const documentsWithPolicies = await Promise.all(
        items.map(async (document) => {
          let currentPolicy = null;

          try {
            const policyResponse = await api.get(
              `/documents/${document.id}/policy`
            );
            currentPolicy = policyResponse.data;
          } catch (policyError) {
            // A document without a policy is still displayed.
            if (policyError.response?.status !== 404) {
              console.error(
                "Unable to load policy for document:",
                document.id,
                policyError
              );
            }
          }

          return {
            ...document,
            policy: currentPolicy,
            status: getDocumentStatus(currentPolicy),
          };
        })
      );

      setDocuments(documentsWithPolicies);
    } catch (err) {
      console.error("Unable to load documents:", err);
      setPageError(
        err.response?.data?.message ||
        "Unable to load documents. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDocuments();
  }, []);

  useEffect(() => {
    return () => {
      if (qrImageUrl) URL.revokeObjectURL(qrImageUrl);
    };
  }, [qrImageUrl]);

  const filteredDocuments = useMemo(() => {
    return documents.filter((doc) => {
      const matchesSearch = doc.filename
        ?.toLowerCase()
        .includes(search.toLowerCase());

      const matchesFilter =
        filter === "All" || doc.status === filter;

      return matchesSearch && matchesFilter;
    });
  }, [documents, search, filter]);

  const updatePolicy = (key, value) => {
    setPolicy((previous) => ({
      ...previous,
      [key]: value,
    }));
  };

  const togglePermission = (permission) => {
    setPolicy((previous) => {
      const exists = previous.permissions.includes(permission);

      return {
        ...previous,
        permissions: exists
          ? previous.permissions.filter((item) => item !== permission)
          : [...previous.permissions.filter(item => permission === "PRINT" ? !["VIEW","DOWNLOAD"].includes(item) :
              ["VIEW","DOWNLOAD"].includes(permission) ? item !== "PRINT" : true), permission],
      };
    });
  };

  const resetWizard = () => {
    setStep(1);
    setFile(null);
    setPolicy(initialPolicy);
    setUploadedDocument(null);
    setCreatedPolicy(null);
    setAccessToken("");
    setError("");

    if (qrImageUrl) {
      URL.revokeObjectURL(qrImageUrl);
      setQrImageUrl("");
    }
  };

  const closeWizard = () => {
    setWizardOpen(false);
    resetWizard();
  };

  // Step 1: validate and upload the actual file.

  const uploadDocument = async () => {
    setError("");

    if (!file) {
      setError("Please select a document.");
      return false;
    }

    if (!["application/pdf", "image/png", "image/jpeg", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"].includes(file.type)) {
      setError("Choose a PDF, PNG, JPEG or DOCX file.");
      return false;
    }

    const formData = new FormData();
    formData.append("file", file);

    setUploading(true);

    try {
      const response = await api.post("/documents", formData);

      // Save the uploaded document response
      setUploadedDocument(response.data);

      // Refresh the frontend document list
      await loadDocuments();

      // Continue to security policy step
      setStep(2);

      return true;
    } catch (err) {
      console.error("Document upload failed:", err);

      setError(
        err.response?.data?.message ||
        "Document upload failed. Please try again."
      );

      return false;
    } finally {
      setUploading(false);
    }
  };


  const validatePolicy = () => {
    setError("");

    if (policy.permissions.length === 0) {
      setError("Select at least one access permission.");
      return false;
    }

    if (
      policy.permissions.includes("PRINT") &&
      (!policy.maxCopies || Number(policy.maxCopies) < 1)
    ) {
      setError("Maximum print copies must be at least 1.");
      return false;
    }

    if (
      policy.permissions.includes("EDIT") &&
      (!policy.maxEdits || Number(policy.maxEdits) < 1)
    ) {
      setError("Maximum edit count must be at least 1.");
      return false;
    }

    if (!policy.expiry) {
      setError("Please select an expiry date and time.");
      return false;
    }

    const expiryDate = new Date(policy.expiry);

    if (Number.isNaN(expiryDate.getTime()) || expiryDate <= new Date()) {
      setError("Please select a future expiry date and time.");
      return false;
    }

    const expiryMinutes = Math.ceil(
      (expiryDate.getTime() - Date.now()) / 60000
    );

    if (expiryMinutes < 1) {
      setError("Expiry must be at least one minute from now.");
      return false;
    }

    return true;
  };

  // Step 2: create a real backend policy and retrieve its QR PNG.
  const createSecurePolicy = async () => {
    if (!uploadedDocument?.id) {
      setError("Upload a document before creating its policy.");
      return;
    }

    if (!validatePolicy()) return;

    const expiryMinutes = Math.ceil(
      (new Date(policy.expiry).getTime() - Date.now()) / 60000
    );

    const requestBody = {
      allowedActions: policy.permissions,
      maxPrintCount: policy.permissions.includes("PRINT")
        ? Number(policy.maxCopies)
        : null,
      maxEditCount: policy.permissions.includes("EDIT")
        ? Number(policy.maxEdits)
        : null,
      expiryMinutes,
    };

    setCreatingPolicy(true);
    setError("");

    try {
      const policyResponse = await api.post(
        `/documents/${uploadedDocument.id}/policy`,
        requestBody
      );

      const savedPolicy = policyResponse.data;

      setCreatedPolicy(savedPolicy);
      setAccessToken(savedPolicy.token);

      // Fetch the QR image from the backend.
      const qrResponse = await api.get(
        `/policies/${savedPolicy.id}/qr`,
        { responseType: "blob" }
      );

      const imageUrl = URL.createObjectURL(qrResponse.data);
      setQrImageUrl(imageUrl);

      setStep(3);
      await loadDocuments();
    } catch (err) {
      console.error("Policy creation or QR retrieval failed:", err);

      setError(
        err.response?.data?.message ||
        "Policy creation or QR retrieval failed. Please try again."
      );
    } finally {
      setCreatingPolicy(false);
    }
  };

  const deleteDocument = async (id) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this document?"
    );

    if (!confirmed) return;

    try {
      await api.delete(`/documents/${id}`);
      await loadDocuments();
    } catch (err) {
      console.error("Document deletion failed:", err);
      alert(
        err.response?.data?.message ||
        "Unable to delete this document."
      );
    }
  };

  const revokePolicy = async (document) => {
    if (!document.policy?.id) return;

    const confirmed = window.confirm(
      "Revoke this access policy? Its access token will become invalid."
    );

    if (!confirmed) return;

    try {
      await api.post(`/policies/${document.policy.id}/revoke`);
      await loadDocuments();
    } catch (err) {
      console.error("Policy revocation failed:", err);
      alert(
        err.response?.data?.message ||
        "Unable to revoke this policy."
      );
    }
  };

  const copyToken = async () => {
    try {
      await navigator.clipboard.writeText(accessToken);
      alert("Backend access token copied.");
    } catch {
      alert("Unable to copy the token. Please copy it manually.");
    }
  };

  const downloadQR = () => {
    if (!qrImageUrl) return;

    const link = document.createElement("a");
    link.href = qrImageUrl;
    link.download = "SecurePrint-Access-QR.png";
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const statusStyles = {
    Protected: "bg-green-100 text-green-700",
    Expired: "bg-red-100 text-red-700",
    Revoked: "bg-slate-100 text-slate-600",
    Unprotected: "bg-amber-100 text-amber-700",
  };

  const stepLabels = ["Document", "Security Policy", "QR Access"];

  const protectedCount = documents.filter(
    (doc) => doc.status === "Protected"
  ).length;

  const expiredCount = documents.filter(
    (doc) => doc.status === "Expired"
  ).length;

  return (
    <div className="space-y-6">
      {/* Page heading */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            My Documents
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage your documents and create temporary secure access.
          </p>
        </div>

        <button
          onClick={() => setWizardOpen(true)}
          className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700"
        >
          <Plus size={19} />
          Create Secure Document
        </button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SummaryCard
          title="Total Documents"
          value={documents.length}
          icon={FileText}
          color="blue"
        />
        <SummaryCard
          title="Protected Documents"
          value={protectedCount}
          icon={ShieldCheck}
          color="green"
        />
        <SummaryCard
          title="Expired Documents"
          value={expiredCount}
          icon={Clock}
          color="red"
        />
      </div>

      {/* Search and filter */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row">
        <div className="relative flex-1">
          <Search
            size={19}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search documents..."
            className="w-full rounded-lg border border-slate-200 py-3 pl-10 pr-4 text-sm outline-none focus:border-blue-500"
          />
        </div>

        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-blue-500"
        >
          <option value="All">All Documents</option>
          <option value="Protected">Protected</option>
          <option value="Expired">Expired</option>
          <option value="Revoked">Revoked</option>
          <option value="Unprotected">Unprotected</option>
        </select>

        <button
          onClick={loadDocuments}
          className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-4 py-3 text-sm text-slate-600 hover:bg-slate-50"
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {/* Document table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 p-5">
          <h2 className="font-semibold text-slate-800">
            Your Documents
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            {filteredDocuments.length} document(s) found
          </p>
        </div>

        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Loading your documents...
          </div>
        ) : pageError ? (
          <div className="p-8 text-center text-sm text-red-600">
            {pageError}
            <button
              onClick={loadDocuments}
              className="ml-2 font-semibold underline"
            >
              Retry
            </button>
          </div>
        ) : filteredDocuments.length === 0 ? (
          <div className="p-10 text-center">
            <FileText size={35} className="mx-auto text-slate-300" />
            <p className="mt-3 font-medium text-slate-600">
              No documents found
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-4">Document</th>
                  <th className="px-5 py-4">Upload Date</th>
                  <th className="px-5 py-4">Expiry</th>
                  <th className="px-5 py-4">Prints Used</th>
                  <th className="px-5 py-4">Status</th>
                  <th className="px-5 py-4">Action</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {filteredDocuments.map((doc) => (
                  <tr key={doc.id} className="hover:bg-slate-50">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="rounded-lg bg-blue-50 p-2 text-blue-600">
                          <FileText size={21} />
                        </div>
                        <div>
                          <p className="text-sm font-medium text-slate-800">
                            {doc.filename}
                          </p>
                          <p className="text-xs text-slate-400">
                            {formatSize(doc.sizeBytes)}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-5 py-4 text-sm text-slate-500">
                      {formatDate(doc.uploadedAt)}
                    </td>

                    <td className="px-5 py-4 text-sm text-slate-500">
                      {formatDateTime(doc.policy?.expiryTimestamp)}
                    </td>

                    <td className="px-5 py-4 text-sm text-slate-500">
                      {doc.policy
                        ? `${doc.policy.currentPrintCount} / ${doc.policy.maxPrintCount ?? "—"
                        }`
                        : "—"}
                    </td>

                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-medium ${statusStyles[doc.status]
                          }`}
                      >
                        {doc.status}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        {doc.policy && !doc.policy.revoked && (
                          <button
                            onClick={() => revokePolicy(doc)}
                            title="Revoke access policy"
                            className="text-slate-500 hover:text-amber-600"
                          >
                            <ShieldCheck size={18} />
                          </button>
                        )}

                        <button
                          onClick={() => deleteDocument(doc.id)}
                          title="Delete document"
                          className="text-slate-500 hover:text-red-600"
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Three-step wizard */}
      {wizardOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-3 sm:p-6">
          <div className="my-auto w-full max-w-2xl rounded-2xl bg-white shadow-2xl">
            {/* Modal header */}
            <div className="flex items-center justify-between border-b border-slate-100 p-5">
              <div>
                <h2 className="text-lg font-bold text-slate-800">
                  Create Secure Document
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Complete all three steps to create temporary access.
                </p>
              </div>

              <button
                onClick={closeWizard}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={21} />
              </button>
            </div>

            {/* Step indicator */}
            <div className="px-5 pt-6">
              <div className="flex items-center gap-2">
                {stepLabels.map((label, index) => {
                  const number = index + 1;
                  const active = step === number;
                  const completed = step > number;

                  return (
                    <div
                      key={label}
                      className="flex flex-1 items-center gap-2"
                    >
                      <div
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${active || completed
                            ? "bg-blue-600 text-white"
                            : "bg-slate-100 text-slate-400"
                          }`}
                      >
                        {completed ? <CheckCircle2 size={18} /> : number}
                      </div>

                      <span
                        className={`hidden text-xs font-medium sm:block ${active ? "text-blue-700" : "text-slate-500"
                          }`}
                      >
                        {label}
                      </span>

                      {number !== 3 && (
                        <div className="h-px flex-1 bg-slate-200" />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Wizard content */}
            <div className="max-h-[65vh] overflow-y-auto p-5">
              {/* STEP 1 */}
              {step === 1 && (
                <div className="space-y-5">
                  <div>
                    <h3 className="text-lg font-semibold text-slate-800">
                      Upload your document
                    </h3>
                    <p className="mt-1 text-sm text-slate-500">
                      Select the document you want to share securely.
                    </p>
                  </div>

                  <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-8 text-center transition hover:border-blue-400 hover:bg-blue-50">
                    <UploadCloud size={35} className="text-blue-600" />
                    <span className="mt-3 text-sm font-semibold text-slate-700">
                      {file ? file.name : "Choose a document"}
                    </span>
                    <span className="mt-1 text-xs text-slate-400">
                      PDF, PNG, JPEG or DOCX
                    </span>

                    <input
                      type="file"
                      accept=".docx,.pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                      className="hidden"
                      onChange={(e) => {
                        const selected = e.target.files?.[0] || null;
                        setFile(selected);
                        setError("");
                      }}
                    />
                  </label>

                  {file && (
                    <div className="flex items-center gap-3 rounded-lg bg-green-50 p-3 text-sm text-green-700">
                      <CheckCircle2 size={19} />
                      <span>
                        {file.name} — {formatSize(file.size)}
                      </span>
                    </div>
                  )}

                  <div className="rounded-lg bg-blue-50 p-3 text-xs leading-5 text-blue-800">
                    The original filename will be stored by the backend.
                    Your document is uploaded when you continue to the next
                    step.
                  </div>
                </div>
              )}

              {/* STEP 2 */}
              {step === 2 && (
                <div className="space-y-6">
                  <div>
                    <h3 className="text-lg font-semibold text-slate-800">
                      Configure security policy
                    </h3>
                    <p className="mt-1 text-sm text-slate-500">
                      Set permissions and temporary access restrictions.
                    </p>
                  </div>

                  <div className="rounded-lg bg-green-50 p-3 text-sm text-green-800">
                    <CheckCircle2 size={17} className="mr-2 inline" />
                    Uploaded: {uploadedDocument?.filename}
                  </div>

                  <div>
                    <h4 className="mb-3 text-sm font-semibold text-slate-700">
                      Access permissions
                    </h4>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {[
                        ["VIEW", "Allow viewing"],
                        ["PRINT", "Restricted print via registered printer"],
                        ["DOWNLOAD", "Allow downloading"],
                        ["EDIT", "Allow edited version submission"],
                      ].map(([value, label]) => (
                        <label
                          key={value}
                          className="flex cursor-pointer items-center gap-3 rounded-lg border border-slate-200 p-3 text-sm text-slate-700 hover:bg-slate-50"
                        >
                          <input
                            type="checkbox"
                            checked={policy.permissions.includes(value)}
                            onChange={() => togglePermission(value)}
                            className="h-4 w-4 accent-blue-600"
                          />
                          {label}
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {policy.permissions.includes("PRINT") && (
                      <div>
                        <label className="mb-2 block text-sm font-medium text-slate-700">
                          Maximum print copies
                        </label>
                        <input
                          type="number"
                          min="1"
                          value={policy.maxCopies}
                          onChange={(e) =>
                            updatePolicy("maxCopies", e.target.value)
                          }
                          className="w-full rounded-lg border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-500"
                        />
                      </div>
                    )}

                    {policy.permissions.includes("EDIT") && (
                      <div>
                        <label className="mb-2 block text-sm font-medium text-slate-700">
                          Maximum edit count
                        </label>
                        <input
                          type="number"
                          min="1"
                          value={policy.maxEdits}
                          onChange={(e) =>
                            updatePolicy("maxEdits", e.target.value)
                          }
                          className="w-full rounded-lg border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-500"
                        />
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-slate-700">
                      Access expiry date and time
                    </label>
                    <input
                      type="datetime-local"
                      value={policy.expiry}
                      min={new Date(Date.now() + 60000)
                        .toISOString()
                        .slice(0, 16)}
                      onChange={(e) =>
                        updatePolicy("expiry", e.target.value)
                      }
                      className="w-full rounded-lg border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-500"
                    />
                    <p className="mt-1 text-xs text-slate-400">
                      The selected time is converted into expiry minutes
                      for the backend.
                    </p>
                  </div>

                  <div className="rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-800">
                    Owner approval, watermark selection and automatic
                    deletion are not configurable through the policy API
                    currently shared. They are therefore not presented as
                    saved settings here.
                  </div>
                </div>
              )}

              {/* STEP 3 */}
              {step === 3 && (
                <div className="space-y-5 text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-green-100 text-green-600">
                    <CheckCircle2 size={30} />
                  </div>

                  <div>
                    <h3 className="text-xl font-bold text-slate-800">
                      Secure access created!
                    </h3>
                    <p className="mt-1 text-sm text-slate-500">
                      Your backend-generated QR credential is ready.
                    </p>
                  </div>

                  {qrImageUrl ? (
                    <div className="mx-auto w-fit rounded-xl border border-slate-200 bg-white p-4">
                      <img
                        src={qrImageUrl}
                        alt="SecurePrint backend-generated access QR code"
                        className="h-[190px] w-[190px]"
                      />
                    </div>
                  ) : (
                    <p className="text-sm text-slate-500">
                      QR image is not available.
                    </p>
                  )}

                  <div className="rounded-xl border border-slate-200 p-4 text-left">
                    <h4 className="mb-3 font-semibold text-slate-800">
                      Access summary
                    </h4>

                    <SummaryRow
                      label="Document"
                      value={uploadedDocument?.filename}
                    />
                    <SummaryRow
                      label="Maximum print copies"
                      value={
                        createdPolicy?.maxPrintCount == null
                          ? "Not applicable"
                          : String(createdPolicy.maxPrintCount)
                      }
                    />
                    <SummaryRow
                      label="Maximum edit count"
                      value={
                        createdPolicy?.maxEditCount == null
                          ? "Not applicable"
                          : String(createdPolicy.maxEditCount)
                      }
                    />
                    <SummaryRow
                      label="Expiry"
                      value={formatDateTime(createdPolicy?.expiryTimestamp)}
                    />
                    <SummaryRow
                      label="Permissions"
                      value={createdPolicy?.allowedActions?.join(", ")}
                    />
                    <SummaryRow
                      label="Prints used"
                      value={String(createdPolicy?.currentPrintCount ?? 0)}
                    />
                    <SummaryRow
                      label="Edits used"
                      value={String(createdPolicy?.currentEditCount ?? 0)}
                    />
                    <SummaryRow
                      label="Policy status"
                      value={createdPolicy?.revoked ? "Revoked" : "Active"}
                    />
                  </div>

                  <div className="rounded-lg border border-slate-200 p-3 text-left">
                    <p className="mb-2 text-xs font-semibold text-slate-500">
                      BACKEND ACCESS TOKEN
                    </p>
                    <p className="break-all font-mono text-xs text-slate-700">
                      {accessToken}
                    </p>
                    <button
                      onClick={copyToken}
                      className="mt-3 flex items-center gap-2 text-sm font-medium text-blue-600 hover:text-blue-700"
                    >
                      <Copy size={16} />
                      Copy token
                    </button>
                  </div>

                  <div className="flex flex-col justify-center gap-3 sm:flex-row">
                    <button
                      onClick={downloadQR}
                      disabled={!qrImageUrl}
                      className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      <Download size={17} />
                      Download QR
                    </button>

                    <button
                      onClick={closeWizard}
                      className="rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"
                    >
                      Done
                    </button>
                  </div>
                </div>
              )}

              {error && (
                <div className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                  {error}
                </div>
              )}
            </div>

            {/* Footer navigation */}
            {step !== 3 && (
              <div className="flex items-center justify-between border-t border-slate-100 p-5">
                <button
                  onClick={() => {
                    setError("");
                    setStep((previous) => Math.max(1, previous - 1));
                  }}
                  disabled={step === 1 || uploading || creatingPolicy}
                  className="flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-3 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft size={17} />
                  Back
                </button>

                {step === 1 ? (
                  <button
                    onClick={uploadDocument}
                    disabled={uploading}
                    className="flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                  >
                    {uploading ? "Uploading..." : "Upload & Continue"}
                    {!uploading && <ChevronRight size={17} />}
                  </button>
                ) : (
                  <button
                    onClick={createSecurePolicy}
                    disabled={creatingPolicy}
                    className="flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                  >
                    <LockKeyhole size={17} />
                    {creatingPolicy ? "Creating..." : "Create Secure Access"}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function SummaryCard({ title, value, icon: Icon, color }) {
  const styles = {
    blue: "bg-blue-100 text-blue-600",
    green: "bg-green-100 text-green-600",
    red: "bg-red-100 text-red-600",
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-center gap-3">
        <div className={`rounded-lg p-3 ${styles[color]}`}>
          <Icon size={22} />
        </div>
        <div>
          <p className="text-sm text-slate-500">{title}</p>
          <h2 className="text-2xl font-bold text-slate-800">{value}</h2>
        </div>
      </div>
    </div>
  );
}

function SummaryRow({ label, value }) {
  return (
    <div className="flex flex-wrap justify-between gap-2 border-b border-slate-100 py-2 last:border-0">
      <span className="text-sm text-slate-500">{label}</span>
      <span className="max-w-[65%] break-words text-right text-sm font-medium text-slate-800">
        {value ?? "—"}
      </span>
    </div>
  );
}

export default MyDocuments;
