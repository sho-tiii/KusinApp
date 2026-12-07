import { useState } from "react";
import AdminRecipeManager from "./AdminRecipeManager";
import SuperAdminOversight from "./SuperAdminOversight";
import AdminProfile from "./AdminProfile";
import ConfirmationModal from "../common/ConfirmationModal";

/**
 * Unified Admin & Super Admin Governance Portal (US-14, US-16, US-19, US-22, US-26, US-27)
 */
export default function AdminPortal({
  user,
  profile,
  onProfileUpdated,
  onLogout,
  onSwitchToUserPortal,
}) {
  const isSuperAdmin = profile?.role === "super_admin";
  const [activeSection, setActiveSection] = useState("recipes"); // 'recipes' | 'oversight' | 'profile'
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const navItems = [
    { id: "recipes", label: "Recipe Management", badge: "US-16" },
    ...(isSuperAdmin
      ? [{ id: "oversight", label: "Content Oversight", badge: "US-26" }]
      : []),
    { id: "profile", label: "Account & Security", badge: isSuperAdmin ? "US-27" : "US-19" },
  ];

  const handleConfirmLogout = async () => {
    setSigningOut(true);
    try {
      if (typeof onLogout === "function") await onLogout();
    } finally {
      setSigningOut(false);
      setLogoutModalOpen(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F4] flex flex-col">
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-7 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <img
              src="/assets/kusinapp-logo-horizontal.png"
              alt="KusinApp"
              className="h-10 sm:h-11 w-auto max-w-[185px] object-contain block"
            />
            <div className="hidden sm:block h-5 w-px bg-slate-200" />
            <span
              className={`px-3 py-1 rounded-full text-[11px] font-extrabold tracking-wider uppercase ${
                isSuperAdmin
                  ? "bg-slate-900 text-amber-400"
                  : "bg-amber-100 text-amber-800"
              }`}
            >
              {isSuperAdmin ? "Super Admin Environment" : "Admin Portal"}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onSwitchToUserPortal}
              className="h-10 px-3.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 inline-flex items-center justify-center transition-all cursor-pointer"
            >
              ← KusinApp Web
            </button>
            <button
              type="button"
              onClick={() => setLogoutModalOpen(true)}
              className="h-10 px-3.5 bg-red-50 hover:bg-red-100 border border-red-200 rounded-xl text-xs font-bold text-red-700 inline-flex items-center justify-center transition-all cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>

        {/* Portal Navigation Tabs */}
        <div className="max-w-[1200px] mx-auto px-4 sm:px-7 pb-3 flex flex-wrap gap-2">
          {navItems.map((item) => {
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                className={`h-10 px-4 rounded-xl text-xs font-extrabold inline-flex items-center gap-2 transition-all cursor-pointer ${
                  active
                    ? "bg-amber-500 text-white shadow-sm"
                    : "bg-slate-100/80 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900"
                }`}
              >
                <span>{item.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                    active ? "bg-white/20 text-white" : "bg-white text-slate-500"
                  }`}
                >
                  {item.badge}
                </span>
              </button>
            );
          })}
        </div>
      </header>

      <main className="max-w-[1200px] w-full mx-auto px-4 sm:px-7 pt-6 pb-14 flex-1">
        {activeSection === "recipes" && <AdminRecipeManager user={user} profile={profile} />}
        {activeSection === "oversight" && <SuperAdminOversight profile={profile} />}
        {activeSection === "profile" && (
          <AdminProfile
            user={user}
            profile={profile}
            onProfileUpdated={onProfileUpdated}
            onLogout={onLogout}
            onSwitchToUserPortal={onSwitchToUserPortal}
            embedded={true}
          />
        )}
      </main>

      <ConfirmationModal
        isOpen={logoutModalOpen}
        onClose={() => setLogoutModalOpen(false)}
        onConfirm={handleConfirmLogout}
        title="Sign Out of KusinApp"
        message="Are you sure you want to end your administrative session? You will need to re-authenticate to access the admin portal."
        confirmText="Sign Out"
        cancelText="Cancel"
        variant="danger"
        isLoading={signingOut}
      />
    </div>
  );
}
