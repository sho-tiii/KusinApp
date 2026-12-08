import { useMemo, useState } from "react";
import { COMORBIDITY_OPTIONS } from "../../data/starterRecipes";
import RecipeCover from "./RecipeCover";

const DIFFICULTY_META = {
  beginner: "Easy · Beginner-Friendly",
  intermediate: "Medium · Home Cook",
  advanced: "Hard · Confident Cook",
};

const SHORT_DIFFICULTY = {
  beginner: "Easy",
  intermediate: "Medium",
  advanced: "Hard",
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

function estimateMacros(calories = 350, dietaryTags = [], cookingMethod = "") {
  const kcal = Math.max(80, Number(calories) || 350);
  const isHighProtein = dietaryTags.includes("High-Protein");
  const isLowCarb = dietaryTags.includes("Low-Carb");
  const isSoup = cookingMethod.includes("Sabaw");
  const proteinRatio = isHighProtein ? 0.34 : isSoup ? 0.28 : 0.25;
  const carbRatio = isLowCarb ? 0.14 : isSoup ? 0.32 : 0.36;
  const fatRatio = Math.max(0.18, 1 - proteinRatio - carbRatio);
  return {
    protein: Math.round((kcal * proteinRatio) / 4),
    carbs: Math.round((kcal * carbRatio) / 4),
    fat: Math.round((kcal * fatRatio) / 9),
    calories: kcal,
  };
}

function splitTitleHighlight(title = "") {
  const clean = String(title).trim();
  const words = clean.split(" ");
  if (words.length <= 1) return { prefix: "", highlight: clean };
  return {
    prefix: words.slice(0, -1).join(" ") + " ",
    highlight: words[words.length - 1],
  };
}

function getCookingTip(recipe) {
  const method = recipe?.cookingMethod || "";
  if (method.includes("Sabaw")) {
    return "Simmer the aromatics first and add leafy greens like malunggay, kangkong, or pechay only in the final 2 minutes so the broth stays bright and the vegetables keep their crisp color.";
  }
  if (method.includes("Stew")) {
    return "Let the vinegar or aromatics come to an undisturbed gentle boil before stirring—this cooks off harsh raw acidity and leaves a smooth, deeply savory sauce.";
  }
  if (method.includes("Inihaw")) {
    return "Pat the fish or vegetables completely dry and lightly brush the grill grates with oil so the skin chars cleanly without sticking.";
  }
  if (method.includes("Gisa")) {
    return "Sauté garlic and onions over medium heat until fragrant and translucent before adding vegetables so every bite absorbs a rich ginisa base without burning.";
  }
  return "Taste and adjust seasoning right before plating with a squeeze of fresh calamansi or cracked black pepper to brighten the dish without adding extra sodium.";
}

function getDeterministicRating(id = "") {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) % 97;
  const score = (4.6 + (hash % 4) * 0.1).toFixed(1);
  const count = 420 + (hash % 14) * 80;
  return { score, countLabel: count >= 1000 ? `${(count / 1000).toFixed(1)}k` : `${count}` };
}

/**
 * Full-page Figma-faithful Recipe Detail view (matches CAMACHO'S GUEST/LOGGED-IN RECIPE DETAIL).
 * Features split hero card, 4 stat cards, pax stepper, interactive ingredient & step checklists,
 * Nutrition profile, Nanay's Cooking Tip, and Complete Your Meal companion grid.
 */
export default function RecipeDetailPage(props) {
  if (!props.recipe) return null;
  return <RecipeDetailPageBody key={props.recipe.id || props.recipe.title} {...props} />;
}

