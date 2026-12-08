import { createPortal } from "react-dom";
import { COMORBIDITY_OPTIONS } from "../../data/starterRecipes";
import RecipeCover from "./RecipeCover";
import useModalFocusTrap from "../../hooks/useModalFocusTrap";

const DIFFICULTY_LABELS = {
  beginner: "Easy",
  intermediate: "Medium",
  advanced: "Hard",
};

const COMORBIDITY_LABELS = Object.fromEntries(
  COMORBIDITY_OPTIONS.map((c) => [c.id, c.label.split(" (")[0]])
);

/**
 * Clean read-only Admin Recipe Preview Modal with focus trap and warm kitchen tokens.
 */
export default function RecipeDetailModal({ recipe, onClose }) {
  const containerRef = useModalFocusTrap({
    isOpen: Boolean(recipe),
    onClose,
  });

  if (!recipe || typeof document === "undefined") return null;

  const totalTime = (Number(recipe.prepTimeMins) || 0) + (Number(recipe.cookTimeMins) || 0);

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5 bg-[#1C1917]/55 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
      role="presentation"
    >
      <div
        ref={containerRef}
        tabIndex={-1}
        className="w-full max-w-[740px] max-h-[92vh] overflow-y-auto bg-white border border-[#EAE4D8] rounded-[20px] shadow-modal motion-modal outline-none"
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-preview-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative">
          <RecipeCover
            recipe={recipe}
            className="h-56 sm:h-60"
            roundedClass="rounded-t-[20px]"
            showBadges={false}
            scrim="strong"
          >
            <div className="absolute top-4 left-4 right-4 flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="px-3 py-1 rounded-full bg-[#F59E0B] text-[#1C1917] text-xs font-bold shadow-sm">
                  {recipe.mealType || "Meal"}
                </span>
                <span className="px-3 py-1 rounded-full bg-white/95 text-[#1C1917] text-xs font-semibold">
                  {recipe.region}
                </span>
                <span className="px-3 py-1 rounded-full bg-[#1C1917]/80 text-white text-xs font-semibold">
                  {DIFFICULTY_LABELS[recipe.difficulty] || "Easy"}
                </span>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 rounded-full bg-white/95 hover:bg-white text-[#1C1917] grid place-items-center shrink-0 shadow-sm cursor-pointer transition-colors"
                aria-label="Close recipe preview"
              >
                ×
              </button>
            </div>

            <div className="absolute bottom-4 left-5 right-5">
              <h2
                id="admin-preview-title"
                className="text-2xl font-display font-bold text-white tracking-tight leading-tight"
              >
                {recipe.title}
              </h2>
              {recipe.imageCredit && (
                <p className="text-[11px] text-white/85 mt-1 m-0">{recipe.imageCredit}</p>
              )}
            </div>
          </RecipeCover>
        </div>

        <div className="p-6 sm:p-7 space-y-5">
          <p className="text-sm text-[#57534E] leading-relaxed m-0">
            {recipe.description}
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
            <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#EAE4D8]">
              <div className="text-[11px] font-semibold text-[#57534E]">Calories</div>
              <div className="text-sm font-bold text-[#1C1917] mt-0.5">
                {recipe.caloriesPerServing} kcal
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#EAE4D8]">
              <div className="text-[11px] font-semibold text-[#57534E]">Est. Total</div>
              <div className="text-sm font-bold text-emerald-800 mt-0.5">
                ₱{recipe.estimatedCostPhp} ({recipe.servings} pax)
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#EAE4D8]">
              <div className="text-[11px] font-semibold text-[#57534E]">Total Time</div>
              <div className="text-sm font-bold text-[#1C1917] mt-0.5">{totalTime} mins</div>
            </div>
            <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#EAE4D8]">
              <div className="text-[11px] font-semibold text-[#57534E]">Method</div>
              <div className="text-sm font-bold text-[#1C1917] mt-0.5">
                {recipe.cookingMethod || "Homestyle"}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(recipe.dietaryTags || []).map((t) => (
              <span
                key={t}
                className="px-2.5 py-0.5 rounded-full bg-[#FDF8EE] border border-[#FDE68A] text-[11px] font-semibold text-[#92400E]"
              >
                {t}
              </span>
            ))}
            {(recipe.comorbidityFriendly || []).map((c) => (
              <span
                key={c}
                className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-emerald-800"
              >
                ✓ {COMORBIDITY_LABELS[c] || c}-friendly
              </span>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-[#FAF7F2] border border-[#EAE4D8]">
              <h3 className="text-xs font-bold text-[#1C1917] mb-2">
                Ingredients ({(recipe.ingredients || []).length})
              </h3>
              <ul className="space-y-1.5 text-[#44403C] list-disc pl-4 m-0">
                {(recipe.ingredients || []).map((ing, idx) => (
                  <li key={idx}>
                    {ing.name} — <strong className="text-[#B45309]">{ing.quantity} {ing.unit}</strong>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-4 rounded-xl bg-[#FAF7F2] border border-[#EAE4D8]">
              <h3 className="text-xs font-bold text-[#1C1917] mb-2">
                Instructions ({(recipe.instructions || []).length} steps)
              </h3>
              <ol className="space-y-1.5 text-[#44403C] list-decimal pl-4 m-0">
                {(recipe.instructions || []).map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ol>
            </div>
          </div>

          <div className="pt-3 border-t border-[#EAE4D8] flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-6 rounded-full bg-[#1C1917] hover:bg-[#292524] text-white text-xs font-bold cursor-pointer"
            >
              Close Preview
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
