import { useState } from "react";
import { updateAdminProfile, changeAdminPassword } from "../../services/adminService";
import { getPasswordChecks } from "../../services/authService";
import PasswordInput from "../common/PasswordInput";
import ConfirmationModal from "../common/ConfirmationModal";

const RULES = [
  ["length", "8+ characters"],
  ["upper", "Uppercase letter"],
  ["lower", "Lowercase letter"],
  ["number", "A number"],
  ["symbol", "A symbol"],
];

/**
 * Admin & Super Admin Profile and Account Management (US-19 & US-27)
 */
export default function AdminProfile({
  user,
  profile,
  onProfileUpdated,
  onLogout,
  onSwitchToUserPortal,
  embedded = false,
}) {
  const resolvedInitialName = user?.displayName || profile?.displayName || "";
  const [displayName, setDisplayName] = useState(resolvedInitialName);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");

  const [profileSuccess, setProfileSuccess] = useState("");
  const [profileError, setProfileError] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState("");
  const [passwordError, setPasswordError] = useState("");

  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);

  const checks = getPasswordChecks(newPassword);

  const [modalConfig, setModalConfig] = useState({
    isOpen: false,
    title: "",
    message: "",
    confirmText: "Confirm",
    cancelText: "Cancel",
    variant: "primary",
    onConfirm: () => {},
  });

  const isSuperAdmin = profile?.role === "super_admin";
  const first = (displayName || "Admin").split(" ")[0];

  const handleProfileSubmit = (e) => {
    e.preventDefault();
    setProfileError("");
    setProfileSuccess("");

    if (!displayName.trim() || displayName.trim().length < 2) {
      setProfileError("Full name must be at least 2 characters.");
      return;
    }

    setModalConfig({
      isOpen: true,
      title: "Confirm Profile Update",
      message: `Change your administrator display name to "${displayName.trim()}"? This will appear in activity logs.`,
      confirmText: "Update Name",
      cancelText: "Cancel",
      variant: "primary",
      onConfirm: async () => {
        setIsUpdatingProfile(true);
        try {
          await updateAdminProfile(user.uid, { displayName });
          setProfileSuccess("Administrator profile name updated successfully.");
          if (typeof onProfileUpdated === "function") await onProfileUpdated();
        } catch (err) {
          setProfileError(err.message || "Failed to update profile.");
        } finally {
          setIsUpdatingProfile(false);
          setModalConfig((prev) => ({ ...prev, isOpen: false }));
        }
      },
    });
  };

  const handlePasswordSubmit = (e) => {
    e.preventDefault();
    setPasswordError("");
    setPasswordSuccess("");

    if (!currentPassword) {
      setPasswordError("Please enter your current administrator password.");
      return;
    }
    if (!Object.values(checks).every(Boolean)) {
      setPasswordError(
        "New password must meet all 5 requirements (8+ characters, upper, lower, number, symbol)."
      );
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError("New passwords do not match.");
      return;
    }

    setModalConfig({
      isOpen: true,
      title: "Confirm Password Change",
      message:
        "Are you sure you want to change your administrator credentials? You will need your new password on your next sign-in.",
      confirmText: "Change Password",
      cancelText: "Cancel",
      variant: "danger",
      onConfirm: async () => {
        setIsUpdatingPassword(true);
        try {
          await changeAdminPassword(currentPassword, newPassword);
          setPasswordSuccess("Administrator password changed successfully.");
          setCurrentPassword("");
          setNewPassword("");
          setConfirmNewPassword("");
        } catch (err) {
          setPasswordError(err.message || "Failed to update password.");
        } finally {
          setIsUpdatingPassword(false);
          setModalConfig((prev) => ({ ...prev, isOpen: false }));
        }
      },
    });
  };

  const handleSignOutConfirm = () => {
    setModalConfig({
      isOpen: true,
      title: "Sign Out of KusinApp",
      message: "Are you sure you want to end your administrative session?",
      confirmText: "Sign Out",
      cancelText: "Cancel",
      variant: "danger",
      onConfirm: async () => {
        setIsSigningOut(true);
        try {
          if (typeof onLogout === "function") {
            await onLogout();
          }
        } finally {
          setIsSigningOut(false);
          setModalConfig((prev) => ({ ...prev, isOpen: false }));
        }
      },
    });
  };

  const content = (
    <>
      <div className="bg-white border border-[#EAE4D8] rounded-[20px] p-6 sm:p-7 mb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-[#FEF3C7] border border-[#F59E0B]/40 grid place-items-center text-xl font-bold text-[#92400E] shrink-0">
            {first[0]?.toUpperCase() || "A"}
          </div>
          <div>
            <div className="text-xs font-bold text-[#B45309]">
              {isSuperAdmin ? "Platform Director Access" : "Recipe & Nutrition Moderator"}
            </div>
            <h1 className="text-2xl font-display font-bold text-[#1C1917] tracking-tight leading-tight mt-0.5">
              Mabuhay, {first}!
            </h1>
            <p className="text-xs sm:text-sm text-[#57534E] mt-0.5">
              Manage your administrator credentials, operational role, and security policies.
            </p>
          </div>
        </div>

        <div className="text-left sm:text-right border-t sm:border-t-0 pt-3 sm:pt-0 border-[#EAE4D8] w-full sm:w-auto">
          <div className="text-xs font-semibold text-[#57534E]">Access Level</div>
          <div className="text-sm font-bold text-[#1C1917] mt-0.5">
            ● {isSuperAdmin ? "Super Admin" : "Standard Admin"}
          </div>
          <div className="text-xs font-semibold text-emerald-700 mt-0.5">
            Connected (asia-southeast1)
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="w-full bg-white border border-[#EAE4D8] rounded-[20px] shadow-sm p-6 sm:p-7">
          <h2 className="text-lg font-display font-bold text-[#1C1917]">Administrator Profile</h2>
          <p className="mt-1 text-xs text-[#57534E] leading-relaxed">
            Your name is attached to recipe reviews, local price updates, and activity logs.
          </p>

          {profileSuccess && (
            <div
              role="status"
              className="mt-4 px-3.5 py-3 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800 text-xs font-semibold"
            >
              ✓ {profileSuccess}
            </div>
          )}
          {profileError && (
            <div
              role="alert"
              className="mt-4 px-3.5 py-3 rounded-xl border border-red-200 bg-red-50 text-red-700 text-xs font-semibold"
            >
              {profileError}
            </div>
          )}

          <form onSubmit={handleProfileSubmit} noValidate className="flex flex-col gap-4 mt-5">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="admin-name" className="text-xs font-bold text-[#1C1917]">
                Display name
              </label>
              <input
                id="admin-name"
                type="text"
                className="w-full h-12 px-3.5 bg-[#FAF7F2] focus:bg-white border border-[#EAE4D8] rounded-xl text-sm text-[#1C1917] outline-none hover:border-[#D6CEC0] focus:border-[#F59E0B] focus:shadow-amber-ring transition-[border-color,background-color,box-shadow] disabled:opacity-60"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                disabled={isUpdatingProfile}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="admin-profile-email"
                className="flex justify-between items-baseline text-xs font-bold text-[#1C1917]"
              >
                <span>Administrative email</span>
                <span className="text-[11px] font-normal text-[#57534E]">
                  Managed via root console
                </span>
              </label>
              <input
                id="admin-profile-email"
                type="text"
                className="w-full h-12 px-3.5 bg-[#FAF7F2] border border-[#EAE4D8] rounded-xl text-sm text-[#57534E] cursor-not-allowed"
                value={user?.email || ""}
                disabled
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="admin-profile-role" className="text-xs font-bold text-[#1C1917]">
                Assigned operational role
              </label>
              <input
                id="admin-profile-role"
                type="text"
                className="w-full h-12 px-3.5 bg-[#FAF7F2] border border-[#EAE4D8] rounded-xl text-sm font-bold text-[#1C1917] cursor-not-allowed"
                value={
                  isSuperAdmin
                    ? "Super Admin — Platform Director"
                    : "Admin — Recipe & Nutrition Moderator"
                }
                disabled
              />
            </div>

            <button
              type="submit"
              className="w-full sm:w-auto self-start mt-2 h-11 px-6 btn-amber rounded-full text-sm font-bold shadow-sm inline-flex items-center justify-center disabled:opacity-55 cursor-pointer"
              disabled={isUpdatingProfile}
            >
              {isUpdatingProfile ? "Saving..." : "Save Profile Changes"}
            </button>
          </form>
        </div>

        <div className="w-full bg-white border border-[#EAE4D8] rounded-[20px] shadow-sm p-6 sm:p-7">
          <h2 className="text-lg font-display font-bold text-[#1C1917]">Password &amp; Security</h2>
          <p className="mt-1 text-xs text-[#57534E] leading-relaxed">
            Update your administrative sign-in password with current-password confirmation.
          </p>

          {passwordSuccess && (
            <div
              role="status"
              className="mt-4 px-3.5 py-3 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800 text-xs font-semibold"
            >
              ✓ {passwordSuccess}
            </div>
          )}
          {passwordError && (
            <div
              role="alert"
              className="mt-4 px-3.5 py-3 rounded-xl border border-red-200 bg-red-50 text-red-700 text-xs font-semibold"
            >
              {passwordError}
            </div>
          )}

          <form onSubmit={handlePasswordSubmit} noValidate className="flex flex-col gap-4 mt-5">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="admin-current-pw" className="text-xs font-bold text-[#1C1917]">
                Current password
              </label>
              <PasswordInput
                id="admin-current-pw"
                placeholder="Enter current password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                disabled={isUpdatingPassword}
                autoComplete="current-password"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="admin-new-pw" className="text-xs font-bold text-[#1C1917]">
                New password
              </label>
              <PasswordInput
                id="admin-new-pw"
                placeholder="Enter new strong password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                disabled={isUpdatingPassword}
                autoComplete="new-password"
              />
            </div>

            <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#EAE4D8]">
              <div className="text-xs font-bold text-[#1C1917] mb-2">Password requirements</div>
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
              <label htmlFor="admin-confirm-new-pw" className="text-xs font-bold text-[#1C1917]">
                Confirm new password
              </label>
              <PasswordInput
                id="admin-confirm-new-pw"
                placeholder="Re-enter new password"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                disabled={isUpdatingPassword}
                autoComplete="new-password"
                invalid={confirmNewPassword.length > 0 && confirmNewPassword !== newPassword}
              />
            </div>

            <button
              type="submit"
              className="w-full sm:w-auto self-start mt-1 h-11 px-6 bg-[#1C1917] hover:bg-[#292524] rounded-full text-sm font-bold text-white inline-flex items-center justify-center press-scale disabled:opacity-55 cursor-pointer"
              disabled={isUpdatingPassword}
            >
              {isUpdatingPassword ? "Updating..." : "Update Password"}
            </button>
          </form>
        </div>
      </div>

      <ConfirmationModal
        isOpen={modalConfig.isOpen}
        onClose={() => setModalConfig((prev) => ({ ...prev, isOpen: false }))}
        onConfirm={modalConfig.onConfirm}
        title={modalConfig.title}
        message={modalConfig.message}
        confirmText={modalConfig.confirmText}
        cancelText={modalConfig.cancelText}
        variant={modalConfig.variant}
        isLoading={isUpdatingProfile || isUpdatingPassword || isSigningOut}
      />
    </>
  );

  if (embedded) return content;

  return (
    <div className="min-h-screen bg-[#FAF7F2] flex flex-col">
      <header className="sticky top-0 z-40 flex flex-wrap items-center justify-between gap-3 px-4 sm:px-7 py-3.5 bg-white/95 backdrop-blur-md border-b border-[#EAE4D8]">
        <div className="flex items-center gap-4">
          <img
            src="/assets/kusinapp-logo-horizontal.png"
            alt="KusinApp"
            className="h-10 sm:h-11 w-auto max-w-[190px] object-contain block"
          />
          <div className="hidden sm:block h-5 w-px bg-[#EAE4D8]" />
          <span className="text-xs font-bold text-[#B45309]">
            {isSuperAdmin ? "Super Admin Portal" : "Admin Portal"}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            className="h-10 px-4 bg-[#FAF7F2] hover:bg-[#F5EFE3] border border-[#EAE4D8] rounded-full text-xs font-bold text-[#1C1917] inline-flex items-center justify-center cursor-pointer"
            onClick={onSwitchToUserPortal}
          >
            ← KusinApp Web
          </button>
          <button
            type="button"
            className="h-10 px-4 bg-red-50 hover:bg-red-100 border border-red-200 rounded-full text-xs font-bold text-red-700 inline-flex items-center justify-center cursor-pointer"
            onClick={handleSignOutConfirm}
          >
            Sign Out
          </button>
        </div>
      </header>

      <main className="max-w-[1060px] w-full mx-auto px-4 sm:px-6 pt-8 pb-14 flex-1">
        {content}
      </main>
    </div>
  );
}
