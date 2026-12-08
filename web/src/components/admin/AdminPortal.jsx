import { useEffect, useMemo, useState } from "react";
import { subscribeContentChangeLogs, subscribeRecipes } from "../../services/recipeService";
import AdminRecipeManager from "./AdminRecipeManager";
import SuperAdminOversight from "./SuperAdminOversight";
import AdminProfile from "./AdminProfile";
import ConfirmationModal from "../common/ConfirmationModal";

function computeExactRegionBreakdown(recipes) {
  const total = recipes.length;
  if (total === 0) return [];

  const buckets = { Luzon: 0, Visayas: 0, Mindanao: 0, Nationwide: 0 };
  for (const r of recipes) {
    const reg = (r.region || "").toLowerCase();
    if (reg.includes("visayan")) buckets.Visayas += 1;
    else if (reg.includes("mindanao")) buckets.Mindanao += 1;
    else if (
      reg.includes("luzon") ||
      reg.includes("tagalog") ||
      reg.includes("ilocano") ||
      reg.includes("bicol") ||
      reg.includes("kapampangan")
    ) {
      buckets.Luzon += 1;
    } else {
      buckets.Nationwide += 1;
    }
  }

  const entries = Object.entries(buckets)
    .filter(([, count]) => count > 0)
    .map(([label, count]) => {
      const exact = (count / total) * 100;
      return { label, count, floored: Math.floor(exact), remainder: exact - Math.floor(exact) };
    });

  let remaining = 100 - entries.reduce((sum, e) => sum + e.floored, 0);
  const byRemainder = [...entries].sort((a, b) => b.remainder - a.remainder);
  for (let i = 0; i < byRemainder.length && remaining > 0; i += 1) {
    byRemainder[i].floored += 1;
    remaining -= 1;
  }

  return entries
    .map((e) => ({ label: e.label, count: e.count, pct: e.floored }))
    .sort((a, b) => b.count - a.count);
}

function formatPhtNow() {
  try {
    const d = new Date();
    const datePart = d.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: "Asia/Manila",
    });
    const timePart = d.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      timeZone: "Asia/Manila",
    });
    return `${datePart}  ·  ${timePart} PHT`;
  } catch {
    return "KusinApp Admin · PHT";
  }
}

