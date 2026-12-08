import { useState } from "react";
import { sendPasswordResetLink } from "../../services/authService";

/**
 * Email Link Password Reset Component (Shared between User and Admin portals).
 */
export default function ForgotPassword({ onBackToLogin, isAdminPortal = false }) {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendNotice, setResendNotice] = useState("");

  const handleRequestLink = async (e) => {
    if (e) e.preventDefault();
    setErrorMsg("");
    setResendNotice("");

    if (!email.trim()) {
      setErrorMsg(
        isAdminPortal
          ? "Please enter your administrator work email address."
          : "Please enter your registered email address."
      );
      return;
    }

    setIsLoading(true);
    try {
      await sendPasswordResetLink(email);
      setSent(true);
    } catch (err) {
      setErrorMsg(err.message || "Failed to send password reset link. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendLink = async () => {
    if (resending) return;
    setErrorMsg("");
    setResendNotice("");
    setResending(true);
    try {
      await sendPasswordResetLink(email);
      setResendNotice("A fresh password reset link has been sent to your inbox.");
    } catch (err) {
      setErrorMsg(err.message || "Failed to resend link.");
    } finally {
      setResending(false);
    }
  };

  if (sent) {
    return (
      <div className="w-full">
        <div className="text-center mb-6">
          <div className="w-14 h-14 rounded-full bg-[#FEF3C7] text-[#B45309] grid place-items-center mx-auto mb-4 border border-[#FDE68A]">
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
              <polyline points="22,6 12,13 2,6" />
            </svg>
          </div>
          <h1 className="text-2xl font-display font-bold text-[#1C1917] tracking-tight leading-tight">
            Check your email
          </h1>
          <p className="mt-2 text-sm text-[#57534E] leading-relaxed">
            We sent a password reset link to:
            <br />
            <strong className="text-[#1C1917] font-bold text-[0.95rem]">{email}</strong>
          </p>
        </div>

        <div className="p-4 mb-4 bg-[#FAF7F2] border border-[#EAE4D8] rounded-xl text-xs text-[#57534E] leading-relaxed space-y-2.5">
          <div className="flex items-start gap-3">
            <span className="w-5 h-5 rounded-full bg-[#FEF3C7] border border-[#FDE68A] text-[#92400E] font-bold text-[11px] grid place-items-center shrink-0 mt-0.5">
              1
            </span>
            <span>Open the password reset email from KusinApp in your inbox or spam folder.</span>
          </div>
          <div className="flex items-start gap-3">
            <span className="w-5 h-5 rounded-full bg-[#FEF3C7] border border-[#FDE68A] text-[#92400E] font-bold text-[11px] grid place-items-center shrink-0 mt-0.5">
              2
            </span>
            <span>Click the secure reset link inside the email to choose your new password.</span>
          </div>
        </div>

        {resendNotice && (
          <div
            role="status"
            className="px-3.5 py-2.5 mb-4 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800 text-xs font-semibold text-center"
          >
            {resendNotice}
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="px-3.5 py-3 mb-4 rounded-xl border border-red-200 bg-red-50 text-red-700 text-xs font-semibold text-center"
          >
            {errorMsg}
          </div>
        )}

        <button
          type="button"
          className="w-full h-12 px-4 btn-amber rounded-full text-sm font-bold shadow-sm inline-flex items-center justify-center cursor-pointer"
          onClick={onBackToLogin}
        >
          {isAdminPortal ? "Back to Administrative Sign In" : "Back to Log In"}
        </button>

        <div className="flex items-center justify-between mt-4 pt-3 border-t border-[#EAE4D8] text-xs text-[#57534E]">
          <button
            type="button"
            onClick={handleResendLink}
            disabled={resending}
            className="border-0 bg-transparent p-0 font-bold text-[#B45309] hover:underline cursor-pointer disabled:opacity-50"
          >
            {resending ? "Sending link..." : "Resend reset link"}
          </button>
          <button
            type="button"
            onClick={() => {
              setSent(false);
              setErrorMsg("");
              setResendNotice("");
            }}
            className="border-0 bg-transparent p-0 font-semibold text-[#57534E] hover:text-[#1C1917] hover:underline cursor-pointer"
          >
            Use a different email
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full">
      <div className="text-center mb-6">
        <div className="w-14 h-14 rounded-full bg-[#FEF3C7] text-[#B45309] grid place-items-center mx-auto mb-4 border border-[#FDE68A]">
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
        </div>
        <h1 className="text-2xl font-display font-bold text-[#1C1917] tracking-tight leading-tight">
          Reset your password
        </h1>
        <p className="mt-1.5 text-sm text-[#57534E] leading-relaxed">
          Enter the email linked to your KusinApp account and we&apos;ll send a reset link.
        </p>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="px-3.5 py-3 mb-4 rounded-xl border border-red-200 bg-red-50 text-red-700 text-xs leading-relaxed text-center font-semibold"
        >
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleRequestLink} noValidate className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="reset-email" className="text-xs font-bold text-[#1C1917]">
            Email address
          </label>
          <input
            id="reset-email"
            type="email"
            className="w-full h-12 py-3 px-4 bg-[#FAF7F2] focus:bg-white border border-[#EAE4D8] rounded-xl text-[0.95rem] text-[#1C1917] placeholder:text-[#78716C] outline-none hover:border-[#D6CEC0] focus:border-[#F59E0B] focus:shadow-amber-ring transition-[border-color,background-color,box-shadow] disabled:opacity-60"
            placeholder={isAdminPortal ? "admin@kusinapp.ph" : "juan@example.com"}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={isLoading}
            autoComplete="email"
          />
        </div>

        <button
          type="submit"
          className="w-full h-12 py-3 px-6 btn-amber rounded-full text-sm font-bold shadow-sm inline-flex items-center justify-center gap-2 disabled:opacity-55 cursor-pointer"
          disabled={isLoading}
        >
          {isLoading && (
            <span
              className="w-4 h-4 border-2 border-[#1C1917]/30 border-t-[#1C1917] rounded-full animate-spin"
              aria-hidden="true"
            />
          )}
          {isLoading ? "Sending link..." : "Send Reset Link →"}
        </button>
      </form>

      <p className="flex items-center justify-center mt-5 text-xs text-[#57534E]">
        <button
          type="button"
          className="border-0 bg-transparent p-0 font-bold text-[#B45309] hover:underline cursor-pointer"
          onClick={onBackToLogin}
        >
          {isAdminPortal ? "← Back to Administrative Sign In" : "← Back to Log In"}
        </button>
      </p>
    </div>
  );
}
