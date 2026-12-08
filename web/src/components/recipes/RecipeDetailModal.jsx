import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { COMORBIDITY_OPTIONS } from "../../data/starterRecipes";
import RecipeCover from "./RecipeCover";

const DIFFICULTY_LABELS = {
  beginner: "Beginner",
  intermediate: "Home Cook",
  advanced: "Confident",
};

const COMORBIDITY_LABELS = Object.fromEntries(
  COMORBIDITY_OPTIONS.map((c) => [c.id, c.label.split(" (")[0]])
);

function formatScaledQuantity(qty, multiplier) {
  const num = Number(qty);
  if (Number.isNaN(num) || num === 0) return String(qty ?? "");
  const scaled = num * multiplier;
  return Number.isInteger(scaled) ? String(scaled) : scaled.toFixed(2).replace(/\.?0+$/, "");
}

/**
 * Shared Recipe Detail Modal used across WebHome, RecipeCatalog, SavedRecipes, and Admin preview.
 * Includes cover photography, serving scaler, interactive ingredient & step checklists,
 * and bookmark/collection assignment.
 */
export default function RecipeDetailModal(props) {
  if (!props.recipe || typeof document === "undefined") return null;
  return <RecipeDetailModalBody key={props.recipe.id || props.recipe.title} {...props} />;
}

