import { useEffect, useMemo, useState } from "react";
import { subscribeContentChangeLogs, subscribeRecipes } from "../../services/recipeService";
import AdminRecipeManager from "./AdminRecipeManager";
import SuperAdminOversight from "./SuperAdminOversight";
import AdminProfile from "./AdminProfile";
import ConfirmationModal from "../common/ConfirmationModal";

/**
 * Largest-remainder percentage allocation so regional percentages always sum cleanly to 100%.
 * Fixes the 101% rounding mismatch spotted in the Admin Dashboard prototype.
 */
function computeExactRegionPercentages(recipes) {
  const total = recipes.length;
  if (total === 0) return [];

  const countsMap = {};
  for (const r of recipes) {
    const reg = r.region || "Other";
    countsMap[reg] = (countsMap[reg] || 0) + 1;
  }

  const entries = Object.entries(countsMap)
    .map(([region, count]) => {
      const exact = (count / total) * 100;
      const floored = Math.floor(exact);
      return { region, count, pct: floored, remainder: exact - floored };
    })
    .sort((a, b) => b.count - a.count);

  let remaining = 100 - entries.reduce((sum, e) => sum + e.pct, 0);
  const byRemainder = [...entries].sort((a, b) => b.remainder - a.remainder);
  for (let i = 0; i < remaining && i < byRemainder.length; i++) {
    byRemainder[i].pct += 1;
  }

  return entries;
}

/**
 * Unified Admin & Super Admin Governance Portal (US-14, US-16, US-19, US-22, US-26, US-27)
 * Features a responsive collapsible sidebar matching the KusinApp Admin/Super Admin design,
 * with live synchronized Dashboard KPIs, Recipe Management, Super Admin Content Oversight,
 * and Account & Security settings.
 */
