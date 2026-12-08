import { useEffect, useMemo, useState } from "react";
import { subscribeContentChangeLogs } from "../../services/recipeService";

const PAGE_SIZE = 10;

function formatLogTime(ts) {
  if (!ts) return "Just now";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "Just now";
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function escapeCsvCell(value) {
  const str = String(value ?? "");
  if (/[",\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
}

/**
 * Super Admin Activity Logs / Content Oversight (US-26).
 */
export default function SuperAdminOversight({ role = "super_admin" }) {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [timeRange, setTimeRange] = useState("all");
  const [referenceTimeMs, setReferenceTimeMs] = useState(() => Date.now());
  const [sortOrder, setSortOrder] = useState("newest");
  const [page, setPage] = useState(1);
  const [expandedLogs, setExpandedLogs] = useState({});

  useEffect(() => {
    const unsub = subscribeContentChangeLogs(
      role,
      (list) => {
        setLogs(list);
        setLoading(false);
        setError("");
      },
      (err) => {
        setError(err?.message || "Failed to load activity logs.");
        setLoading(false);
      }
    );
    return () => unsub();
  }, [role]);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    const cutoff =
      timeRange === "7d"
        ? referenceTimeMs - 7 * 86400 * 1000
        : timeRange === "30d"
        ? referenceTimeMs - 30 * 86400 * 1000
        : 0;

    const list = logs.filter((log) => {
      if (cutoff && Number(log.timestamp || 0) < cutoff) return false;
      if (!q) return true;
      const hay = `${log.entityTitle} ${log.summary} ${log.adminName} ${log.adminEmail} ${log.action}`
        .toLowerCase();
      return hay.includes(q);
    });

    list.sort((a, b) =>
      sortOrder === "oldest"
        ? (a.timestamp || 0) - (b.timestamp || 0)
        : (b.timestamp || 0) - (a.timestamp || 0)
    );
    return list;
  }, [logs, search, timeRange, referenceTimeMs, sortOrder]);

  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedLogs = filteredLogs.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleExportCsv = () => {
    const headers = [
      "Date & Time",
      "Action",
      "Recipe / Entity",
      "Description",
      "Performed By",
      "Email",
    ];
    const rows = filteredLogs.map((l) => [
      formatLogTime(l.timestamp),
      l.action || "",
      l.entityTitle || "",
      l.summary || "",
      l.adminName || "",
      l.adminEmail || "",
    ]);
    const csv = [headers, ...rows].map((row) => row.map(escapeCsvCell).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `kusinapp-activity-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold text-[#1C1917] tracking-tight">
            Activity Logs
          </h1>
          <p className="text-xs sm:text-sm text-[#57534E] mt-0.5 max-w-[560px]">
            Read-only record of content changes made in Recipe Management and Catalog Operations.
          </p>
        </div>
        <button
          type="button"
          disabled={filteredLogs.length === 0}
          onClick={handleExportCsv}
          className="self-start sm:self-auto h-10 px-4 rounded-full btn-amber text-xs font-bold shadow-sm disabled:opacity-45 cursor-pointer"
        >
          Export Oversight CSV
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700"
        >
          {error}
        </div>
      )}

      <div className="bg-white border border-[#EAE4D8] rounded-xl overflow-hidden shadow-sm">
        <div className="p-4 border-b border-[#EAE4D8] flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[220px]">
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#57534E"
              strokeWidth="2.1"
              aria-hidden="true"
              className="absolute left-3 top-1/2 -translate-y-1/2"
            >
              <circle cx="11" cy="11" r="7" />
              <line x1="20" y1="20" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="search"
              aria-label="Search activity logs"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search activity logs, descriptions, or performed by..."
              className="w-full h-10 pl-9 pr-3 rounded-lg bg-[#FAF7F2] focus:bg-white border border-[#EAE4D8] focus:border-[#F59E0B] text-xs text-[#1C1917] placeholder:text-[#57534E] outline-none"
            />
          </div>

          <select
            aria-label="Filter by time range"
            value={timeRange}
            onChange={(e) => {
              setTimeRange(e.target.value);
              setReferenceTimeMs(Date.now());
              setPage(1);
            }}
            className="h-10 px-3 rounded-lg bg-white border border-[#D6CEC0] text-xs font-medium text-[#1C1917] outline-none focus:border-[#F59E0B] cursor-pointer"
          >
            <option value="all">Time Range: All time</option>
            <option value="7d">Time Range: Last 7 days</option>
            <option value="30d">Time Range: Last 30 days</option>
          </select>

          <select
            aria-label="Sort activity logs"
            value={sortOrder}
            onChange={(e) => {
              setSortOrder(e.target.value);
              setPage(1);
            }}
            className="h-10 px-3 rounded-lg bg-white border border-[#D6CEC0] text-xs font-medium text-[#1C1917] outline-none focus:border-[#F59E0B] cursor-pointer"
          >
            <option value="newest">Sort by: Newest first</option>
            <option value="oldest">Sort by: Oldest first</option>
          </select>

          <button
            type="button"
            onClick={() => {
              setSearch("");
              setTimeRange("all");
              setSortOrder("newest");
              setPage(1);
            }}
            className="h-10 px-2.5 text-xs font-semibold text-[#57534E] hover:text-[#1C1917] bg-transparent border-0 cursor-pointer"
          >
            Reset
          </button>
        </div>

        {loading ? (
          <div className="p-10 text-center text-xs text-[#57534E]">Loading activity logs...</div>
        ) : pagedLogs.length === 0 ? (
          <div className="p-12 text-center text-xs text-[#57534E]">
            No activity log entries matched your filters.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#EAE4D8] bg-[#FAF7F2] text-xs font-bold text-[#57534E]">
                    <th className="py-3 px-4 w-[190px]">Date &amp; Time</th>
                    <th className="py-3 px-4">Description</th>
                    <th className="py-3 px-4 w-[180px] text-right">Performed by</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE4D8] text-xs">
                  {pagedLogs.map((log) => {
                    const changes = Array.isArray(log.changes) ? log.changes : [];
                    const isExpanded = Boolean(expandedLogs[log.id]);
                    const visibleChanges = isExpanded ? changes : changes.slice(0, 4);
                    const hiddenCount = changes.length - 4;

                    return (
                      <tr key={log.id} className="hover:bg-[#FAF7F2]/60">
                        <td className="py-3.5 px-4 text-[#57534E] whitespace-nowrap align-top tabular-nums">
                          {formatLogTime(log.timestamp)}
                        </td>
                        <td className="py-3.5 px-4 text-[#44403C] align-top">
                          <div>
                            <span className="font-bold text-[#1C1917]">{log.entityTitle}</span>
                            {log.summary ? ` — ${log.summary}` : ""}
                          </div>
                          {changes.length > 0 && (
                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                              {visibleChanges.map((ch, idx) => (
                                <span
                                  key={idx}
                                  className="px-2 py-0.5 rounded bg-[#FAF7F2] border border-[#EAE4D8] text-xs text-[#57534E]"
                                >
                                  {ch.field}: {ch.before} →{" "}
                                  <strong className="text-emerald-800">{ch.after}</strong>
                                </span>
                              ))}
                              {hiddenCount > 0 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedLogs((prev) => ({
                                      ...prev,
                                      [log.id]: !prev[log.id],
                                    }))
                                  }
                                  className="px-2 py-0.5 rounded text-xs font-bold text-[#B45309] hover:underline bg-transparent border-0 cursor-pointer"
                                >
                                  {isExpanded ? "Show less" : `+${hiddenCount} more`}
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right font-semibold text-[#1C1917] whitespace-nowrap align-top">
                          {log.adminName || "Administrator"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="px-4 py-3 border-t border-[#EAE4D8] flex items-center justify-between text-xs text-[#57534E] tabular-nums">
                <span>
                  Showing {(safePage - 1) * PAGE_SIZE + 1}–
                  {Math.min(safePage * PAGE_SIZE, filteredLogs.length)} of {filteredLogs.length}{" "}
                  logs
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="h-9 px-3 rounded-lg border border-[#D6CEC0] bg-white text-[#1C1917] font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="h-9 px-3 rounded-lg border border-[#D6CEC0] bg-white text-[#1C1917] font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