function RecipeDetailModalBody({
  recipe,
  onClose,
  isSaved = false,
  savedCollectionId = "favorites",
  collections = [],
  onToggleSave,
  onAssignCollection,
  readOnly = false,
}) {
  const [scaleMultiplier, setScaleMultiplier] = useState(1);
  const [checkedIngredients, setCheckedIngredients] = useState({});
  const [completedSteps, setCompletedSteps] = useState({});
  const [savingBookmark, setSavingBookmark] = useState(false);

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    document.addEventListener("keydown", handleEsc);
    return () => document.removeEventListener("keydown", handleEsc);
  }, [onClose]);

  const totalTime = (Number(recipe.prepTimeMins) || 0) + (Number(recipe.cookTimeMins) || 0);

  const handleBookmarkClick = async () => {
    if (!onToggleSave || savingBookmark) return;
    setSavingBookmark(true);
    try {
      await onToggleSave(recipe);
    } finally {
      setSavingBookmark(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="w-full max-w-[780px] max-h-[92vh] overflow-y-auto bg-white border border-slate-200 rounded-3xl shadow-2xl animate-scale-in"
        role="dialog"
        aria-modal="true"
        aria-labelledby="recipe-detail-title"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Full-bleed Editorial Cover */}
        <div className="relative">
          <RecipeCover
            recipe={recipe}
            className="h-56 sm:h-64"
            roundedClass="rounded-t-3xl"
            showBadges={false}
          >
            <div className="absolute top-4 left-4 right-4 flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="px-3 py-1 rounded-full bg-amber-500 text-white text-xs font-extrabold shadow-sm">
                  {recipe.mealType || "Meal"}
                </span>
                <span className="px-3 py-1 rounded-full bg-white/90 backdrop-blur-sm text-slate-900 text-xs font-bold">
                  {recipe.region}
                </span>
                <span className="px-3 py-1 rounded-full bg-slate-900/70 backdrop-blur-sm text-white text-xs font-bold">
                  {DIFFICULTY_LABELS[recipe.difficulty] || recipe.difficulty || "Home Cook"}
                </span>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 rounded-full bg-white/90 hover:bg-white text-slate-800 grid place-items-center shrink-0 shadow-sm cursor-pointer transition-colors"
                aria-label="Close recipe details"
              >
                ×
              </button>
            </div>

            <div className="absolute bottom-4 left-5 right-5 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <h2
                  id="recipe-detail-title"
                  className="text-2xl sm:text-[1.75rem] font-extrabold text-white tracking-tight leading-tight drop-shadow-sm"
                >
                  {recipe.title}
                </h2>
                {recipe.imageCredit && (
                  <p className="text-[10.5px] text-white/80 mt-1">{recipe.imageCredit}</p>
                )}
              </div>

              {!readOnly && typeof onToggleSave === "function" && (
                <button
                  type="button"
                  disabled={savingBookmark}
                  onClick={handleBookmarkClick}
                  className={`self-start sm:self-auto h-10 px-4 rounded-full text-xs font-extrabold inline-flex items-center gap-2 shadow-sm transition-all cursor-pointer shrink-0 ${
                    isSaved
                      ? "bg-amber-500 hover:bg-amber-600 text-white"
                      : "bg-white/95 hover:bg-white text-slate-900"
                  }`}
                >
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill={isSaved ? "currentColor" : "none"}
                    stroke="currentColor"
                    strokeWidth="2.3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                  </svg>
                  <span>{isSaved ? "Saved in Kusina" : "Save Recipe"}</span>
                </button>
              )}
            </div>
          </RecipeCover>
        </div>

        <div className="p-6 sm:p-8">
          {/* Collection Assignment Bar (when saved and collections exist) */}
          {!readOnly && isSaved && typeof onAssignCollection === "function" && (
            <div className="mb-5 px-4 py-3 rounded-2xl bg-amber-50/80 border border-amber-200 flex flex-wrap items-center justify-between gap-2.5">
              <span className="text-xs font-bold text-amber-900">
                Saved Collection:
              </span>
              <select
                aria-label="Assign recipe collection"
                value={savedCollectionId || "favorites"}
                onChange={(e) => onAssignCollection(recipe, e.target.value)}
                className="h-9 px-3 rounded-xl bg-white border border-amber-300 text-xs font-bold text-slate-800 outline-none focus:border-amber-500 cursor-pointer"
              >
                <option value="favorites">All Favorites</option>
                {collections.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <p className="text-sm text-slate-600 leading-relaxed mb-5">
            {recipe.description}
          </p>

          {/* Nutrition & Cooking Specs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
            <div className="p-3.5 rounded-2xl bg-[#FAF8F4] border border-slate-200/80">
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                Calories
              </div>
              <div className="text-base font-extrabold text-slate-900 mt-0.5">
                {recipe.caloriesPerServing} kcal
              </div>
              <div className="text-[11px] text-slate-500">per serving</div>
            </div>
            <div className="p-3.5 rounded-2xl bg-[#FAF8F4] border border-slate-200/80">
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                Est. Budget
              </div>
              <div className="text-base font-extrabold text-emerald-700 mt-0.5">
                ₱{Math.round((recipe.estimatedCostPhp || 0) * scaleMultiplier)}
              </div>
              <div className="text-[11px] text-slate-500">
                for {(recipe.servings || 1) * scaleMultiplier} servings
              </div>
            </div>
            <div className="p-3.5 rounded-2xl bg-[#FAF8F4] border border-slate-200/80">
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                Total Time
              </div>
              <div className="text-base font-extrabold text-slate-900 mt-0.5">
                {totalTime} min
              </div>
              <div className="text-[11px] text-slate-500">
                {recipe.prepTimeMins}m prep · {recipe.cookTimeMins}m cook
              </div>
            </div>
            <div className="p-3.5 rounded-2xl bg-[#FAF8F4] border border-slate-200/80">
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                Style
              </div>
              <div className="text-base font-extrabold text-slate-900 mt-0.5">
                {recipe.cookingMethod || "Homestyle"}
              </div>
              <div className="text-[11px] text-slate-500">
                {recipe.spiceLevel || "Mild"} · {recipe.vegTexture || "Balanced"} veg
              </div>
            </div>
          </div>

          {/* Dietary & Health Condition Badges */}
          <div className="flex flex-wrap gap-1.5 mb-6">
            {(recipe.dietaryTags || []).map((t) => (
              <span
                key={t}
                className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-800"
              >
                {t}
              </span>
            ))}
            {(recipe.comorbidityFriendly || []).map((c) => (
              <span
                key={c}
                className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-800"
              >
                ✓ {COMORBIDITY_LABELS[c] || c} Friendly
              </span>
            ))}
          </div>

          {/* Ingredients with Serving Scaler */}
          <div className="mb-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h3 className="text-base font-extrabold text-slate-900">
                Ingredients ({(recipe.ingredients || []).length})
              </h3>
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-slate-500 mr-1">Servings:</span>
                {[1, 2, 3].map((mult) => (
                  <button
                    key={mult}
                    type="button"
                    onClick={() => setScaleMultiplier(mult)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-extrabold border transition-colors cursor-pointer ${
                      scaleMultiplier === mult
                        ? "bg-amber-500 border-amber-500 text-white"
                        : "bg-white border-slate-200 text-slate-600 hover:border-slate-300"
                    }`}
                  >
                    {mult}x ({(recipe.servings || 1) * mult})
                  </button>
                ))}
              </div>
            </div>

            <ul className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden bg-slate-50/50">
              {(recipe.ingredients || []).map((ing, idx) => {
                const checked = Boolean(checkedIngredients[idx]);
                return (
                  <li key={`${ing.name}-${idx}`}>
                    <button
                      type="button"
                      onClick={() =>
                        setCheckedIngredients((prev) => ({ ...prev, [idx]: !prev[idx] }))
                      }
                      className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-white transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5">
                        <span
                          className={`w-4 h-4 rounded border grid place-items-center text-[10px] font-extrabold shrink-0 transition-colors ${
                            checked
                              ? "bg-emerald-600 border-emerald-600 text-white"
                              : "bg-white border-slate-300 text-transparent"
                          }`}
                        >
                          ✓
                        </span>
                        <span
                          className={`text-sm ${
                            checked ? "line-through text-slate-400" : "text-slate-800 font-medium"
                          }`}
                        >
                          {ing.name}
                        </span>
                      </span>
                      <span className="text-xs font-extrabold text-amber-800 shrink-0">
                        {formatScaledQuantity(ing.quantity, scaleMultiplier)} {ing.unit}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Step-by-Step Cooking Instructions */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-extrabold text-slate-900">
                Cooking Instructions
              </h3>
              <span className="text-xs font-semibold text-slate-400">
                Tap a step to mark done
              </span>
            </div>
            <ol className="space-y-2.5">
              {(recipe.instructions || []).map((stepText, idx) => {
                const done = Boolean(completedSteps[idx]);
                return (
                  <li key={idx}>
                    <button
                      type="button"
                      onClick={() =>
                        setCompletedSteps((prev) => ({ ...prev, [idx]: !prev[idx] }))
                      }
                      className={`w-full text-left flex items-start gap-3 p-3.5 rounded-2xl border transition-all cursor-pointer ${
                        done
                          ? "bg-emerald-50/60 border-emerald-200"
                          : "bg-[#FAF8F4] border-slate-100 hover:border-amber-200"
                      }`}
                    >
                      <span
                        className={`w-6 h-6 rounded-full text-xs font-extrabold grid place-items-center shrink-0 mt-0.5 transition-colors ${
                          done ? "bg-emerald-600 text-white" : "bg-amber-500 text-white"
                        }`}
                      >
                        {done ? "✓" : idx + 1}
                      </span>
                      <span
                        className={`text-sm leading-relaxed ${
                          done ? "line-through text-slate-400" : "text-slate-700"
                        }`}
                      >
                        {stepText}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>

          {/* Footer Action */}
          <div className="mt-6 pt-4 border-t border-slate-100 flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="h-11 px-6 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold transition-colors cursor-pointer"
            >
              Close Recipe
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
