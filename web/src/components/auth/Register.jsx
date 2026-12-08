import { useMemo, useState } from "react";
import { registerUser, loginWithGoogle } from "../../services/authService";
import PasswordInput from "../common/PasswordInput";
import Select from "../common/Select";
import ConfirmationModal from "../common/ConfirmationModal";

const GENDER_OPTIONS = [
  { value: "female", label: "Female", description: "Used for baseline BMR & calorie calculations" },
  { value: "male", label: "Male", description: "Used for baseline BMR & calorie calculations" },
  { value: "other", label: "Prefer not to say", description: "Standard average calorie baseline" },
];

const RULES = [
  ["length", "8+ characters"],
  ["upper", "Uppercase letter"],
  ["lower", "Lowercase letter"],
  ["number", "A number"],
  ["symbol", "A symbol"],
];

function getPasswordChecks(pw = "") {
  return {
    length: pw.length >= 8,
    upper: /[A-Z]/.test(pw),
    lower: /[a-z]/.test(pw),
    number: /\d/.test(pw),
    symbol: /[^A-Za-z0-9]/.test(pw),
  };
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || "").trim());
}

/**
 * User Registration Screen (Register.jsx) — Matches KusinApp Web & Mobile UI
 * without extra inner KusinApp logo, with tall rounded-full buttons and mandatory
 * Terms & Conditions + Privacy Policy dual-agreement check.
 */
