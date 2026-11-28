import { useEffect, useState } from "react";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";

const panel = "space-y-4 rounded-xl border border-slate-200 bg-white p-6";
const button = "rounded-lg border border-slate-300 px-4 py-2 disabled:opacity-50";

export function AccountSettings() {
  const { role, logout } = useAuth();
  const [error,setError]=useState("");
  async function revokeAll() {
    try { await api.post("/auth/sessions/revoke"); logout(); }
    catch { setError("Unable to revoke all sessions."); }
  }
  return <section className={panel}><h1 className="text-xl font-semibold">Account session</h1>
    <p>Signed in as {role}</p><button className={button} onClick={logout}>Sign out</button> <button className={button} onClick={revokeAll}>Sign out everywhere</button><p role="alert">{error}</p></section>;
}

export function SubmitEdit() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    const { token, changeNote, text } = values;
    setBusy(true);
    setMessage("");
    try {
      const { data } = await api.post("/requests/edit", { token: token.trim(), changeNote,
        overlays: [{ text, fieldName: values.fieldName.trim() || null, page: Number(values.page), x: Number(values.x), y: Number(values.y), fontSize: Number(values.fontSize) }] });
      form.reset();
      setMessage("Submitted for owner approval. Request " + data.id);
    } catch (error) { setMessage(error.response?.data?.message || "Unable to submit the edit."); }
    finally { setBusy(false); }
  }
  return <form className={panel} onSubmit={submit}><h1 className="text-xl font-semibold">Propose a PDF text overlay</h1>
    <label className="block">Edit-enabled share token<input required name="token" type="password" className="block w-full border p-2" /></label>
    <label className="block">Text to add<input required maxLength={500} name="text" className="block w-full border p-2" /></label>
    <label className="block">PDF text field name (optional)<input name="fieldName" maxLength={200} className="block w-full border p-2" /></label>
    <p>For a named form field, the text replaces its value. For a text overlay, enter its position below.</p>
    <p>Coordinates are in PDF points from the bottom-left of the page.</p>
    <div className="flex flex-wrap gap-4">{[["page","Page",1,1],["x","Left",36,0],["y","Bottom",36,0],["fontSize","Font size",12,6]].map(([name,label,value,min]) =>
      <label key={name}>{label}<input className="block w-24 border p-2" required name={name} type="number" step={name === "page" ? 1 : "any"} min={min} max={name === "fontSize" ? 72 : undefined} defaultValue={value}/></label>)}</div>
    <label className="block">Note for the owner<textarea name="changeNote" maxLength={1000} className="block w-full border p-2"/></label>
    <button disabled={busy} className={button}>Submit for approval</button><p role="status">{message}</p></form>;
}

export function DocumentRecords({ admin = false }) {
  const [page, setPage] = useState(0);
  const [result, setResult] = useState(null);
  const [selected, setSelected] = useState("");
  const [versions, setVersions] = useState(null);
  const [preview, setPreview] = useState(null);
  const [pdf, setPdf] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    setResult(null); setSelected(""); setError("");
    api.get(admin ? "/admin/documents" : "/documents", { params: { page, size: 20 }, signal: controller.signal })
      .then(({data}) => setResult(data)).catch(() => { if (!controller.signal.aborted) setError("Unable to load documents."); });
    return () => controller.abort();
  }, [admin, page]);
  useEffect(() => {
    const controller = new AbortController();
    setVersions(null); setPreview(null);
    if (selected) api.get(`/documents/${selected}/versions`, {signal:controller.signal}).then(({data}) => setVersions(data))
      .catch(() => { if (!controller.signal.aborted) setError("Unable to load versions."); });
    return () => controller.abort();
  }, [selected]);
  useEffect(() => {
    const controller = new AbortController();
    let url;
    setPdf("");
    if (preview) api.get(preview, {responseType:"blob", signal:controller.signal}).then(({data}) => {
      if (!controller.signal.aborted) { url = URL.createObjectURL(data); setPdf(url); }
    }).catch(() => { if (!controller.signal.aborted) setError("Unable to load the version."); });
    return () => { controller.abort(); if (url) URL.revokeObjectURL(url); };
  }, [preview]);
  return <section className={panel}><h1 className="text-xl font-semibold">{admin ? "Document metadata" : "Version history"}</h1>
    {error && <p role="alert">{error}</p>}
    {!result && !error && <p>Loading documents…</p>}
    {result?.content.map(doc => <article key={doc.id} className="border-b py-2">
      <strong>{doc.filename}</strong> · {doc.sizeBytes.toLocaleString()} bytes
      {admin ? <p>Owner {doc.ownerId} · {doc.contentType} · {doc.deleted ? "Deleted" : "Active"}</p> :
        <button className={button + " ml-3"} onClick={() => setSelected(doc.id)}>View versions</button>}
      {selected === doc.id && versions?.map(v => <div key={v.id} className="my-2">
        Version {v.versionNumber} · {v.status} · {v.changeNote}
        <button className={button + " ml-3"} onClick={() => setPreview(`/documents/${doc.id}/versions/${v.id}/content`)}>Inspect PDF</button>
      </div>)}</article>)}
    {result?.content.length === 0 && <p>No documents found.</p>}
    {result?.totalPages > 1 && <div className="flex gap-2"><button className={button} disabled={!page} onClick={() => setPage(page-1)}>Previous</button>
      <button className={button} disabled={page+1 >= result.totalPages} onClick={() => setPage(page+1)}>Next</button></div>}
    {pdf && <><button className={button} onClick={() => setPreview(null)}>Close preview</button><iframe className="h-[65vh] w-full" title="Document version" src={pdf}/></>}
  </section>;
}

