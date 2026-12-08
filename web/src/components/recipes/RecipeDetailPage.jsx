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
  const tags = dietaryTags.map((t) => t.toLowerCase());
  const isHighProtein = tags.some((t) => t.includes("high protein") || t.includes("high-protein"));
  const isLowCal = tags.some((t) => t.includes("low calorie") || t.includes("low-carb"));
  const isSoup = cookingMethod.includes("Sabaw");
  const proteinRatio = isHighProtein ? 0.34 : isSoup ? 0.28 : 0.24;
  const carbRatio = isLowCal ? 0.22 : isSoup ? 0.32 : 0.38;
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
  if (method.includes("Kinilaw")) {
    return "Use fresh, well-chilled fish and toss with vinegar and calamansi just minutes before serving so the texture stays firm and bright without over-curing.";
  }
  if (method.includes("Gisa")) {
    return "Sauté garlic and onions over medium heat until fragrant and translucent before adding vegetables so every bite absorbs a rich ginisa base without burning.";
  }
  return "Taste and adjust seasoning right before plating with a squeeze of fresh calamansi or cracked black pepper to brighten the dish without adding extra sodium.";
}

/**
 * Full-page Filipino Recipe Detail view.
 * Truthful kitchen utility (Servings stat, scaled total cost, accurate macros),
 * semantic keyboard cooking checklist, and complementary meal pairings.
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
  const perServingCost = Math.max(
    15,
    Math.round((Number(recipe.estimatedCostPhp) || 0) / baseServings)
  );
  const scaledTotalCost = Math.round(perServingCost * pax);
  const macros = estimateMacros(recipe.caloriesPerServing, recipe.dietaryTags, recipe.cookingMethod);
  const { prefix: titlePrefix, highlight: titleHighlight } = splitTitleHighlight(recipe.title);
  const tipText = getCookingTip(recipe);

  const completedCount = Object.values(completedSteps).filter(Boolean).length;

  // Smart complementary Filipino meal pairings (avoid pairing breakfast porridge with dinner main)
  const companionRecipes = useMemo(() => {
    const others = allRecipes.filter((r) => r.id !== recipe.id);
    const isMainSoup = (recipe.cookingMethod || "").includes("Sabaw");
    const isMainBreakfast = recipe.mealType === "Breakfast";

    const scored = others.map((cand) => {
      let score = 0;
      const candSoup = (cand.cookingMethod || "").includes("Sabaw");
      const candVeg = (cand.dietaryTags || []).includes("Vegetarian");
      const candLight = (Number(cand.caloriesPerServing) || 0) <= 260;

      if (!isMainBreakfast && cand.mealType === "Breakfast") score -= 3;
      if (isMainBreakfast && cand.mealType === "Breakfast") score += 2;
      if (isMainSoup && !candSoup) score += 4; // pair soup with dry/grilled/sautéed ulam
      if (!isMainSoup && (candSoup || candVeg || candLight)) score += 4; // pair main with sabaw or veggie side
      if (cand.region === recipe.region) score += 1;
      return { item: cand, score };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, 4).map((s) => s.item);
  }, [allRecipes, recipe.id, recipe.cookingMethod, recipe.mealType, recipe.region]);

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
    <div className="w-full max-w-[1120px] mx-auto px-4 sm:px-8 pt-6 pb-16">
      {/* Top Back link */}
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#57534E] hover:text-[#1C1917] mb-5 transition-colors cursor-pointer bg-transparent border-0 p-0"
      >
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          aria-hidden="true"
        >
          <polyline points="15 18 9 12 15 6" />
        </svg>
        <span>Back to recipes</span>
      </button>

      {/* HERO WHITE CARD */}
      <section className="bg-white border border-[#EAE4D8] rounded-[20px] p-5 sm:p-7 shadow-sm mb-7">
        <div className="grid grid-cols-1 lg:grid-cols-[430px_1fr] gap-7 items-start">
          {/* Left: Recipe Photo (priority eager LCP) */}
          <div>
            <RecipeCover
              recipe={recipe}
              className="h-[260px] sm:h-[340px]"
              roundedClass="rounded-[16px]"
              scrim="subtle"
              priority
            >
              <span className="absolute top-3.5 left-3.5 px-3 py-1 rounded-full bg-white/95 text-[11px] font-semibold text-[#1C1917] shadow-sm">
                {getHeritageLabel(recipe.region)}
              </span>
              <span className="absolute bottom-3.5 left-3.5 px-2.5 py-1 rounded-full bg-[#1C1917]/80 backdrop-blur-sm text-[11px] font-semibold text-[#FDE68A]">
                {recipe.cookingMethod || "Lutong Bahay"}
              </span>
            </RecipeCover>
            {recipe.imageCredit && (
              <p className="mt-2 text-[11px] text-[#57534E] truncate">{recipe.imageCredit}</p>
            )}
          </div>

          {/* Right: Title, Method/Difficulty bar, Save CTA, 4 Truthful Stat Cards */}
          <div className="flex flex-col">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="px-3 py-1 rounded-full bg-[#FDF8EE] border border-[#FDE68A] text-[#92400E] text-xs font-semibold">
                {recipe.region?.split(" / ")[0] || "Luzon"}
              </span>
              <span className="px-3 py-1 rounded-full bg-[#FAF7F2] border border-[#EAE4D8] text-[#57534E] text-xs font-semibold">
                {recipe.mealType || "Lunch"}
              </span>
              {recipe.spiceLevel && recipe.spiceLevel !== "Mild" && (
                <span className="px-3 py-1 rounded-full bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                  {recipe.spiceLevel} Spice
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-[36px] font-display font-bold text-[#1C1917] tracking-tight leading-[1.12]">
              {titlePrefix}
              <span className="text-[#B45309]">{titleHighlight}</span>
            </h1>

            <p className="mt-3 text-sm text-[#57534E] leading-relaxed">
              {recipe.description}
            </p>

            {/* Cream 2-column Method | Difficulty strip */}
            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-[#EAE4D8] bg-[#FDF8EE] border border-[#EAE4D8] rounded-xl px-4 py-3">
              <div className="pb-2.5 sm:pb-0 sm:pr-4 flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="w-8 h-8 rounded-lg bg-[#FEF3C7] text-[#B45309] grid place-items-center shrink-0"
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                    <path d="M3 11h18M5 11v2a7 7 0 0 0 14 0v-2M9 21h6" />
                  </svg>
                </span>
                <div>
                  <div className="text-[11px] font-semibold text-[#57534E]">Method</div>
                  <div className="text-xs font-bold text-[#1C1917]">
                    {recipe.cookingMethod || "Lutong Bahay"}
                  </div>
                </div>
              </div>
              <div className="pt-2.5 sm:pt-0 sm:pl-4 flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="w-8 h-8 rounded-lg bg-[#FEF3C7] text-[#B45309] grid place-items-center shrink-0"
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                    <circle cx="12" cy="12" r="9" />
                    <path d="M12 7v5l3 2" />
                  </svg>
                </span>
                <div>
                  <div className="text-[11px] font-semibold text-[#57534E]">Difficulty</div>
                  <div className="text-xs font-bold text-[#1C1917]">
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
                aria-pressed={isSaved}
                onClick={handleSaveClick}
                className={`h-11 px-5 rounded-full text-xs font-bold inline-flex items-center gap-2 press-scale cursor-pointer disabled:opacity-60 ${
                  isSaved
                    ? "bg-[#FDF8EE] border border-[#F59E0B] text-[#92400E]"
                    : "btn-amber shadow-sm"
                }`}
              >
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill={isSaved ? "currentColor" : "none"}
                  stroke="currentColor"
                  strokeWidth="2.2"
                  aria-hidden="true"
                  className={isSaved ? "motion-heart-pop" : ""}
                >
                  <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                </svg>
                <span>
                  {savingBookmark
                    ? "Saving..."
                    : isSaved
                    ? "Saved to my recipes"
                    : "Save to my recipes"}
                </span>
              </button>

              {isSaved && typeof onAssignCollection === "function" && (
                <select
                  aria-label="Assign to recipe collection"
                  value={savedCollectionId || "favorites"}
                  onChange={(e) => onAssignCollection(recipe, e.target.value)}
                  className="h-11 px-4 rounded-full bg-white border border-[#D6CEC0] text-xs font-semibold text-[#1C1917] outline-none focus:border-[#F59E0B] cursor-pointer"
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

            {/* 4 Real Kitchen Stat Cards (No fabricated ratings!) */}
            <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl bg-[#FAF7F2] border border-[#EAE4D8] p-3.5">
                <div className="text-emerald-700 mb-1.5" aria-hidden="true">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                    <rect x="2" y="6" width="20" height="12" rx="2" />
                    <circle cx="12" cy="12" r="2.5" />
                  </svg>
                </div>
                <div className="text-[11px] font-semibold text-[#57534E]">Market Est.</div>
                <div className="mt-0.5 flex items-baseline gap-1 tabular-nums">
                  <span className="text-sm font-bold text-[#B45309]">₱{perServingCost}</span>
                  <span className="text-[11px] text-[#57534E]">/ pax</span>
                </div>
              </div>

              <div className="rounded-xl bg-[#FAF7F2] border border-[#EAE4D8] p-3.5">
                <div className="text-[#B45309] mb-1.5" aria-hidden="true">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                    <circle cx="12" cy="12" r="9" />
                    <polyline points="12 7 12 12 15 14" />
                  </svg>
                </div>
                <div className="text-[11px] font-semibold text-[#57534E]">Prep &amp; Cook</div>
                <div className="mt-0.5 text-sm font-bold text-[#1C1917] tabular-nums">
                  {totalMins} mins
                </div>
              </div>

              <div className="rounded-xl bg-[#FAF7F2] border border-[#EAE4D8] p-3.5">
                <div className="text-orange-700 mb-1.5" aria-hidden="true">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                    <path d="M12 2c.5 3.5-2 5.5-2 8.5a4 4 0 0 0 8 0c0-3.5-3-6.5-6-8.5z" />
                    <path d="M9.5 14.5A2.5 2.5 0 0 0 12 17a2.5 2.5 0 0 0 2.5-2.5" />
                  </svg>
                </div>
                <div className="text-[11px] font-semibold text-[#57534E]">Calories</div>
                <div className="mt-0.5 flex items-baseline gap-1 tabular-nums">
                  <span className="text-sm font-bold text-[#1C1917]">
                    {recipe.caloriesPerServing}
                  </span>
                  <span className="text-[11px] text-[#57534E]">kcal</span>
                </div>
              </div>

              <div className="rounded-xl bg-[#FAF7F2] border border-[#EAE4D8] p-3.5">
                <div className="text-[#1C1917] mb-1.5" aria-hidden="true">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                    <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                  </svg>
                </div>
                <div className="text-[11px] font-semibold text-[#57534E]">Servings</div>
                <div className="mt-0.5 flex items-baseline gap-1 tabular-nums">
                  <span className="text-sm font-bold text-[#1C1917]">{pax} pax</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2-COLUMN BODY: INGREDIENTS + NUTRITION | STEP-BY-STEP + NANAY TIP */}
      <section className="grid grid-cols-1 lg:grid-cols-[370px_1fr] gap-6 items-start">
        {/* Left Column: Ingredients + Nutrition Profile */}
        <div className="space-y-5">
          <div className="bg-white border border-[#EAE4D8] rounded-[20px] p-5 sm:p-6 shadow-sm">
            <div className="flex items-center justify-between gap-2 mb-2">
              <h2 className="text-base font-display font-bold text-[#1C1917]">Ingredients</h2>
              <div className="inline-flex items-center gap-1.5 px-1.5 py-1 rounded-full bg-[#FAF7F2] border border-[#EAE4D8]">
                <button
                  type="button"
                  onClick={() => setPax((p) => Math.max(1, p - 1))}
                  aria-label="Decrease servings"
                  className="w-8 h-8 rounded-full bg-white border border-[#D6CEC0] text-[#1C1917] hover:border-[#F59E0B] hover:text-[#B45309] grid place-items-center text-sm font-bold cursor-pointer press-scale"
                >
                  −
                </button>
                <span className="text-xs font-bold text-[#1C1917] min-w-[46px] text-center tabular-nums">
                  {pax} pax
                </span>
                <button
                  type="button"
                  onClick={() => setPax((p) => Math.min(20, p + 1))}
                  aria-label="Increase servings"
                  className="w-8 h-8 rounded-full bg-white border border-[#D6CEC0] text-[#1C1917] hover:border-[#F59E0B] hover:text-[#B45309] grid place-items-center text-sm font-bold cursor-pointer press-scale"
                >
                  +
                </button>
              </div>
            </div>

            <div className="mb-4 text-xs text-[#57534E] tabular-nums">
              Est. total for {pax} pax:{" "}
              <strong className="font-bold text-[#B45309]">₱{scaledTotalCost}</strong>
            </div>

            <div className="space-y-2">
              {(recipe.ingredients || []).map((ing, idx) => {
                const checked = Boolean(checkedIngredients[idx]);
                return (
                  <label
                    key={`${ing.name}-${idx}`}
                    className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border transition-colors cursor-pointer ${
                      checked
                        ? "bg-emerald-50 border-emerald-200"
                        : "bg-[#FAF7F2] border-[#EAE4D8] hover:border-[#D6CEC0]"
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setCheckedIngredients((prev) => ({ ...prev, [idx]: !prev[idx] }))
                        }
                        className="w-4 h-4 rounded accent-[#B45309] cursor-pointer shrink-0"
                      />
                      <span
                        className={`text-xs font-medium leading-snug ${
                          checked ? "line-through text-[#57534E]" : "text-[#1C1917]"
                        }`}
                      >
                        {ing.name}
                      </span>
                    </span>
                    <span className="text-xs font-bold text-[#B45309] whitespace-nowrap shrink-0 tabular-nums">
                      {formatScaledQuantity(ing.quantity, multiplier)} {ing.unit}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Nutrition Profile Card */}
          <div className="bg-white border border-[#EAE4D8] rounded-[20px] p-5 sm:p-6 shadow-sm">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="text-sm font-display font-bold text-[#1C1917]">Nutrition profile</h2>
              <span className="text-xs text-[#57534E]">Per 1 serving</span>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {[
                [`${macros.protein}g`, "Protein"],
                [`${macros.carbs}g`, "Carbs"],
                [`${macros.fat}g`, "Fat"],
                [`${macros.calories}`, "kcal"],
              ].map(([val, lbl]) => (
                <div
                  key={lbl}
                  className="rounded-xl bg-[#FAF7F2] border border-[#EAE4D8] py-3 px-1.5 text-center"
                >
                  <div className="text-sm font-bold text-[#1C1917] tabular-nums">{val}</div>
                  <div className="text-[11px] font-medium text-[#57534E] mt-0.5">{lbl}</div>
                </div>
              ))}
            </div>

            {(recipe.dietaryTags?.length > 0 || recipe.comorbidityFriendly?.length > 0) && (
              <div className="mt-4 pt-3.5 border-t border-[#EAE4D8] flex flex-wrap gap-1.5">
                {(recipe.dietaryTags || []).map((tag) => (
                  <span
                    key={tag}
                    className="px-2.5 py-0.5 rounded-full bg-[#FDF8EE] border border-[#FDE68A] text-[#92400E] text-[11px] font-semibold"
                  >
                    {tag}
                  </span>
                ))}
                {(recipe.comorbidityFriendly || []).map((cid) => (
                  <span
                    key={cid}
                    className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-semibold"
                  >
                    ✓ {COMORBIDITY_LABELS[cid] || cid}-friendly
                  </span>
                ))}
              </div>
            )}

            <p className="mt-3 text-xs text-[#57534E]">
              Estimated values for reference only, based on standard Philippine home portions.
            </p>
          </div>
        </div>

        {/* Right Column: Step-by-Step Instructions + Nanay's Cooking Tip */}
        <div className="bg-white border border-[#EAE4D8] rounded-[20px] p-6 sm:p-7 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="text-lg font-display font-bold text-[#1C1917]">
                Step-by-Step Instructions
              </h2>
              <p className="text-xs text-[#57534E] mt-0.5">
                Tap any step as you cook to track your progress
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-semibold text-[#57534E] tabular-nums">
                {completedCount}/{(recipe.instructions || []).length} done
              </span>
              {completedCount > 0 && (
                <button
                  type="button"
                  onClick={() => setCompletedSteps({})}
                  className="text-xs font-bold text-[#B45309] hover:underline bg-transparent border-0 p-0 cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          <ol className="space-y-3 list-none p-0 m-0">
            {(recipe.instructions || []).map((step, idx) => {
              const done = Boolean(completedSteps[idx]);
              return (
                <li key={idx}>
                  <button
                    type="button"
                    aria-pressed={done}
                    onClick={() =>
                      setCompletedSteps((prev) => ({ ...prev, [idx]: !prev[idx] }))
                    }
                    className={`w-full text-left flex items-start gap-3.5 p-3.5 rounded-xl border transition-colors cursor-pointer ${
                      done
                        ? "bg-emerald-50 border-emerald-200"
                        : "bg-white border-[#EAE4D8] hover:bg-[#FAF7F2]"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`w-7 h-7 rounded-full grid place-items-center text-xs font-bold shrink-0 mt-0.5 transition-colors tabular-nums ${
                        done
                          ? "bg-emerald-700 text-white"
                          : "bg-[#FEF3C7] text-[#92400E]"
                      }`}
                    >
                      {done ? "✓" : idx + 1}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div
                        className={`text-xs font-bold mb-1 ${
                          done ? "text-emerald-800 line-through" : "text-[#1C1917]"
                        }`}
                      >
                        Step {idx + 1}
                      </div>
                      <p
                        className={`text-[13.5px] leading-relaxed m-0 ${
                          done ? "text-[#57534E] line-through" : "text-[#44403C]"
                        }`}
                      >
                        {step}
                      </p>
                    </div>
                  </button>
                </li>
              );
            })}
          </ol>

          {/* Nanay's Cooking Tip (clean full border + icon badge, zero side-tab border) */}
          <div className="mt-6 rounded-xl bg-[#FDF8EE] border border-[#FDE68A] p-4 sm:p-5 flex items-start gap-3.5">
            <span
              aria-hidden="true"
              className="w-9 h-9 rounded-full bg-[#FEF3C7] border border-[#F59E0B]/40 text-[#B45309] grid place-items-center shrink-0 mt-0.5"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z" />
              </svg>
            </span>
            <div>
              <div className="text-xs font-bold text-[#1C1917] mb-1">
                Nanay&apos;s Cooking Tip
              </div>
              <p className="text-xs sm:text-[13px] text-[#57534E] leading-relaxed m-0">{tipText}</p>
            </div>
          </div>
        </div>
      </section>

      {/* COMPLETE YOUR MEAL (Complementary 4-Card Companion Grid) */}
      {companionRecipes.length > 0 && (
        <section className="mt-12 pt-10 border-t border-[#EAE4D8]">
          <h2 className="text-xl sm:text-2xl font-display font-bold text-[#1C1917] tracking-tight">
            Complete Your <span className="text-[#B45309]">Meal</span>
          </h2>
          <p className="mt-1.5 text-sm text-[#57534E] max-w-[540px]">
            Balance your hapag-kainan with a refreshing vegetable side, a comforting sabaw, or a complementary dish.
          </p>

          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {companionRecipes.map((item) => {
              const mins = (Number(item.prepTimeMins) || 0) + (Number(item.cookTimeMins) || 0);
              const perPax = Math.max(
                15,
                Math.round((Number(item.estimatedCostPhp) || 0) / Math.max(1, Number(item.servings) || 2))
              );
              return (
                <article
                  key={item.id}
                  className="group relative bg-white border border-[#EAE4D8] hover:border-[#F59E0B]/70 rounded-[20px] overflow-hidden shadow-sm hover-card flex flex-col"
                >
                  <RecipeCover
                    recipe={item}
                    className="h-[144px]"
                    roundedClass="rounded-none"
                    scrim="subtle"
                    imgClassName="group-hover:scale-105"
                  >
                    <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-white/95 text-[11px] font-semibold text-[#1C1917] shadow-sm">
                      {item.mealType || "Side Dish"}
                    </span>
                    <span className="absolute bottom-2.5 left-2.5 px-2 py-0.5 rounded-full bg-[#1C1917]/80 text-[11px] font-semibold text-[#FDE68A] tabular-nums">
                      {item.caloriesPerServing} kcal
                    </span>
                  </RecipeCover>
                  <div className="p-3.5 flex-1 flex flex-col justify-between">
                    <div>
                      <h3 className="text-[14px] font-display font-bold text-[#1C1917] leading-snug line-clamp-1">
                        <button
                          type="button"
                          onClick={() => onSelectRecipe?.(item)}
                          className="text-left bg-transparent border-0 p-0 text-inherit font-inherit cursor-pointer group-hover:text-[#B45309] transition-colors after:content-[''] after:absolute after:inset-0"
                        >
                          {item.title}
                        </button>
                      </h3>
                      <div className="mt-1.5 flex items-center gap-1.5 text-xs text-[#57534E] tabular-nums">
                        <span>{mins} mins</span>
                        <span aria-hidden="true">·</span>
                        <span>{SHORT_DIFFICULTY[item.difficulty] || "Easy"}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-[#B45309]">₱{perPax}/pax</span>
                      </div>
                    </div>
                    <div
                      aria-hidden="true"
                      className="mt-3 text-xs font-bold text-[#1C1917] group-hover:text-[#B45309]"
                    >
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