export default function Register({ onRegisterSuccess, onNavigateToLogin }) {
  const [displayName, setDisplayName] = useState("");
  const [gender, setGender] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Single unified Terms & Conditions and Privacy Policy modal state
  const [agreedTerms, setAgreedTerms] = useState(false);
  const [termsModalOpen, setTermsModalOpen] = useState(false);

  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const checks = useMemo(() => getPasswordChecks(password), [password]);

  const handleCheckboxClick = (e) => {
    e.preventDefault();
    if (agreedTerms) {
      setAgreedTerms(false);
      return;
    }
    // Directly open unified modal to review & agree
    setTermsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");

    const name = displayName.trim();
    const mail = email.trim();

    if (name.length < 2) {
      setFormError("Please enter your full name.");
      return;
    }
    if (!isValidEmail(mail)) {
      setFormError("Please enter a valid email address.");
      return;
    }
    if (!Object.values(checks).every(Boolean)) {
      setFormError("Your password doesn't meet all the requirements yet.");
      return;
    }
    if (confirmPassword !== password) {
      setFormError("Passwords do not match.");
      return;
    }
    if (!agreedTerms) {
      setFormError(
        "Please review and agree to the Terms & Conditions and Privacy Policy before creating your account."
      );
      setTermsModalOpen(true);
      return;
    }

    setIsSubmitting(true);
    try {
      const user = await registerUser(mail, password, name, gender);
      if (typeof onRegisterSuccess === "function") onRegisterSuccess(user, mail, false, gender);
    } catch (err) {
      setFormError(err.message || "Registration failed. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleSignUp = async () => {
    setFormError("");
    if (!agreedTerms) {
      setFormError(
        "Please check and agree to the Terms & Conditions and Privacy Policy first before signing up with Google."
      );
      setTermsModalOpen(true);
      return;
    }
    setIsSubmitting(true);
    try {
      const user = await loginWithGoogle({ gender, agreedToTerms: true });
      if (typeof onRegisterSuccess === "function") onRegisterSuccess(user, user?.email, true, gender);
    } catch (err) {
      setFormError(err.message || "Failed to sign up with Google.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div>
      {/* Clean Header without extra KusinApp logo */}
      <div className="text-center mb-6">
        <h1 className="text-[1.85rem] font-extrabold text-slate-900 tracking-tight leading-tight">
          Create Your Account
        </h1>
        <p className="mt-1.5 text-sm text-slate-500 leading-relaxed">
          Begin your culinary journey with homestyle Filipino meal plans tailored for your table
        </p>
      </div>

      {formError && (
        <div
          role="alert"
          className="px-4 py-3 mb-4 rounded-2xl border border-red-200 bg-red-50 text-red-700 text-xs font-semibold text-center leading-relaxed"
        >
          {formError}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3.5">
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="register-name"
            className="text-xs font-extrabold tracking-wider uppercase text-slate-900"
          >
            Full Name
          </label>
          <input
            id="register-name"
            type="text"
            className="w-full h-12 py-3.5 px-4 rounded-2xl border border-slate-200 bg-slate-50/80 focus:bg-white text-[0.95rem] text-slate-900 placeholder:text-slate-400 outline-none hover:border-slate-300 focus:border-amber-500 focus:shadow-amber-ring transition-all disabled:opacity-60"
            style={{ minHeight: "50px" }}
            placeholder="Juan Dela Cruz"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            disabled={isSubmitting}
            autoComplete="name"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            id="register-gender-label"
            htmlFor="register-gender"
            className="text-xs font-extrabold tracking-wider uppercase text-slate-900"
          >
            Biological Sex <span className="text-slate-400 font-semibold">(Optional)</span>
          </label>
          <Select
            id="register-gender"
            ariaLabelledBy="register-gender-label"
            value={gender}
            onChange={setGender}
            options={GENDER_OPTIONS}
            placeholder="Select biological sex"
            disabled={isSubmitting}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="register-email"
            className="text-xs font-extrabold tracking-wider uppercase text-slate-900"
          >
            Email Address
          </label>
          <input
            id="register-email"
            type="email"
            className="w-full h-12 py-3.5 px-4 rounded-2xl border border-slate-200 bg-slate-50/80 focus:bg-white text-[0.95rem] text-slate-900 placeholder:text-slate-400 outline-none hover:border-slate-300 focus:border-amber-500 focus:shadow-amber-ring transition-all disabled:opacity-60"
            style={{ minHeight: "50px" }}
            placeholder="juan@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={isSubmitting}
            autoComplete="email"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="register-password"
            className="text-xs font-extrabold tracking-wider uppercase text-slate-900"
          >
            New Password
          </label>
          <PasswordInput
            id="register-password"
            placeholder="Enter new password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={isSubmitting}
            autoComplete="new-password"
          />
        </div>

        {/* Password requirements box */}
        <div className="p-3.5 rounded-2xl bg-slate-50/80 border border-slate-200">
          <div className="text-xs font-bold text-slate-700 mb-2">
            Password requirements:
          </div>
          <div className="grid grid-cols-2 gap-y-1.5 gap-x-2">
            {RULES.map(([key, label]) => {
              const ok = checks[key];
              return (
                <div key={key} className="flex items-center gap-2">
                  <span
                    className={`w-3.5 h-3.5 rounded-full grid place-items-center text-[9px] font-extrabold transition-colors ${
                      ok
                        ? "bg-emerald-600 text-white"
                        : "bg-slate-200 text-transparent"
                    }`}
                  >
                    ✓
                  </span>
                  <span
                    className={`text-xs transition-colors ${
                      ok ? "text-emerald-700 font-semibold" : "text-slate-500"
                    }`}
                  >
                    {label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="register-confirm"
            className="text-xs font-extrabold tracking-wider uppercase text-slate-900"
          >
            Confirm Password
          </label>
          <PasswordInput
            id="register-confirm"
            placeholder="Re-enter password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            disabled={isSubmitting}
            autoComplete="new-password"
            invalid={confirmPassword.length > 0 && confirmPassword !== password}
          />
        </div>

        {/* Mandatory Unified Terms & Privacy Checkbox */}
        <div className="flex items-start gap-2.5 mt-1 mb-1">
          <button
            type="button"
            role="checkbox"
            aria-checked={agreedTerms}
            onClick={handleCheckboxClick}
            className={`w-5 h-5 mt-0.5 rounded-md border flex items-center justify-center shrink-0 transition-all cursor-pointer ${
              agreedTerms
                ? "bg-amber-500 border-amber-500 text-white"
                : "bg-white border-slate-300 hover:border-amber-500"
            }`}
          >
            {agreedTerms && (
              <span className="text-xs font-extrabold leading-none">✓</span>
            )}
          </button>
          <div className="text-xs text-slate-600 leading-relaxed select-none">
            <span>
              I agree to the KusinApp{" "}
              <button
                type="button"
                onClick={() => setTermsModalOpen(true)}
                className="border-0 bg-transparent p-0 font-extrabold text-amber-700 hover:underline cursor-pointer"
              >
                Terms &amp; Conditions and Privacy Policy
              </button>
              .
            </span>
          </div>
        </div>

        <button
          type="submit"
          className="w-full h-14 py-3.5 mt-1 px-6 bg-amber-500 hover:bg-amber-600 rounded-full text-base font-extrabold text-white shadow-[0_8px_20px_-4px_rgba(245,158,11,0.45)] inline-flex items-center justify-center gap-2.5 transition-all disabled:opacity-55 cursor-pointer"
          style={{ minHeight: "54px" }}
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <>
              <span
                className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin"
                aria-hidden="true"
              />
              <span>Creating account...</span>
            </>
          ) : (
            <>
              <span>Sign Up</span>
              <span className="text-lg leading-none">→</span>
            </>
          )}
        </button>
      </form>

      <div className="flex items-center my-6 text-center before:flex-1 before:border-b before:border-slate-200 after:flex-1 after:border-b after:border-slate-200">
        <span className="px-4 text-[11px] text-slate-400 font-extrabold uppercase tracking-widest">
          Or Continue With
        </span>
      </div>

      <button
        type="button"
        className="w-full h-14 py-3.5 px-6 bg-white hover:bg-slate-50 text-slate-900 border border-slate-200 hover:border-slate-300 rounded-full text-[0.95rem] font-extrabold flex items-center justify-center gap-3 transition-all disabled:opacity-55 cursor-pointer"
        style={{ minHeight: "54px" }}
        onClick={handleGoogleSignUp}
        disabled={isSubmitting}
      >
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
          <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
          <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
          <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
          <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
        </svg>
        <span>Sign up with Google</span>
      </button>

      {typeof onNavigateToLogin === "function" && (
        <p className="flex items-center justify-center gap-1.5 mt-6 text-xs font-medium text-slate-500">
          Already have an account?
          <button
            type="button"
            className="border-0 bg-transparent p-0 font-extrabold text-amber-700 hover:underline cursor-pointer"
            onClick={onNavigateToLogin}
          >
            Log in
          </button>
        </p>
      )}

      {/* Single Unified Terms & Conditions + Privacy Policy Modal */}
      <ConfirmationModal
        isOpen={termsModalOpen}
        onClose={() => setTermsModalOpen(false)}
        onConfirm={() => {
          setAgreedTerms(true);
          setFormError("");
          setTermsModalOpen(false);
        }}
        maxWidth="max-w-[540px]"
        title="Terms & Conditions and Privacy Policy"
        confirmText="I Agree to All Terms"
        cancelText="Close"
      >
        <div className="flex flex-col gap-4 text-xs text-slate-600 leading-relaxed max-h-[50vh] overflow-y-auto pr-1">
          <div>
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 mb-1.5 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-amber-500" />
              1. Terms &amp; Conditions
            </h4>
            <p className="m-0 text-slate-600 leading-relaxed">
              By creating a KusinApp account, you agree to use our Filipino meal planning, pantry management, and recipe recommendation platform for personal, non-commercial household use. You are responsible for maintaining the confidentiality of your account credentials.
            </p>
            <p className="mt-2 m-0 text-slate-500 italic">
              Note: Nutritional estimates, calorie targets, and recipe suggestions provided by KusinApp are for informational meal-planning purposes only and do not replace professional medical or dietary advice.
            </p>
          </div>

          <div className="pt-3 border-t border-slate-100">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 mb-1.5 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              2. Privacy Policy &amp; Health Data
            </h4>
            <p className="m-0 text-slate-600 leading-relaxed">
              KusinApp respects your privacy. Your personal profile and health metrics (biological sex, age, height, weight, BMI, BMR, dietary restrictions, allergies, and comorbidities) are stored securely in Firebase Realtime Database solely to personalize your recommended Filipino recipes and daily nutritional targets. We never sell or share your personal health data with third parties.
            </p>
          </div>
        </div>
      </ConfirmationModal>
    </div>
  );
}
