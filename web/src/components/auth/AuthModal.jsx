import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Login from "./Login";
import Register from "./Register";
import ForgotPassword from "./ForgotPassword";

/**
 * Unified Web Auth Modal (Login / Sign Up / Forgot Password)
 * Triggered from Navbar "Log In" / "Get Started", Guest Hero CTA, or "Save Recipe" prompt.
 */
export default function AuthModal({
  isOpen,
  initialTab = "login",
  contextMessage = "",
  onClose,
  onLoginSuccess,
  onRegisterSuccess,
}) {
  if (!isOpen || typeof document === "undefined") return null;

  return (
    <AuthModalBody
      key={initialTab || "login"}
      initialTab={initialTab || "login"}
      contextMessage={contextMessage}
      onClose={onClose}
      onLoginSuccess={onLoginSuccess}
      onRegisterSuccess={onRegisterSuccess}
    />
  );
}

function AuthModalBody({
  initialTab,
  contextMessage,
  onClose,
  onLoginSuccess,
  onRegisterSuccess,
}) {
  const [activeTab, setActiveTab] = useState(initialTab);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-[10010] flex items-center justify-center p-3 sm:p-5 bg-slate-900/55 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="w-full max-w-[500px] max-h-[92vh] overflow-y-auto bg-white border border-slate-200 rounded-[28px] shadow-2xl p-6 sm:p-8 animate-scale-in relative"
        role="dialog"
        aria-modal="true"
        aria-label="KusinApp Account Access"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar with contextual note + close */}
        <div className="flex items-center justify-between gap-3 mb-4">
          <img
            src="/assets/kusinapp-logo-horizontal.png"
            alt="KusinApp"
            className="h-9 w-auto object-contain"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 grid place-items-center cursor-pointer transition-colors"
          >
            ×
          </button>
        </div>

        {contextMessage && (
          <div className="mb-5 px-4 py-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-900 leading-relaxed">
            {contextMessage}
          </div>
        )}

        {activeTab !== "forgot" && (
          <div
            className="grid grid-cols-2 gap-1.5 p-1.5 mb-6 bg-slate-100/90 rounded-2xl"
            role="tablist"
            aria-label="Account access"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "login"}
              className={`py-2.5 px-3 rounded-xl text-xs font-extrabold uppercase tracking-wider transition-all cursor-pointer ${
                activeTab === "login"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "bg-transparent text-slate-500 hover:text-slate-900"
              }`}
              onClick={() => setActiveTab("login")}
            >
              Log In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "register"}
              className={`py-2.5 px-3 rounded-xl text-xs font-extrabold uppercase tracking-wider transition-all cursor-pointer ${
                activeTab === "register"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "bg-transparent text-slate-500 hover:text-slate-900"
              }`}
              onClick={() => setActiveTab("register")}
            >
              Sign Up
            </button>
          </div>
        )}

        {activeTab === "register" ? (
          <Register
            onNavigateToLogin={() => setActiveTab("login")}
            onRegisterSuccess={(user, email, isGoogle, gender) => {
              onRegisterSuccess?.(user, email, isGoogle, gender);
              onClose?.();
            }}
          />
        ) : activeTab === "forgot" ? (
          <ForgotPassword onBackToLogin={() => setActiveTab("login")} />
        ) : (
          <Login
            onLoginSuccess={(user) => {
              onLoginSuccess?.(user);
              onClose?.();
            }}
            onNavigateToRegister={() => setActiveTab("register")}
            onNavigateToForgot={() => setActiveTab("forgot")}
          />
        )}
      </div>
    </div>,
    document.body
  );
}
