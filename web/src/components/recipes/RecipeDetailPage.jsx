import { useMemo, useState } from "react";
import { COMORBIDITY_OPTIONS } from "../../data/starterRecipes";
import RecipeCover from "./RecipeCover";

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
 * Distilled kitchen utility: clean unobstructed hero photo, hairline-separated metadata,
 * sticky mobile Ingredients/Steps tabs, collapsible dietary tags, and clean pairings.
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
  const [mobileTab, setMobileTab] = useState("ingredients");
  const [showNutritionDetails, setShowNutritionDetails] = useState(false);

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

  const ingredients = recipe.ingredients || [];
  const instructions = recipe.instructions || [];
  const completedCount = Object.values(completedSteps).filter(Boolean).length;
  const tagCount =
    (recipe.dietaryTags?.length || 0) + (recipe.comorbidityFriendly?.length || 0);

  // Smart complementary Filipino meal pairings (avoid pairing breakfast or merienda snacks with savory main)
  const companionRecipes = useMemo(() => {
    const others = allRecipes.filter((r) => r.id !== recipe.id);
    const isMainSoup = (recipe.cookingMethod || "").includes("Sabaw");
    const isMainBreakfast = recipe.mealType === "Breakfast";

    const scored = others.map((cand) => {
      let score = 0;
      const candSoup = (cand.cookingMethod || "").includes("Sabaw");
      const candVeg = (cand.dietaryTags || []).includes("Vegetarian");
      const candLight = (Number(cand.caloriesPerServing) || 0) <= 260;

      if (!isMainBreakfast && (cand.mealType === "Breakfast" || cand.mealType === "Merienda")) {
        score -= 4;
      }
      if (isMainBreakfast && cand.mealType === "Breakfast") score += 2;
      if (isMainSoup && !candSoup) score += 4;
      if (!isMainSoup && (candSoup || candVeg || candLight)) score += 4;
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

  const shortRegion = recipe.region?.split(" / ")[0] || "Luzon";
  const shortMethod = recipe.cookingMethod?.split(" / ")[0] || "Lutong Bahay";
  const shortDifficulty = SHORT_DIFFICULTY[recipe.difficulty] || "Easy";

  return (
    <div className="w-full max-w-[1120px] mx-auto px-4 sm:px-8 pt-5 pb-16">
      {/* Top Back link */}
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 min-h-[44px] text-xs font-bold text-[#57534E] hover:text-[#1C1917] mb-3 transition-colors cursor-pointer bg-transparent border-0 px-0"
      >
        <svg
          width="15"
          height="15"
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

      {/* HERO WHITE CARD (Clean photo, zero nested stat/method boxes) */}
      <section className="bg-white border border-[#EAE4D8] rounded-[20px] p-5 sm:p-7 shadow-sm mb-6">
        <div className="grid grid-cols-1 lg:grid-cols-[430px_1fr] gap-6 sm:gap-7 items-start">
          {/* Left: Unobstructed Dish Photo */}
          <div>
            <RecipeCover
              recipe={recipe}
              className="h-[240px] sm:h-[320px]"
              roundedClass="rounded-[16px]"
              scrim="none"
              priority
            />
            {recipe.imageCredit && (
              <p className="mt-2 text-xs text-[#57534E] truncate">{recipe.imageCredit}</p>
            )}
          </div>

          {/* Right: Title, Subtle Context, Description, Hairline Facts, Save CTA */}
          <div className="flex flex-col">
            <h1 className="text-2xl sm:text-[36px] font-display font-bold text-[#1C1917] tracking-tight leading-[1.12]">
              {titlePrefix}
              <span className="text-[#B45309]">{titleHighlight}</span>
            </h1>

            <p className="mt-2 text-xs font-semibold text-[#57534E]">
              <span>{shortRegion}</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span>{recipe.mealType || "Lunch"}</span>
              {recipe.spiceLevel && recipe.spiceLevel !== "Mild" && (
                <>
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span className="text-[#B45309]">{recipe.spiceLevel} Spice</span>
                </>
              )}
            </p>

            <p className="mt-3 text-sm text-[#57534E] leading-relaxed max-w-[62ch]">
              {recipe.description}
            </p>

            {/* Hairline-Separated 4-Column Kitchen Facts (No Nested Cards) */}
            <dl className="mt-5 pt-5 border-t border-[#EAE4D8] grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div title="Estimated Philippine wet market cost per serving">
                <dt className="text-xs text-[#57534E]">Market Est.</dt>
                <dd className="mt-0.5 text-sm font-bold text-[#B45309] tabular-nums">
                  ₱{perServingCost}
                  <span className="text-xs font-normal text-[#57534E]">/pax</span>
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#57534E]">Prep &amp; Cook</dt>
                <dd className="mt-0.5 text-sm font-bold text-[#1C1917] tabular-nums">
                  {totalMins} mins
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#57534E]">Calories</dt>
                <dd className="mt-0.5 text-sm font-bold text-[#1C1917] tabular-nums">
                  {recipe.caloriesPerServing}{" "}
                  <span className="text-xs font-normal text-[#57534E]">kcal</span>
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#57534E]">Method &amp; Level</dt>
                <dd className="mt-0.5 text-sm font-bold text-[#1C1917]">
                  {shortMethod} · {shortDifficulty}
                </dd>
              </div>
            </dl>

            {/* Save CTA + Collection Picker */}
            <div className="mt-6 flex flex-wrap items-center gap-3">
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
          </div>
        </div>
      </section>

      {/* Mobile Sticky 2-Tab Switch: Ingredients | Steps */}
      <div
        role="tablist"
        aria-label="Recipe cooking sections"
        className="lg:hidden sticky top-[68px] z-20 mb-4 p-1 rounded-2xl bg-[#FAF7F2]/95 backdrop-blur-md border border-[#EAE4D8] grid grid-cols-2 gap-1 shadow-xs"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === "ingredients"}
          onClick={() => setMobileTab("ingredients")}
          className={`min-h-[44px] rounded-xl text-xs font-bold transition-colors cursor-pointer border-0 tabular-nums ${
            mobileTab === "ingredients"
              ? "bg-white text-[#1C1917] shadow-xs"
              : "bg-transparent text-[#57534E]"
          }`}
        >
          Ingredients ({ingredients.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === "steps"}
          onClick={() => setMobileTab("steps")}
          className={`min-h-[44px] rounded-xl text-xs font-bold transition-colors cursor-pointer border-0 tabular-nums ${
            mobileTab === "steps"
              ? "bg-white text-[#1C1917] shadow-xs"
              : "bg-transparent text-[#57534E]"
          }`}
        >
          Steps ({instructions.length})
        </button>
      </div>

      {/* 2-COLUMN COOKING WORKSPACE: INGREDIENTS | STEP-BY-STEP + SIBLING NANAY TIP */}
      <section className="grid grid-cols-1 lg:grid-cols-[380px_1fr] gap-6 items-start">
        {/* Left Column: Ingredients Checklist */}
        <div className={mobileTab === "ingredients" ? "block" : "hidden lg:block"}>
          <div className="bg-white border border-[#EAE4D8] rounded-[20px] p-5 sm:p-6 shadow-sm">
            <div className="flex items-center justify-between gap-2 mb-2">
              <h2 className="text-base font-display font-bold text-[#1C1917]">Ingredients</h2>
              <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[#FAF7F2] border border-[#EAE4D8]">
                <button
                  type="button"
                  onClick={() => setPax((p) => Math.max(1, p - 1))}
                  aria-label="Decrease servings"
                  className="w-11 h-11 rounded-full bg-white border border-[#D6CEC0] text-[#1C1917] hover:border-[#F59E0B] hover:text-[#B45309] grid place-items-center text-base font-bold cursor-pointer press-scale"
                >
                  −
                </button>
                <span className="text-xs font-bold text-[#1C1917] min-w-[52px] text-center tabular-nums">
                  {pax} pax
                </span>
                <button
                  type="button"
                  onClick={() => setPax((p) => Math.min(20, p + 1))}
                  aria-label="Increase servings"
                  className="w-11 h-11 rounded-full bg-white border border-[#D6CEC0] text-[#1C1917] hover:border-[#F59E0B] hover:text-[#B45309] grid place-items-center text-base font-bold cursor-pointer press-scale"
                >
                  +
                </button>
              </div>
            </div>

            <div className="mb-3 pb-3 border-b border-[#EAE4D8] text-xs text-[#57534E] tabular-nums">
              Est. total for {pax} pax:{" "}
              <strong className="font-bold text-[#B45309]">₱{scaledTotalCost}</strong>
            </div>

            <div className="divide-y divide-[#EAE4D8]">
              {ingredients.map((ing, idx) => {
                const checked = Boolean(checkedIngredients[idx]);
                return (
                  <label
                    key={`${ing.name}-${idx}`}
                    className="min-h-[44px] flex items-center justify-between gap-3 py-2.5 px-1 cursor-pointer hover:bg-[#FAF7F2]/60 transition-colors"
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setCheckedIngredients((prev) => ({ ...prev, [idx]: !prev[idx] }))
                        }
                        className="w-5 h-5 rounded accent-emerald-700 cursor-pointer shrink-0"
                      />
                      <span
                        className={`text-sm leading-snug ${
                          checked ? "line-through text-[#57534E]" : "text-[#1C1917] font-medium"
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
        </div>

        {/* Right Column: Step-by-Step Instructions + Sibling Nanay's Tip Card */}
        <div className={`space-y-5 ${mobileTab === "steps" ? "block" : "hidden lg:block"}`}>
          <div className="bg-white border border-[#EAE4D8] rounded-[20px] p-5 sm:p-7 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#EAE4D8]">
              <div>
                <h2 className="text-lg font-display font-bold text-[#1C1917]">
                  Step-by-Step Instructions
                </h2>
                <p className="text-xs text-[#57534E] mt-0.5">
                  Tap any step as you cook to mark it done
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs font-semibold text-[#57534E] tabular-nums">
                  {completedCount}/{instructions.length} done
                </span>
                {completedCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setCompletedSteps({})}
                    className="min-h-[36px] px-2 text-xs font-bold text-[#B45309] hover:underline bg-transparent border-0 cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>

            <ol className="divide-y divide-[#EAE4D8] list-none p-0 m-0">
              {instructions.map((step, idx) => {
                const done = Boolean(completedSteps[idx]);
                return (
                  <li key={idx}>
                    <button
                      type="button"
                      aria-pressed={done}
                      onClick={() =>
                        setCompletedSteps((prev) => ({ ...prev, [idx]: !prev[idx] }))
                      }
                      className={`w-full min-h-[48px] text-left flex items-start gap-3.5 py-4 px-2 bg-transparent border-0 transition-colors cursor-pointer ${
                        done ? "opacity-75" : "hover:bg-[#FAF7F2]/70"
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
                      <div className="flex-1 min-w-0 max-w-[65ch]">
                        <div
                          className={`text-xs font-bold mb-1 ${
                            done ? "text-emerald-800 line-through" : "text-[#1C1917]"
                          }`}
                        >
                          Step {idx + 1}
                        </div>
                        <p
                          className={`text-sm leading-relaxed m-0 ${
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
          </div>

          {/* Sibling Nanay's Cooking Tip Card (Never nested inside Steps card) */}
          <div className="rounded-[20px] bg-[#FDF8EE] border border-[#FDE68A] p-5 flex items-start gap-3.5">
            <span
              aria-hidden="true"
              className="w-9 h-9 rounded-full bg-[#FEF3C7] border border-[#F59E0B]/40 text-[#B45309] grid place-items-center shrink-0 mt-0.5"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
              >
                <path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z" />
              </svg>
            </span>
            <div className="max-w-[65ch]">
              <h3 className="text-sm font-display font-bold text-[#1C1917] mb-1">
                Nanay&apos;s Cooking Tip
              </h3>
              <p className="text-sm text-[#57534E] leading-relaxed m-0">{tipText}</p>
            </div>
          </div>
        </div>
      </section>

      {/* COLLAPSIBLE NUTRITION & DIETARY SUMMARY (Below cooking content, collapsed by default) */}
      <section className="mt-6 bg-white border border-[#EAE4D8] rounded-[20px] p-5 sm:px-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-display font-bold text-[#1C1917]">
              Nutrition &amp; Dietary Info{" "}
              <span className="font-sans font-normal text-xs text-[#57534E]">(per serving)</span>
            </h2>
            <p className="mt-1 text-xs text-[#57534E] tabular-nums">
              <strong className="text-[#1C1917]">{macros.calories} kcal</strong>
              <span className="mx-1.5" aria-hidden="true">·</span>
              Protein <strong className="text-[#1C1917]">{macros.protein}g</strong>
              <span className="mx-1.5" aria-hidden="true">·</span>
              Carbs <strong className="text-[#1C1917]">{macros.carbs}g</strong>
              <span className="mx-1.5" aria-hidden="true">·</span>
              Fat <strong className="text-[#1C1917]">{macros.fat}g</strong>
            </p>
          </div>

          {tagCount > 0 && (
            <button
              type="button"
              aria-expanded={showNutritionDetails}
              onClick={() => setShowNutritionDetails((v) => !v)}
              className="min-h-[44px] px-4 rounded-full bg-[#FAF7F2] hover:bg-[#F5EFE3] border border-[#EAE4D8] text-xs font-bold text-[#1C1917] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>
                {showNutritionDetails
                  ? "Hide dietary & health tags"
                  : `Show dietary & health tags (${tagCount})`}
              </span>
              <span aria-hidden="true">{showNutritionDetails ? "▴" : "▾"}</span>
            </button>
          )}
        </div>

        {showNutritionDetails && tagCount > 0 && (
          <div className="mt-4 pt-4 border-t border-[#EAE4D8] space-y-3 motion-panel">
            <div className="flex flex-wrap gap-2">
              {(recipe.dietaryTags || []).map((tag) => (
                <span
                  key={tag}
                  className="px-3 py-1 rounded-full bg-[#FDF8EE] border border-[#FDE68A] text-[#92400E] text-xs font-semibold"
                >
                  {tag}
                </span>
              ))}
              {(recipe.comorbidityFriendly || []).map((cid) => (
                <span
                  key={cid}
                  className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold"
                >
                  ✓ {COMORBIDITY_LABELS[cid] || cid}-friendly
                </span>
              ))}
            </div>
            <p className="text-xs text-[#57534E] m-0">
              Estimated values for reference only, based on standard Philippine home portions.
            </p>
          </div>
        )}
      </section>

      {/* COMPLETE YOUR MEAL (Clean 4-Card Companion Grid, Zero Photo Badges) */}
      {companionRecipes.length > 0 && (
        <section className="mt-12 pt-10 border-t border-[#EAE4D8]">
          <h2 className="text-xl sm:text-2xl font-display font-bold text-[#1C1917] tracking-tight">
            Complete Your <span className="text-[#B45309]">Meal</span>
          </h2>
          <p className="mt-1.5 text-sm text-[#57534E] max-w-[540px]">
            Balance your hapag-kainan with a vegetable side, comforting sabaw, or complementary dish.
          </p>

          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {companionRecipes.map((item) => {
              const mins = (Number(item.prepTimeMins) || 0) + (Number(item.cookTimeMins) || 0);
              const perPax = Math.max(
                15,
                Math.round(
                  (Number(item.estimatedCostPhp) || 0) / Math.max(1, Number(item.servings) || 2)
                )
              );
              return (
                <article
                  key={item.id}
                  className="group relative bg-white border border-[#EAE4D8] hover:border-[#F59E0B]/70 rounded-[20px] overflow-hidden shadow-sm hover-card flex flex-col"
                >
                  <RecipeCover
                    recipe={item}
                    className="h-[152px]"
                    roundedClass="rounded-none"
                    scrim="none"
                    imgClassName="group-hover:scale-105"
                  />
                  <div className="p-4 flex-1 flex flex-col justify-between gap-1.5">
                    <h3 className="text-[15px] font-display font-bold text-[#1C1917] leading-snug line-clamp-1">
                      <button
                        type="button"
                        onClick={() => onSelectRecipe?.(item)}
                        className="text-left bg-transparent border-0 p-0 text-inherit font-inherit cursor-pointer group-hover:text-[#B45309] transition-colors after:content-[''] after:absolute after:inset-0"
                      >
                        {item.title}
                      </button>
                    </h3>
                    <div className="flex items-center gap-1.5 text-xs text-[#57534E] tabular-nums">
                      <span>{mins} mins</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.caloriesPerServing} kcal</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-bold text-[#B45309]">₱{perPax}/pax</span>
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
