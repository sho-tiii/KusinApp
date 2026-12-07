import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  COOKING_METHODS,
  COMORBIDITY_OPTIONS,
  DIETARY_TAG_OPTIONS,
  DIFFICULTY_LEVELS,
  MEAL_TYPES,
  RECIPE_REGIONS,
  STARTER_RECIPES,
} from "../../data/starterRecipes";
import { scoreRecipeForUser, subscribeRecipes } from "../../services/recipeService";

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
 * US-04 (Web): Comprehensive, search-focused Filipino recipe database interface
 * connected to Firebase Realtime Database with graceful starter fallback.
 */
export default function RecipeCatalog({ currentUser, userProfile, onReturnHome }) {
  const [dbRecipes, setDbRecipes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dbError, setDbError] = useState("");

  const [search, setSearch] = useState("");
  const [mealType, setMealType] = useState("All");
  const [region, setRegion] = useState("All");
  const [difficulty, setDifficulty] = useState("All");
  const [cookingMethod, setCookingMethod] = useState("All");
  const [selectedDietary, setSelectedDietary] = useState([]);
  const [selectedComorbidity, setSelectedComorbidity] = useState("All");
  const [maxCalories, setMaxCalories] = useState("");
  const [matchMyProfile, setMatchMyProfile] = useState(false);
  const [sortBy, setSortBy] = useState("recommended");

  const [selectedRecipe, setSelectedRecipe] = useState(null);
  const [scaleMultiplier, setScaleMultiplier] = useState(1);
  const [checkedIngredients, setCheckedIngredients] = useState({});

  const onboarding = userProfile?.onboarding || null;

  useEffect(() => {
    const unsub = subscribeRecipes(
      (list) => {
        setDbRecipes(list);
        setLoading(false);
        setDbError("");
      },
      {
        includeDrafts: false,
        onError: (err) => {
          setDbError(err?.message || "Showing offline starter catalog.");
          setLoading(false);
        },
      }
    );
    return () => unsub();
  }, []);

  const usingStarterFallback = !loading && dbRecipes.length === 0;
  const sourceRecipes = usingStarterFallback ? STARTER_RECIPES : dbRecipes;

  const toggleDietary = (tag) => {
    setSelectedDietary((prev) =>
      prev.includes(tag) ? prev.filter((x) => x !== tag) : [...prev, tag]
    );
  };

  const resetFilters = () => {
    setSearch("");
    setMealType("All");
    setRegion("All");
    setDifficulty("All");
    setCookingMethod("All");
    setSelectedDietary([]);
    setSelectedComorbidity("All");
    setMaxCalories("");
    setMatchMyProfile(false);
    setSortBy("recommended");
  };

  const hasActiveFilters = Boolean(
    search.trim() ||
      mealType !== "All" ||
      region !== "All" ||
      difficulty !== "All" ||
      cookingMethod !== "All" ||
      selectedDietary.length > 0 ||
      selectedComorbidity !== "All" ||
      maxCalories ||
      matchMyProfile
  );

  const filteredRecipes = useMemo(() => {
    const q = search.trim().toLowerCase();
    const maxCalNum = parseInt(maxCalories, 10) || 0;
    const userDiets = Array.isArray(onboarding?.dietaryRestrictions)
      ? onboarding.dietaryRestrictions
      : [];
    const userConds = (Array.isArray(onboarding?.comorbidities)
      ? onboarding.comorbidities
      : []
    ).filter((c) => c !== "none");

    return sourceRecipes
      .map((recipe) => {
        const match = onboarding ? scoreRecipeForUser(recipe, onboarding) : { score: 0, reasons: [] };
        return { ...recipe, _matchScore: match.score, _matchReasons: match.reasons };
      })
      .filter((r) => {
        if (q) {
          const hay = [
            r.title,
            r.description,
            r.region,
            r.mealType,
            r.cookingMethod,
            ...(r.dietaryTags || []),
            ...(r.ingredients || []).map((i) => i.name),
          ]
            .join(" ")
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        if (mealType !== "All" && r.mealType !== mealType) return false;
        if (region !== "All" && r.region !== region) return false;
        if (difficulty !== "All" && r.difficulty !== difficulty) return false;
        if (cookingMethod !== "All" && r.cookingMethod !== cookingMethod) return false;
        if (maxCalNum > 0 && Number(r.caloriesPerServing) > maxCalNum) return false;
        if (
          selectedComorbidity !== "All" &&
          !(r.comorbidityFriendly || []).includes(selectedComorbidity)
        ) {
          return false;
        }
        if (selectedDietary.length > 0) {
          const tags = r.dietaryTags || [];
          if (!selectedDietary.every((d) => tags.includes(d))) return false;
        }
        if (matchMyProfile && onboarding) {
          const tags = r.dietaryTags || [];
          const conds = r.comorbidityFriendly || [];
          if (userDiets.length > 0 && !userDiets.every((d) => tags.includes(d))) return false;
          if (userConds.length > 0 && !userConds.every((c) => conds.includes(c))) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "calories_asc") return (a.caloriesPerServing || 0) - (b.caloriesPerServing || 0);
        if (sortBy === "time_asc") {
          return (
            (a.prepTimeMins || 0) + (a.cookTimeMins || 0) - ((b.prepTimeMins || 0) + (b.cookTimeMins || 0))
          );
        }
        if (sortBy === "cost_asc") return (a.estimatedCostPhp || 0) - (b.estimatedCostPhp || 0);
        if (onboarding) return b._matchScore - a._matchScore;
        return (a.title || "").localeCompare(b.title || "");
      });
  }, [
    sourceRecipes,
    search,
    mealType,
    region,
    difficulty,
    cookingMethod,
    selectedDietary,
    selectedComorbidity,
    maxCalories,
    matchMyProfile,
    sortBy,
    onboarding,
  ]);

  const openRecipeDetail = (recipe) => {
    setSelectedRecipe(recipe);
    setScaleMultiplier(1);
    setCheckedIngredients({});
  };

  return (
    <div className="w-full max-w-[1160px] mx-auto">
      {/* Hero & Search Card */}
      <div className="bg-white border border-slate-200 rounded-3xl shadow-card p-6 sm:p-8 mb-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <div>
            <div className="text-xs font-extrabold tracking-widest uppercase text-amber-700 mb-1.5">
              KusinApp Filipino Recipe Database
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Explore Homestyle Filipino Recipes
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Search by dish name, ingredient, region, dietary needs, or health condition to find the right meal for your table.
            </p>
          </div>

          <div className="flex items-center gap-2.5 self-start md:self-auto">
            {onboarding && (
              <button
                type="button"
                onClick={() => setMatchMyProfile((v) => !v)}
                className={`h-10 px-4 rounded-full text-xs font-extrabold border transition-all cursor-pointer ${
                  matchMyProfile
                    ? "bg-emerald-600 border-emerald-600 text-white shadow-sm"
                    : "bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100"
                }`}
              >
                {matchMyProfile ? "✓ Matched to My Profile" : "Match My Kusina Profile"}
              </button>
            )}
            <button
              type="button"
              onClick={onReturnHome}
              className="h-10 px-5 rounded-full bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold transition-all cursor-pointer"
            >
              {currentUser ? "Back to My Profile" : "Sign In to Personalize"}
            </button>
          </div>
        </div>

        {/* Search + Sort Bar */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 mb-4">
          <div className="md:col-span-6 relative">
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search recipes, ingredients (e.g. malunggay, bangus, tokwa), or region..."
              className="w-full h-12 pl-10 pr-4 bg-slate-50 focus:bg-white border border-slate-200 rounded-2xl text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-amber-500 focus:shadow-amber-ring transition-all"
            />
          </div>

          <div className="md:col-span-3">
            <select
              aria-label="Filter by region"
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              className="w-full h-12 px-3.5 bg-slate-50 focus:bg-white border border-slate-200 rounded-2xl text-sm font-medium text-slate-800 outline-none focus:border-amber-500 cursor-pointer"
            >
              <option value="All">All Regions</option>
              {RECIPE_REGIONS.map((reg) => (
                <option key={reg} value={reg}>
                  {reg}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              aria-label="Sort recipes"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="w-full h-12 px-3.5 bg-slate-50 focus:bg-white border border-slate-200 rounded-2xl text-sm font-medium text-slate-800 outline-none focus:border-amber-500 cursor-pointer"
            >
              <option value="recommended">Sort: {onboarding ? "Best Profile Match" : "A – Z"}</option>
              <option value="calories_asc">Calories: Lowest First</option>
              <option value="time_asc">Cook Time: Fastest First</option>
              <option value="cost_asc">Budget: Lowest Est. Cost</option>
            </select>
          </div>
        </div>

        {/* Meal Type Pills + Secondary Filters */}
        <div className="flex flex-wrap items-center gap-2 mb-4">
          {["All", ...MEAL_TYPES].map((mt) => (
            <button
              key={mt}
              type="button"
              onClick={() => setMealType(mt)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                mealType === mt
                  ? "bg-slate-900 border-slate-900 text-white"
                  : "bg-white border-slate-200 text-slate-600 hover:border-slate-300"
              }`}
            >
              {mt === "All" ? "All Meals" : mt}
            </button>
          ))}

          <div className="h-5 w-px bg-slate-200 mx-1 hidden sm:block" />

          <select
            aria-label="Filter by difficulty"
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value)}
            className="h-8 px-3 bg-slate-50 border border-slate-200 rounded-full text-xs font-semibold text-slate-700 outline-none focus:border-amber-500 cursor-pointer"
          >
            <option value="All">Any Skill</option>
            {DIFFICULTY_LEVELS.map((d) => (
              <option key={d.value} value={d.value}>
                {d.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by cooking method"
            value={cookingMethod}
            onChange={(e) => setCookingMethod(e.target.value)}
            className="h-8 px-3 bg-slate-50 border border-slate-200 rounded-full text-xs font-semibold text-slate-700 outline-none focus:border-amber-500 cursor-pointer"
          >
            <option value="All">Any Method</option>
            {COOKING_METHODS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by health condition"
            value={selectedComorbidity}
            onChange={(e) => setSelectedComorbidity(e.target.value)}
            className="h-8 px-3 bg-slate-50 border border-slate-200 rounded-full text-xs font-semibold text-slate-700 outline-none focus:border-amber-500 cursor-pointer"
          >
            <option value="All">All Health Profiles</option>
            {COMORBIDITY_OPTIONS.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>

          <input
            type="number"
            min="100"
            step="50"
            value={maxCalories}
            onChange={(e) => setMaxCalories(e.target.value)}
            placeholder="Max kcal"
            className="w-24 h-8 px-3 bg-slate-50 border border-slate-200 rounded-full text-xs font-semibold text-slate-700 outline-none focus:border-amber-500"
          />

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="h-8 px-3 rounded-full text-xs font-bold text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 cursor-pointer"
            >
              Reset Filters
            </button>
          )}
        </div>

        {/* Dietary Filter Chips */}
        <div className="flex flex-wrap gap-1.5">
          {DIETARY_TAG_OPTIONS.slice(0, 8).map((tag) => {
            const active = selectedDietary.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                onClick={() => toggleDietary(tag)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                  active
                    ? "bg-amber-50 border-amber-500 text-amber-800"
                    : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-white"
                }`}
              >
                {active ? "✓ " : ""}
                {tag}
              </button>
            );
          })}
        </div>

        {(usingStarterFallback || dbError) && (
          <div className="mt-4 px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong>Preview Catalog Active:</strong>{" "}
              {dbError
                ? "Could not reach live Firebase recipes — showing built-in Filipino starter recipes."
                : "No published recipes in Firebase yet — showing 16 starter Filipino recipes. Admins can seed them directly from the Admin Portal."}
            </span>
          </div>
        )}
      </div>

      {/* Results Header */}
      <div className="flex items-center justify-between px-1 mb-4">
        <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">
          {loading
            ? "Loading Filipino recipes..."
            : `Showing ${filteredRecipes.length} of ${sourceRecipes.length} published recipes`}
        </div>
        {onboarding && (
          <div className="text-xs font-semibold text-amber-700">
            Personalized for {onboarding.vegTexture || "Balanced"} veggies · {onboarding.spiceLevel || "Mild"} spice
          </div>
        )}
      </div>

      {/* Recipe Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="h-60 rounded-3xl bg-white border border-slate-200 p-6 animate-pulse"
            >
              <div className="h-3 w-24 bg-slate-200 rounded mb-3" />
              <div className="h-5 w-3/4 bg-slate-200 rounded mb-2" />
              <div className="h-3 w-full bg-slate-100 rounded mb-1.5" />
              <div className="h-3 w-5/6 bg-slate-100 rounded" />
            </div>
          ))}
        </div>
      ) : filteredRecipes.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-3xl p-10 text-center shadow-sm">
          <h2 className="text-lg font-extrabold text-slate-900">No matching recipes found</h2>
          <p className="text-sm text-slate-500 mt-1">
            Try clearing a few dietary filters, increasing max calories, or searching a broader keyword.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 h-10 px-5 rounded-full bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold cursor-pointer"
          >
            Clear All Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredRecipes.map((r) => {
            const totalTime = (Number(r.prepTimeMins) || 0) + (Number(r.cookTimeMins) || 0);
            return (
              <button
                key={r.id || r.title}
                type="button"
                onClick={() => openRecipeDetail(r)}
                className="text-left p-5 rounded-3xl border border-slate-200 bg-white hover:border-amber-400 hover:shadow-card transition-all flex flex-col justify-between cursor-pointer group"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-[11px] font-extrabold text-amber-800">
                      {r.mealType || "Meal"}
                    </span>
                    <span className="text-[11px] font-bold text-slate-500">
                      {r.region}
                    </span>
                  </div>

                  <h2 className="text-lg font-extrabold text-slate-900 group-hover:text-amber-700 transition-colors leading-snug">
                    {r.title}
                  </h2>

                  <p className="text-xs text-slate-600 leading-relaxed mt-1.5 line-clamp-3">
                    {r.description}
                  </p>

                  {/* Key metrics strip */}
                  <div className="grid grid-cols-3 gap-2 mt-4 p-2.5 rounded-2xl bg-[#FAF8F4] border border-slate-100 text-center">
                    <div>
                      <div className="text-[10px] font-bold uppercase text-slate-400">Calories</div>
                      <div className="text-xs font-extrabold text-slate-900">
                        {r.caloriesPerServing} kcal
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-bold uppercase text-slate-400">Time</div>
                      <div className="text-xs font-extrabold text-slate-900">{totalTime} min</div>
                    </div>
                    <div>
                      <div className="text-[10px] font-bold uppercase text-slate-400">Est. Cost</div>
                      <div className="text-xs font-extrabold text-emerald-700">
                        ₱{r.estimatedCostPhp}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100">
                  <div className="flex flex-wrap gap-1.5 mb-2.5">
                    <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-[10.5px] font-bold text-indigo-700">
                      {DIFFICULTY_LABELS[r.difficulty] || r.difficulty}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 text-[10.5px] font-bold text-slate-700">
                      {r.cookingMethod}
                    </span>
                    {(r.dietaryTags || []).slice(0, 2).map((tag) => (
                      <span
                        key={tag}
                        className="px-2 py-0.5 rounded-md bg-emerald-50 text-[10.5px] font-bold text-emerald-700"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center justify-between text-xs font-extrabold text-amber-700">
                    <span>
                      {(r.ingredients || []).length} ingredients · {r.servings} servings
                    </span>
                    <span className="group-hover:translate-x-0.5 transition-transform">
                      View Recipe →
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Recipe Detail Modal */}
      {selectedRecipe &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-sm animate-fade-in"
            onClick={() => setSelectedRecipe(null)}
            role="presentation"
          >
            <div
              className="w-full max-w-[740px] max-h-[90vh] overflow-y-auto bg-white border border-slate-200 rounded-3xl shadow-2xl p-6 sm:p-8 animate-scale-in"
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-4 mb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-1.5">
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-xs font-extrabold">
                      {selectedRecipe.mealType}
                    </span>
                    <span className="text-xs font-bold text-slate-500">
                      {selectedRecipe.region}
                    </span>
                    <span className="text-xs text-slate-300">•</span>
                    <span className="text-xs font-bold text-indigo-700">
                      {DIFFICULTY_LABELS[selectedRecipe.difficulty] || selectedRecipe.difficulty}
                    </span>
                  </div>
                  <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
                    {selectedRecipe.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedRecipe(null)}
                  className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 grid place-items-center shrink-0 cursor-pointer"
                  aria-label="Close recipe details"
                >
                  ×
                </button>
              </div>

              <p className="text-sm text-slate-600 leading-relaxed mb-5">
                {selectedRecipe.description}
              </p>

              {/* Nutrition & Cooking Specs */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
                <div className="p-3 rounded-2xl bg-[#FAF8F4] border border-slate-200/80">
                  <div className="text-[10.5px] font-bold uppercase text-slate-400">Calories</div>
                  <div className="text-base font-extrabold text-slate-900">
                    {selectedRecipe.caloriesPerServing} kcal
                  </div>
                  <div className="text-[11px] text-slate-500">per serving</div>
                </div>
                <div className="p-3 rounded-2xl bg-[#FAF8F4] border border-slate-200/80">
                  <div className="text-[10.5px] font-bold uppercase text-slate-400">Est. Budget</div>
                  <div className="text-base font-extrabold text-emerald-700">
                    ₱{Math.round((selectedRecipe.estimatedCostPhp || 0) * scaleMultiplier)}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    for {(selectedRecipe.servings || 1) * scaleMultiplier} servings
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-[#FAF8F4] border border-slate-200/80">
                  <div className="text-[10.5px] font-bold uppercase text-slate-400">Prep / Cook</div>
                  <div className="text-base font-extrabold text-slate-900">
                    {selectedRecipe.prepTimeMins}m / {selectedRecipe.cookTimeMins}m
                  </div>
                  <div className="text-[11px] text-slate-500">{selectedRecipe.cookingMethod}</div>
                </div>
                <div className="p-3 rounded-2xl bg-[#FAF8F4] border border-slate-200/80">
                  <div className="text-[10.5px] font-bold uppercase text-slate-400">Style</div>
                  <div className="text-base font-extrabold text-slate-900">
                    {selectedRecipe.spiceLevel || "Mild"}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Veg: {selectedRecipe.vegTexture || "Balanced"}
                  </div>
                </div>
              </div>

              {/* Dietary & Health Condition Tags */}
              <div className="flex flex-wrap gap-1.5 mb-6">
                {(selectedRecipe.dietaryTags || []).map((t) => (
                  <span
                    key={t}
                    className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-800"
                  >
                    {t}
                  </span>
                ))}
                {(selectedRecipe.comorbidityFriendly || []).map((c) => (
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
                    Ingredients ({(selectedRecipe.ingredients || []).length})
                  </h3>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-slate-500 mr-1">Scale:</span>
                    {[1, 2, 3].map((mult) => (
                      <button
                        key={mult}
                        type="button"
                        onClick={() => setScaleMultiplier(mult)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-extrabold border cursor-pointer ${
                          scaleMultiplier === mult
                            ? "bg-amber-500 border-amber-500 text-white"
                            : "bg-white border-slate-200 text-slate-600 hover:border-slate-300"
                        }`}
                      >
                        {mult}x ({(selectedRecipe.servings || 1) * mult} srv)
                      </button>
                    ))}
                  </div>
                </div>

                <ul className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden bg-slate-50/50">
                  {(selectedRecipe.ingredients || []).map((ing, idx) => {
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
                              className={`w-4 h-4 rounded border grid place-items-center text-[10px] font-extrabold shrink-0 ${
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

              {/* Cooking Instructions */}
              <div>
                <h3 className="text-base font-extrabold text-slate-900 mb-3">
                  Cooking Instructions
                </h3>
                <ol className="space-y-3">
                  {(selectedRecipe.instructions || []).map((stepText, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#FAF8F4] border border-slate-100"
                    >
                      <span className="w-6 h-6 rounded-full bg-amber-500 text-white text-xs font-extrabold grid place-items-center shrink-0 mt-0.5">
                        {idx + 1}
                      </span>
                      <span className="text-sm text-slate-700 leading-relaxed">{stepText}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
