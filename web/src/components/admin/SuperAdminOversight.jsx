import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { subscribeContentChangeLogs } from "../../services/recipeService";

const ACTION_BADGES = {
  created: "bg-indigo-100 text-indigo-800",
  updated: "bg-amber-100 text-amber-800",
  published: "bg-emerald-100 text-emerald-800",
  unpublished: "bg-slate-200 text-slate-700",
  deleted: "bg-red-100 text-red-700",
  seeded: "bg-sky-100 text-sky-800",
  price_updated: "bg-amber-100 text-amber-900",
};

function formatTimestamp(ts) {
  if (!ts) return "Just now";
  try {
    return new Date(ts).toLocaleString("en-PH", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
}

/**
 * US-26: System Content Oversight (Strictly Super Admin Only)
 * Displays records of recipe and ingredient-price changes made by administrators,
 * identifying the responsible administrator and change details.
 */
export default function SuperAdminOversight({ profile }) {
  const isSuperAdmin = profile?.role === "super_admin";
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(isSuperAdmin);
  const [errorMsg, setErrorMsg] = useState("");

  const [search, setSearch] = useState("");
  const [entityFilter, setEntityFilter] = useState("all");
  const [actionFilter, setActionFilter] = useState("all");
  const [selectedLog, setSelectedLog] = useState(null);

  useEffect(() => {
    if (!isSuperAdmin) return undefined;
    const unsub = subscribeContentChangeLogs(
      profile?.role,
      (list) => {
        setLogs(list);
        setLoading(false);
        setErrorMsg("");
      },
      (err) => {
        setErrorMsg(err?.message || "Could not fetch content oversight records.");
        setLoading(false);
      }
    );
    return () => unsub();
  }, [isSuperAdmin, profile?.role]);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((log) => {
      if (entityFilter !== "all" && log.entityType !== entityFilter) return false;
      if (actionFilter !== "all" && log.action !== actionFilter) return false;
      if (q) {
        const hay = `${log.entityTitle} ${log.adminName} ${log.adminEmail} ${log.summary}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [logs, search, entityFilter, actionFilter]);

  const stats = useMemo(() => {
    const recipeCount = logs.filter((l) => l.entityType === "recipe").length;
    const priceCount = logs.filter((l) => l.entityType === "ingredient_price").length;
    const uniqueAdmins = new Set(logs.map((l) => l.adminUid).filter(Boolean)).size;
    return { total: logs.length, recipeCount, priceCount, uniqueAdmins };
  }, [logs]);

  // Strict Role Restriction Guard (US-26 AC4)
  if (!isSuperAdmin) {
    return (
      <div className="bg-white border border-red-200 rounded-3xl p-8 text-center shadow-sm">
        <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 grid place-items-center mx-auto mb-3 font-extrabold text-xl">
          !
        </div>
        <h2 className="text-lg font-extrabold text-slate-900">
          Super Admin Access Required
        </h2>
        <p className="text-sm text-slate-600 mt-1 max-w-md mx-auto">
          System Content Oversight is restricted to authorized Super Admin accounts only. Standard administrators cannot view or alter platform-wide oversight logs.
        </p>
      </div>
    );
  }

  const handleExportCsv = () => {
    if (filteredLogs.length === 0) return;
    const escapeCell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const headers = [
      "Timestamp",
      "Entity Type",
      "Action",
      "Title",
      "Responsible Admin",
      "Admin Email",
      "Role",
      "Summary",
    ];
    const rows = filteredLogs.map((l) => [
      formatTimestamp(l.timestamp),
      l.entityType === "ingredient_price" ? "Ingredient Price" : "Recipe",
      l.action,
      l.entityTitle,
      l.adminName,
      l.adminEmail,
      l.adminRole,
      l.summary,
    ]);
    const csv = [headers, ...rows].map((r) => r.map(escapeCell).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `kusinapp-content-oversight-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-extrabold tracking-widest uppercase text-amber-700">
            US-26 · Super Admin Governance
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight mt-0.5">
            System Content Oversight
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Review every administrative recipe and ingredient-price change, responsible administrator, and field-level modification details.
          </p>
        </div>

        <button
          type="button"
          disabled={filteredLogs.length === 0}
          onClick={handleExportCsv}
          className="self-start sm:self-auto h-10 px-4 rounded-full bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold shadow-sm disabled:opacity-45 cursor-pointer shrink-0 transition-all"
        >
          Export Oversight CSV
        </button>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          ["Total Recorded Changes", stats.total, "text-slate-900"],
          ["Recipe Changes", stats.recipeCount, "text-amber-700"],
          ["Ingredient Price Changes", stats.priceCount, "text-emerald-700"],
          ["Administrators Active", stats.uniqueAdmins, "text-indigo-700"],
        ].map(([label, val, color]) => (
          <div key={label} className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              {label}
            </div>
            <div className={`text-2xl font-extrabold mt-1 ${color}`}>{val}</div>
          </div>
        ))}
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="px-4 py-3 rounded-2xl border border-red-200 bg-red-50 text-red-700 text-xs font-bold"
        >
          {errorMsg}
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-3xl p-4 sm:p-5 shadow-sm grid grid-cols-1 md:grid-cols-12 gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by recipe/item title, admin name, or summary..."
          className="md:col-span-6 h-11 px-4 bg-slate-50 focus:bg-white border border-slate-200 rounded-xl text-sm text-slate-900 outline-none focus:border-amber-500"
        />
        <select
          aria-label="Filter by content type"
          value={entityFilter}
          onChange={(e) => setEntityFilter(e.target.value)}
          className="md:col-span-3 h-11 px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 cursor-pointer"
        >
          <option value="all">All Content Types</option>
          <option value="recipe">Recipe Changes</option>
          <option value="ingredient_price">Ingredient Price Changes</option>
        </select>
        <select
          aria-label="Filter by action"
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          className="md:col-span-3 h-11 px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 cursor-pointer"
        >
          <option value="all">All Actions</option>
          <option value="created">Created</option>
          <option value="updated">Updated</option>
          <option value="published">Published</option>
          <option value="unpublished">Unpublished</option>
          <option value="deleted">Deleted</option>
          <option value="seeded">Seeded</option>
          <option value="price_updated">Price Updated</option>
        </select>
      </div>

      {/* Oversight Feed */}
      <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm font-semibold text-slate-500">
            Loading content oversight logs…
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="p-10 text-center">
            <h2 className="text-lg font-extrabold text-slate-900">No content changes recorded yet</h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-md mx-auto">
              Whenever an administrator adds, edits, publishes, or deletes a recipe (or updates ingredient prices), the full audit record will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredLogs.map((log) => (
              <div
                key={log.id}
                className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-[#FAF8F4]/70 transition-colors"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider ${
                        ACTION_BADGES[log.action] || "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {log.action}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 text-[11px] font-bold text-slate-600">
                      {log.entityType === "ingredient_price" ? "Ingredient Price" : "Recipe"}
                    </span>
                    <span className="text-xs text-slate-400">
                      {formatTimestamp(log.timestamp)}
                    </span>
                  </div>

                  <h3 className="text-base font-extrabold text-slate-900 truncate">
                    {log.entityTitle}
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5">{log.summary}</p>
                  <div className="mt-2 text-xs text-slate-500">
                    Responsible Admin:{" "}
                    <strong className="text-slate-900">{log.adminName}</strong>
                    {log.adminEmail ? ` (${log.adminEmail})` : ""} ·{" "}
                    <span className="uppercase font-bold text-amber-700">
                      {log.adminRole === "super_admin" ? "Super Admin" : "Admin"}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedLog(log)}
                  className="self-start lg:self-center h-9 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shrink-0 cursor-pointer"
                >
                  Inspect Details
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Change Details Inspector Modal */}
      {selectedLog &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-sm animate-fade-in"
            onClick={() => setSelectedLog(null)}
            role="presentation"
          >
            <div
              className="w-full max-w-[580px] max-h-[88vh] overflow-y-auto bg-white border border-slate-200 rounded-3xl shadow-2xl p-6 sm:p-7 animate-scale-in"
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3 mb-4">
                <div>
                  <span
                    className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider mb-1.5 ${
                      ACTION_BADGES[selectedLog.action] || "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {selectedLog.action}
                  </span>
                  <h2 className="text-xl font-extrabold text-slate-900">
                    {selectedLog.entityTitle}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedLog(null)}
                  className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 grid place-items-center cursor-pointer"
                >
                  ×
                </button>
              </div>

              <div className="p-4 rounded-2xl bg-[#FAF8F4] border border-slate-200/80 text-xs space-y-1.5 mb-5">
                <div>
                  <span className="text-slate-500">Responsible Administrator:</span>{" "}
                  <strong className="text-slate-900">{selectedLog.adminName}</strong> (
                  {selectedLog.adminEmail || "N/A"})
                </div>
                <div>
                  <span className="text-slate-500">Role:</span>{" "}
                  <strong className="text-amber-800 uppercase">
                    {selectedLog.adminRole === "super_admin" ? "Super Admin" : "Admin"}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">Timestamp:</span>{" "}
                  <strong className="text-slate-900">{formatTimestamp(selectedLog.timestamp)}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Summary:</span>{" "}
                  <span className="text-slate-800">{selectedLog.summary}</span>
                </div>
              </div>

              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2">
                Recorded Field Changes
              </h3>
              {selectedLog.changes && selectedLog.changes.length > 0 ? (
                <div className="border border-slate-200 rounded-2xl overflow-hidden divide-y divide-slate-100 text-xs">
                  {selectedLog.changes.map((ch, idx) => (
                    <div key={idx} className="p-3 grid grid-cols-3 gap-2 items-center bg-white">
                      <span className="font-bold text-slate-800">{ch.field}</span>
                      <span className="text-slate-400 line-through truncate" title={ch.before}>
                        {ch.before || "—"}
                      </span>
                      <span className="font-bold text-emerald-700 truncate" title={ch.after}>
                        → {ch.after || "—"}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-500">
                  No field-level diff recorded for this entry.
                </div>
              )}

              <div className="mt-5 flex justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedLog(null)}
                  className="h-10 px-5 rounded-full bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
