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
    "aria-hidden": "true",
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

function KpiIcon({ type }) {
  const props = {
    width: 16,
    height: 16,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "2",
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": "true",
  };
  if (type === "recipes") {
    return (
      <svg {...props}>
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
      </svg>
    );
  }
  if (type === "ingredients") {
    return (
      <svg {...props}>
        <line x1="8" y1="6" x2="21" y2="6" />
        <line x1="8" y1="12" x2="21" y2="12" />
        <line x1="8" y1="18" x2="21" y2="18" />
        <line x1="3" y1="6" x2="3.01" y2="6" />
        <line x1="3" y1="12" x2="3.01" y2="12" />
        <line x1="3" y1="18" x2="3.01" y2="18" />
      </svg>
    );
  }
  if (type === "photos") {
    return (
      <svg {...props}>
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <circle cx="8.5" cy="8.5" r="1.5" />
        <polyline points="21 15 16 10 5 21" />
      </svg>
    );
  }
  if (type === "drafts") {
    return (
      <svg {...props}>
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
      </svg>
    );
  }
  return (
    <svg {...props}>
      <circle cx="12" cy="12" r="9" />
      <polyline points="12 7 12 12 15 14" />
    </svg>
  );
}

/**
 * Admin & Super Admin Portal with strict RBAC gating, live PHT clock,
 * distinct KPI icons, and direct draft-review routing.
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
  const [recipeStatusPreset, setRecipeStatusPreset] = useState({ status: "all", _ts: 0 });
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [clockText, setClockText] = useState(() => formatPhtNow());

  const [recipes, setRecipes] = useState([]);
  const [logs, setLogs] = useState([]);

  // Live 30-second PHT clock
  useEffect(() => {
    const timer = window.setInterval(() => {
      setClockText(formatPhtNow());
    }, 30000);
    return () => window.clearInterval(timer);
  }, []);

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

  // Strict RBAC: Activity Logs is strictly Super Admin only
  const navItems = useMemo(() => {
    const items = [
      { id: "dashboard", label: "Dashboard", icon: "dashboard" },
      { id: "recipes", label: "Recipe Management", icon: "recipes" },
    ];
    if (isSuperAdmin) {
      items.push({ id: "oversight", label: "Activity Logs", icon: "logs" });
    }
    items.push({ id: "profile", label: "Account & Security", icon: "profile" });
    return items;
  }, [isSuperAdmin]);

  const selectSection = (id, statusFilter = "all") => {
    if (id === "oversight" && !isSuperAdmin) return;
    if (id === "recipes") {
      setRecipeStatusPreset((prev) => ({ status: statusFilter, _ts: prev._ts + 1 }));
    }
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

  const kpiCards = [
    {
      label: "Total recipes",
      value: kpis.total,
      sub: `${kpis.published} published · ${kpis.drafts} drafts`,
      link: "View recipes →",
      icon: "recipes",
      onClick: () => selectSection("recipes", "all"),
    },
    {
      label: "Ingredients tracked",
      value: kpis.uniqueIngredients,
      sub: "Unique items across catalog",
      link: "Manage catalog →",
      icon: "ingredients",
      onClick: () => selectSection("recipes", "all"),
    },
    {
      label: "Photo coverage",
      value: `${kpis.photoCoveragePct}%`,
      sub: `${kpis.withPhoto} of ${kpis.total} recipes with photo`,
      link: "Review recipes →",
      icon: "photos",
      onClick: () => selectSection("recipes", "all"),
    },
    isSuperAdmin
      ? {
          label: "Activity logs",
          value: kpis.logCount,
          sub: "Read-only audit trail entries",
          link: "View logs →",
          icon: "logs",
          onClick: () => selectSection("oversight"),
        }
      : {
          label: "Drafts pending",
          value: kpis.drafts,
          sub: kpis.drafts > 0 ? "Awaiting publication" : "All dishes published",
          link: "Review drafts →",
          icon: "drafts",
          onClick: () => selectSection("recipes", "draft"),
        },
  ];

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1C1917] flex">
      {/* Desktop Left Sidebar */}
      <aside
        className={`hidden md:flex flex-col bg-white border-r border-[#EAE4D8] sticky top-0 h-screen transition-[width] duration-200 shrink-0 ${
          sidebarCollapsed ? "w-[68px]" : "w-[232px]"
        }`}
      >
        <div
          className={`h-[64px] px-4 border-b border-[#EAE4D8] flex items-center ${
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
            aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="w-8 h-8 rounded-lg text-[#57534E] hover:text-[#1C1917] hover:bg-[#FAF7F2] grid place-items-center text-xs cursor-pointer border-0 bg-transparent"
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
                aria-current={active ? "page" : undefined}
                onClick={() => selectSection(item.id)}
                title={sidebarCollapsed ? item.label : undefined}
                className={`w-full flex items-center ${
                  sidebarCollapsed ? "justify-center px-0" : "gap-2.5 px-3"
                } h-10 rounded-xl text-xs transition-colors cursor-pointer border-0 ${
                  active
                    ? "bg-[#F59E0B] text-[#1C1917] font-bold shadow-sm"
                    : "bg-transparent text-[#57534E] font-medium hover:bg-[#FAF7F2] hover:text-[#1C1917]"
                }`}
              >
                <NavIcon name={item.icon} />
                {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#EAE4D8] space-y-1">
          <button
            type="button"
            onClick={onSwitchToUserPortal}
            title={sidebarCollapsed ? "Back to KusinApp Web" : undefined}
            className={`w-full flex items-center ${
              sidebarCollapsed ? "justify-center" : "gap-2 px-3"
            } h-9 rounded-lg text-xs font-medium text-[#57534E] hover:bg-[#FAF7F2] hover:text-[#1C1917] border-0 bg-transparent cursor-pointer`}
          >
            <span aria-hidden="true">←</span>
            {!sidebarCollapsed && <span>KusinApp Web</span>}
          </button>
          <button
            type="button"
            onClick={() => setLogoutModalOpen(true)}
            title={sidebarCollapsed ? "Sign Out" : undefined}
            className={`w-full flex items-center ${
              sidebarCollapsed ? "justify-center" : "gap-2 px-3"
            } h-9 rounded-lg text-xs font-semibold text-red-700 hover:bg-red-50 border-0 bg-transparent cursor-pointer`}
          >
            <span aria-hidden="true">⎋</span>
            {!sidebarCollapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 md:hidden bg-[#1C1917]/45"
          onClick={() => setMobileNavOpen(false)}
          role="presentation"
        >
          <div
            className="w-[252px] h-full bg-white p-4 flex flex-col justify-between shadow-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <div className="flex items-center justify-between pb-4 mb-3 border-b border-[#EAE4D8]">
                <img
                  src="/assets/kusinapp-logo-horizontal.png"
                  alt="KusinApp"
                  className="h-8 w-auto object-contain"
                />
                <button
                  type="button"
                  aria-label="Close admin menu"
                  onClick={() => setMobileNavOpen(false)}
                  className="w-8 h-8 rounded-lg bg-[#FAF7F2] text-[#57534E] border border-[#EAE4D8] cursor-pointer"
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
                    className={`w-full flex items-center gap-2.5 px-3 h-10 rounded-xl text-xs cursor-pointer border-0 ${
                      activeSection === item.id
                        ? "bg-[#F59E0B] text-[#1C1917] font-bold"
                        : "bg-transparent text-[#57534E] font-medium hover:bg-[#FAF7F2]"
                    }`}
                  >
                    <NavIcon name={item.icon} />
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5 pt-3 border-t border-[#EAE4D8]">
              <button
                type="button"
                onClick={onSwitchToUserPortal}
                className="w-full h-9 rounded-lg bg-[#FAF7F2] border border-[#EAE4D8] text-xs font-bold text-[#1C1917] cursor-pointer"
              >
                ← KusinApp Web
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  setLogoutModalOpen(true);
                }}
                className="w-full h-9 rounded-lg bg-red-50 border border-red-200 text-xs font-bold text-red-700 cursor-pointer"
              >
                Sign Out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Right Workspace Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-[64px] bg-white border-b border-[#EAE4D8] px-4 sm:px-7 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open admin navigation"
              aria-expanded={mobileNavOpen}
              className="md:hidden w-9 h-9 rounded-lg bg-[#FAF7F2] border border-[#EAE4D8] text-[#1C1917] grid place-items-center cursor-pointer"
            >
              ☰
            </button>

            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#FAF7F2] border border-[#EAE4D8] text-xs font-medium text-[#57534E] tabular-nums">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#B45309" strokeWidth="2.1" aria-hidden="true">
                <rect x="3" y="4" width="18" height="18" rx="2" />
                <line x1="16" y1="2" x2="16" y2="6" />
                <line x1="8" y1="2" x2="8" y2="6" />
                <line x1="3" y1="10" x2="21" y2="10" />
              </svg>
              <span>{clockText}</span>
            </div>
          </div>

          <div className="flex items-center gap-3.5">
            {/* Draft Notification Bell -> routes directly to Recipe Management filtered to drafts */}
            <button
              type="button"
              onClick={() => selectSection("recipes", kpis.drafts > 0 ? "draft" : "all")}
              aria-label={
                kpis.drafts > 0
                  ? `Review ${kpis.drafts} draft recipes`
                  : "Open recipe management"
              }
              title={
                kpis.drafts > 0
                  ? `${kpis.drafts} draft recipe(s) awaiting publish`
                  : "All recipes published"
              }
              className="relative w-9 h-9 rounded-full hover:bg-[#FAF7F2] text-[#57534E] hover:text-[#1C1917] grid place-items-center border-0 bg-transparent cursor-pointer"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
              {kpis.drafts > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-red-600" />
              )}
            </button>

            {/* Admin Profile Cluster */}
            <button
              type="button"
              onClick={() => selectSection("profile")}
              className="flex items-center gap-2.5 bg-transparent border-0 p-1 rounded-xl hover:bg-[#FAF7F2] cursor-pointer text-left"
            >
              <div className="w-8 h-8 rounded-full bg-[#FEF3C7] border border-[#F59E0B]/40 grid place-items-center text-xs font-extrabold text-[#92400E] shrink-0">
                {initials || "A"}
              </div>
              <div className="hidden sm:block leading-tight">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-[#1C1917]">{displayName}</span>
                  <span className="px-2 py-0.5 rounded-md bg-[#FEF3C7] text-[#92400E] text-[10.5px] font-bold">
                    {isSuperAdmin ? "Super Admin" : "Admin"}
                  </span>
                </div>
                <div className="text-[11px] text-[#57534E]">
                  {isSuperAdmin ? "Platform Oversight" : "Culinary Operations"}
                </div>
              </div>
            </button>
          </div>
        </header>

        <main className="max-w-[1160px] w-full mx-auto px-4 sm:px-7 py-7 flex-1">
          {activeSection === "dashboard" && (
            <div className="space-y-5">
              <div>
                <h1 className="text-2xl font-display font-bold text-[#1C1917] tracking-tight">
                  Dashboard
                </h1>
                <p className="text-xs sm:text-sm text-[#57534E] mt-0.5">
                  Overview of KusinApp&apos;s Filipino recipe catalog, photography coverage, and operations.
                </p>
              </div>

              {/* 4-Column KPI Row with Distinct Semantic Icons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {kpiCards.map((card) => (
                  <div
                    key={card.label}
                    className="bg-white border border-[#EAE4D8] rounded-xl p-5 flex flex-col justify-between shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold text-[#57534E]">{card.label}</div>
                        <div className="mt-2 text-[28px] font-display font-bold text-[#1C1917] leading-none tabular-nums">
                          {card.value}
                        </div>
                        <div className="mt-2 text-xs text-[#57534E]">{card.sub}</div>
                      </div>
                      <span className="w-9 h-9 rounded-lg bg-[#FDF8EE] border border-[#FDE68A] text-[#B45309] grid place-items-center shrink-0">
                        <KpiIcon type={card.icon} />
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={card.onClick}
                      className="mt-4 text-left text-xs font-bold text-[#B45309] hover:underline bg-transparent border-0 p-0 cursor-pointer"
                    >
                      {card.link}
                    </button>
                  </div>
                ))}
              </div>

              {/* 2-Column Middle Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="bg-white border border-[#EAE4D8] rounded-xl p-5 shadow-sm">
                  <h2 className="text-sm font-display font-bold text-[#1C1917]">
                    Needs your attention
                  </h2>
                  <p className="text-xs text-[#57534E] mt-0.5 mb-4">
                    Items that may need review or follow-up.
                  </p>

                  <div className="divide-y divide-[#EAE4D8]">
                    <div className="py-3 flex items-center justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        <span
                          aria-hidden="true"
                          className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                            kpis.drafts > 0 ? "bg-[#F59E0B]" : "bg-emerald-600"
                          }`}
                        />
                        <div>
                          <div className="text-xs font-bold text-[#1C1917] tabular-nums">
                            {kpis.drafts} {kpis.drafts === 1 ? "recipe" : "recipes"} awaiting publish
                          </div>
                          <div className="text-xs text-[#57534E]">
                            {kpis.drafts > 0
                              ? "Saved as drafts, not yet visible to users"
                              : "All recipes in the catalog are published"}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => selectSection("recipes", kpis.drafts > 0 ? "draft" : "all")}
                        className="text-xs font-bold text-[#B45309] hover:underline bg-transparent border-0 cursor-pointer shrink-0"
                      >
                        Review ›
                      </button>
                    </div>

                    <div className="py-3 flex items-center justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        <span
                          aria-hidden="true"
                          className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                            kpis.missingPhoto > 0 ? "bg-red-600" : "bg-emerald-600"
                          }`}
                        />
                        <div>
                          <div className="text-xs font-bold text-[#1C1917] tabular-nums">
                            {kpis.missingPhoto} {kpis.missingPhoto === 1 ? "recipe" : "recipes"} missing cover photo
                          </div>
                          <div className="text-xs text-[#57534E]">
                            {kpis.missingPhoto > 0
                              ? "Add a Wikimedia or custom URL in Recipe Management"
                              : "100% of catalog dishes have verified photography"}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => selectSection("recipes", "all")}
                        className="text-xs font-bold text-[#B45309] hover:underline bg-transparent border-0 cursor-pointer shrink-0"
                      >
                        Review ›
                      </button>
                    </div>

                    {isSuperAdmin && (
                      <div className="py-3 flex items-center justify-between gap-3">
                        <div className="flex items-start gap-2.5">
                          <span aria-hidden="true" className="w-2 h-2 rounded-full mt-1.5 shrink-0 bg-[#57534E]" />
                          <div>
                            <div className="text-xs font-bold text-[#1C1917] tabular-nums">
                              {kpis.logCount} content changes logged
                            </div>
                            <div className="text-xs text-[#57534E]">
                              Read-only audit records synced to Firebase RTDB
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => selectSection("oversight")}
                          className="text-xs font-bold text-[#B45309] hover:underline bg-transparent border-0 cursor-pointer shrink-0"
                        >
                          Review ›
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Recipes by Region */}
                <div className="bg-white border border-[#EAE4D8] rounded-xl p-5 shadow-sm">
                  <div className="flex items-start justify-between gap-2 mb-4">
                    <div>
                      <h2 className="text-sm font-display font-bold text-[#1C1917]">
                        Recipes by region
                      </h2>
                      <p className="text-xs text-[#57534E] mt-0.5">
                        Share of current catalog by Philippine archipelago group (exact 100%).
                      </p>
                    </div>
                  </div>

                  {regionBreakdown.length === 0 ? (
                    <div className="py-8 text-center text-xs text-[#57534E]">
                      No recipes found in Firebase yet. Seed starter recipes in Recipe Management.
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {regionBreakdown.map((item) => (
                        <div key={item.label}>
                          <div className="flex items-center justify-between text-xs mb-1.5 tabular-nums">
                            <span className="font-bold text-[#1C1917]">
                              {item.label}{" "}
                              <span className="font-normal text-[#57534E]">
                                ({item.count} {item.count === 1 ? "recipe" : "recipes"})
                              </span>
                            </span>
                            <span className="font-bold text-[#1C1917]">{item.pct}%</span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-[#FAF7F2] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#F59E0B] transition-[width] duration-300"
                              style={{ width: `${Math.max(4, item.pct)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Recent Activity (Strictly Super Admin only) */}
              {isSuperAdmin && (
                <div className="bg-white border border-[#EAE4D8] rounded-xl p-5 shadow-sm">
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <div>
                      <h2 className="text-sm font-display font-bold text-[#1C1917]">
                        Recent activity
                      </h2>
                      <p className="text-xs text-[#57534E] mt-0.5">
                        Latest content changes across Recipe Management and Catalog Operations.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => selectSection("oversight")}
                      className="text-xs font-bold text-[#B45309] hover:underline bg-transparent border-0 cursor-pointer"
                    >
                      View all →
                    </button>
                  </div>

                  {recentLogs.length === 0 ? (
                    <div className="py-6 text-center text-xs text-[#57534E]">
                      No content changes logged yet.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-[#EAE4D8] text-xs font-bold text-[#57534E]">
                            <th className="py-2 pr-4">Description</th>
                            <th className="py-2 text-right">Date &amp; Time</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EAE4D8] text-xs">
                          {recentLogs.map((log) => (
                            <tr key={log.id} className="hover:bg-[#FAF7F2]">
                              <td className="py-3 pr-4 text-[#44403C]">
                                <span className="font-bold text-[#1C1917]">{log.entityTitle}</span>
                                {log.summary ? ` — ${log.summary}` : ""}
                              </td>
                              <td className="py-3 text-right text-[#57534E] whitespace-nowrap tabular-nums">
                                {formatShortTimestamp(log.timestamp)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {activeSection === "recipes" && (
            <AdminRecipeManager
              key={recipeStatusPreset._ts}
              user={user}
              profile={profile}
              initialStatusFilter={recipeStatusPreset.status}
            />
          )}

          {activeSection === "oversight" && isSuperAdmin && (
            <SuperAdminOversight role={profile?.role || "super_admin"} />
          )}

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
        title="Sign out of KusinApp"
        message="Are you sure you want to end your administrative session?"
        confirmText="Sign Out"
        cancelText="Cancel"
        variant="danger"
        isLoading={signingOut}
      />
    </div>
  );
}
