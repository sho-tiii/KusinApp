import { useEffect, useMemo, useState } from "react";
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
import RecipeCover from "./RecipeCover";
import RecipeDetailModal from "./RecipeDetailModal";

const DIFFICULTY_LABELS = {
  beginner: "Beginner",
  intermediate: "Home Cook",
  advanced: "Confident",
};

/**
 * US-04 (Web): Comprehensive, search-focused Filipino recipe database interface
 * connected to Firebase Realtime Database with graceful starter fallback,
 * verified free cover photography, preset filter handoff, and bookmark sync.
 */
export default function RecipeCatalog({
  currentUser,
  userProfile,
  recipes: providedRecipes = null,
  loadingRecipes: providedLoading = false,
  usingStarterFallback: providedFallback = false,
  dbError: providedError = "",
  initialPreset = null,
  savedRecipesMap = {},
  collections = [],
  onToggleSave,
  onAssignCollection,
  onReturnHome,
  onOpenAuth,
}) {
  const [localRecipes, setLocalRecipes] = useState([]);
  const [localLoading, setLocalLoading] = useState(providedRecipes === null);
  const [localError, setLocalError] = useState("");

  const [search, setSearch] = useState(() => initialPreset?.search ?? "");
  const [mealType, setMealType] = useState(() => initialPreset?.mealType ?? "All");
  const [region, setRegion] = useState(() => initialPreset?.region ?? "All");
  const [difficulty, setDifficulty] = useState(() => initialPreset?.difficulty ?? "All");
  const [cookingMethod, setCookingMethod] = useState(() => initialPreset?.cookingMethod ?? "All");
  const [selectedDietary, setSelectedDietary] = useState(() =>
    Array.isArray(initialPreset?.dietary) ? initialPreset.dietary : []
  );
  const [selectedComorbidity, setSelectedComorbidity] = useState(
    () => initialPreset?.comorbidity ?? "All"
  );
  const [maxCalories, setMaxCalories] = useState(() => initialPreset?.maxCalories ?? "");
  const [matchMyProfile, setMatchMyProfile] = useState(() =>
    Boolean(initialPreset?.matchMyProfile)
  );
  const [sortBy, setSortBy] = useState(() => initialPreset?.sortBy ?? "recommended");

  const [selectedRecipe, setSelectedRecipe] = useState(null);

  const onboarding = userProfile?.onboarding || null;

  // Subscribe only if parent did not already pass shared recipes
  useEffect(() => {
    if (providedRecipes !== null) return undefined;
    const unsub = subscribeRecipes(
      (list) => {
        setLocalRecipes(list);
        setLocalLoading(false);
        setLocalError("");
      },
      {
        includeDrafts: false,
        onError: (err) => {
          setLocalError(err?.message || "Showing offline starter catalog.");
          setLocalLoading(false);
        },
      }
    );
    return () => unsub();
  }, [providedRecipes]);

  const loading = providedRecipes !== null ? providedLoading : localLoading;
  const dbError = providedRecipes !== null ? providedError : localError;
  const usingStarterFallback =
    providedRecipes !== null ? providedFallback : !localLoading && localRecipes.length === 0;
  const sourceRecipes =
    providedRecipes !== null
      ? providedRecipes
      : usingStarterFallback
      ? STARTER_RECIPES
      : localRecipes;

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

  return (
    <div className="w-full max-w-[1160px] mx-auto pb-8">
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

          <div className="flex flex-wrap items-center gap-2.5 self-start md:self-auto">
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
            {!currentUser ? (
              <button
                type="button"
                onClick={() =>
                  onOpenAuth
                    ? onOpenAuth("login", "Sign in to personalize recommendations and save your favorite dishes.")
                    : onReturnHome?.()
                }
                className="h-10 px-5 rounded-full bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold transition-all cursor-pointer"
              >
                Sign In to Personalize
              </button>
            ) : (
              <button
                type="button"
                onClick={onReturnHome}
                className="h-10 px-5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-extrabold transition-all cursor-pointer"
              >
                ← Back to Home
              </button>
            )}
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
          {DIETARY_TAG_OPTIONS.map((tag) => {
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
              <strong>Starter Catalog Active:</strong>{" "}
              {dbError
                ? "Could not reach live Firebase recipes — showing built-in Filipino starter recipes."
                : "Showing 16 curated Filipino starter recipes. Admins can seed or add custom recipes in the Admin Portal."}
            </span>
          </div>
        )}
      </div>

      {/* Results Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 mb-4">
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
              className="h-80 rounded-3xl bg-white border border-slate-200 overflow-hidden animate-pulse"
            >
              <div className="h-44 bg-slate-200" />
              <div className="p-5">
                <div className="h-4 w-3/4 bg-slate-200 rounded mb-2" />
                <div className="h-3 w-full bg-slate-100 rounded mb-1.5" />
                <div className="h-3 w-5/6 bg-slate-100 rounded" />
              </div>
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
            const saved = Boolean(savedRecipesMap[r.id]);
            return (
              <article
                key={r.id || r.title}
                className="rounded-3xl border border-slate-200 bg-white hover:border-amber-400 hover:shadow-card transition-all overflow-hidden flex flex-col justify-between group"
              >
                <div>
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setSelectedRecipe(r)}
                      className="block w-full text-left cursor-pointer"
                    >
                      <RecipeCover recipe={r} className="h-44" roundedClass="rounded-none" />
                    </button>

                    {typeof onToggleSave === "function" && (
                      <button
                        type="button"
                        onClick={() => onToggleSave(r)}
                        aria-label={saved ? "Remove from saved recipes" : "Save recipe"}
                        className={`absolute top-3 right-3 w-9 h-9 rounded-full grid place-items-center shadow-sm transition-all cursor-pointer ${
                          saved
                            ? "bg-amber-500 text-white"
                            : "bg-white/90 hover:bg-white text-slate-800"
                        }`}
                      >
                        <svg
                          width="15"
                          height="15"
                          viewBox="0 0 24 24"
                          fill={saved ? "currentColor" : "none"}
                          stroke="currentColor"
                          strokeWidth="2.3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                        </svg>
                      </button>
                    )}

                    {onboarding && r._matchScore >= 60 && (
                      <span className="absolute bottom-3 left-3 px-2.5 py-0.5 rounded-full bg-emerald-600/95 text-white text-[10.5px] font-extrabold">
                        {r._matchScore}% Match
                      </span>
                    )}
                  </div>

                  <div className="p-5 pb-3">
                    <button
                      type="button"
                      onClick={() => setSelectedRecipe(r)}
                      className="text-left block w-full cursor-pointer"
                    >
                      <h2 className="text-lg font-extrabold text-slate-900 group-hover:text-amber-700 transition-colors leading-snug">
                        {r.title}
                      </h2>
                    </button>

                    <p className="text-xs text-slate-600 leading-relaxed mt-1.5 line-clamp-2">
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
                </div>

                <div className="px-5 pb-5 pt-3 border-t border-slate-100">
                  <div className="flex flex-wrap gap-1.5 mb-2.5">
                    <span className="px-2 py-0.5 rounded-md bg-amber-50 text-[10.5px] font-bold text-amber-800">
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
                    <span className="text-slate-500">
                      {(r.ingredients || []).length} ingredients · {r.servings} srv
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedRecipe(r)}
                      className="text-amber-700 hover:text-amber-800 group-hover:translate-x-0.5 transition-transform cursor-pointer"
                    >
                      View Recipe →
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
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
    </div>
  );
}
