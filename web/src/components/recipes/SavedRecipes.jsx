import { useMemo, useState } from "react";
import RecipeCover from "./RecipeCover";
import ConfirmationModal from "../common/ConfirmationModal";
import useModalFocusTrap from "../../hooks/useModalFocusTrap";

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

/**
 * Saved Recipes & Custom Collections.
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

  const newColModalRef = useModalFocusTrap({
    isOpen: newColModalOpen,
    onClose: () => {
      if (!creatingCol) setNewColModalOpen(false);
    },
    closeOnEscape: !creatingCol,
  });

  const recipeLookup = useMemo(
    () => Object.fromEntries(recipes.map((r) => [r.id, r])),
    [recipes]
  );

  const savedEntries = useMemo(() => {
    return Object.entries(savedRecipesMap || {})
      .map(([recipeId, meta]) => {
        const live = recipeLookup[recipeId];
        return live
          ? { ...live, savedMeta: meta }
          : {
              id: recipeId,
              title: meta?.title || "Saved Recipe",
              region: meta?.region || "Tagalog / Southern Luzon",
              mealType: meta?.mealType || "Lunch",
              cookingMethod: meta?.cookingMethod || "Lutong Bahay",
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
        <div className="bg-white border border-[#EAE4D8] rounded-[20px] p-8 sm:p-11 text-center shadow-sm">
          <div className="w-14 h-14 rounded-2xl bg-[#FEF3C7] text-[#B45309] grid place-items-center mx-auto mb-4">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" aria-hidden="true">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
            </svg>
          </div>
          <h1 className="text-2xl font-display font-bold text-[#1C1917] tracking-tight">
            Your Saved Recipes
          </h1>
          <p className="mt-2 text-sm text-[#57534E] max-w-[440px] mx-auto leading-relaxed">
            Sign in to save your favorite Filipino dishes and organize them into custom collections
            synced across Web and Mobile.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onOpenAuth?.("login", "Sign in to view your saved recipes and collections.")}
              className="h-10 px-6 rounded-full btn-amber text-xs font-bold shadow-sm cursor-pointer"
            >
              Log In to Continue
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth?.("register", "Create a free account to build your personal recipe box.")}
              className="h-10 px-6 rounded-full bg-white hover:bg-[#FAF7F2] border border-[#D6CEC0] text-[#1C1917] text-xs font-bold transition-colors cursor-pointer"
            >
              Create Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[1140px] mx-auto px-4 sm:px-8 pt-10 pb-16">
      <div className="mb-6">
        <h1 className="text-2xl sm:text-[34px] font-display font-bold text-[#1C1917] tracking-tight">
          Your Saved Recipes
        </h1>
        <p className="mt-1 text-sm text-[#57534E]">
          Keep the Filipino dishes you love close, ready for the next time you cook.
        </p>
      </div>

      {/* Collection Pills + "+ New Collection" */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-7">
        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Recipe collections">
          <button
            type="button"
            role="tab"
            aria-selected={activeCollection === "all"}
            onClick={() => setActiveCollection("all")}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer tabular-nums ${
              activeCollection === "all"
                ? "bg-[#FDF8EE] border-[#F59E0B] text-[#92400E] font-bold"
                : "bg-white border-[#EAE4D8] text-[#57534E] hover:border-[#D6CEC0]"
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
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveCollection(col.id)}
                  className={`px-4 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer tabular-nums ${
                    active
                      ? "bg-[#FDF8EE] border-[#F59E0B] text-[#92400E] font-bold"
                      : "bg-white border-[#EAE4D8] text-[#57534E] hover:border-[#D6CEC0]"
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
                    className="ml-1 w-7 h-7 rounded-full text-[#57534E] hover:text-red-700 hover:bg-red-50 grid place-items-center text-sm cursor-pointer border-0 bg-transparent"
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
          className="h-9 px-4 rounded-full bg-white hover:bg-[#FDF8EE] border border-[#D6CEC0] hover:border-[#F59E0B] text-xs font-bold text-[#1C1917] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <span aria-hidden="true">+</span>
          <span>New Collection</span>
        </button>
      </div>

      {/* Saved Recipes Grid */}
      {filteredSaved.length === 0 ? (
        <div className="bg-white border border-[#EAE4D8] rounded-[20px] p-12 text-center">
          <h2 className="text-lg font-display font-bold text-[#1C1917]">
            {savedEntries.length === 0
              ? "No saved recipes yet"
              : "No recipes in this collection yet"}
          </h2>
          <p className="text-xs sm:text-sm text-[#57534E] mt-1.5 max-w-[400px] mx-auto">
            Browse the Filipino Recipe Catalog and click &ldquo;Save to my recipes&rdquo; to keep
            your favorite ulam here.
          </p>
          <button
            type="button"
            onClick={onExploreCatalog}
            className="mt-5 h-10 px-5 rounded-full btn-amber text-xs font-bold cursor-pointer"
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
            return (
              <article
                key={r.id}
                className="group relative bg-white border border-[#EAE4D8] hover:border-[#F59E0B]/70 rounded-[20px] overflow-hidden shadow-sm hover-card flex flex-col"
              >
                <RecipeCover
                  recipe={r}
                  className="h-[175px]"
                  roundedClass="rounded-none"
                  scrim="subtle"
                  imgClassName="group-hover:scale-105"
                >
                  <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded-full bg-white/95 text-[11px] font-semibold text-[#1C1917] shadow-sm">
                    {getHeritageLabel(r.region)}
                  </span>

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
                    className="absolute z-20 top-2.5 right-2.5 w-9 h-9 rounded-full bg-white/95 hover:bg-white text-[#DC2626] shadow-sm grid place-items-center cursor-pointer press-scale"
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                    </svg>
                  </button>

                  <div className="absolute bottom-3 left-3 flex items-center gap-1.5">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#1C1917]/80 backdrop-blur-sm text-[11px] font-semibold text-white">
                      {r.cookingMethod?.split(" / ")[0] || "Lutong Bahay"}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#1C1917]/80 backdrop-blur-sm text-[11px] font-semibold text-[#FDE68A] tabular-nums">
                      {r.caloriesPerServing} kcal
                    </span>
                  </div>
                </RecipeCover>

                <div className="p-4 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="text-[15px] font-display font-bold text-[#1C1917] leading-snug line-clamp-1">
                      <button
                        type="button"
                        onClick={() => onOpenRecipe?.(r)}
                        className="text-left bg-transparent border-0 p-0 text-inherit font-inherit cursor-pointer group-hover:text-[#B45309] transition-colors after:content-[''] after:absolute after:inset-0 after:z-10"
                      >
                        {r.title}
                      </button>
                    </h3>
                    <div className="mt-1.5 flex items-center gap-1.5 text-xs text-[#57534E] tabular-nums">
                      <span>{mins} mins</span>
                      <span aria-hidden="true">·</span>
                      <span>{SHORT_DIFFICULTY[r.difficulty] || "Easy"}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-[#B45309]">
                        ₱{perServingCost}/serving
                      </span>
                    </div>
                  </div>

                  <div className="mt-3.5 pt-3 border-t border-[#EAE4D8] flex items-center justify-between gap-2">
                    <span
                      aria-hidden="true"
                      className="text-xs font-bold text-[#1C1917] group-hover:text-[#B45309]"
                    >
                      View recipe →
                    </span>
                    {collections.length > 0 && (
                      <select
                        aria-label={`Collection for ${r.title}`}
                        value={r.savedMeta?.collectionId || "favorites"}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => onAssignCollection?.(r, e.target.value)}
                        className="relative z-20 h-8 px-2.5 rounded-lg bg-[#FAF7F2] border border-[#EAE4D8] text-xs font-semibold text-[#1C1917] outline-none focus:border-[#F59E0B] cursor-pointer"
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

      {/* New Collection Modal with Focus Trap & Accessible Labels */}
      {newColModalOpen && (
        <div
          className="fixed inset-0 z-[9995] flex items-center justify-center p-4 bg-[#1C1917]/50 backdrop-blur-sm animate-fade-in"
          onClick={() => !creatingCol && setNewColModalOpen(false)}
          role="presentation"
        >
          <div
            ref={newColModalRef}
            tabIndex={-1}
            className="w-full max-w-[440px] bg-white border border-[#EAE4D8] rounded-[20px] shadow-modal p-6 motion-modal outline-none"
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-collection-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2 id="new-collection-title" className="text-lg font-display font-bold text-[#1C1917]">
                New Collection
              </h2>
              <button
                type="button"
                aria-label="Close new collection dialog"
                onClick={() => setNewColModalOpen(false)}
                className="w-9 h-9 rounded-full bg-[#FAF7F2] border border-[#EAE4D8] hover:bg-[#F5EFE3] text-[#57534E] grid place-items-center cursor-pointer"
              >
                ×
              </button>
            </div>

            {colError && (
              <div
                role="alert"
                className="mb-3 px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700"
              >
                {colError}
              </div>
            )}

            <form onSubmit={handleCreateCollectionSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="new-collection-name"
                  className="block text-xs font-bold text-[#1C1917] mb-1.5"
                >
                  Collection name
                </label>
                <input
                  id="new-collection-name"
                  type="text"
                  value={colName}
                  onChange={(e) => setColName(e.target.value)}
                  placeholder="e.g., Tipid Weekdays, Sunday Handaan"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#FAF7F2] focus:bg-white border border-[#EAE4D8] focus:border-[#F59E0B] text-sm text-[#1C1917] outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="new-collection-desc"
                  className="block text-xs font-bold text-[#1C1917] mb-1.5"
                >
                  Description <span className="text-[#57534E] font-normal">(optional)</span>
                </label>
                <input
                  id="new-collection-desc"
                  type="text"
                  value={colDesc}
                  onChange={(e) => setColDesc(e.target.value)}
                  placeholder="Short note about this recipe collection"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#FAF7F2] focus:bg-white border border-[#EAE4D8] focus:border-[#F59E0B] text-sm text-[#1C1917] outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={creatingCol}
                  onClick={() => setNewColModalOpen(false)}
                  className="h-10 px-5 rounded-full bg-white hover:bg-[#FAF7F2] border border-[#D6CEC0] text-xs font-bold text-[#1C1917] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingCol}
                  className="h-10 px-5 rounded-full btn-amber text-xs font-bold shadow-sm disabled:opacity-55 cursor-pointer"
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
