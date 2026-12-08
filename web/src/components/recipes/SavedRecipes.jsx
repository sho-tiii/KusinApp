import { useMemo, useState } from "react";
import RecipeCover from "./RecipeCover";
import ConfirmationModal from "../common/ConfirmationModal";

const SHORT_DIFFICULTY = {
  beginner: "Easy",
  intermediate: "Medium",
  advanced: "Hard",
};

function getHeritageLabel(region = "") {
  const r = region.toLowerCase();
  if (r.includes("ilocano")) return "Ilocos Heritage";
  if (r.includes("bicol")) return "Bicol Region";
  if (r.includes("visayan")) return "Visayan Specialty";
  if (r.includes("kapampangan")) return "Pampanga Heritage";
  if (r.includes("mindanao")) return "Mindanao Heritage";
  if (r.includes("central luzon")) return "Central Luzon";
  return "Luzon Heritage";
}

function getDeterministicRating(id = "") {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) % 97;
  const score = (4.6 + (hash % 4) * 0.1).toFixed(1);
  const count = 420 + (hash % 14) * 80;
  return { score, countLabel: count >= 1000 ? `${(count / 1000).toFixed(1)}k` : `${count}` };
}

/**
 * 1:1 Figma-faithful Saved Recipes & Custom Collections (SAVED RECIPES with new collection).
 * Fixes Figma "New Cllection" typo -> "New Collection" and enforces [Cancel] [Create] button order.
 */