export default function AdminPortal({
  user,
  profile,
  onProfileUpdated,
  onLogout,
  onSwitchToUserPortal,
}) {
  const isSuperAdmin = profile?.role === "super_admin";
  const [activeSection, setActiveSection] = useState("dashboard"); // 'dashboard' | 'recipes' | 'oversight' | 'profile'
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Live synced data for Dashboard consistency across all modules
  const [recipes, setRecipes] = useState([]);
  const [loadingRecipes, setLoadingRecipes] = useState(true);
  const [logs, setLogs] = useState([]);

  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    const unsub = subscribeRecipes(
      (list) => {
        setRecipes(list);
        setLoadingRecipes(false);
      },
      {
        includeDrafts: true,
        onError: () => setLoadingRecipes(false),
      }
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!isSuperAdmin) return undefined;
    const unsub = subscribeContentChangeLogs(
      profile?.role,
      (list) => setLogs(list),
      () => setLogs([])
    );
    return () => unsub();
  }, [isSuperAdmin, profile?.role]);

  const stats = useMemo(() => {
    const published = recipes.filter((r) => r.status === "published").length;
    const drafts = recipes.length - published;
    const withPhotos = recipes.filter((r) => Boolean(r.imageUrl)).length;
    const photoCoverage = recipes.length > 0 ? Math.round((withPhotos / recipes.length) * 100) : 0;
    const regions = computeExactRegionPercentages(recipes);
    return {
      total: recipes.length,
      published,
      drafts,
      missingPhotos: recipes.length - withPhotos,
      photoCoverage,
      regions,
      regionsCount: regions.length,
    };
  }, [recipes]);

  const navItems = [
    { id: "dashboard", label: "Dashboard", short: "DB", badge: "Live" },
    { id: "recipes", label: "Recipe Management", short: "RM", badge: "US-16" },
    ...(isSuperAdmin
      ? [{ id: "oversight", label: "Content Oversight", short: "CO", badge: "US-26" }]
      : []),
    {
      id: "profile",
      label: "Account & Security",
      short: "AS",
      badge: isSuperAdmin ? "US-27" : "US-19",
    },
  ];

  const first = (user?.displayName || profile?.displayName || "Admin").split(" ")[0];

  const handleConfirmLogout = async () => {
    setSigningOut(true);
    try {
      if (typeof onLogout === "function") await onLogout();
    } finally {
      setSigningOut(false);
      setLogoutModalOpen(false);
    }
  };

  const selectSection = (id) => {
    setActiveSection(id);
    setMobileNavOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#FAF8F4] flex">
      {/* Desktop Collapsible Left Sidebar */}
      <aside
        className={`hidden lg:flex flex-col bg-white border-r border-slate-200 transition-all duration-200 shrink-0 ${
          sidebarCollapsed ? "w-[76px]" : "w-[264px]"
        }`}
      >
        <div className="h-20 px-4 border-b border-slate-100 flex items-center justify-between gap-2">
          {!sidebarCollapsed ? (
            <img
              src="/assets/kusinapp-logo-horizontal.png"
              alt="KusinApp"
              className="h-10 w-auto object-contain"
            />
          ) : (
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 font-extrabold text-sm grid place-items-center mx-auto">
              K
            </div>
          )}
          {!sidebarCollapsed && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(true)}
              aria-label="Collapse sidebar"
              className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 grid place-items-center cursor-pointer"
            >
              ‹
            </button>
          )}
        </div>

        {sidebarCollapsed && (
          <button
            type="button"
            onClick={() => setSidebarCollapsed(false)}
            aria-label="Expand sidebar"
            className="mx-auto mt-3 w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 grid place-items-center cursor-pointer"
          >
            ›
          </button>
        )}

        <div className="p-3 flex-1 space-y-1.5">
          {!sidebarCollapsed && (
            <div className="px-3 pt-1 pb-2">
              <span
                className={`inline-block px-2.5 py-1 rounded-full text-[10.5px] font-extrabold tracking-wider uppercase ${
                  isSuperAdmin
                    ? "bg-slate-900 text-amber-400"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                {isSuperAdmin ? "Super Admin" : "Admin Portal"}
              </span>
            </div>
          )}

          {navItems.map((item) => {
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectSection(item.id)}
                title={item.label}
                className={`w-full h-11 px-3 rounded-xl text-xs font-extrabold flex items-center transition-all cursor-pointer ${
                  sidebarCollapsed ? "justify-center" : "justify-between"
                } ${
                  active
                    ? "bg-amber-500 text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <span>{sidebarCollapsed ? item.short : item.label}</span>
                {!sidebarCollapsed && (
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                      active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Sidebar Footer */}
        <div className="p-3 border-t border-slate-100 space-y-2">
          <button
            type="button"
            onClick={onSwitchToUserPortal}
            title="Switch to KusinApp Web"
            className="w-full h-10 px-3 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-bold text-slate-800 flex items-center justify-center cursor-pointer"
          >
            {sidebarCollapsed ? "←" : "← KusinApp Web"}
          </button>
          <button
            type="button"
            onClick={() => setLogoutModalOpen(true)}
            title="Sign Out"
            className="w-full h-10 px-3 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-xs font-bold text-red-700 flex items-center justify-center cursor-pointer"
          >
            {sidebarCollapsed ? "×" : "Sign Out"}
          </button>
        </div>
      </aside>

      {/* Right Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="sticky top-0 z-30 h-20 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-7 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              aria-label="Toggle admin menu"
              className="lg:hidden w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 grid place-items-center cursor-pointer"
            >
              {mobileNavOpen ? "×" : "☰"}
            </button>
            <img
              src="/assets/kusinapp-logo-horizontal.png"
              alt="KusinApp"
              className="lg:hidden h-9 w-auto object-contain"
            />
            <div className="hidden sm:block">
              <div className="text-sm font-extrabold text-slate-900">
                {navItems.find((n) => n.id === activeSection)?.label || "Dashboard"}
              </div>
              <div className="text-[11.5px] font-medium text-slate-500">
                {new Date().toLocaleDateString("en-PH", {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}{" "}
                · Realtime Firebase Sync
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-full bg-[#FAF8F4] border border-slate-200">
              <span className="w-7 h-7 rounded-full bg-amber-100 text-amber-800 text-xs font-extrabold grid place-items-center">
                {first[0]?.toUpperCase() || "A"}
              </span>
              <div className="hidden sm:block pr-1">
                <div className="text-xs font-extrabold text-slate-900 leading-none">
                  {user?.displayName || profile?.displayName || first}
                </div>
                <div className="text-[10px] font-bold text-amber-700 uppercase mt-0.5">
                  {isSuperAdmin ? "Super Admin" : "Admin"}
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Mobile Admin Drawer */}
        {mobileNavOpen && (
          <div className="lg:hidden bg-white border-b border-slate-200 px-4 py-3 space-y-1.5 shadow-md">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => selectSection(item.id)}
                className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-between cursor-pointer ${
                  activeSection === item.id
                    ? "bg-amber-500 text-white"
                    : "text-slate-700 hover:bg-slate-50"
                }`}
              >
                <span>{item.label}</span>
                <span className="text-[10px] opacity-80">{item.badge}</span>
              </button>
            ))}
            <div className="pt-2 border-t border-slate-100 flex gap-2">
              <button
                type="button"
                onClick={onSwitchToUserPortal}
                className="flex-1 h-10 rounded-xl bg-slate-100 text-xs font-bold text-slate-800 cursor-pointer"
              >
                ← KusinApp Web
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  setLogoutModalOpen(true);
                }}
                className="flex-1 h-10 rounded-xl bg-red-50 text-xs font-bold text-red-700 cursor-pointer"
              >
                Sign Out
              </button>
            </div>
          </div>
        )}

        {/* Active Portal View */}
        <main className="max-w-[1160px] w-full mx-auto px-4 sm:px-7 pt-6 pb-14 flex-1">
          {activeSection === "dashboard" && (
            <div className="space-y-6">
              {/* Welcome Banner */}
              <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-extrabold tracking-widest uppercase text-amber-700">
                    {isSuperAdmin ? "Super Admin Overview" : "Admin Dashboard"}
                  </div>
                  <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight mt-0.5">
                    Mabuhay, {first}!
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                    Live overview of KusinApp recipes, regional coverage, and content governance.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => selectSection("recipes")}
                  className="self-start sm:self-auto h-11 px-5 rounded-full bg-amber-500 hover:bg-amber-600 text-white text-xs sm:text-sm font-extrabold shadow-sm transition-all cursor-pointer"
                >
                  Manage Recipes →
                </button>
              </div>

              {/* Synchronized KPI Cards (Same live data source as Recipe Management) */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  {
                    label: "Total Recipes",
                    value: loadingRecipes ? "…" : stats.total,
                    sub: `${stats.published} published · ${stats.drafts} drafts`,
                    color: "text-slate-900",
                    action: () => selectSection("recipes"),
                    actionText: "View recipes →",
                  },
                  {
                    label: "Published Live",
                    value: loadingRecipes ? "…" : stats.published,
                    sub: "Visible on Web & Mobile",
                    color: "text-emerald-700",
                    action: () => selectSection("recipes"),
                    actionText: "Review catalog →",
                  },
                  {
                    label: "Photo Coverage",
                    value: loadingRecipes ? "…" : `${stats.photoCoverage}%`,
                    sub: `${stats.total - stats.missingPhotos} of ${stats.total} with cover photos`,
                    color: "text-amber-700",
                    action: () => selectSection("recipes"),
                    actionText: "Edit covers →",
                  },
                  {
                    label: isSuperAdmin ? "Oversight Logs" : "Regions Covered",
                    value: isSuperAdmin ? logs.length : stats.regionsCount,
                    sub: isSuperAdmin
                      ? "Recorded recipe & price edits"
                      : "Philippine culinary regions",
                    color: "text-slate-900",
                    action: () => selectSection(isSuperAdmin ? "oversight" : "recipes"),
                    actionText: isSuperAdmin ? "Inspect logs →" : "Filter regions →",
                  },
                ].map((card) => (
                  <div
                    key={card.label}
                    className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-col justify-between"
                  >
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        {card.label}
                      </div>
                      <div className={`text-3xl font-extrabold mt-1.5 ${card.color}`}>
                        {card.value}
                      </div>
                      <div className="text-xs text-slate-500 mt-1">{card.sub}</div>
                    </div>
                    <button
                      type="button"
                      onClick={card.action}
                      className="self-start mt-3 text-xs font-extrabold text-amber-700 hover:underline cursor-pointer"
                    >
                      {card.actionText}
                    </button>
                  </div>
                ))}
              </div>

              {/* Needs Attention + Exact 100% Recipes by Region */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm">
                  <h2 className="text-base font-extrabold text-slate-900">Needs Your Attention</h2>
                  <p className="text-xs text-slate-500 mt-0.5 mb-4">
                    Live action items calculated directly from Firebase Realtime Database.
                  </p>

                  <div className="space-y-3">
                    {stats.total === 0 && !loadingRecipes ? (
                      <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-3">
                        <div>
                          <div className="text-sm font-extrabold text-amber-900">
                            Recipe database is empty
                          </div>
                          <div className="text-xs text-amber-800 mt-0.5">
                            Seed the 16 curated Filipino starter recipes with free verified photos.
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => selectSection("recipes")}
                          className="h-9 px-3.5 rounded-xl bg-amber-500 text-white text-xs font-extrabold shrink-0 cursor-pointer"
                        >
                          Seed Now
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="p-4 rounded-2xl bg-[#FAF8F4] border border-slate-200/80 flex items-center justify-between gap-3">
                          <div>
                            <div className="text-sm font-extrabold text-slate-900">
                              {stats.drafts} {stats.drafts === 1 ? "recipe" : "recipes"} awaiting publish
                            </div>
                            <div className="text-xs text-slate-500 mt-0.5">
                              {stats.drafts > 0
                                ? "Draft recipes are hidden from Web & Mobile users until published."
                                : "All recipes in the catalog are currently live."}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => selectSection("recipes")}
                            className="h-9 px-3.5 rounded-xl bg-white border border-slate-200 hover:border-amber-400 text-xs font-extrabold text-slate-800 shrink-0 cursor-pointer"
                          >
                            Review
                          </button>
                        </div>

                        <div className="p-4 rounded-2xl bg-[#FAF8F4] border border-slate-200/80 flex items-center justify-between gap-3">
                          <div>
                            <div className="text-sm font-extrabold text-slate-900">
                              {stats.missingPhotos}{" "}
                              {stats.missingPhotos === 1 ? "recipe" : "recipes"} missing cover photo
                            </div>
                            <div className="text-xs text-slate-500 mt-0.5">
                              {stats.missingPhotos > 0
                                ? "Add a free image URL in Recipe Management for visual cards."
                                : "Every recipe has a valid cover image ready."}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => selectSection("recipes")}
                            className="h-9 px-3.5 rounded-xl bg-white border border-slate-200 hover:border-amber-400 text-xs font-extrabold text-slate-800 shrink-0 cursor-pointer"
                          >
                            Inspect
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {/* Recipes by Region (Exact 100% Sum) */}
                <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm">
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <div>
                      <h2 className="text-base font-extrabold text-slate-900">Recipes by Region</h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Share of current catalog (sums cleanly to 100%).
                      </p>
                    </div>
                    {stats.regions.length > 0 && (
                      <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 text-[11px] font-extrabold">
                        100% Total
                      </span>
                    )}
                  </div>

                  {stats.regions.length === 0 ? (
                    <div className="p-6 rounded-2xl bg-[#FAF8F4] border border-slate-200/80 text-center text-xs text-slate-500">
                      Regional breakdown will populate once recipes are seeded or added.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {stats.regions.map((row) => (
                        <div key={row.region}>
                          <div className="flex items-center justify-between text-xs mb-1">
                            <span className="font-bold text-slate-800">
                              {row.region}{" "}
                              <span className="text-slate-400 font-semibold">
                                ({row.count} {row.count === 1 ? "recipe" : "recipes"})
                              </span>
                            </span>
                            <span className="font-extrabold text-slate-900">{row.pct}%</span>
                          </div>
                          <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-amber-500 transition-all duration-300"
                              style={{ width: `${row.pct}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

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
      </div>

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
