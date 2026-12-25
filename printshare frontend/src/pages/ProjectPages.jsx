import { useEffect, useState } from "react";
import api from "../api/axios";
import { useAuth } from "../context/useAuth";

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

export function DocumentRecords() {
  const [page,setPage]=useState(0);
  const [result,setResult]=useState(null);
  const [error,setError]=useState("");
  useEffect(()=>{
    const controller=new AbortController();
    api.get("/admin/documents",{params:{page,size:20},signal:controller.signal})
      .then(({data})=>{setResult(data);setError("");})
      .catch(()=>{if(!controller.signal.aborted)setError("Unable to load documents.");});
    return ()=>controller.abort();
  },[page]);
  return <section className={panel}><h1>Document metadata</h1>
    {error && <p role="alert">{error}</p>}
    {!result && !error && <p>Loading documents…</p>}
    {result?.content.map(doc=><article key={doc.id}><strong>{doc.filename}</strong>
      <p>Owner {doc.ownerId} · {doc.contentType} · {doc.sizeBytes} bytes · {doc.deleted?"Deleted":"Active"}</p></article>)}
    {result?.content.length===0 && <p>No documents found.</p>}
    {result?.totalPages>1 && <div><button disabled={!page} onClick={()=>setPage(page-1)}>Previous</button>
      <button disabled={page+1>=result.totalPages} onClick={()=>setPage(page+1)}>Next</button></div>}
  </section>;
}
