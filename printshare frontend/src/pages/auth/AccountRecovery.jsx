import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import api from "../../api/axios";

export default function AccountRecovery({ purpose }) {
  const [token] = useState(() => window.location.hash.slice(1));
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { if(token) window.history.replaceState(null,"",window.location.pathname); },[token]);
  async function submit(event) {
    event.preventDefault();
    const values=Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    try {
      const path="/auth/account/"+purpose;
      await api.post(token ? path : path+"/request",token ? {token,...values} : values);
      setMessage(token ? "Account updated. You can sign in." : "If your account is eligible, check your email for a link.");
    } catch(error){setMessage(error.response?.data?.message || "Unable to process this request.");}
    finally {setBusy(false);}
  }
  return <main className="mx-auto mt-16 max-w-md rounded-xl border bg-white p-6"><h1 className="text-xl font-semibold">{purpose==="reset"?"Reset password":"Verify email"}</h1>
    <form onSubmit={submit} className="my-5 space-y-4">
      {!token && <label>Email<input required name="email" type="email" className="block w-full border p-2"/></label>}
      {token && purpose==="reset" && <label>New password<input required name="password" type="password" minLength={8} maxLength={72} className="block w-full border p-2"/></label>}
      <button disabled={busy} className="rounded bg-blue-700 p-2 text-white">{token?"Confirm":"Email me a link"}</button>
    </form><p role="status">{message}</p><Link to="/login">Return to sign in</Link></main>;
}