function RecipeDetailPageBody({
  recipe,
  allRecipes = [],
  onBack,
  onSelectRecipe,
  isSaved = false,
  savedCollectionId = "favorites",
  collections = [],
  onToggleSave,
  onAssignCollection,
}) {
  const baseServings = Math.max(1, Number(recipe.servings) || 2);
  const [pax, setPax] = useState(baseServings);
  const [checkedIngredients, setCheckedIngredients] = useState({});
  const [completedSteps, setCompletedSteps] = useState({});
  const [savingBookmark, setSavingBookmark] = useState(false);

  const multiplier = pax / baseServings;
  const totalMins = (Number(recipe.prepTimeMins) || 0) + (Number(recipe.cookTimeMins) || 0);
  const perServingCost = Math.max(15, Math.round((Number(recipe.estimatedCostPhp) || 0) / baseServings));
  const rating = getDeterministicRating(recipe.id || recipe.title);
  const macros = estimateMacros(recipe.caloriesPerServing, recipe.dietaryTags, recipe.cookingMethod);
  const { prefix: titlePrefix, highlight: titleHighlight } = splitTitleHighlight(recipe.title);
  const tipText = getCookingTip(recipe);

  const companionRecipes = useMemo(() => {
    const others = allRecipes.filter((r) => r.id !== recipe.id);
    const prioritized = [
      ...others.filter((r) => r.mealType !== recipe.mealType),
      ...others.filter((r) => r.mealType === recipe.mealType),
    ];
    return prioritized.slice(0, 4);
  }, [allRecipes, recipe.id, recipe.mealType]);

  const handleSaveClick = async () => {
    if (!onToggleSave || savingBookmark) return;
    setSavingBookmark(true);
    try {
      await onToggleSave(recipe);
    } finally {
      setSavingBookmark(false);
    }
  };

  return (
    <div className="w-full max-w-[1120px] mx-auto px-4 sm:px-6 pt-6 pb-16">
      {/* Top < Back link */}
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6B7280] hover:text-[#111827] mb-5 transition-colors cursor-pointer bg-transparent border-0 p-0"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
          <polyline points="15 18 9 12 15 6" />
        </svg>
        Back
      </button>

      {/* ================================================================= */}
      {/* HERO WHITE CARD (Figma 1:1 Split Photo + Details + 4 Stat Cards)  */}
      {/* ================================================================= */}
      <section className="bg-white border border-[#EFECE6] rounded-[22px] p-5 sm:p-7 shadow-[0_4px_24px_rgba(17,24,39,0.04)] mb-7">
        <div className="grid grid-cols-1 lg:grid-cols-[430px_1fr] gap-7 items-start">
          {/* Left: Recipe Photo */}
          <div>
            <RecipeCover
              recipe={recipe}
              className="h-[260px] sm:h-[340px]"
              roundedClass="rounded-[18px]"
              scrim="subtle"
            >
              <span className="absolute top-3.5 left-3.5 px-3 py-1 rounded-full bg-white/95 text-[11px] font-semibold text-[#1F2937] shadow-sm">
                {getHeritageLabel(recipe.region)}
              </span>
              <span className="absolute bottom-3.5 left-3.5 px-2.5 py-1 rounded-full bg-black/65 backdrop-blur-sm text-[11px] font-semibold text-white inline-flex items-center gap-1">
                <span className="text-[#F59E0B]">★</span> {rating.score}
                <span className="text-white/75 font-normal">({rating.countLabel})</span>
              </span>
            </RecipeCover>
            {recipe.imageCredit && (
              <p className="mt-2 text-[11px] text-[#9CA3AF] truncate">{recipe.imageCredit}</p>
            )}
          </div>

          {/* Right: Title, Method/Difficulty bar, Save CTA, 4 Stat Cards */}
          <div className="flex flex-col">
            {/* Soft Region & Meal Pills */}
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="px-3 py-1 rounded-full bg-[#FEF3E2] text-[#B45309] text-[11px] font-semibold">
                {recipe.region?.split(" / ")[0] || "Luzon"}
              </span>
              <span className="px-3 py-1 rounded-full bg-[#F3F4F6] text-[#4B5563] text-[11px] font-semibold">
                {recipe.mealType || "Lunch"}
              </span>
              {recipe.spiceLevel && recipe.spiceLevel !== "Mild" && (
                <span className="px-3 py-1 rounded-full bg-[#FEF2F2] text-[#B91C1C] text-[11px] font-semibold">
                  {recipe.spiceLevel} Spice
                </span>
              )}
            </div>

            {/* Big Bold Title with Last Word Highlighted in Amber */}
            <h1 className="text-2xl sm:text-[34px] font-extrabold text-[#111827] tracking-tight leading-[1.15]">
              {titlePrefix}
              <span className="text-[#F59E0B]">{titleHighlight}</span>
            </h1>

            <p className="mt-3 text-[13.5px] sm:text-sm text-[#6B7280] leading-relaxed">
              {recipe.description}
            </p>

            {/* Cream 2-column METHOD | DIFFICULTY strip */}
            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-[#EFE5D1] bg-[#FDF9F1] border border-[#F3E8D2] rounded-xl px-4 py-3">
              <div className="pb-2.5 sm:pb-0 sm:pr-4 flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-lg bg-[#FEF3C7] text-[#D97706] grid place-items-center shrink-0">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                    <path d="M3 11h18M5 11v2a7 7 0 0 0 14 0v-2M9 21h6" />
                  </svg>
                </span>
                <div>
                  <div className="text-[10px] font-bold tracking-wider uppercase text-[#9CA3AF]">
                    Method
                  </div>
                  <div className="text-xs font-bold text-[#1F2937] mt-0.5">
                    {recipe.cookingMethod || "Lutong Bahay"}
                  </div>
                </div>
              </div>
              <div className="pt-2.5 sm:pt-0 sm:pl-4 flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-lg bg-[#FEF3C7] text-[#D97706] grid place-items-center shrink-0">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                    <circle cx="12" cy="12" r="9" />
                    <path d="M12 7v5l3 2" />
                  </svg>
                </span>
                <div>
                  <div className="text-[10px] font-bold tracking-wider uppercase text-[#9CA3AF]">
                    Difficulty
                  </div>
                  <div className="text-xs font-bold text-[#1F2937] mt-0.5">
                    {DIFFICULTY_META[recipe.difficulty] || "Easy · Beginner-Friendly"}
                  </div>
                </div>
              </div>
            </div>

            {/* Save to my recipes CTA + Collection Picker */}
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={savingBookmark}
                onClick={handleSaveClick}
                className={`h-10 px-5 rounded-full text-xs font-bold inline-flex items-center gap-2 transition-all cursor-pointer disabled:opacity-60 ${
                  isSaved
                    ? "bg-[#FEF3C7] border border-[#F59E0B] text-[#B45309]"
                    : "bg-[#F59E0B] hover:bg-[#D97706] text-white shadow-[0_6px_16px_rgba(245,158,11,0.3)]"
                }`}
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill={isSaved ? "currentColor" : "none"}
                  stroke="currentColor"
                  strokeWidth="2.2"
                >
                  <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                </svg>
                {savingBookmark
                  ? "Saving..."
                  : isSaved
                  ? "Saved to my recipes"
                  : "Save to my recipes"}
              </button>

              {isSaved && typeof onAssignCollection === "function" && (
                <select
                  aria-label="Assign to recipe collection"
                  value={savedCollectionId || "favorites"}
                  onChange={(e) => onAssignCollection(recipe, e.target.value)}
                  className="h-10 px-3.5 rounded-full bg-white border border-[#E5E7EB] text-xs font-semibold text-[#374151] outline-none focus:border-[#F59E0B] cursor-pointer"
                >
                  <option value="favorites">Collection: All Saved</option>
                  {collections.map((col) => (
                    <option key={col.id} value={col.id}>
                      Collection: {col.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* 4 Stat Cards Row */}
            <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl bg-white border border-[#EFECE6] p-3.5">
                <div className="text-[#10B981] mb-1.5">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                    <rect x="2" y="6" width="20" height="12" rx="2" />
                    <circle cx="12" cy="12" r="2.5" />
                  </svg>
                </div>
                <div className="text-[9.5px] font-bold tracking-wider uppercase text-[#9CA3AF]">
                  Market Estimate
                </div>
                <div className="mt-1 flex items-baseline gap-1">
                  <span className="text-sm font-extrabold text-[#D97706]">₱{perServingCost}</span>
                  <span className="text-[10.5px] text-[#9CA3AF]">per serving</span>
                </div>
              </div>

              <div className="rounded-xl bg-white border border-[#EFECE6] p-3.5">
                <div className="text-[#F59E0B] mb-1.5">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                    <circle cx="12" cy="12" r="9" />
                    <polyline points="12 7 12 12 15 14" />
                  </svg>
                </div>
                <div className="text-[9.5px] font-bold tracking-wider uppercase text-[#9CA3AF]">
                  Prep &amp; Cook
                </div>
                <div className="mt-1 text-sm font-extrabold text-[#111827]">{totalMins} mins</div>
              </div>

              <div className="rounded-xl bg-white border border-[#EFECE6] p-3.5">
                <div className="text-[#EA580C] mb-1.5">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                    <path d="M12 2c.5 3.5-2 5.5-2 8.5a4 4 0 0 0 8 0c0-3.5-3-6.5-6-8.5z" />
                    <path d="M9.5 14.5A2.5 2.5 0 0 0 12 17a2.5 2.5 0 0 0 2.5-2.5" />
                  </svg>
                </div>
                <div className="text-[9.5px] font-bold tracking-wider uppercase text-[#9CA3AF]">
                  Calories
                </div>
                <div className="mt-1 flex items-baseline gap-1">
                  <span className="text-sm font-extrabold text-[#111827]">
                    {recipe.caloriesPerServing}
                  </span>
                  <span className="text-[10.5px] text-[#9CA3AF]">kcal/serving</span>
                </div>
              </div>

              <div className="rounded-xl bg-white border border-[#EFECE6] p-3.5">
                <div className="text-[#F59E0B] mb-1.5">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                  </svg>
                </div>
                <div className="text-[9.5px] font-bold tracking-wider uppercase text-[#9CA3AF]">
                  Rating
                </div>
                <div className="mt-1 text-sm font-extrabold text-[#111827] inline-flex items-center gap-1">
                  {rating.score} <span className="text-[#F59E0B] text-xs">★</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 2-COLUMN BODY: INGREDIENTS + NUTRITION | STEP-BY-STEP + NANAY TIP */}
      {/* ================================================================= */}
      <section className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-6 items-start">
        {/* Left Column: Ingredients + Nutrition Profile */}
        <div className="space-y-5">
          <div className="bg-white border border-[#EFECE6] rounded-[20px] p-5 sm:p-6 shadow-[0_2px_16px_rgba(17,24,39,0.03)]">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="text-base font-extrabold text-[#111827]">Ingredients</h2>
              {/* - 1 pax + stepper */}
              <div className="inline-flex items-center gap-2 px-2 py-1 rounded-full bg-[#FAF8F4] border border-[#E7E2D8]">
                <button
                  type="button"
                  onClick={() => setPax((p) => Math.max(1, p - 1))}
                  aria-label="Decrease servings"
                  className="w-6 h-6 rounded-full bg-white border border-[#E5E7EB] text-[#4B5563] hover:border-[#F59E0B] hover:text-[#D97706] grid place-items-center text-xs font-bold cursor-pointer"
                >
                  −
                </button>
                <span className="text-xs font-bold text-[#111827] min-w-[42px] text-center">
                  {pax} pax
                </span>
                <button
                  type="button"
                  onClick={() => setPax((p) => Math.min(20, p + 1))}
                  aria-label="Increase servings"
                  className="w-6 h-6 rounded-full bg-white border border-[#E5E7EB] text-[#4B5563] hover:border-[#F59E0B] hover:text-[#D97706] grid place-items-center text-xs font-bold cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>

            <div className="space-y-2">
              {(recipe.ingredients || []).map((ing, idx) => {
                const checked = Boolean(checkedIngredients[idx]);
                return (
                  <label
                    key={`${ing.name}-${idx}`}
                    className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border transition-colors cursor-pointer ${
                      checked
                        ? "bg-[#F0FDF4] border-[#BBF7D0]"
                        : "bg-[#FCFAF7] border-[#F0ECE4] hover:border-[#E6DFD1]"
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setCheckedIngredients((prev) => ({ ...prev, [idx]: !prev[idx] }))
                        }
                        className="w-4 h-4 rounded accent-[#F59E0B] cursor-pointer shrink-0"
                      />
                      <span
                        className={`text-xs font-medium leading-snug ${
                          checked ? "line-through text-[#9CA3AF]" : "text-[#1F2937]"
                        }`}
                      >
                        {ing.name}
                      </span>
                    </span>
                    <span className="text-xs font-bold text-[#D97706] whitespace-nowrap shrink-0">
                      {formatScaledQuantity(ing.quantity, multiplier)} {ing.unit}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Nutrition Profile Card */}
          <div className="bg-white border border-[#EFECE6] rounded-[20px] p-5 sm:p-6 shadow-[0_2px_16px_rgba(17,24,39,0.03)]">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="text-sm font-extrabold text-[#111827]">Nutrition profile</h2>
              <span className="text-[11px] text-[#9CA3AF]">Per 1 serving</span>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {[
                [`${macros.protein}g`, "PROTEIN"],
                [`${macros.carbs}g`, "CARBS"],
                [`${macros.fat}g`, "FAT"],
                [`${macros.calories}`, "CALORIES"],
              ].map(([val, lbl]) => (
                <div
                  key={lbl}
                  className="rounded-xl bg-[#FAF8F4] border border-[#F0ECE4] py-3 px-1.5 text-center"
                >
                  <div className="text-sm font-extrabold text-[#111827]">{val}</div>
                  <div className="text-[9px] font-bold tracking-wider uppercase text-[#9CA3AF] mt-0.5">
                    {lbl}
                  </div>
                </div>
              ))}
            </div>

            {(recipe.dietaryTags?.length > 0 || recipe.comorbidityFriendly?.length > 0) && (
              <div className="mt-4 pt-3.5 border-t border-[#F3F0EA] flex flex-wrap gap-1.5">
                {(recipe.dietaryTags || []).map((tag) => (
                  <span
                    key={tag}
                    className="px-2.5 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E] text-[10.5px] font-semibold"
                  >
                    {tag}
                  </span>
                ))}
                {(recipe.comorbidityFriendly || []).map((cid) => (
                  <span
                    key={cid}
                    className="px-2.5 py-0.5 rounded-full bg-[#ECFDF5] text-[#047857] text-[10.5px] font-semibold"
                  >
                    ✓ {COMORBIDITY_LABELS[cid] || cid}-friendly
                  </span>
                ))}
              </div>
            )}

            <p className="mt-3 text-[10.5px] text-[#9CA3AF]">
              Estimated values, for reference only. Based on standard Philippine table serving.
            </p>
          </div>
        </div>

        {/* Right Column: Step-by-Step Instructions + Nanay's Cooking Tip */}
        <div className="bg-white border border-[#EFECE6] rounded-[20px] p-6 sm:p-7 shadow-[0_2px_16px_rgba(17,24,39,0.03)]">
          <div className="flex items-center justify-between gap-2 mb-5">
            <h2 className="text-lg font-extrabold text-[#111827]">Step-by-Step Instructions</h2>
            <span className="text-[11px] font-semibold text-[#9CA3AF]">
              {Object.values(completedSteps).filter(Boolean).length}/
              {(recipe.instructions || []).length} done
            </span>
          </div>

          <ol className="space-y-4">
            {(recipe.instructions || []).map((step, idx) => {
              const done = Boolean(completedSteps[idx]);
              return (
                <li
                  key={idx}
                  onClick={() =>
                    setCompletedSteps((prev) => ({ ...prev, [idx]: !prev[idx] }))
                  }
                  className={`flex items-start gap-3.5 p-3 rounded-xl transition-colors cursor-pointer ${
                    done ? "bg-[#F0FDF4]" : "hover:bg-[#FAF8F4]"
                  }`}
                >
                  <span
                    className={`w-7 h-7 rounded-full grid place-items-center text-xs font-extrabold shrink-0 mt-0.5 transition-colors ${
                      done
                        ? "bg-[#10B981] text-white"
                        : "bg-[#FEF3E2] text-[#D97706]"
                    }`}
                  >
                    {done ? "✓" : idx + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div
                      className={`text-xs font-bold mb-1 ${
                        done ? "text-[#047857] line-through" : "text-[#111827]"
                      }`}
                    >
                      Step {idx + 1}
                    </div>
                    <p
                      className={`text-[13px] leading-relaxed ${
                        done ? "text-[#6B7280] line-through" : "text-[#4B5563]"
                      }`}
                    >
                      {step}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>

          {/* Nanay's Cooking Tip Box (1:1 Figma amber left-accent callout) */}
          <div className="mt-6 rounded-xl bg-[#FFFDF7] border border-[#F3DFBC] border-l-[3px] border-l-[#F59E0B] p-4 sm:p-5">
            <div className="flex items-center gap-2 text-xs font-extrabold text-[#111827] mb-1.5">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#F59E0B" strokeWidth="2.2">
                <path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z" />
              </svg>
              Nanay&apos;s Cooking Tip
            </div>
            <p className="text-xs text-[#6B7280] leading-relaxed">{tipText}</p>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* COMPLETE YOUR MEAL (4-Card Companion Grid — 1:1 Figma)            */}
      {/* ================================================================= */}
      {companionRecipes.length > 0 && (
        <section className="mt-12 pt-10 border-t border-[#EBE6DC]">
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#111827] tracking-tight">
            Complete Your <span className="text-[#F59E0B]">Meal</span>
          </h2>
          <p className="mt-1.5 text-xs sm:text-[13px] text-[#6B7280] max-w-[540px]">
            Balance your hapag-kainan with a refreshing vegetable side, a comforting sabaw, or another Filipino favorite.
          </p>

          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {companionRecipes.map((item) => {
              const mins = (Number(item.prepTimeMins) || 0) + (Number(item.cookTimeMins) || 0);
              const perPax = Math.max(
                15,
                Math.round((Number(item.estimatedCostPhp) || 0) / Math.max(1, Number(item.servings) || 2))
              );
              const itemRating = getDeterministicRating(item.id || item.title);
              return (
                <article
                  key={item.id}
                  onClick={() => onSelectRecipe?.(item)}
                  className="group bg-white border border-[#EFECE6] hover:border-[#F59E0B]/60 rounded-2xl overflow-hidden shadow-[0_2px_10px_rgba(17,24,39,0.03)] hover:shadow-md transition-all cursor-pointer flex flex-col"
                >
                  <RecipeCover
                    recipe={item}
                    className="h-[142px]"
                    roundedClass="rounded-none"
                    scrim="subtle"
                    imgClassName="group-hover:scale-105"
                  >
                    <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-white/95 text-[10px] font-semibold text-[#1F2937] shadow-sm">
                      {item.mealType || "Side Dish"}
                    </span>
                    <span className="absolute bottom-2.5 left-2.5 px-2 py-0.5 rounded-full bg-black/65 text-[10px] font-semibold text-white inline-flex items-center gap-1">
                      <span className="text-[#F59E0B]">★</span> {itemRating.score}
                    </span>
                  </RecipeCover>
                  <div className="p-3.5 flex-1 flex flex-col justify-between">
                    <div>
                      <h3 className="text-[13.5px] font-bold text-[#111827] leading-snug line-clamp-1 group-hover:text-[#D97706] transition-colors">
                        {item.title}
                      </h3>
                      <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-[#6B7280]">
                        <span>{mins} mins</span>
                        <span>•</span>
                        <span>{SHORT_DIFFICULTY[item.difficulty] || "Easy"}</span>
                        <span>•</span>
                        <span className="font-semibold text-[#B45309]">₱{perPax}/serving</span>
                      </div>
                    </div>
                    <div className="mt-3 text-[11.5px] font-bold text-[#111827] group-hover:text-[#D97706]">
                      View recipe →
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
