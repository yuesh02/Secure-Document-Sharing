import { useEffect, useRef, useState } from "react";
import api from "../api/apiClient";

function previewError(status, owner) {
  if (status === 429) return "Too many attempts. Wait a minute and try again.";
  if (status === 401) return "Sign in again to preview this document.";
  if (owner) return "Document preview unavailable. Refresh and try again.";
  if (status === 403)
    return "Ask the owner to enable first-page preview and approve this shop. For manual approval, submit the print request first. Once approved, enter the same code here again.";
  if (status === 404 || status === 400)
    return "Check the customer code. If it expired or was revoked, ask for a new one.";
  return "Couldn’t load the preview. Try again in a moment.";
}

export default function DocumentPreview({ documentId, token }) {
  return <Viewer key={documentId || token} documentId={documentId} token={token} />;
}

function Viewer({ documentId, token }) {
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [zoom, scale] = useState(100);
  const panel = useRef(null);
  const versionPath = useRef(null);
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
  async function open(number = 1) {
    controller.current?.abort();
    const abort = new AbortController();
    controller.current = abort;
    setBusy(true);
    setError("");
    try {
      let response;
      if (documentId) {
        const path = "/documents/" + documentId + "/versions";
        if (!versionPath.current || !url) {
          const { data } = await api.get(path, { signal: abort.signal });
          const version = data.find((v) => v.status === "ACTIVE");
          if (!version) throw new Error("No active version");
          versionPath.current = path + "/" + version.id;
        }
        response = await api.get(versionPath.current + "/pages/" + number, {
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
      if (abort.signal.aborted) return;
      const image = new Image();
      image.src = URL.createObjectURL(response.data);
      try {
        await image.decode();
        if (abort.signal.aborted) return;
        setUrl(image.src);
        setPage(number);
        setPages(Number(response.headers["x-page-count"]) || 1);
        panel.current?.querySelector(".preview-scroll")?.scrollTo(0, 0);
      } catch (err) {
        URL.revokeObjectURL(image.src);
        throw err;
      } finally {
        if (abort.signal.aborted) URL.revokeObjectURL(image.src);
      }
    } catch (err) {
      if (!abort.signal.aborted)
        setError(previewError(err.response?.status, Boolean(documentId)));
    } finally {
      if (!abort.signal.aborted) setBusy(false);
    }
  }
  return (
    <div ref={panel} className="preview-panel">
      <button
        type="button"
        disabled={busy || (!documentId && !token)}
        onClick={() => {
          if (!url) return open();
          if (document.fullscreenElement === panel.current) document.exitFullscreen();
          setUrl("");
          scale(100);
        }}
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
          <>
            <div className="actions my-3">
              <button type="button" disabled={busy || page <= 1} onClick={() => open(page-1)}>Previous</button>
              <span aria-live="polite">Page {page} of {pages}</span>
              <button type="button" disabled={busy || page >= pages} onClick={() => open(page+1)}>Next</button>
            </div>
            <div className="actions mb-3">
              <button type="button" aria-label="Zoom out" disabled={zoom<=50} onClick={() => scale(zoom-25)}>-</button>
              <button type="button" aria-label="Reset zoom" onClick={() => scale(100)}>{zoom}%</button>
              <button type="button" aria-label="Zoom in" disabled={zoom>=300} onClick={() => scale(zoom+25)}>+</button>
              {document.fullscreenEnabled && <button type="button" onClick={async () => {
                try {
                  if (document.fullscreenElement) await document.exitFullscreen();
                  else await panel.current.requestFullscreen();
                } catch { setError("Fullscreen unavailable. Use zoom instead."); }
              }}>Toggle fullscreen</button>}
            </div>
            <div className="preview-scroll">
              <img alt="Watermarked document preview" style={{width: zoom+"%", maxWidth:"none", margin:"auto"}} src={url} />
            </div>
          </>
        ) : (
          <img alt="Watermarked first-page preview" className="max-w-full" src={url} />
        ))}
    </div>
  );
}
