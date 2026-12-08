import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import ConfirmationModal from "../common/ConfirmationModal";
import RecipeCover from "./RecipeCover";
import RecipeDetailModal from "./RecipeDetailModal";

/**
 * Saved Recipes & Custom Collections Workspace (Web).
 * Syncs with Firebase RTDB `users/{uid}/savedRecipes` and `users/{uid}/collections`.
 * Includes guest sign-in prompt, custom collection creation, and standard [Cancel] [Remove] modals.
 */
export default function SavedRecipes({
  currentUser,
  recipes = [],
  savedRecipesMap = {},
  collections = [],
  onOpenAuth,
  onExploreCatalog,
  onToggleSave,
  onAssignCollection,
  onCreateCollection,
  onDeleteCollection,
}) {
  const [activeCollectionId, setActiveCollectionId] = useState("all");
  const [selectedRecipe, setSelectedRecipe] = useState(null);

  // Create Collection Modal
  const [newColModalOpen, setNewColModalOpen] = useState(false);
  const [colName, setColName] = useState("");
  const [colDesc, setColDesc] = useState("");
  const [colError, setColError] = useState("");
  const [creatingCol, setCreatingCol] = useState(false);

  // Remove Confirmation Modal
  const [confirmState, setConfirmState] = useState({
    isOpen: false,
    title: "",
    message: "",
    confirmText: "Remove",
    onConfirm: () => {},
  });
  const [busy, setBusy] = useState(false);

  const recipeById = useMemo(
    () => Object.fromEntries(recipes.map((r) => [r.id, r])),
    [recipes]
  );

  const savedEntries = useMemo(() => {
    return Object.entries(savedRecipesMap || {})
      .map(([recipeId, meta]) => {
        const full = recipeById[recipeId];
        if (!full) return null;
        return {
          ...full,
          _savedCollectionId: meta?.collectionId || "favorites",
          _savedAt: meta?.savedAt || 0,
        };
      })
      .filter(Boolean)
      .sort((a, b) => (b._savedAt || 0) - (a._savedAt || 0));
  }, [savedRecipesMap, recipeById]);

  const filteredSaved = useMemo(() => {
    if (activeCollectionId === "all") return savedEntries;
    return savedEntries.filter((r) => r._savedCollectionId === activeCollectionId);
  }, [savedEntries, activeCollectionId]);

  const handleCreateCollectionSubmit = async (e) => {
    e.preventDefault();
    setColError("");
    if (colName.trim().length < 2) {
      setColError("Collection name must be at least 2 characters.");
      return;
    }
    setCreatingCol(true);
    try {
      const created = await onCreateCollection?.(colName.trim(), colDesc.trim());
      setColName("");
      setColDesc("");
      setNewColModalOpen(false);
      if (created?.id) setActiveCollectionId(created.id);
    } catch (err) {
      setColError(err.message || "Could not create collection.");
    } finally {
      setCreatingCol(false);
    }
  };

  const requestRemoveSaved = (recipe) => {
    setConfirmState({
      isOpen: true,
      title: "Remove Saved Recipe",
      message: `Remove "${recipe.title}" from your saved recipes? You can bookmark it again anytime from the Recipe Catalog.`,
      confirmText: "Remove",
      onConfirm: async () => {
        setBusy(true);
        try {
          await onToggleSave?.(recipe);
        } finally {
          setBusy(false);
          setConfirmState((p) => ({ ...p, isOpen: false }));
        }
      },
    });
  };

  const requestDeleteCollection = (col) => {
    setConfirmState({
      isOpen: true,
      title: "Delete Collection",
      message: `Delete the "${col.name}" collection? Saved recipes inside it will stay safely in All Favorites.`,
      confirmText: "Delete Collection",
      onConfirm: async () => {
        setBusy(true);
        try {
          await onDeleteCollection?.(col.id);
          if (activeCollectionId === col.id) setActiveCollectionId("all");
        } finally {
          setBusy(false);
          setConfirmState((p) => ({ ...p, isOpen: false }));
        }
      },
    });
  };

  // Guest Gate (matches SAVED THRU LOGIN flow)
  if (!currentUser) {
    return (
      <div className="w-full max-w-[680px] mx-auto bg-white border border-slate-200 rounded-[32px] shadow-card p-8 sm:p-12 text-center">
        <div className="w-16 h-16 rounded-2xl bg-amber-100 border border-amber-200 text-amber-700 grid place-items-center mx-auto mb-5">
          <svg
            width="28"
            height="28"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
          </svg>
        </div>
        <div className="text-xs font-extrabold tracking-widest uppercase text-amber-700 mb-2">
          Personal Recipe Collections
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          Sign In to Save Your Favorite Filipino Dishes
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed mt-3 max-w-[460px] mx-auto">
          Bookmark recipes across Web and Mobile, group dishes into custom collections like Weeknight Ulam or Healthy Picks, and sync your preferences automatically.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3 mt-7">
          <button
            type="button"
            onClick={() =>
              onOpenAuth?.("login", "Log in to access your saved recipes and custom collections.")
            }
            className="h-12 px-7 rounded-full bg-amber-500 hover:bg-amber-600 text-white text-sm font-extrabold shadow-[0_8px_20px_-4px_rgba(245,158,11,0.45)] transition-all cursor-pointer"
          >
            Log In to Continue
          </button>
          <button
            type="button"
            onClick={() =>
              onOpenAuth?.("register", "Create your free KusinApp account to start saving recipes.")
            }
            className="h-12 px-6 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-extrabold transition-all cursor-pointer"
          >
            Create Account
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[1160px] mx-auto space-y-6 pb-8">
      {/* Header Banner */}
      <div className="bg-white border border-slate-200 rounded-3xl shadow-sm p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-extrabold tracking-widest uppercase text-amber-700 mb-1">
            Your Kusina Cookbook
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Saved Recipes &amp; Collections
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {savedEntries.length} saved {savedEntries.length === 1 ? "dish" : "dishes"} synced across Web and Mobile.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setColError("");
              setNewColModalOpen(true);
            }}
            className="h-11 px-5 rounded-full bg-amber-500 hover:bg-amber-600 text-white text-xs sm:text-sm font-extrabold shadow-sm transition-all cursor-pointer"
          >
            + New Collection
          </button>
          <button
            type="button"
            onClick={onExploreCatalog}
            className="h-11 px-5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs sm:text-sm font-extrabold transition-all cursor-pointer"
          >
            Explore Recipes
          </button>
        </div>
      </div>

      {/* Collection Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: "all", name: "All Saved", count: savedEntries.length },
          {
            id: "favorites",
            name: "All Favorites",
            count: savedEntries.filter((r) => r._savedCollectionId === "favorites").length,
          },
          ...collections.map((c) => ({
            id: c.id,
            name: c.name,
            custom: true,
            raw: c,
            count: savedEntries.filter((r) => r._savedCollectionId === c.id).length,
          })),
        ].map((tab) => {
          const active = activeCollectionId === tab.id;
          return (
            <div key={tab.id} className="inline-flex items-center">
              <button
                type="button"
                onClick={() => setActiveCollectionId(tab.id)}
                className={`h-10 px-4 text-xs font-extrabold border transition-all cursor-pointer inline-flex items-center gap-2 ${
                  tab.custom ? "rounded-l-full border-r-0" : "rounded-full"
                } ${
                  active
                    ? "bg-slate-900 border-slate-900 text-white"
                    : "bg-white border-slate-200 text-slate-700 hover:border-amber-400"
                }`}
              >
                <span>{tab.name}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] ${
                    active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
              {tab.custom && (
                <button
                  type="button"
                  onClick={() => requestDeleteCollection(tab.raw)}
                  aria-label={`Delete ${tab.name} collection`}
                  className={`h-10 px-2.5 rounded-r-full border text-xs font-bold transition-colors cursor-pointer ${
                    active
                      ? "bg-slate-800 border-slate-900 text-slate-300 hover:text-red-300"
                      : "bg-white border-slate-200 text-slate-400 hover:text-red-600 hover:bg-red-50"
                  }`}
                >
                  ×
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Saved Recipes Grid */}
      {filteredSaved.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-3xl p-10 text-center shadow-sm">
          <h2 className="text-lg font-extrabold text-slate-900">
            {savedEntries.length === 0
              ? "No saved recipes yet"
              : "No recipes in this collection yet"}
          </h2>
          <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
            {savedEntries.length === 0
              ? "Tap the bookmark icon on any Filipino recipe from Home or Recipe Catalog to keep it here for quick meal planning."
              : "Open any saved recipe and choose this collection from the Saved Collection dropdown."}
          </p>
          <button
            type="button"
            onClick={onExploreCatalog}
            className="mt-5 h-11 px-6 rounded-full bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold cursor-pointer"
          >
            Browse Recipe Catalog →
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredSaved.map((r) => {
            const totalTime = (Number(r.prepTimeMins) || 0) + (Number(r.cookTimeMins) || 0);
            return (
              <article
                key={r.id}
                className="bg-white border border-slate-200 rounded-3xl overflow-hidden hover:border-amber-400 hover:shadow-card transition-all flex flex-col justify-between"
              >
                <div>
                  <button
                    type="button"
                    onClick={() => setSelectedRecipe(r)}
                    className="block w-full text-left cursor-pointer"
                  >
                    <RecipeCover recipe={r} className="h-44" roundedClass="rounded-none" />
                  </button>
                  <div className="p-5 pb-3">
                    <button
                      type="button"
                      onClick={() => setSelectedRecipe(r)}
                      className="text-left block w-full cursor-pointer"
                    >
                      <h3 className="text-lg font-extrabold text-slate-900 hover:text-amber-700 transition-colors leading-snug">
                        {r.title}
                      </h3>
                    </button>
                    <p className="text-xs text-slate-600 leading-relaxed mt-1.5 line-clamp-2">
                      {r.description}
                    </p>
                  </div>
                </div>

                <div className="px-5 pb-5 space-y-3">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-600 bg-[#FAF8F4] px-3 py-2 rounded-xl border border-slate-100">
                    <span>{r.caloriesPerServing} kcal</span>
                    <span>{totalTime} min</span>
                    <span className="text-emerald-700">₱{r.estimatedCostPhp}</span>
                  </div>

                  {/* Collection Picker + Remove */}
                  <div className="flex items-center justify-between gap-2">
                    <select
                      aria-label={`Collection for ${r.title}`}
                      value={r._savedCollectionId || "favorites"}
                      onChange={(e) => onAssignCollection?.(r, e.target.value)}
                      className="flex-1 h-9 px-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 outline-none focus:border-amber-500 cursor-pointer"
                    >
                      <option value="favorites">All Favorites</option>
                      {collections.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => requestRemoveSaved(r)}
                      className="h-9 px-3 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-xs font-bold cursor-pointer shrink-0"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* New Collection Modal (Fixes Figma "New Cllection" typo + uses [Cancel] [Create] order) */}
      {newColModalOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[9995] flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-sm animate-fade-in"
            onClick={() => !creatingCol && setNewColModalOpen(false)}
            role="presentation"
          >
            <div
              className="w-full max-w-[440px] bg-white border border-slate-200 rounded-3xl shadow-2xl p-6 sm:p-7 animate-scale-in"
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-3 mb-4">
                <h2 className="text-xl font-extrabold text-slate-900">New Collection</h2>
                <button
                  type="button"
                  disabled={creatingCol}
                  onClick={() => setNewColModalOpen(false)}
                  className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 grid place-items-center cursor-pointer"
                >
                  ×
                </button>
              </div>

              {colError && (
                <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold">
                  {colError}
                </div>
              )}

              <form onSubmit={handleCreateCollectionSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-1.5">
                    Collection Name *
                  </label>
                  <input
                    type="text"
                    value={colName}
                    onChange={(e) => setColName(e.target.value)}
                    placeholder="e.g., Weeknight Ulam, Healthy Picks, Baon Ideas"
                    className="w-full h-11 px-3.5 bg-slate-50 focus:bg-white border border-slate-200 rounded-xl text-sm text-slate-900 outline-none focus:border-amber-500"
                    disabled={creatingCol}
                  />
                </div>
                <div>
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-1.5">
                    Description (Optional)
                  </label>
                  <input
                    type="text"
                    value={colDesc}
                    onChange={(e) => setColDesc(e.target.value)}
                    placeholder="Short note about this recipe list..."
                    className="w-full h-11 px-3.5 bg-slate-50 focus:bg-white border border-slate-200 rounded-xl text-sm text-slate-900 outline-none focus:border-amber-500"
                    disabled={creatingCol}
                  />
                </div>

                {/* Standard [Cancel] [Create] ordering */}
                <div className="flex items-center justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    disabled={creatingCol}
                    onClick={() => setNewColModalOpen(false)}
                    className="h-11 px-5 rounded-full bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-extrabold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={creatingCol}
                    className="h-11 px-6 rounded-full bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold shadow-sm disabled:opacity-55 cursor-pointer"
                  >
                    {creatingCol ? "Creating..." : "Create Collection"}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      <RecipeDetailModal
        recipe={selectedRecipe}
        onClose={() => setSelectedRecipe(null)}
        isSaved={Boolean(selectedRecipe && savedRecipesMap[selectedRecipe.id])}
        savedCollectionId={
          selectedRecipe
            ? savedRecipesMap[selectedRecipe.id]?.collectionId || "favorites"
            : "favorites"
        }
        collections={collections}
        onToggleSave={onToggleSave}
        onAssignCollection={onAssignCollection}
      />

      <ConfirmationModal
        isOpen={confirmState.isOpen}
        onClose={() => setConfirmState((p) => ({ ...p, isOpen: false }))}
        onConfirm={confirmState.onConfirm}
        title={confirmState.title}
        message={confirmState.message}
        confirmText={confirmState.confirmText}
        cancelText="Cancel"
        variant="danger"
        isLoading={busy}
      />
    </div>
  );
}
