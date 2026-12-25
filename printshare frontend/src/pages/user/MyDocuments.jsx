import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Plus, FileText } from "lucide-react";
import { toast } from "react-toastify";
import { Title, State, Modal, Pager, Reload, Badge } from "../../components/UI";
import { date, message, useData } from "../../api/useData";
import DocumentPreview from "../../components/DocumentPreview";
import api from "../../api/axios";
import PrintSetup, { Code } from "./PrintSetup";
import { Receipts } from "./UserDashboard";

function Document({ doc, reload, setup }) {
  const q = useData("/documents/" + doc.id + "/policy");
  const [action, set] = useState(""),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  const p = q.data;
  const closed =
    p &&
    (p.revoked || new Date(p.expiryTimestamp) <= new Date() || p.currentPrintCount >= p.maxPrintCount);
  async function update(kind) {
    wait(true);
    fail("");
    try {
      if (kind === "Delete") await api.delete("/documents/" + doc.id);
      else if (kind === "Revoke") await api.post("/policies/" + p.id + "/revoke");
      else await api.post("/policies/" + p.id + "/preview-setting", { enabled: !p.shopPreview });
      set("");
      toast.success(
        kind === "Delete"
          ? "Document deleted"
          : kind === "Revoke"
            ? "Access revoked"
            : "Preview permission updated",
      );
      q.reload();
      reload();
    } catch (e) {
      fail(message(e));
    } finally {
      wait(false);
    }
  }
  return (
    <article className="stack line">
      <div className="between">
        <div>
          <h2>
            <FileText size={18} className="inline text-teal-700 mr-2" />
            {doc.filename}
          </h2>
          <small>
            {Math.ceil(doc.sizeBytes / 1024)} KB · {date(doc.uploadedAt)}
          </small>
        </div>
        {p && <Badge value={closed ? "Access closed" : "Protected"} />}
      </div>
      {p && (
        <p className="muted">
          {p.currentPrintCount} of {p.maxPrintCount} copies used · Expires {date(p.expiryTimestamp)}
        </p>
      )}
      <div className="actions">
        {q.loading ? (
          "Checking access…"
        ) : q.status === 404 ? (
          <button className="primary" onClick={() => setup({ doc })}>
            Set up print
          </button>
        ) : q.error ? (
          <button onClick={q.reload}>Retry access check</button>
        ) : (
          !closed &&
          p && (
            <>
              <button className="primary" onClick={() => set("Print code")}>
                Show code
              </button>
              <button onClick={() => setup({ doc, policy: p })}>Preauthorize job</button>
              <button onClick={() => set("Revoke")}>Revoke access</button>
            </>
          )
        )}
        <button className="danger" onClick={() => set("Delete")}>
          Delete
        </button>
      </div>
      {p && !closed && (
        <label>
          <input
            type="checkbox"
            disabled={busy}
            checked={p.shopPreview}
            onChange={() => update("preview")}
          />{" "}
          Allow first-page preview for the approved shop
        </label>
      )}
      <DocumentPreview documentId={doc.id} />
      {error && !action && <p role="alert">{error}</p>}
      {action && (
        <Modal
          title={action}
          busy={busy}
          close={() => {
            set("");
            fail("");
          }}
        >
          {action === "Print code" ? (
            <Code policy={p} />
          ) : (
            <div className="stack">
              <p>
                {action === "Delete"
                  ? "Permanently delete this document and its key?"
                  : "Stop access to this document? Temporary uploads will be deleted after outstanding deliveries are resolved."}
              </p>
              <strong>{doc.filename}</strong>
              {error && <p role="alert">{error}</p>}
              <button disabled={busy} className="danger" onClick={() => update(action)}>
                {busy ? "Saving…" : action + " now"}
              </button>
            </div>
          )}
        </Modal>
      )}
    </article>
  );
}
export default function MyDocuments() {
  const [params, change] = useSearchParams(),
    [page, setPage] = useState(0),
    [setup, start] = useState(null),
    [search, find] = useState("");
  const active = setup || params.get("upload") === "1";
  const q = useData(active ? null : "/documents?size=10&page=" + page);
  if (active)
    return (
      <PrintSetup
        initial={setup?.doc}
        existing={setup?.policy}
        exit={() => {
          start(null);
          change({});
          setPage(0);
          q.reload();
        }}
      />
    );
  const docs = q.data?.content.filter((d) => d.filename.toLowerCase().includes(search.toLowerCase()));
  return (
    <>
      <Title title="My documents" detail="Share a code, change preview access or check a receipt.">
        <button className="primary" onClick={() => change({ upload: "1" })}>
          <Plus size={17} />
          New print
        </button>
      </Title>
      <div className="stack">
        <section className="panel stack">
          <div className="between">
            <label className="grow max-w-md">
              Search this page
              <input
                type="search"
                placeholder="Document name"
                value={search}
                onChange={(e) => find(e.target.value)}
              />
            </label>
            <Reload query={q} />
          </div>
          <State
            query={q}
            empty={
              !docs?.length &&
              (search
                ? "No matching documents."
                : "No active documents. Choose New print to get started.")
            }
          >
            {docs?.map((doc) => (
              <Document key={doc.id} doc={doc} setup={start} reload={q.reload} />
            ))}
          </State>
          <Pager data={q.data} page={page} setPage={setPage} />
        </section>
        <Receipts />
      </div>
    </>
  );
}
