import { AuthCard } from "../../components/SharedControls";
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import api from "../../api/apiClient";

export default function AccountRecovery({ purpose }) {
  const [token] = useState(() => window.location.hash.slice(1));
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (token) window.history.replaceState(null, "", window.location.pathname);
  }, [token]);
  async function submit(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    try {
      const path = "/auth/account/" + purpose;
      await api.post(token ? path : path + "/request", token ? { token, ...values } : values);
      setMessage(
        token
          ? "Account updated. You can sign in."
          : "If your account is eligible, check your email for a link.",
      );
    } catch (error) {
      setMessage(error.response?.data?.message || "Unable to process this request.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <AuthCard
      title={purpose === "reset" ? "Reset password" : "Verify email"}
      detail={token ? "Confirm your account below." : "Request a secure link for your account."}
    >
      <form onSubmit={submit} className="stack">
        {!token && (
          <label>
            Email
            <input required name="email" type="email" autoComplete="email" />
          </label>
        )}
        {token && purpose === "reset" && (
          <label>
            New password
            <input
              required
              name="password"
              autoComplete="new-password"
              type="password"
              minLength={8}
              maxLength={72}
            />
          </label>
        )}
        <button disabled={busy} className="primary">
          {busy ? "Please wait..." : token ? "Confirm" : "Email me a link"}
        </button>
        {message && (
          <p role="status" className="note">
            {message}
          </p>
        )}
        <Link to="/login">Return to sign in</Link>
      </form>
    </AuthCard>
  );
}