function formatShortTimestamp(ts) {
  if (!ts) return "Just now";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "Just now";
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function NavIcon({ name }) {
  const props = {
    width: 16,
    height: 16,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "2",
    strokeLinecap: "round",
    strokeLinejoin: "round",
  };
  if (name === "dashboard") {
    return (
      <svg {...props}>
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
      </svg>
    );
  }
  if (name === "recipes") {
    return (
      <svg {...props}>
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
      </svg>
    );
  }
  if (name === "logs") {
    return (
      <svg {...props}>
        <circle cx="12" cy="12" r="9" />
        <polyline points="12 7 12 12 15 14" />
      </svg>
    );
  }
  return (
    <svg {...props}>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
    </svg>
  );
}

/**
 * 1:1 Figma-faithful Admin & Super Admin Portal (ADMIN - Dashboard, Recipe Management, Activity Logs).
 */
export default function AdminPortal({
  user,
  profile,
  onProfileUpdated,
  onLogout,
  onSwitchToUserPortal,
}) {
  const isSuperAdmin = profile?.role === "super_admin";
  const [activeSection, setActiveSection] = useState("dashboard");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const [recipes, setRecipes] = useState([]);
  const [logs, setLogs] = useState([]);

  useEffect(() => {
    const unsubRecipes = subscribeRecipes(setRecipes, { includeDrafts: true });
    const unsubLogs = isSuperAdmin
      ? subscribeContentChangeLogs(profile?.role || "super_admin", setLogs)
      : () => {};
    return () => {
      unsubRecipes?.();
      unsubLogs?.();
    };
  }, [isSuperAdmin, profile?.role]);

  const displayName = user?.displayName || profile?.displayName || "Admin";
  const initials = displayName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");

  const kpis = useMemo(() => {
    const total = recipes.length;
    const published = recipes.filter((r) => r.status === "published").length;
    const drafts = total - published;
    const withPhoto = recipes.filter((r) => Boolean(r.imageUrl)).length;
    const photoCoveragePct = total > 0 ? Math.round((withPhoto / total) * 100) : 0;
    const ingredientSet = new Set();
    for (const r of recipes) {
      for (const ing of r.ingredients || []) {
        if (ing?.name) ingredientSet.add(String(ing.name).trim().toLowerCase());
      }
    }
    return {
      total,
      published,
      drafts,
      withPhoto,
      missingPhoto: total - withPhoto,
      photoCoveragePct,
      uniqueIngredients: ingredientSet.size,
      logCount: logs.length,
    };
  }, [recipes, logs]);

  const regionBreakdown = useMemo(() => computeExactRegionBreakdown(recipes), [recipes]);
  const recentLogs = useMemo(() => logs.slice(0, 5), [logs]);

  const navItems = [
    { id: "dashboard", label: "Dashboard", icon: "dashboard" },
    { id: "recipes", label: "Recipe Management", icon: "recipes" },
    {
      id: "oversight",
      label: isSuperAdmin ? "Activity Logs" : "Activity Logs",
      icon: "logs",
    },
    { id: "profile", label: "Account & Security", icon: "profile" },
  ];

  const selectSection = (id) => {
    setActiveSection(id);
    setMobileNavOpen(false);
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const confirmSignOut = async () => {
    setSigningOut(true);
    try {
      await onLogout?.();
    } finally {
      setSigningOut(false);
      setLogoutModalOpen(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] flex">
      {/* Desktop Flat White Left Sidebar (1:1 Figma ADMIN) */}
      <aside
        className={`hidden md:flex flex-col bg-white border-r border-[#EBEBEB] sticky top-0 h-screen transition-all duration-200 shrink-0 ${
          sidebarCollapsed ? "w-[68px]" : "w-[228px]"
        }`}
      >
        <div
          className={`h-[64px] px-4 border-b border-[#F3F4F6] flex items-center ${
            sidebarCollapsed ? "justify-center" : "justify-between"
          }`}
        >
          {!sidebarCollapsed && (
            <img
              src="/assets/kusinapp-logo-horizontal.png"
              alt="KusinApp"
              className="h-8 w-auto object-contain"
            />
          )}
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="w-7 h-7 rounded-lg text-[#9CA3AF] hover:text-[#111827] hover:bg-[#F3F4F6] grid place-items-center text-xs cursor-pointer border-0 bg-transparent"
          >
            {sidebarCollapsed ? "»" : "«"}
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Admin sidebar">
          {navItems.map((item) => {
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectSection(item.id)}
                title={sidebarCollapsed ? item.label : undefined}
                className={`w-full flex items-center ${
                  sidebarCollapsed ? "justify-center px-0" : "gap-2.5 px-3"
                } h-10 rounded-[10px] text-xs transition-all cursor-pointer border-0 ${
                  active
                    ? "bg-[#F59E0B] text-white font-bold shadow-[0_4px_12px_rgba(245,158,11,0.28)]"
                    : "bg-transparent text-[#4B5563] font-medium hover:bg-[#F3F4F6] hover:text-[#111827]"
                }`}
              >
                <NavIcon name={item.icon} />
                {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#F3F4F6] space-y-1">
          <button
            type="button"
            onClick={onSwitchToUserPortal}
            title={sidebarCollapsed ? "Back to KusinApp Web" : undefined}
            className={`w-full flex items-center ${
              sidebarCollapsed ? "justify-center" : "gap-2 px-3"
            } h-9 rounded-lg text-xs font-medium text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827] border-0 bg-transparent cursor-pointer`}
          >
            <span>←</span>
            {!sidebarCollapsed && <span>KusinApp Web</span>}
          </button>
          <button
            type="button"
            onClick={() => setLogoutModalOpen(true)}
            title={sidebarCollapsed ? "Sign Out" : undefined}
            className={`w-full flex items-center ${
              sidebarCollapsed ? "justify-center" : "gap-2 px-3"
            } h-9 rounded-lg text-xs font-medium text-[#DC2626] hover:bg-red-50 border-0 bg-transparent cursor-pointer`}
          >
            <span>⎋</span>
            {!sidebarCollapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 md:hidden bg-black/40"
          onClick={() => setMobileNavOpen(false)}
          role="presentation"
        >
          <div
            className="w-[250px] h-full bg-white p-4 flex flex-col justify-between shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <div className="flex items-center justify-between pb-4 mb-3 border-b border-[#F3F4F6]">
                <img
                  src="/assets/kusinapp-logo-horizontal.png"
                  alt="KusinApp"
                  className="h-8 w-auto object-contain"
                />
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  className="w-8 h-8 rounded-lg bg-[#F3F4F6] text-[#4B5563] border-0 cursor-pointer"
                >
                  ×
                </button>
              </div>
              <div className="space-y-1">
                {navItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectSection(item.id)}
                    className={`w-full flex items-center gap-2.5 px-3 h-10 rounded-[10px] text-xs cursor-pointer border-0 ${
                      activeSection === item.id
                        ? "bg-[#F59E0B] text-white font-bold"
                        : "bg-transparent text-[#4B5563] font-medium hover:bg-[#F3F4F6]"
                    }`}
                  >
                    <NavIcon name={item.icon} />
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5 pt-3 border-t border-[#F3F4F6]">
              <button
                type="button"
                onClick={onSwitchToUserPortal}
                className="w-full h-9 rounded-lg bg-[#F3F4F6] text-xs font-bold text-[#374151] border-0 cursor-pointer"
              >
                ← KusinApp Web
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  setLogoutModalOpen(true);
                }}
                className="w-full h-9 rounded-lg bg-red-50 text-xs font-bold text-[#DC2626] border-0 cursor-pointer"
              >
                Sign Out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Right Workspace Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* 1:1 Figma Admin Topbar */}
        <header className="sticky top-0 z-30 h-[64px] bg-white border-b border-[#EBEBEB] px-4 sm:px-7 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open admin navigation"
              className="md:hidden w-9 h-9 rounded-lg bg-[#F3F4F6] text-[#374151] grid place-items-center border-0 cursor-pointer"
            >
              ☰
            </button>

            {/* Date & Time Pill (1:1 Figma) */}
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#FAF8F4] border border-[#EFECE6] text-[11.5px] font-medium text-[#4B5563]">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#F59E0B" strokeWidth="2.1">
                <rect x="3" y="4" width="18" height="18" rx="2" />
                <line x1="16" y1="2" x2="16" y2="6" />
                <line x1="8" y1="2" x2="8" y2="6" />
                <line x1="3" y1="10" x2="21" y2="10" />
              </svg>
              <span>{formatPhtNow()}</span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {/* Notification Bell with status dot */}
            <button
              type="button"
              onClick={() => selectSection("oversight")}
              aria-label="View activity notifications"
              className="relative w-8 h-8 rounded-full hover:bg-[#F3F4F6] text-[#4B5563] grid place-items-center border-0 bg-transparent cursor-pointer"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
              {kpis.drafts > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#DC2626]" />
              )}
            </button>

            {/* Admin Profile Cluster (1:1 Figma) */}
            <button
              type="button"
              onClick={() => selectSection("profile")}
              className="flex items-center gap-2.5 bg-transparent border-0 p-0 cursor-pointer text-left"
            >
              <div className="w-8 h-8 rounded-full bg-[#FEF3C7] border border-[#F59E0B]/40 grid place-items-center text-xs font-extrabold text-[#B45309] shrink-0">
                {initials || "A"}
              </div>
              <div className="hidden sm:block leading-tight">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-[#111827]">{displayName}</span>
                  <span className="px-2 py-0.5 rounded-md bg-[#FEF3C7] text-[#B45309] text-[10px] font-bold">
                    {isSuperAdmin ? "Super Admin" : "Admin"}
                  </span>
                </div>
                <div className="text-[10.5px] text-[#9CA3AF]">
                  {isSuperAdmin ? "Platform Oversight" : "Culinary Operations"}
                </div>
              </div>
            </button>
          </div>
        </header>

        {/* Main Workspace Canvas */}
        <main className="max-w-[1160px] w-full mx-auto px-4 sm:px-7 py-7 flex-1">
          {/* =============================================================== */}
          {/* SECTION 1: ADMIN DASHBOARD (1:1 FIGMA)                          */}
          {/* =============================================================== */}
          {activeSection === "dashboard" && (
            <div className="space-y-5">
              <div>
                <h1 className="text-2xl font-extrabold text-[#111827] tracking-tight">Dashboard</h1>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  An at-a-glance overview of KusinApp&apos;s recipes, ingredients, coverage, and activity.
                </p>
              </div>

              {/* 4-Column KPI Row (1:1 Figma) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {[
                  {
                    label: "Total recipes",
                    value: kpis.total,
                    sub: `${kpis.published} published · ${kpis.drafts} drafts`,
                    link: "View recipes →",
                    onClick: () => selectSection("recipes"),
                  },
                  {
                    label: "Ingredients tracked",
                    value: kpis.uniqueIngredients,
                    sub: "Unique items across catalog",
                    link: "Manage catalog →",
                    onClick: () => selectSection("recipes"),
                  },
                  {
                    label: "Photo coverage",
                    value: `${kpis.photoCoveragePct}%`,
                    sub: `${kpis.withPhoto} of ${kpis.total} recipes with photo`,
                    link: "Review recipes →",
                    onClick: () => selectSection("recipes"),
                  },
                  {
                    label: "Activity logs",
                    value: kpis.logCount,
                    sub: "Immutable audit trail entries",
                    link: "View logs →",
                    onClick: () => selectSection("oversight"),
                  },
                ].map((card) => (
                  <div
                    key={card.label}
                    className="bg-white border border-[#EBEBEB] rounded-xl p-5 flex flex-col justify-between"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-medium text-[#6B7280]">{card.label}</div>
                        <div className="mt-2 text-[28px] font-extrabold text-[#111827] leading-none">
                          {card.value}
                        </div>
                        <div className="mt-2 text-[11px] text-[#9CA3AF]">{card.sub}</div>
                      </div>
                      <span className="w-9 h-9 rounded-lg bg-[#FFF7E6] border border-[#FDE68A]/60 text-[#D97706] grid place-items-center shrink-0">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <rect x="4" y="4" width="16" height="16" rx="2.5" />
                          <line x1="8" y1="9" x2="16" y2="9" />
                          <line x1="8" y1="13" x2="13" y2="13" />
                        </svg>
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={card.onClick}
                      className="mt-4 text-left text-[11.5px] font-bold text-[#D97706] hover:text-[#B45309] bg-transparent border-0 p-0 cursor-pointer"
                    >
                      {card.link}
                    </button>
                  </div>
                ))}
              </div>

              {/* 2-Column Middle Grid: Needs your attention + Recipes by region (Exact 100%) */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="bg-white border border-[#EBEBEB] rounded-xl p-5">
                  <h2 className="text-sm font-extrabold text-[#111827]">Needs your attention</h2>
                  <p className="text-[11.5px] text-[#9CA3AF] mt-0.5 mb-4">
                    Items that may need a decision or follow-up.
                  </p>

                  <div className="divide-y divide-[#F3F4F6]">
                    <div className="py-3 flex items-center justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        <span
                          className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                            kpis.drafts > 0 ? "bg-[#F59E0B]" : "bg-[#10B981]"
                          }`}
                        />
                        <div>
                          <div className="text-xs font-bold text-[#111827]">
                            {kpis.drafts} {kpis.drafts === 1 ? "recipe" : "recipes"} awaiting publish
                          </div>
                          <div className="text-[11px] text-[#9CA3AF]">
                            {kpis.drafts > 0
                              ? "Saved as drafts, not yet visible to users"
                              : "All recipes in the catalog are published"}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => selectSection("recipes")}
                        className="text-xs font-bold text-[#D97706] hover:text-[#B45309] bg-transparent border-0 cursor-pointer shrink-0"
                      >
                        Review ›
                      </button>
                    </div>

                    <div className="py-3 flex items-center justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        <span
                          className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                            kpis.missingPhoto > 0 ? "bg-[#EF4444]" : "bg-[#10B981]"
                          }`}
                        />
                        <div>
                          <div className="text-xs font-bold text-[#111827]">
                            {kpis.missingPhoto} {kpis.missingPhoto === 1 ? "recipe" : "recipes"} missing cover photo
                          </div>
                          <div className="text-[11px] text-[#9CA3AF]">
                            {kpis.missingPhoto > 0
                              ? "Add a Wikimedia or custom URL in Recipe Management"
                              : "100% of catalog dishes have verified photography"}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => selectSection("recipes")}
                        className="text-xs font-bold text-[#D97706] hover:text-[#B45309] bg-transparent border-0 cursor-pointer shrink-0"
                      >
                        Review ›
                      </button>
                    </div>

                    <div className="py-3 flex items-center justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        <span className="w-2 h-2 rounded-full mt-1.5 shrink-0 bg-[#6B7280]" />
                        <div>
                          <div className="text-xs font-bold text-[#111827]">
                            {kpis.logCount} content changes logged
                          </div>
                          <div className="text-[11px] text-[#9CA3AF]">
                            Read-only audit records synced to Firebase RTDB
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => selectSection("oversight")}
                        className="text-xs font-bold text-[#D97706] hover:text-[#B45309] bg-transparent border-0 cursor-pointer shrink-0"
                      >
                        Review ›
                      </button>
                    </div>
                  </div>
                </div>

                {/* Recipes by Region (Exact 100% Sum — Fixes Figma 101% Bug) */}
                <div className="bg-white border border-[#EBEBEB] rounded-xl p-5">
                  <div className="flex items-start justify-between gap-2 mb-4">
                    <div>
                      <h2 className="text-sm font-extrabold text-[#111827]">Recipes by region</h2>
                      <p className="text-[11.5px] text-[#9CA3AF] mt-0.5">
                        Share of current catalog, by region of origin (exact 100%).
                      </p>
                    </div>
                    <span className="w-7 h-7 rounded-lg bg-[#F3F4F6] text-[#6B7280] grid place-items-center text-xs">
                      ◎
                    </span>
                  </div>

                  {regionBreakdown.length === 0 ? (
                    <div className="py-8 text-center text-xs text-[#9CA3AF]">
                      No recipes found in Firebase yet. Seed starter recipes in Recipe Management.
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {regionBreakdown.map((item) => (
                        <div key={item.label}>
                          <div className="flex items-center justify-between text-xs mb-1.5">
                            <span className="font-bold text-[#1F2937]">
                              {item.label}{" "}
                              <span className="font-normal text-[#9CA3AF]">
                                ({item.count} {item.count === 1 ? "recipe" : "recipes"})
                              </span>
                            </span>
                            <span className="font-extrabold text-[#111827]">{item.pct}%</span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-[#F3F4F6] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#F59E0B] transition-all duration-500"
                              style={{ width: `${Math.max(4, item.pct)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Bottom Recent Activity Card (1:1 Figma) */}
              <div className="bg-white border border-[#EBEBEB] rounded-xl p-5">
                <div className="flex items-center justify-between gap-2 mb-4">
                  <div>
                    <h2 className="text-sm font-extrabold text-[#111827]">Recent activity</h2>
                    <p className="text-[11.5px] text-[#9CA3AF] mt-0.5">
                      Latest content changes across Recipe Management and Catalog Oversight.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => selectSection("oversight")}
                    className="text-xs font-bold text-[#D97706] hover:text-[#B45309] bg-transparent border-0 cursor-pointer"
                  >
                    View all →
                  </button>
                </div>

                {recentLogs.length === 0 ? (
                  <div className="py-6 text-center text-xs text-[#9CA3AF]">
                    No content changes logged yet.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#F3F4F6] text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF]">
                          <th className="py-2 pr-4">Description</th>
                          <th className="py-2 text-right">Date &amp; Time</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F3F4F6] text-xs">
                        {recentLogs.map((log) => (
                          <tr key={log.id} className="hover:bg-[#FAFAFA]">
                            <td className="py-3 pr-4 text-[#374151]">
                              <span className="font-bold text-[#111827]">{log.entityTitle}</span>
                              {log.summary ? ` — ${log.summary}` : ""}
                            </td>
                            <td className="py-3 text-right text-[#9CA3AF] whitespace-nowrap">
                              {formatShortTimestamp(log.timestamp)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SECTION 2: RECIPE MANAGEMENT (US-16) */}
          {activeSection === "recipes" && (
            <AdminRecipeManager user={user} profile={profile} />
          )}

          {/* SECTION 3: ACTIVITY LOGS / CONTENT OVERSIGHT (US-26) */}
          {activeSection === "oversight" && (
            <SuperAdminOversight role={profile?.role || "admin"} />
          )}

          {/* SECTION 4: ACCOUNT & SECURITY */}
          {activeSection === "profile" && (
            <AdminProfile
              user={user}
              profile={profile}
              onProfileUpdated={onProfileUpdated}
              onLogout={onLogout}
              onSwitchToUserPortal={onSwitchToUserPortal}
              embedded
            />
          )}
        </main>
      </div>

      <ConfirmationModal
        isOpen={logoutModalOpen}
        onClose={() => setLogoutModalOpen(false)}
        onConfirm={confirmSignOut}
        title="Sign Out of KusinApp"
        message="Are you sure you want to end your administrative session?"
        confirmText="Sign Out"
        cancelText="Cancel"
        variant="danger"
        isLoading={signingOut}
      />
    </div>
  );
}
