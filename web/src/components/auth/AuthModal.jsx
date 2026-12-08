import { useState } from "react";
import { createPortal } from "react-dom";
import useModalFocusTrap from "../../hooks/useModalFocusTrap";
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
  const containerRef = useModalFocusTrap({
    isOpen: true,
    onClose,
  });

  return createPortal(
    <div
      className="fixed inset-0 z-[10010] flex items-center justify-center p-3 sm:p-5 bg-[#1C1917]/55 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
      role="presentation"
    >
      <div
        ref={containerRef}
        tabIndex={-1}
        className="w-full max-w-[490px] max-h-[92vh] overflow-y-auto bg-white border border-[#EAE4D8] rounded-[20px] shadow-modal p-6 sm:p-8 motion-modal relative outline-none"
        role="dialog"
        aria-modal="true"
        aria-label="KusinApp Account Access"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar with brand mark and close */}
        <div className="flex items-center justify-between gap-3 mb-5">
          <img
            src="/assets/kusinapp-logo-horizontal.png"
            alt="KusinApp"
            className="h-9 w-auto object-contain"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="w-9 h-9 rounded-full bg-[#FAF7F2] border border-[#EAE4D8] hover:bg-[#F5EFE3] text-[#57534E] hover:text-[#1C1917] grid place-items-center cursor-pointer transition-colors"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        {contextMessage && (
          <div className="mb-5 px-4 py-3 rounded-xl bg-[#FDF8EE] border border-[#FDE68A] text-xs font-semibold text-[#92400E] leading-relaxed">
            {contextMessage}
          </div>
        )}

        {activeTab !== "forgot" && (
          <div
            className="grid grid-cols-2 gap-1.5 p-1 mb-6 bg-[#FAF7F2] border border-[#EAE4D8] rounded-xl"
            role="tablist"
            aria-label="Account access"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "login"}
              className={`py-2.5 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                activeTab === "login"
                  ? "bg-white text-[#1C1917] shadow-sm border border-[#EAE4D8]"
                  : "bg-transparent text-[#57534E] hover:text-[#1C1917] border border-transparent"
              }`}
              onClick={() => setActiveTab("login")}
            >
              Log In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "register"}
              className={`py-2.5 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                activeTab === "register"
                  ? "bg-white text-[#1C1917] shadow-sm border border-[#EAE4D8]"
                  : "bg-transparent text-[#57534E] hover:text-[#1C1917] border border-transparent"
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