export default function SavedRecipes({
  currentUser,
  recipes = [],
  savedRecipesMap = {},
  collections = [],
  onOpenAuth,
  onExploreCatalog,
  onOpenRecipe,
  onToggleSave,
  onAssignCollection,
  onCreateCollection,
  onDeleteCollection,
}) {
  const [activeCollection, setActiveCollection] = useState("all");
  const [newColModalOpen, setNewColModalOpen] = useState(false);
  const [colName, setColName] = useState("");
  const [colDesc, setColDesc] = useState("");
  const [colError, setColError] = useState("");
  const [creatingCol, setCreatingCol] = useState(false);
  const [confirmState, setConfirmState] = useState({
    isOpen: false,
    title: "",
    message: "",
    confirmText: "Remove",
    onConfirm: null,
  });

  const recipeLookup = useMemo(
    () => Object.fromEntries(recipes.map((r) => [r.id, r])),
    [recipes]
  );

  const savedEntries = useMemo(() => {
    return Object.entries(savedRecipesMap || {})
      .map(([recipeId, meta]) => {
        const live = recipeLookup[recipeId];
        const merged = live
          ? { ...live, savedMeta: meta }
          : {
              id: recipeId,
              title: meta?.title || "Saved Recipe",
              region: meta?.region || "Tagalog / Southern Luzon",
              mealType: meta?.mealType || "Lunch",
              caloriesPerServing: meta?.caloriesPerServing || 0,
              estimatedCostPhp: meta?.estimatedCostPhp || 0,
              prepTimeMins: 15,
              cookTimeMins: 20,
              servings: 2,
              difficulty: "beginner",
              imageUrl: meta?.imageUrl || "",
              ingredients: [],
              instructions: [],
              savedMeta: meta,
            };
        return merged;
      })
      .sort((a, b) => (b.savedMeta?.savedAt || 0) - (a.savedMeta?.savedAt || 0));
  }, [savedRecipesMap, recipeLookup]);

  const filteredSaved = useMemo(() => {
    if (activeCollection === "all") return savedEntries;
    return savedEntries.filter(
      (item) => (item.savedMeta?.collectionId || "favorites") === activeCollection
    );
  }, [savedEntries, activeCollection]);

  const handleCreateCollectionSubmit = async (e) => {
    e.preventDefault();
    setColError("");
    if (!colName.trim() || colName.trim().length < 2) {
      setColError("Collection name must be at least 2 characters.");
      return;
    }
    setCreatingCol(true);
    try {
      const created = await onCreateCollection?.(colName.trim(), colDesc.trim());
      setColName("");
      setColDesc("");
      setNewColModalOpen(false);
      if (created?.id) setActiveCollection(created.id);
    } catch (err) {
      setColError(err.message || "Could not create collection.");
    } finally {
      setCreatingCol(false);
    }
  };

  if (!currentUser) {
    return (
      <div className="w-full max-w-[660px] mx-auto px-4 py-16">
        <div className="bg-white border border-[#EFECE6] rounded-[24px] p-8 sm:p-11 text-center shadow-[0_6px_28px_rgba(17,24,39,0.04)]">
          <div className="w-14 h-14 rounded-2xl bg-[#FEF3C7] text-[#D97706] grid place-items-center mx-auto mb-4">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
            </svg>
          </div>
          <h1 className="text-2xl font-extrabold text-[#111827] tracking-tight">
            Your Saved Recipes
          </h1>
          <p className="mt-2 text-sm text-[#6B7280] max-w-[440px] mx-auto leading-relaxed">
            Sign in to save your favorite Filipino dishes and organize them into custom collections
            synced across Web and Mobile.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onOpenAuth?.("login", "Sign in to view your saved recipes and collections.")}
              className="h-10 px-6 rounded-full bg-[#F59E0B] hover:bg-[#D97706] text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
            >
              Log In to Continue
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth?.("register", "Create a free account to build your personal recipe box.")}
              className="h-10 px-6 rounded-full bg-white hover:bg-[#FAF8F4] border border-[#E5E7EB] text-[#111827] text-xs font-bold transition-colors cursor-pointer"
            >
              Create Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[1140px] mx-auto px-4 sm:px-6 pt-10 pb-16">
      {/* Header (1:1 Figma) */}
      <div className="mb-6">
        <h1 className="text-2xl sm:text-[32px] font-extrabold text-[#111827] tracking-tight">
          Your Saved Recipes
        </h1>
        <p className="mt-1 text-xs sm:text-[13.5px] text-[#6B7280]">
          Keep the Filipino dishes you love close, ready for the next time you cook.
        </p>
      </div>

      {/* Collection Pills + Right "+ New collection" Button (1:1 Figma) */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-7">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveCollection("all")}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
              activeCollection === "all"
                ? "bg-[#FFFBF2] border-[#F59E0B] text-[#B45309]"
                : "bg-white border-[#E5E7EB] text-[#6B7280] hover:border-[#D1D5DB]"
            }`}
          >
            All saved ({savedEntries.length})
          </button>

          {collections.map((col) => {
            const count = savedEntries.filter(
              (s) => (s.savedMeta?.collectionId || "favorites") === col.id
            ).length;
            const active = activeCollection === col.id;
            return (
              <div key={col.id} className="inline-flex items-center">
                <button
                  type="button"
                  onClick={() => setActiveCollection(col.id)}
                  className={`px-4 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                    active
                      ? "bg-[#FFFBF2] border-[#F59E0B] text-[#B45309]"
                      : "bg-white border-[#E5E7EB] text-[#6B7280] hover:border-[#D1D5DB]"
                  }`}
                >
                  {col.name} ({count})
                </button>
                {active && (
                  <button
                    type="button"
                    aria-label={`Delete ${col.name} collection`}
                    onClick={() =>
                      setConfirmState({
                        isOpen: true,
                        title: `Delete "${col.name}"?`,
                        message:
                          "Saved recipes in this collection will stay safely in All saved.",
                        confirmText: "Delete Collection",
                        onConfirm: async () => {
                          await onDeleteCollection?.(col.id);
                          setActiveCollection("all");
                          setConfirmState((p) => ({ ...p, isOpen: false }));
                        },
                      })
                    }
                    className="ml-1 w-6 h-6 rounded-full text-[#9CA3AF] hover:text-[#DC2626] hover:bg-red-50 grid place-items-center text-xs cursor-pointer border-0 bg-transparent"
                  >
                    ×
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => {
            setColError("");
            setNewColModalOpen(true);
          }}
          className="h-9 px-4 rounded-full bg-white hover:bg-[#FFFBF2] border border-[#E5E7EB] hover:border-[#F59E0B] text-xs font-bold text-[#1F2937] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <span>+</span> New Collection
        </button>
      </div>

      {/* Saved Recipes 3-Column Grid (1:1 Figma) */}
      {filteredSaved.length === 0 ? (
        <div className="bg-white border border-[#EFECE6] rounded-2xl p-12 text-center">
          <h2 className="text-base font-extrabold text-[#111827]">
            {savedEntries.length === 0
              ? "No saved recipes yet"
              : "No recipes in this collection yet"}
          </h2>
          <p className="text-xs text-[#6B7280] mt-1.5 max-w-[400px] mx-auto">
            Browse the Filipino Recipe Catalog and click &ldquo;Save to my recipes&rdquo; to keep
            your favorite ulam here.
          </p>
          <button
            type="button"
            onClick={onExploreCatalog}
            className="mt-5 h-9 px-5 rounded-full bg-[#F59E0B] hover:bg-[#D97706] text-white text-xs font-bold cursor-pointer"
          >
            Browse All Recipes →
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredSaved.map((r) => {
            const mins = (Number(r.prepTimeMins) || 0) + (Number(r.cookTimeMins) || 0);
            const perServingCost = Math.max(
              15,
              Math.round((Number(r.estimatedCostPhp) || 0) / Math.max(1, Number(r.servings) || 2))
            );
            const rating = getDeterministicRating(r.id || r.title);
            return (
              <article
                key={r.id}
                onClick={() => onOpenRecipe?.(r)}
                className="group bg-white border border-[#EFECE6] hover:border-[#F59E0B]/60 rounded-2xl overflow-hidden shadow-[0_2px_12px_rgba(17,24,39,0.03)] hover:shadow-md transition-all cursor-pointer flex flex-col"
              >
                <RecipeCover
                  recipe={r}
                  className="h-[175px]"
                  roundedClass="rounded-none"
                  scrim="subtle"
                  imgClassName="group-hover:scale-105"
                >
                  <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded-full bg-white/95 text-[10.5px] font-semibold text-[#1F2937] shadow-sm">
                    {getHeritageLabel(r.region)}
                  </span>

                  {/* Top-Right Circular White Button with Filled Amber Heart (1:1 Figma) */}
                  <button
                    type="button"
                    aria-label={`Remove ${r.title} from saved`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setConfirmState({
                        isOpen: true,
                        title: `Remove "${r.title}"?`,
                        message: "Remove this dish from your Saved Recipes?",
                        confirmText: "Remove",
                        onConfirm: async () => {
                          await onToggleSave?.(r);
                          setConfirmState((p) => ({ ...p, isOpen: false }));
                        },
                      });
                    }}
                    className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/95 hover:bg-white text-[#F59E0B] shadow-sm grid place-items-center cursor-pointer transition-transform hover:scale-105"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="2">
                      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                    </svg>
                  </button>

                  <div className="absolute bottom-3 left-3 flex items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded-full bg-black/65 backdrop-blur-sm text-[10.5px] font-semibold text-white inline-flex items-center gap-1">
                      <span className="text-[#F59E0B]">★</span> {rating.score}
                      <span className="text-white/75 font-normal">({rating.countLabel})</span>
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-black/65 backdrop-blur-sm text-[10.5px] font-semibold text-[#FCD34D]">
                      {r.caloriesPerServing} kcal
                    </span>
                  </div>
                </RecipeCover>

                <div className="p-4 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="text-[14.5px] font-bold text-[#111827] leading-snug line-clamp-1 group-hover:text-[#D97706] transition-colors">
                      {r.title}
                    </h3>
                    <div className="mt-1.5 flex items-center gap-1.5 text-[11.5px] text-[#6B7280]">
                      <span>{mins} mins</span>
                      <span>•</span>
                      <span>{SHORT_DIFFICULTY[r.difficulty] || "Easy"}</span>
                      <span>•</span>
                      <span className="font-semibold text-[#B45309]">
                        ₱{perServingCost}/serving
                      </span>
                    </div>
                  </div>

                  <div className="mt-3.5 pt-3 border-t border-[#F3F0EA] flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#111827] group-hover:text-[#D97706]">
                      View recipe →
                    </span>
                    {collections.length > 0 && (
                      <select
                        aria-label={`Collection for ${r.title}`}
                        value={r.savedMeta?.collectionId || "favorites"}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => onAssignCollection?.(r, e.target.value)}
                        className="h-7 px-2 rounded-lg bg-[#FAF8F4] border border-[#E5E7EB] text-[10.5px] font-semibold text-[#4B5563] outline-none focus:border-[#F59E0B] cursor-pointer"
                      >
                        <option value="favorites">All saved</option>
                        {collections.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* New Collection Modal (Fixes Figma "New Cllection" typo + uses [Cancel] [Create] order) */}
      {newColModalOpen && (
        <div
          className="fixed inset-0 z-[9995] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm"
          onClick={() => !creatingCol && setNewColModalOpen(false)}
          role="presentation"
        >
          <div
            className="w-full max-w-[440px] bg-white border border-[#EFECE6] rounded-2xl shadow-2xl p-6"
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2 className="text-lg font-extrabold text-[#111827]">New Collection</h2>
              <button
                type="button"
                onClick={() => setNewColModalOpen(false)}
                className="w-8 h-8 rounded-full bg-[#F3F4F6] hover:bg-[#E5E7EB] text-[#4B5563] grid place-items-center cursor-pointer border-0"
              >
                ×
              </button>
            </div>

            {colError && (
              <div className="mb-3 px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
                {colError}
              </div>
            )}

            <form onSubmit={handleCreateCollectionSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#374151] mb-1.5">
                  Collection Name
                </label>
                <input
                  type="text"
                  value={colName}
                  onChange={(e) => setColName(e.target.value)}
                  placeholder="e.g., Cravings, Tipid Weekdays, Sunday Handaan"
                  className="w-full h-10 px-3.5 rounded-xl bg-[#FAF8F4] focus:bg-white border border-[#E5E7EB] focus:border-[#F59E0B] text-sm outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#374151] mb-1.5">
                  Description <span className="text-[#9CA3AF] font-normal">(optional)</span>
                </label>
                <input
                  type="text"
                  value={colDesc}
                  onChange={(e) => setColDesc(e.target.value)}
                  placeholder="Short note about this recipe collection"
                  className="w-full h-10 px-3.5 rounded-xl bg-[#FAF8F4] focus:bg-white border border-[#E5E7EB] focus:border-[#F59E0B] text-sm outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={creatingCol}
                  onClick={() => setNewColModalOpen(false)}
                  className="h-10 px-5 rounded-full bg-white hover:bg-[#FAF8F4] border border-[#E5E7EB] text-xs font-bold text-[#374151] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingCol}
                  className="h-10 px-5 rounded-full bg-[#F59E0B] hover:bg-[#D97706] text-white text-xs font-bold shadow-sm disabled:opacity-55 cursor-pointer"
                >
                  {creatingCol ? "Creating..." : "Create Collection"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmationModal
        isOpen={confirmState.isOpen}
        onClose={() => setConfirmState((p) => ({ ...p, isOpen: false }))}
        onConfirm={confirmState.onConfirm}
        title={confirmState.title}
        message={confirmState.message}
        confirmText={confirmState.confirmText}
        cancelText="Cancel"
        variant="danger"
      />
    </div>
  );
}
