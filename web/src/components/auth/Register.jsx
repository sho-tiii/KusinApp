import { useMemo, useState } from "react";
import { registerUser, loginWithGoogle } from "../../services/authService";
import PasswordInput from "../common/PasswordInput";
import Select from "../common/Select";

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
 * User Registration Screen (Register.jsx)
 * Uses an inline expandable Terms & Privacy review panel (eliminating nested modal Escape conflicts).
 */
export default function Register({ onRegisterSuccess, onNavigateToLogin }) {
  const [displayName, setDisplayName] = useState("");
  const [gender, setGender] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [agreedTerms, setAgreedTerms] = useState(false);
  const [termsExpanded, setTermsExpanded] = useState(false);

  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const checks = useMemo(() => getPasswordChecks(password), [password]);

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
      setTermsExpanded(true);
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
        "Please agree to the Terms & Conditions and Privacy Policy before signing up with Google."
      );
      setTermsExpanded(true);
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
      <div className="text-center mb-5">
        <h1 className="text-[1.75rem] font-display font-bold text-[#1C1917] tracking-tight leading-tight">
          Create your account
        </h1>
        <p className="mt-1.5 text-sm text-[#57534E] leading-relaxed">
          Save recipes and tailor Filipino meals for your household
        </p>
      </div>

      {formError && (
        <div
          role="alert"
          className="px-4 py-3 mb-4 rounded-xl border border-red-200 bg-red-50 text-red-700 text-xs font-semibold text-center leading-relaxed"
        >
          {formError}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3.5">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="register-name" className="text-xs font-bold text-[#1C1917]">
            Full name
          </label>
          <input
            id="register-name"
            type="text"
            className="w-full h-12 py-3 px-4 rounded-xl border border-[#EAE4D8] bg-[#FAF7F2] focus:bg-white text-[0.95rem] text-[#1C1917] placeholder:text-[#57534E] outline-none hover:border-[#D6CEC0] focus:border-[#F59E0B] focus:shadow-amber-ring transition-[border-color,background-color,box-shadow] disabled:opacity-60"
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
            className="text-xs font-bold text-[#1C1917]"
          >
            Biological sex <span className="text-[#57534E] font-normal">(optional)</span>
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
          <label htmlFor="register-email" className="text-xs font-bold text-[#1C1917]">
            Email address
          </label>
          <input
            id="register-email"
            type="email"
            className="w-full h-12 py-3 px-4 rounded-xl border border-[#EAE4D8] bg-[#FAF7F2] focus:bg-white text-[0.95rem] text-[#1C1917] placeholder:text-[#57534E] outline-none hover:border-[#D6CEC0] focus:border-[#F59E0B] focus:shadow-amber-ring transition-[border-color,background-color,box-shadow] disabled:opacity-60"
            placeholder="juan@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={isSubmitting}
            autoComplete="email"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="register-password" className="text-xs font-bold text-[#1C1917]">
            New password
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

        <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#EAE4D8]">
          <div className="text-xs font-bold text-[#1C1917] mb-2">
            Password requirements
          </div>
          <div className="grid grid-cols-2 gap-y-1.5 gap-x-2">
            {RULES.map(([key, label]) => {
              const ok = checks[key];
              return (
                <div key={key} className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className={`w-4 h-4 rounded-full grid place-items-center text-[10px] font-bold transition-colors ${
                      ok ? "bg-emerald-700 text-white" : "bg-[#E7E5E4] text-transparent"
                    }`}
                  >
                    ✓
                  </span>
                  <span
                    className={`text-xs transition-colors ${
                      ok ? "text-emerald-800 font-semibold" : "text-[#57534E]"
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
          <label htmlFor="register-confirm" className="text-xs font-bold text-[#1C1917]">
            Confirm password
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

        {/* Accessible native checkbox + inline Terms & Privacy disclosure (no modal-on-modal) */}
        <div className="rounded-xl border border-[#EAE4D8] bg-[#FAF7F2]/70 p-3 mt-0.5">
          <div className="flex items-start gap-2.5">
            <input
              id="register-terms"
              type="checkbox"
              checked={agreedTerms}
              onChange={(e) => {
                setAgreedTerms(e.target.checked);
                if (e.target.checked) setFormError("");
              }}
              className="mt-0.5 w-4 h-4 accent-[#B45309] rounded cursor-pointer shrink-0"
            />
            <div className="text-xs text-[#57534E] leading-relaxed">
              <label htmlFor="register-terms" className="cursor-pointer">
                I agree to the KusinApp{" "}
              </label>
              <button
                type="button"
                aria-expanded={termsExpanded}
                onClick={() => setTermsExpanded((prev) => !prev)}
                className="border-0 bg-transparent p-0 font-bold text-[#B45309] hover:underline cursor-pointer"
              >
                Terms &amp; Conditions and Privacy Policy
              </button>
              .
            </div>
          </div>

          {termsExpanded && (
            <div className="mt-3 pt-3 border-t border-[#EAE4D8] space-y-2.5 text-xs text-[#57534E] leading-relaxed motion-panel">
              <div>
                <p className="font-bold text-[#1C1917] mb-1">1. Terms of Use</p>
                <p className="m-0">
                  KusinApp provides Filipino meal planning, pantry tracking, and recipe recommendations for personal household use. Nutrition estimates and calorie suggestions are informational and do not replace professional medical advice.
                </p>
              </div>
              <div>
                <p className="font-bold text-[#1C1917] mb-1">2. Privacy &amp; Health Profile</p>
                <p className="m-0">
                  Your profile, dietary restrictions, allergies, and health goals are stored securely in Firebase Realtime Database solely to personalize your recipe recommendations and daily targets. We never sell personal health data.
                </p>
              </div>
              {!agreedTerms && (
                <button
                  type="button"
                  onClick={() => {
                    setAgreedTerms(true);
                    setTermsExpanded(false);
                    setFormError("");
                  }}
                  className="px-3.5 py-1.5 rounded-full btn-amber text-xs font-bold cursor-pointer"
                >
                  Agree &amp; Continue
                </button>
              )}
            </div>
          )}
        </div>

        <button
          type="submit"
          className="w-full h-12 py-3 mt-1 px-6 btn-amber rounded-full text-[0.95rem] font-bold shadow-sm inline-flex items-center justify-center gap-2 disabled:opacity-55 cursor-pointer"
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <>
              <span
                className="w-4 h-4 border-2 border-[#1C1917]/30 border-t-[#1C1917] rounded-full animate-spin"
                aria-hidden="true"
              />
              <span>Creating account...</span>
            </>
          ) : (
            <>
              <span>Sign Up</span>
              <span aria-hidden="true">→</span>
            </>
          )}
        </button>
      </form>

      <div className="flex items-center my-5 text-center before:flex-1 before:border-b before:border-[#EAE4D8] after:flex-1 after:border-b after:border-[#EAE4D8]">
        <span className="px-3 text-xs text-[#57534E] font-semibold">
          or continue with
        </span>
      </div>

      <button
        type="button"
        className="w-full h-12 py-3 px-6 bg-white hover:bg-[#FAF7F2] text-[#1C1917] border border-[#D6CEC0] hover:border-[#1C1917] rounded-full text-sm font-bold flex items-center justify-center gap-3 press-scale disabled:opacity-55 cursor-pointer"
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
        <p className="flex items-center justify-center gap-1.5 mt-5 text-xs font-medium text-[#57534E]">
          Already have an account?
          <button
            type="button"
            className="border-0 bg-transparent p-0 font-bold text-[#B45309] hover:underline cursor-pointer"
            onClick={onNavigateToLogin}
          >
            Log in
          </button>
        </p>
      )}
    </div>
  );
}
