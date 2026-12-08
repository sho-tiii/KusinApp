import { useState } from "react";
import { loginAdmin } from "../../services/adminService";
import PasswordInput from "../common/PasswordInput";
import ForgotPassword from "../auth/ForgotPassword";

/**
 * Unified Admin & Super Admin Login (Split-Screen) — Warm KusinApp Kitchen Palette.
 */
export default function AdminLogin({ onLoginSuccess, onSwitchToUserPortal }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorAlert, setErrorAlert] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isForgotPassword, setIsForgotPassword] = useState(false);

  const handleAdminSubmit = async (e) => {
    e.preventDefault();
    setErrorAlert("");

    if (!email.trim() || !password) {
      setErrorAlert("Please enter both your administrator email and password.");
      return;
    }

    setIsSubmitting(true);
    try {
      const { user, profile } = await loginAdmin(email, password);
      if (typeof onLoginSuccess === "function") {
        onLoginSuccess(user, profile);
      }
    } catch (err) {
      setErrorAlert(err.message || "Authentication failed. Please check your credentials.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col lg:flex-row min-h-screen bg-white text-[#1C1917]">
      {/* LEFT: Brand & Purpose Showcase */}
      <div className="lg:flex-[1.1] flex flex-col justify-between px-6 py-8 sm:px-12 lg:py-12 lg:px-16 bg-[#FAF7F2] border-b lg:border-b-0 lg:border-r border-[#EAE4D8]">
        <div className="max-w-[520px] w-full mx-auto flex items-center min-h-[48px]">
          <img
            src="/assets/kusinapp-logo-horizontal.png"
            alt="KusinApp"
            className="h-11 w-auto max-w-[200px] object-contain"
          />
        </div>

        <div className="flex flex-col justify-center flex-1 max-w-[520px] w-full mx-auto py-6 lg:py-8">
          <div className="relative w-48 h-48 mx-auto lg:mx-0 mb-6 grid place-items-center">
            <div className="absolute inset-2 rounded-full bg-[#FEF3C7]" aria-hidden="true" />
            <img
              src="/assets/onboard-cooking.png"
              alt="KusinApp Kitchen Administration"
              className="relative w-40 h-40 object-contain"
            />
          </div>
          <p className="text-xs font-bold text-[#B45309] mb-2 m-0">
            KusinApp Governance &amp; Operations
          </p>
          <h1 className="text-3xl sm:text-4xl font-display font-bold text-[#1C1917] leading-tight tracking-tight m-0">
            Keep every recipe, ingredient, and price in order.
          </h1>
          <p className="mt-3.5 text-sm sm:text-base text-[#57534E] leading-relaxed m-0">
            Sign in with your administrative credentials to manage Filipino recipes, dietary
            tags, market price estimates, and platform oversight.
          </p>
        </div>

        <footer className="text-xs text-[#57534E] max-w-[520px] mx-auto w-full min-h-[36px] flex items-center">
          © 2026 KusinApp · Recipe &amp; Cost Management Platform
        </footer>
      </div>

      {/* RIGHT: Administrative Sign-In or Forgot Password */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-12 lg:p-16 bg-white">
        <div className="w-full max-w-[420px]">
          {isForgotPassword ? (
            <ForgotPassword
              isAdminPortal
              onBackToLogin={() => setIsForgotPassword(false)}
            />
          ) : (
            <div>
              <div className="mb-7">
                <p className="text-xs font-bold text-[#B45309] mb-1.5 m-0">
                  Administrative Portal
                </p>
                <h2 className="text-2xl sm:text-[1.75rem] font-display font-bold text-[#1C1917] tracking-tight leading-tight">
                  Admin &amp; Super Admin Sign In
                </h2>
                <p className="mt-1.5 text-sm text-[#57534E]">
                  Use your authorized KusinApp administration account to continue.
                </p>
              </div>

              {errorAlert && (
                <div
                  role="alert"
                  className="px-3.5 py-3 mb-4 rounded-xl border border-red-200 bg-red-50 text-red-700 text-xs font-semibold text-center leading-relaxed"
                >
                  {errorAlert}
                </div>
              )}

              <form onSubmit={handleAdminSubmit} noValidate className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="admin-email" className="text-xs font-bold text-[#1C1917]">
                    Email address
                  </label>
                  <input
                    id="admin-email"
                    type="email"
                    className="w-full h-12 px-4 bg-[#FAF7F2] focus:bg-white border border-[#EAE4D8] rounded-xl text-[0.95rem] text-[#1C1917] placeholder:text-[#78716C] outline-none hover:border-[#D6CEC0] focus:border-[#F59E0B] focus:shadow-amber-ring transition-[border-color,background-color,box-shadow] disabled:opacity-60"
                    placeholder="admin@kusinapp.ph"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={isSubmitting}
                    autoComplete="email"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <div className="flex justify-between items-baseline">
                    <label htmlFor="admin-password" className="text-xs font-bold text-[#1C1917]">
                      Password
                    </label>
                    <button
                      type="button"
                      className="border-0 bg-transparent p-0 text-xs font-bold text-[#B45309] hover:underline cursor-pointer"
                      onClick={() => setIsForgotPassword(true)}
                    >
                      Forgot password?
                    </button>
                  </div>
                  <PasswordInput
                    id="admin-password"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={isSubmitting}
                    autoComplete="current-password"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full h-12 py-3 px-6 btn-amber rounded-full text-sm font-bold shadow-sm inline-flex items-center justify-center gap-2 disabled:opacity-55 cursor-pointer"
                  disabled={isSubmitting}
                >
                  {isSubmitting && (
                    <span
                      className="w-4 h-4 border-2 border-[#1C1917]/30 border-t-[#1C1917] rounded-full animate-spin"
                      aria-hidden="true"
                    />
                  )}
                  <span>{isSubmitting ? "Verifying administrative access..." : "Sign In →"}</span>
                </button>
              </form>

              <div className="flex gap-3 items-start mt-6 p-4 bg-[#FAF7F2] border border-[#EAE4D8] rounded-xl text-xs text-[#57534E] leading-relaxed">
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  className="shrink-0 text-[#B45309] mt-0.5"
                >
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
                <div>
                  <strong className="font-bold text-[#1C1917]">Role-based governance session.</strong>{" "}
                  Access controls are enforced by role.
                  <div className="mt-0.5 text-[#57534E]">
                    Recipe updates and moderation actions are logged for Super Admin oversight.
                  </div>
                </div>
              </div>

              {typeof onSwitchToUserPortal === "function" && (
                <p className="flex items-center justify-center gap-1.5 mt-7 text-xs font-medium text-[#57534E]">
                  Looking for the user kitchen app?
                  <button
                    type="button"
                    className="border-0 bg-transparent p-0 font-bold text-[#B45309] hover:underline cursor-pointer"
                    onClick={onSwitchToUserPortal}
                  >
                    Return to KusinApp Web
                  </button>
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
