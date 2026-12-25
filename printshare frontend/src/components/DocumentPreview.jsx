import { useEffect, useRef, useState } from "react";
import api from "../api/axios";

export default function DocumentPreview({ documentId, token }) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const controller = useRef(null);
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  async function open() {
    const abort = new AbortController();
    controller.current = abort;
    setBusy(true);
    setError("");
    try {
      let response;
      if (documentId) {
        const path = "/documents/" + documentId + "/versions";
        const { data } = await api.get(path, { signal: abort.signal });
        const version = data.find((v) => v.status === "ACTIVE");
        if (!version) throw new Error("No active version");
        response = await api.get(path + "/" + version.id + "/content", {
          responseType: "blob",
          signal: abort.signal,
        });
      } else {
        response = await api.post(
          "/requests/preview",
          { token },
          { responseType: "blob", signal: abort.signal },
        );
      }
      if (!abort.signal.aborted) setUrl(URL.createObjectURL(response.data));
    } catch {
      if (!abort.signal.aborted)
        setError(
          documentId
            ? "Document preview unavailable."
            : "Preview unavailable. Check the code and the owner's preview setting.",
        );
    } finally {
      if (!abort.signal.aborted) setBusy(false);
    }
  }
  return (
    <div>
      <button
        type="button"
        disabled={busy || (!documentId && !token)}
        onClick={() => (url ? setUrl("") : open())}
      >
        {busy
          ? "Loading preview…"
          : url
            ? "Hide preview"
            : documentId
              ? "Preview document"
              : "Preview first page"}
      </button>
      {error && <p role="alert">{error}</p>}
      {url &&
        (documentId ? (
          <iframe title="Owner document preview" className="w-full h-96" src={url} />
        ) : (
          <img alt="Watermarked first-page preview" className="max-w-full" src={url} />
        ))}
    </div>
  );
}
