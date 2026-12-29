import { printerLabel } from "../../printerLabel";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Plus, FileText } from "lucide-react";
import { toast } from "react-toastify";
import { Title, State, Modal, Pager, Reload, Badge } from "../../components/SharedControls";
import { date, message, useData } from "../../api/useData";
import DocumentPreview from "../../components/DocumentPreview";
import api from "../../api/apiClient";
import PrintSetup, { Code } from "./PrintSetup";
import PrintProgress from "../../components/PrintProgress";
import { Receipts } from "./UserDashboard";

function AccessEditor({ policy, saved, close }) {
  const limits = useData("/owners/me/limits");
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  async function submit(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    wait(true);
    try {
      const {data} = await api.post("/policies/"+policy.id+"/revise", {
        totalCopies:Number(fields.get("total")),
        expiryMinutes: Number(fields.get("minutes")) || null,
        shopPreview:fields.has("preview")
      });
      saved(data);
    } catch(e) {
      fail(message(e));
      wait(false);
    }
  }
  return <Modal title="Manage access" close={close} busy={busy}>
    <State query={limits}>
      <form onSubmit={submit} className="stack">
        <label>Total copies including {policy.currentPrintCount} used
          <input name="total" type="number" min={policy.currentPrintCount+1} max={limits.data?.copies} required defaultValue={policy.maxPrintCount} />
        </label>
        <label>New expiry in minutes from now
          <input name="minutes" type="number" min="1" max={limits.data?.minutes} placeholder={"Keep "+date(policy.expiryTimestamp)} />
        </label>
        <label><input type="checkbox" name="preview" defaultChecked={policy.shopPreview}/> Allow first-page preview for approved shops</label>
        <p className="note">Saving replaces both codes and cancels advance approval, pending requests and unsent jobs. Already released copies still count. Leave the limits unchanged if you just need new codes.</p>
        {error && <p role="alert">{error}</p>}
        <div className="actions">
          <button disabled={busy} className="primary">Save and regenerate code</button>
          <button disabled={busy} type="button" onClick={close}>Cancel</button>
        </div>
      </form>
    </State>
  </Modal>;
}

function Document({ doc, reload, setup }) {
  const q = useData("/documents/" + doc.id + "/policy", 8000);
  const jobs = useData("/documents/" + doc.id + "/progress", 5000);
  const [revoked, markRevoked] = useState(false);
  const [replacement, replace] = useState(null);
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
      if (kind === "Revoke") markRevoked(true);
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
        <Badge value={revoked ? "Revoked" : closed ? (p.currentPrintCount >= p.maxPrintCount ? "Copies used" : "Expired") : p ? "Code ready" : q.status === 404 ? "Uploaded · setup needed" : "Checking access"} />
      </div>
      {p && (
        <p className="muted">
          {p.currentPrintCount} of {p.maxPrintCount} copies used · Expires {date(p.expiryTimestamp)}
        </p>
      )}
      {jobs.error && <button onClick={jobs.reload}>Retry job status</button>}
      {jobs.data?.map((job,index) => <div className="between line" key={index}>
        <div><strong>{job.shop}</strong> · {printerLabel(job.printer)}
          <p className="muted">{job.copies} {job.copies===1?"copy":"copies"}</p>
        </div>
        <PrintProgress status={job.state} />
        {job.state === "PENDING" && <a className="btn" href="/user/approvals">Review request</a>}
        {job.state === "PREAUTHORIZED" && p && !closed && <button onClick={()=>set("Cancel advance approval")}>Cancel advance approval</button>}
      </div>)}
      <div className="actions">
        {revoked ? "Access revoked" : q.loading ? (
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
              <button onClick={() => set("Manage access")}>Manage access</button>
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
      {action === "Manage access" && !p ? <Modal title="Access unavailable" close={()=>set("")}>Refresh the document and try again.</Modal> : action === "Manage access" ? <AccessEditor policy={p} close={()=>set("")} saved={(data)=>{
        replace(data);
        set("Print code");
        q.reload();
        jobs.reload();
      }}/> : action && (
        <Modal
          title={action}
          busy={busy}
          close={() => {
            set("");
            replace(null);
            fail("");
          }}
        >
          {action === "Print code" ? (
            !closed && (p || replacement) ? <Code policy={q.loading ? replacement || p : p || replacement} /> : <p>Access unavailable.</p>
          ) : action === "Cancel advance approval" ? (
            <div className="stack">
              <p>Future requests will need review. Existing approved jobs keep their authorization.</p>
              {error && <p role="alert">{error}</p>}
              <button disabled={busy} onClick={async ()=>{
                wait(true);
                try {
                  await api.delete("/policies/"+p.id+"/exact-grant");
                  jobs.reload();
                  set("");
                } catch(e) { fail(message(e)); } finally { wait(false); }
              }}>Confirm cancellation</button>
            </div>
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
  const q = useData(active ? null : "/documents?size=10&page=" + page, 12000);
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
