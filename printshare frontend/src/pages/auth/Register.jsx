
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ShieldCheck,
  User,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  FileCheck2,
  Store,
  Shield,
} from "lucide-react";
import { toast } from "react-toastify";
import api from "../../api/axios";

export default function Register() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    role: "USER",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  // Handle input changes
  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // Handle registration
  const handleRegister = async (e) => {
    e.preventDefault();

    if (
      !formData.name.trim() ||
      !formData.email.trim() ||
      !formData.password
    ) {
      toast.error("Please fill in all fields.");
      return;
    }

    if (formData.password.length < 8) {
      toast.error("Password must contain at least 8 characters.");
      return;
    }

    try {
      setLoading(true);

      const payload = {
        name: formData.name.trim(),
        email: formData.email.trim(),
        password: formData.password,
        role: formData.role,
      };

      const response = await api.post("/auth/signup", payload);

      toast.success(
        response.data?.message ||
          "Registration successful! Please login."
      );

      navigate("/login");
    } catch (error) {
      const message =
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Registration failed. Please try again.";

      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-5xl bg-white rounded-3xl shadow-xl overflow-hidden grid md:grid-cols-2">

        {/* Left branding section */}
        <div className="hidden md:flex flex-col justify-between bg-slate-950 text-white p-10">
          <div>
            <div className="flex items-center gap-3">
              <div className="bg-blue-600 p-2.5 rounded-xl">
                <ShieldCheck size={27} />
              </div>

              <div>
                <h1 className="text-2xl font-bold">
                  SecurePrint
                </h1>

                <p className="text-xs text-slate-400">
                  Secure Document Sharing
                </p>
              </div>
            </div>

            <div className="mt-20">
              <h2 className="text-4xl font-bold leading-tight">
                Create your account.
                <span className="block text-blue-400">
                  Print securely.
                </span>
              </h2>

              <p className="mt-5 text-slate-400 leading-7">
                Join SecurePrint to manage your documents with temporary
                access, owner-controlled approvals and secure printing.
              </p>
            </div>
          </div>

          <div className="border border-slate-700 rounded-2xl p-5 bg-slate-900">
            <FileCheck2
              className="text-blue-400 mb-3"
              size={27}
            />

            <p className="font-semibold">
              Your documents. Your control.
            </p>

            <p className="text-sm text-slate-400 mt-1">
              Share access securely and maintain control over your documents.
            </p>
          </div>
        </div>

        {/* Registration form */}
        <div className="p-7 sm:p-10 lg:p-12">
          <div className="md:hidden flex items-center gap-2 mb-8">
            <ShieldCheck
              className="text-blue-600"
              size={30}
            />

            <h1 className="text-xl font-bold text-slate-900">
              SecurePrint
            </h1>
          </div>

          <div className="mb-8">
            <p className="text-sm font-semibold text-blue-600 uppercase tracking-wider">
              Get started
            </p>

            <h2 className="text-3xl font-bold text-slate-900 mt-2">
              Create Account
            </h2>

            <p className="text-slate-500 mt-2 text-sm">
              Enter your details to create your SecurePrint account.
            </p>
          </div>

          <form
            onSubmit={handleRegister}
            className="space-y-5"
          >
            {/* Name */}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Full Name
              </label>

              <div className="relative">
                <User
                  size={18}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />

                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  placeholder="Enter your full name"
                  autoComplete="name"
                  required
                  className="w-full pl-10 pr-4 py-3 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
            </div>

            {/* Email */}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Email Address
              </label>

              <div className="relative">
                <Mail
                  size={18}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />

                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="Enter your email"
                  autoComplete="email"
                  required
                  className="w-full pl-10 pr-4 py-3 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Password
              </label>

              <div className="relative">
                <Lock
                  size={18}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />

                <input
                  type={showPassword ? "text" : "password"}
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
                  placeholder="Minimum 8 characters"
                  autoComplete="new-password"
                  minLength={8}
                  required
                  className="w-full pl-10 pr-12 py-3 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  aria-label={
                    showPassword ? "Hide password" : "Show password"
                  }
                >
                  {showPassword ? (
                    <EyeOff size={19} />
                  ) : (
                    <Eye size={19} />
                  )}
                </button>
              </div>
            </div>

            {/* Role selection */}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Account Role
              </label>

              <div className="relative">
                <Shield
                  size={18}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                />

                <select
                  name="role"
                  value={formData.role}
                  onChange={handleChange}
                  required
                  className="w-full pl-10 pr-4 py-3 border border-slate-200 rounded-xl bg-white text-slate-700 outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="USER">
                    User
                  </option>

                  <option value="PRINT_SHOP">
                    Print Shop
                  </option>
                </select>
              </div>

              <p className="text-xs text-slate-400 mt-2">
                Select the account type you want to register.
              </p>
            </div>

            {/* Submit button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold py-3 rounded-xl transition-all shadow-lg shadow-blue-600/20"
            >
              {loading
                ? "Creating Account..."
                : "Create Account"}

              {!loading && <ArrowRight size={18} />}
            </button>
          </form>

          {/* Login link */}
          <div className="mt-7 text-center">
            <p className="text-sm text-slate-500">
              Already have an account?{" "}

              <Link
                to="/login"
                className="text-blue-600 font-semibold hover:text-blue-700"
              >
                Sign in
              </Link>
            </p>
          </div>

          <p className="text-xs text-slate-400 text-center mt-8">
            SecurePrint — Secure Document Sharing System
          </p>
        </div>
      </div>
    </div>
  );
}
