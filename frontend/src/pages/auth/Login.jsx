import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Eye, EyeOff, ArrowRight } from "lucide-react";
import { AuthCard } from "../../components/SharedControls";
import { useAuth } from "../../context/useAuth";
import { message } from "../../api/useData";
import api from "../../api/apiClient";
export default function Login({ register = false }) {
  const { login } = useAuth(),
    navigate = useNavigate(),
    location = useLocation();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [show, setShow] = useState(false);
  async function submit(event) {
    event.preventDefault();
    const { name, email, password, role, code } = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError("");
    try {
      if (register) {
        await api.post("/auth/signup", { email: email.trim(), name: name.trim(), role, password });
        navigate("/login", {
          state: {
            notice:
              role === "PRINT_SHOP"
                ? "Shop registered. Wait for administrator approval before signing in."
                : "Account created. Sign in to continue.",
          },
        });
      } else {
        const account = await login(email.trim(), password, code);
        navigate("/" + { USER: "user", PRINT_SHOP: "shop", ADMIN: "admin" }[account] + "/dashboard", {
          replace: true,
        });
      }
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <AuthCard
      title={register ? "Create an account" : "Sign in"}
      detail={
        register
          ? "Choose how you’ll use PrintShare."
          : "Access your documents or manage your print shop."
      }
    >
      <form className="stack" onSubmit={submit}>
        {location.state?.notice && (
          <p className="note" role="status">
            {location.state.notice}
          </p>
        )}
        {register && (
          <>
            <label>
              Account type
              <select name="role">
                <option value="USER">Personal</option>
                <option value="PRINT_SHOP">Print shop</option>
              </select>
            </label>
            <label>
              Full name or shop name
              <input
                name="name"
                autoComplete="name"
                placeholder="Enter your full name"
                required
                maxLength={120}
              />
            </label>
          </>
        )}
        <label>
          Email
          <input
            required
            name="email"
            type="email"
            placeholder="Enter your email"
            autoComplete="email"
          />
        </label>
        <div className="relative">
          <label>
            Password
            <input
              name="password"
              className="pr-14!"
              required
              type={show ? "text" : "password"}
              minLength={register ? 8 : undefined}
              autoComplete={register ? "new-password" : "current-password"}
              placeholder={register ? "Minimum 8 characters" : "Enter your password"}
            />
          </label>
          <button
            className="quiet absolute bottom-1 right-1"
            aria-label={show ? "Hide password" : "Show password"}
            type="button"
            onClick={() => setShow(!show)}
          >
            {show ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
        {!register && (
          <details>
            <summary>Administrator authenticator code</summary>
            <label>
              Six-digit code
              <input
                name="code"
                maxLength={6}
                pattern="[0-9]{6}"
                inputMode="numeric"
                autoComplete="one-time-code"
              />
            </label>
          </details>
        )}
        {error && <p role="alert">{error}</p>}
        <button type="submit" disabled={busy} className="primary">
          {busy ? "Please wait…" : register ? "Create account" : "Sign In"}
          <ArrowRight size={18} />
        </button>
        {!register && (
          <div className="between text-sm">
            <Link to="/account/reset">Forgot password?</Link>
            <Link to="/account/verify">Verify email</Link>
          </div>
        )}
        <p className="line text-center muted">
          {register ? "Already registered? " : "New to PrintShare? "}
          <Link to={register ? "/login" : "/register"}>
            {register ? "Sign in" : "Create an account"}
          </Link>
        </p>
      </form>
    </AuthCard>
  );
}
