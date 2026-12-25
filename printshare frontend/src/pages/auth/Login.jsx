
import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
  ShieldCheck,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
} from "lucide-react";
import { useAuth } from "../../context/useAuth";

export default function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [code,setCode] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const dashboardRoutes = {
    USER: "/user/dashboard",
    PRINT_SHOP: "/shop/dashboard",
    ADMIN: "/admin/dashboard",
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");

    if (!email.trim() || !password) {
      setError("Please enter your email and password.");
      return;
    }

    try {
      setLoading(true);

      // Call the real backend login API through AuthContext
      const role = await login(email.trim(), password, code);
      console.log("Authenticated role:", role);
      // Redirect according to the role inside the JWT
      const destination = dashboardRoutes[role];

      if (!destination) {
        throw new Error("Your account has an unsupported role.");
      }

      navigate(destination, { replace: true });

    } catch (err) {
      const message =
        err.response?.data?.message ||
        err.message ||
        "Login failed. Please check your credentials.";

      setError(message);

    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-10">

      <div className="grid w-full max-w-5xl overflow-hidden rounded-2xl bg-white shadow-xl md:grid-cols-2">

        {/* Left Side */}
        <div className="hidden flex-col justify-between bg-gradient-to-br from-blue-950 via-blue-900 to-indigo-800 p-10 text-white md:flex">

          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-white/10 p-3">
              <ShieldCheck size={32} />
            </div>

            <div>
              <h1 className="text-2xl font-bold">
                SecurePrint
              </h1>

              <p className="text-sm text-blue-200">
                Secure Document Sharing
              </p>
            </div>
          </div>

          <div>
            <h2 className="text-4xl font-bold leading-tight">
              Secure your documents.
              <br />
              Control every print.
            </h2>

            <p className="mt-5 max-w-sm leading-7 text-blue-100">
              Share documents securely with temporary
              access, owner approval and controlled
              printing permissions.
            </p>

            <div className="mt-8 space-y-4 text-sm text-blue-100">
              <p>✓ Temporary access control</p>
              <p>✓ Owner-mediated approval</p>
              <p>✓ Secure document printing</p>
              <p>✓ Automatic data deletion</p>
            </div>
          </div>

          <p className="text-xs text-blue-200">
            Enhanced Secure Print Sharing System
          </p>

        </div>

        {/* Right Side */}
        <div className="p-6 sm:p-10">

          <div className="mb-8 text-center md:text-left">

            <div className="mb-4 inline-flex rounded-xl bg-blue-50 p-3 text-blue-600 md:hidden">
              <ShieldCheck size={32} />
            </div>

            <h2 className="text-3xl font-bold text-slate-900">
              Welcome Back!
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              Sign in to your SecurePrint account
            </p>

          </div>

          <form onSubmit={handleLogin} className="space-y-5">

            {/* Email */}
            <div>

              <label className="mb-2 block text-sm font-medium text-slate-700">
                Email Address
              </label>

              <div className="flex items-center rounded-lg border border-slate-300 px-3 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-100">

                <Mail size={18} className="text-slate-400" />

                <input
                  type="email"
                  placeholder="Enter your email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-transparent px-3 py-3 text-sm outline-none"
                  autoComplete="email"
                  required
                  disabled={loading}
                />

              </div>
            </div>

            {/* Password */}
            <div>

              <label className="mb-2 block text-sm font-medium text-slate-700">
                Password
              </label>

              <div className="flex items-center rounded-lg border border-slate-300 px-3 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-100">

                <LockKeyhole size={18} className="text-slate-400" />

                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-transparent px-3 py-3 text-sm outline-none"
                  autoComplete="current-password"
                  required
                  disabled={loading}
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="text-slate-400 transition hover:text-slate-700"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  disabled={loading}
                >
                  {showPassword ? (
                    <EyeOff size={18} />
                  ) : (
                    <Eye size={18} />
                  )}
                </button>

              </div>
            </div>

            {/* Error Message */}
            {error && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            <details>
              <summary className="cursor-pointer text-sm text-slate-600">Administrator authentication code</summary>
              <input aria-label="Authenticator code" className="mt-2 w-full rounded-lg border p-2"
                inputMode="numeric" autoComplete="one-time-code" maxLength={6}
                value={code} onChange={e => setCode(e.target.value)} />
            </details>
            <div className="flex gap-4 text-sm text-blue-700"><Link to="/account/reset">Forgot password?</Link><Link to="/account/verify">Verify email</Link></div>
            {/* Login Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-blue-600 py-3 font-semibold text-white shadow-md transition hover:bg-blue-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Signing in..." : "Sign In"}
            </button>

          </form>

          {/* Register Link */}
          <p className="mt-6 text-center text-sm text-slate-500">
            Don't have an account?{" "}
            <Link
              to="/register"
              className="font-semibold text-blue-600 hover:text-blue-700"
            >
              Create Account
            </Link>
          </p>

          <p className="mt-6 text-center text-xs text-slate-400">
            Secure authentication · SecurePrint
          </p>

        </div>
      </div>
    </div>
  );
}
