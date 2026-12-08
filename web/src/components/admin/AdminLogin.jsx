import { useState } from "react";
import { loginAdmin } from "../../services/adminService";
import PasswordInput from "../common/PasswordInput";
import ForgotPassword from "../auth/ForgotPassword";

/**
 * Unified Admin & Super Admin Login — Focused form on mobile, editorial governance split on desktop.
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
      {/* LEFT: Desktop-Only Editorial Governance Context */}
      <div className="hidden lg:flex lg:flex-[1.05] flex-col justify-between py-12 px-16 bg-[#FAF7F2] border-r border-[#EAE4D8]">
        <div className="max-w-[480px] w-full mx-auto flex items-center min-h-[48px]">
          <img
            src="/assets/kusinapp-logo-horizontal.png"
            alt="KusinApp"
            className="h-11 w-auto max-w-[200px] object-contain"
          />
        </div>

        <div className="flex flex-col justify-center flex-1 max-w-[480px] w-full mx-auto py-8">
          <h1 className="text-4xl font-display font-bold text-[#1C1917] leading-tight tracking-tight m-0">
            Keep every recipe, ingredient, and price in order.
          </h1>
          <p className="mt-4 text-base text-[#57534E] leading-relaxed m-0">
            Authorized portal for managing KusinApp&apos;s Filipino recipe database, dietary
            metadata, market cost guides, and platform audit logs.
          </p>

          <dl className="mt-8 pt-6 border-t border-[#EAE4D8] space-y-4">
            <div>
              <dt className="text-xs font-bold text-[#1C1917]">Catalog &amp; Market Costs</dt>
              <dd className="mt-0.5 text-sm text-[#57534E]">
                Publish regional Filipino dishes with verified ingredients, macros, and ₱ estimates.
              </dd>
            </div>
            <div>
              <dt className="text-xs font-bold text-[#1C1917]">Dietary &amp; Safety Tags</dt>
              <dd className="mt-0.5 text-sm text-[#57534E]">
                Maintain allergy and health-condition flags synced across Web and Mobile.
              </dd>
            </div>
            <div>
              <dt className="text-xs font-bold text-[#1C1917]">Role-Based Oversight</dt>
              <dd className="mt-0.5 text-sm text-[#57534E]">
                Every publish, edit, and moderation action is recorded in the Super Admin audit trail.
              </dd>
            </div>
          </dl>
        </div>

        <footer className="text-xs text-[#57534E] max-w-[480px] mx-auto w-full min-h-[36px] flex items-center">
          © 2026 KusinApp · Recipe &amp; Cost Management Platform
        </footer>
      </div>

      {/* RIGHT: Administrative Sign-In or Forgot Password */}
      <div className="flex-1 flex items-center justify-center px-5 py-8 sm:p-12 lg:p-16 bg-white">
        <div className="w-full max-w-[420px]">
          <div className="lg:hidden mb-6">
            <img
              src="/assets/kusinapp-logo-horizontal.png"
              alt="KusinApp"
              className="h-9 w-auto max-w-[170px] object-contain"
            />
          </div>

          {isForgotPassword ? (
            <ForgotPassword
              isAdminPortal
              onBackToLogin={() => setIsForgotPassword(false)}
            />
          ) : (
            <div>
              <div className="mb-6">
                <h1 className="lg:hidden text-2xl font-display font-bold text-[#1C1917] tracking-tight leading-tight">
                  Admin Sign In
                </h1>
                <h2 className="hidden lg:block text-[1.75rem] font-display font-bold text-[#1C1917] tracking-tight leading-tight">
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
                    className="w-full h-12 px-4 bg-[#FAF7F2] focus:bg-white border border-[#EAE4D8] rounded-xl text-[0.95rem] text-[#1C1917] placeholder:text-[#57534E] outline-none hover:border-[#D6CEC0] focus:border-[#F59E0B] focus:shadow-amber-ring transition-[border-color,background-color,box-shadow] disabled:opacity-60"
                    placeholder="admin@kusinapp.ph"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={isSubmitting}
                    autoComplete="email"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <div className="flex justify-between items-center">
                    <label htmlFor="admin-password" className="text-xs font-bold text-[#1C1917]">
                      Password
                    </label>
                    <button
                      type="button"
                      className="border-0 bg-transparent px-1 py-2 min-h-[40px] text-xs font-bold text-[#B45309] hover:underline cursor-pointer"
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
                  className="mt-1 w-full h-12 py-3 px-6 btn-amber rounded-full text-sm font-bold shadow-sm inline-flex items-center justify-center gap-2 disabled:opacity-55 cursor-pointer"
                  disabled={isSubmitting}
                >
                  {isSubmitting && (
                    <span
                      className="w-4 h-4 border-2 border-[#1C1917]/30 border-t-[#1C1917] rounded-full animate-spin"
                      aria-hidden="true"
                    />
                  )}
                  <span>{isSubmitting ? "Verifying access..." : "Sign In →"}</span>
                </button>
              </form>

              <p className="mt-5 text-xs text-[#57534E] leading-relaxed">
                Role-based session. Recipe updates and moderation actions are logged for Super
                Admin oversight.
              </p>

              {typeof onSwitchToUserPortal === "function" && (
                <div className="mt-5 pt-5 border-t border-[#EAE4D8] flex items-center justify-center">
                  <button
                    type="button"
                    className="border-0 bg-transparent px-3 py-2 min-h-[44px] text-xs font-bold text-[#B45309] hover:underline cursor-pointer"
                    onClick={onSwitchToUserPortal}
                  >
                    ← Return to KusinApp Web
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
