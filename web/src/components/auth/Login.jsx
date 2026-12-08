import { useState } from "react";
import { loginUser, loginWithGoogle } from "../../services/authService";
import PasswordInput from "../common/PasswordInput";
import ForgotPassword from "./ForgotPassword";

/**
 * User Authentication Screen (Login.jsx)
 */
export default function Login({ onLoginSuccess, onNavigateToRegister, onNavigateToForgot }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [errorAlert, setErrorAlert] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isForgotPassword, setIsForgotPassword] = useState(false);

  const handleOpenForgot = () => {
    if (typeof onNavigateToForgot === "function") {
      onNavigateToForgot();
    } else {
      setIsForgotPassword(true);
    }
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setErrorAlert("");

    if (!email.trim() || !password) {
      setErrorAlert("Please enter both your email address and password.");
      return;
    }

    setIsSubmitting(true);
    try {
      const user = await loginUser(email, password, remember);
      setPassword("");
      if (typeof onLoginSuccess === "function") onLoginSuccess(user);
    } catch (err) {
      setErrorAlert(
        err.message || "Invalid email or password. Please check your credentials and try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorAlert("");
    setIsSubmitting(true);
    try {
      const user = await loginWithGoogle();
      if (typeof onLoginSuccess === "function") onLoginSuccess(user);
    } catch (err) {
      setErrorAlert(err.message || "Failed to sign in with Google.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isForgotPassword) {
    return <ForgotPassword onBackToLogin={() => setIsForgotPassword(false)} />;
  }

  return (
    <div>
      <div className="text-center mb-6">
        <h1 className="text-[1.85rem] font-display font-bold text-[#1C1917] tracking-tight leading-tight">
          Welcome back
        </h1>
        <p className="mt-1.5 text-sm text-[#57534E] leading-relaxed">
          Plan delicious homestyle Filipino meals every day
        </p>
      </div>

      {errorAlert && (
        <div
          role="alert"
          className="px-4 py-3 mb-4 rounded-xl border border-red-200 bg-red-50 text-red-700 text-xs font-semibold text-center leading-relaxed"
        >
          {errorAlert}
        </div>
      )}

      <form onSubmit={handleLoginSubmit} noValidate className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="login-email"
            className="text-xs font-bold text-[#1C1917]"
          >
            Email address
          </label>
          <input
            id="login-email"
            type="email"
            className="w-full h-12 py-3 px-4 bg-[#FAF7F2] focus:bg-white border border-[#EAE4D8] rounded-xl text-[0.95rem] text-[#1C1917] placeholder:text-[#57534E] outline-none hover:border-[#D6CEC0] focus:border-[#F59E0B] focus:shadow-amber-ring transition-[border-color,background-color,box-shadow] disabled:opacity-60"
            placeholder="juan@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={isSubmitting}
            autoComplete="email"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="login-password"
            className="text-xs font-bold text-[#1C1917]"
          >
            Password
          </label>
          <PasswordInput
            id="login-password"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={isSubmitting}
            autoComplete="current-password"
          />
        </div>

        <div className="flex justify-between items-center mt-0.5 mb-1">
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#57534E] cursor-pointer select-none">
            <input
              type="checkbox"
              className="w-4 h-4 accent-[#B45309] cursor-pointer rounded"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
            />
            Remember me
          </label>
          <button
            type="button"
            className="border-0 bg-transparent p-0 text-xs font-bold text-[#B45309] hover:underline cursor-pointer"
            onClick={handleOpenForgot}
          >
            Forgot password?
          </button>
        </div>

        <button
          type="submit"
          className="w-full h-12 py-3 px-6 btn-amber rounded-full text-[0.95rem] font-bold shadow-sm inline-flex items-center justify-center gap-2 disabled:opacity-55 cursor-pointer"
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <>
              <span
                className="w-4 h-4 border-2 border-[#1C1917]/30 border-t-[#1C1917] rounded-full animate-spin"
                aria-hidden="true"
              />
              <span>Signing in...</span>
            </>
          ) : (
            <>
              <span>Log In</span>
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
        onClick={handleGoogleSignIn}
        disabled={isSubmitting}
      >
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
          <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
          <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
          <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
          <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
        </svg>
        <span>Continue with Google</span>
      </button>

      {typeof onNavigateToRegister === "function" && (
        <p className="flex items-center justify-center gap-1.5 mt-5 text-xs font-medium text-[#57534E]">
          Don&apos;t have an account?
          <button
            type="button"
            className="border-0 bg-transparent p-0 font-bold text-[#B45309] hover:underline cursor-pointer"
            onClick={onNavigateToRegister}
          >
            Sign up
          </button>
        </p>
      )}
    </div>
  );
}
