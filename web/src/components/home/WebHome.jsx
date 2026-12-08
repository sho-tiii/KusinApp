import { useEffect, useMemo, useState } from "react";
import { RECIPE_REGIONS } from "../../data/starterRecipes";
import { scoreRecipeForUser } from "../../services/recipeService";
import RecipeCover from "../recipes/RecipeCover";
import RecipeDetailModal from "../recipes/RecipeDetailModal";

const MOOD_PRESETS = [
  {
    id: "quick",
    title: "Quick & Easy",
    subtitle: "Ready in 35 mins or less",
    accent: "bg-amber-50 border-amber-200 hover:border-amber-400 text-amber-900",
    badge: "≤ 35 min",
    preset: { sortBy: "time_asc", search: "" },
  },
  {
    id: "budget",
    title: "Budget-Friendly",
    subtitle: "Hearty ulam for the whole table",
    accent: "bg-emerald-50 border-emerald-200 hover:border-emerald-400 text-emerald-900",
    badge: "Lowest ₱",
    preset: { sortBy: "cost_asc", dietary: ["Budget Friendly"] },
  },
  {
    id: "sabaw",
    title: "Comforting Sabaw",
    subtitle: "Warm broths for rainy days",
    accent: "bg-orange-50 border-orange-200 hover:border-orange-400 text-orange-900",
    badge: "Sabaw / Soup",
    preset: { cookingMethod: "Sabaw / Soup" },
  },
  {
    id: "protein",
    title: "High Protein",
    subtitle: "Balanced strength & energy meals",
    accent: "bg-sky-50 border-sky-200 hover:border-sky-400 text-sky-900",
    badge: "High Protein",
    preset: { dietary: ["High Protein"] },
  },
  {
    id: "healthy",
    title: "Light & Low-Cal",
    subtitle: "320 kcal or less per serving",
    accent: "bg-teal-50 border-teal-200 hover:border-teal-400 text-teal-900",
    badge: "≤ 320 kcal",
    preset: { maxCalories: "320", sortBy: "calories_asc" },
  },
];

const REGION_DESCRIPTIONS = {
  "Tagalog / Southern Luzon": "Savory ginger broths, coconut braises, and homestyle classics",
  "Central Luzon": "Tangy sampalok sinigang and comforting family staples",
  "Ilocano / Northern Luzon": "Vibrant vegetable pinakbet, monggo, and crisp garden harvests",
  Bicolano: "Rich gata-simmered dishes balanced with gentle chili warmth",
  Visayan: "Fresh grilled seafood, coastal ensalada, and clean broths",
  Mindanao: "Aromatic coastal dishes and hearty homestyle rice bowls",
  Kapampangan: "Celebrated culinary heritage and comforting everyday fare",
};

/**
 * Unified Web Home Landing & Discovery Page (Guest & Logged-in).
 * Inspired by the KusinApp Figma Guest/Logged-In Showcase with unified amber-orange CTAs,
 * regional Filipino flavor explorer, mood filters, and personalized recipe discovery.
 */
export default function WebHome({
  currentUser,
  userProfile,
  recipes = [],
  loadingRecipes = false,
  savedRecipesMap = {},
  collections = [],
  onExploreCatalog,
  onOpenAuth,
  onToggleSave,
  onAssignCollection,
  onOpenProfile,
  onStartSetup,
  onOpenMobileModal,
}) {
  const [heroSearch, setHeroSearch] = useState("");
  const [showcaseIdx, setShowcaseIdx] = useState(0);
  const [selectedRecipe, setSelectedRecipe] = useState(null);

  const onboarding = userProfile?.onboarding || null;
  const first = (
    currentUser?.displayName ||
    userProfile?.displayName ||
    currentUser?.email ||
    "Chef"
  ).split(" ")[0];

  // Featured showcase dishes (up to 6 dishes with verified real photos)
  const showcaseRecipes = useMemo(() => {
    const preferredIds = [
      "starter-chicken-adobo-gata",
      "starter-sinigang-na-bangus",
      "starter-chicken-tinola",
      "starter-pinakbet-ilocano",
      "starter-bicol-express-light",
      "starter-ginisang-monggo",
    ];
    const byId = Object.fromEntries(recipes.map((r) => [r.id, r]));
    const picked = preferredIds.map((id) => byId[id]).filter(Boolean);
    if (picked.length >= 4) return picked;
    return recipes.slice(0, 6);
  }, [recipes]);

  // Auto-rotate featured showcase smoothly every 5s
  useEffect(() => {
    if (showcaseRecipes.length <= 1) return undefined;
    const timer = setInterval(() => {
      setShowcaseIdx((prev) => (prev + 1) % showcaseRecipes.length);
    }, 5200);
    return () => clearInterval(timer);
  }, [showcaseRecipes.length]);

  const activeShowcase = showcaseRecipes[showcaseIdx % Math.max(1, showcaseRecipes.length)] || null;

  const rankedRecipes = useMemo(() => {
    return recipes
      .map((r) => {
        const match = onboarding ? scoreRecipeForUser(r, onboarding) : { score: 0, reasons: [] };
        return { ...r, _matchScore: match.score, _matchReasons: match.reasons };
      })
      .sort((a, b) => (onboarding ? b._matchScore - a._matchScore : 0));
  }, [recipes, onboarding]);

  const regionCounts = useMemo(() => {
    const counts = {};
    for (const r of recipes) {
      if (r.region) counts[r.region] = (counts[r.region] || 0) + 1;
    }
    return counts;
  }, [recipes]);

  const handleHeroSearchSubmit = (e) => {
    e.preventDefault();
    onExploreCatalog?.({ search: heroSearch.trim() });
  };

  return (
    <div className="w-full max-w-[1180px] mx-auto space-y-10 pb-8">
      {/* ================================================================= */}
      {/* PERSONALIZED STATUS BAR (Logged-in User Only)                     */}
      {/* ================================================================= */}
      {currentUser && (
        <section className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-amber-100 border border-amber-200 grid place-items-center text-lg font-extrabold text-amber-800 shrink-0">
              {first[0]?.toUpperCase() || "K"}
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight">
                Mabuhay, {first}! What are we cooking today?
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                {onboarding
                  ? `Tailored for ${onboarding.householdSize || 1} ${
                      (onboarding.householdSize || 1) > 1 ? "people" : "person"
                    } · ~${onboarding.bmr || 1800} kcal/day · ${onboarding.vegTexture || "Balanced"} veggies`
                  : "Complete your quick Kusina Setup to personalize calorie goals, allergies, and health filters."}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {!userProfile?.onboardingCompleted && (
              <button
                type="button"
                onClick={onStartSetup}
                className="h-10 px-4 rounded-full bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold shadow-sm transition-all cursor-pointer"
              >
                Complete Kusina Setup
              </button>
            )}
            <button
              type="button"
              onClick={onOpenProfile}
              className="h-10 px-4 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-extrabold transition-all cursor-pointer"
            >
              My Profile &amp; Preferences
            </button>
          </div>
        </section>
      )}

      {/* ================================================================= */}
      {/* EDITORIAL HERO + FEATURED FILIPINO DISH SHOWCASE                  */}
      {/* ================================================================= */}
      <section className="bg-white border border-slate-200/90 rounded-[32px] shadow-card overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left Editorial Column */}
        <div className="lg:col-span-6 p-7 sm:p-10 lg:p-12 flex flex-col justify-center bg-[#FCFBF7]">
          <div className="text-xs font-extrabold tracking-widest uppercase text-amber-700 mb-3">
            Lasang Pinoy sa Bawat Luto
          </div>
          <h1 className="text-3xl sm:text-4xl lg:text-[2.65rem] font-extrabold text-slate-900 tracking-tight leading-[1.12]">
            Smart Filipino Meal Planning for Every Home Kitchen.
          </h1>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed mt-4 max-w-[490px]">
            Explore regional Filipino dishes matched to your daily calorie targets, household budget, allergies, and health goals—synced in real time between KusinApp Web and Mobile.
          </p>

          {/* Direct Search Bar */}
          <form onSubmit={handleHeroSearchSubmit} className="mt-6 flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                type="text"
                value={heroSearch}
                onChange={(e) => setHeroSearch(e.target.value)}
                placeholder="Search sinigang, malunggay, adobo, bangus..."
                className="w-full h-12 pl-11 pr-4 bg-white border border-slate-200 rounded-full text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-amber-500 focus:shadow-amber-ring transition-all"
              />
            </div>
            <button
              type="submit"
              className="h-12 px-6 rounded-full bg-amber-500 hover:bg-amber-600 text-white text-sm font-extrabold shadow-[0_8px_20px_-4px_rgba(245,158,11,0.45)] transition-all cursor-pointer shrink-0"
            >
              Search Dishes
            </button>
          </form>

          {/* Secondary Action Row */}
          <div className="flex flex-wrap items-center gap-3 mt-5">
            <button
              type="button"
              onClick={() => onExploreCatalog?.({})}
              className="h-11 px-5 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-extrabold transition-all cursor-pointer"
            >
              Browse All {recipes.length || 16} Recipes →
            </button>
            {!currentUser ? (
              <button
                type="button"
                onClick={() =>
                  onOpenAuth?.(
                    "register",
                    "Create a free KusinApp account to personalize recipes for your BMI, allergies, and household."
                  )
                }
                className="h-11 px-5 rounded-full bg-white hover:bg-amber-50 border border-slate-200 hover:border-amber-300 text-slate-800 text-xs sm:text-sm font-extrabold transition-all cursor-pointer"
              >
                Sign Up Free
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenMobileModal}
                className="h-11 px-5 rounded-full bg-white hover:bg-amber-50 border border-slate-200 hover:border-amber-300 text-slate-800 text-xs sm:text-sm font-extrabold transition-all cursor-pointer"
              >
                Sync with Mobile App
              </button>
            )}
          </div>

          {/* Trust & Feature Summary Strip */}
          <div className="grid grid-cols-3 gap-3 mt-8 pt-6 border-t border-slate-200/80">
            <div>
              <div className="text-lg font-extrabold text-slate-900">{recipes.length || 16}+</div>
              <div className="text-[11.5px] font-semibold text-slate-500">Regional Dishes</div>
            </div>
            <div>
              <div className="text-lg font-extrabold text-amber-700">5 Health</div>
              <div className="text-[11.5px] font-semibold text-slate-500">Condition Filters</div>
            </div>
            <div>
              <div className="text-lg font-extrabold text-emerald-700">Real-Time</div>
              <div className="text-[11.5px] font-semibold text-slate-500">Web &amp; Mobile Sync</div>
            </div>
          </div>
        </div>

        {/* Right Showcase Carousel Column */}
        <div className="lg:col-span-6 p-5 sm:p-8 bg-white flex flex-col justify-between gap-4 border-t lg:border-t-0 lg:border-l border-slate-100">
          {activeShowcase ? (
            <>
              <div className="relative group">
                <RecipeCover
                  recipe={activeShowcase}
                  className="h-64 sm:h-80 lg:h-[340px]"
                  roundedClass="rounded-3xl"
                  showBadges={true}
                >
                  {/* Save Bookmark Top-Right */}
                  <button
                    type="button"
                    onClick={() => onToggleSave?.(activeShowcase)}
                    aria-label={
                      savedRecipesMap[activeShowcase.id]
                        ? "Remove from saved recipes"
                        : "Save recipe"
                    }
                    className={`absolute top-3 right-3 w-10 h-10 rounded-full grid place-items-center shadow-sm transition-all cursor-pointer ${
                      savedRecipesMap[activeShowcase.id]
                        ? "bg-amber-500 text-white"
                        : "bg-white/90 hover:bg-white text-slate-800"
                    }`}
                  >
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill={savedRecipesMap[activeShowcase.id] ? "currentColor" : "none"}
                      stroke="currentColor"
                      strokeWidth="2.3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                    </svg>
                  </button>

                  {/* Featured Overlay Caption */}
                  <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
                        Featured Dish
                      </div>
                      <h2 className="text-xl sm:text-2xl font-extrabold text-white leading-tight truncate drop-shadow-sm">
                        {activeShowcase.title}
                      </h2>
                      <div className="flex flex-wrap items-center gap-2.5 mt-1.5 text-xs font-bold text-white/90">
                        <span>{activeShowcase.caloriesPerServing} kcal</span>
                        <span>•</span>
                        <span>
                          {(Number(activeShowcase.prepTimeMins) || 0) +
                            (Number(activeShowcase.cookTimeMins) || 0)}{" "}
                          min
                        </span>
                        <span>•</span>
                        <span className="text-emerald-300">₱{activeShowcase.estimatedCostPhp}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedRecipe(activeShowcase)}
                      className="h-10 px-4 rounded-full bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold shadow-md shrink-0 cursor-pointer transition-colors"
                    >
                      View Recipe
                    </button>
                  </div>
                </RecipeCover>
              </div>

              {/* Showcase Selector Strip */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {showcaseRecipes.map((dish, idx) => {
                    const active = idx === showcaseIdx % showcaseRecipes.length;
                    return (
                      <button
                        key={dish.id}
                        type="button"
                        onClick={() => setShowcaseIdx(idx)}
                        className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition-all cursor-pointer ${
                          active
                            ? "bg-slate-900 border-slate-900 text-white"
                            : "bg-slate-50 border-slate-200 text-slate-600 hover:border-amber-400"
                        }`}
                      >
                        {dish.title.split(" (")[0].split(" sa ")[0].split(" with ")[0]}
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setShowcaseIdx(
                        (prev) => (prev - 1 + showcaseRecipes.length) % showcaseRecipes.length
                      )
                    }
                    aria-label="Previous featured dish"
                    className="w-8 h-8 rounded-full border border-slate-200 hover:bg-slate-100 text-slate-700 grid place-items-center cursor-pointer"
                  >
                    ‹
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowcaseIdx((prev) => (prev + 1) % showcaseRecipes.length)}
                    aria-label="Next featured dish"
                    className="w-8 h-8 rounded-full border border-slate-200 hover:bg-slate-100 text-slate-700 grid place-items-center cursor-pointer"
                  >
                    ›
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="h-80 rounded-3xl bg-slate-100 animate-pulse" />
          )}
        </div>
      </section>

      {/* ================================================================= */}
      {/* QUICK MOOD & OCCASION FILTERS                                     */}
      {/* ================================================================= */}
      <section>
        <div className="flex items-end justify-between gap-3 mb-4 px-1">
          <div>
            <div className="text-xs font-extrabold tracking-widest uppercase text-amber-700">
              Cook by Craving or Goal
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight mt-0.5">
              Quick Ways to Plan Tonight&apos;s Ulam
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onExploreCatalog?.({})}
            className="text-xs font-extrabold text-amber-700 hover:underline cursor-pointer shrink-0"
          >
            All filters →
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          {MOOD_PRESETS.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onExploreCatalog?.(m.preset)}
              className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between min-h-[112px] ${m.accent}`}
            >
              <span className="self-start px-2.5 py-0.5 rounded-full bg-white/85 text-[10.5px] font-extrabold">
                {m.badge}
              </span>
              <div className="mt-3">
                <div className="text-sm font-extrabold">{m.title}</div>
                <div className="text-xs opacity-80 mt-0.5 leading-snug">{m.subtitle}</div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* ================================================================= */}
      {/* TAILORED / POPULAR FILIPINO RECIPES GRID                          */}
      {/* ================================================================= */}
      <section>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-4 px-1">
          <div>
            <div className="text-xs font-extrabold tracking-widest uppercase text-amber-700">
              {onboarding ? "Personalized for Your Kusina" : "Popular Filipino Classics"}
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight mt-0.5">
              {onboarding ? "Top Matches for Your Health & Taste" : "Start Cooking Homestyle Favorites"}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onExploreCatalog?.({ matchMyProfile: Boolean(onboarding) })}
            className="self-start sm:self-auto h-9 px-4 rounded-full bg-white border border-slate-200 hover:border-amber-400 text-xs font-extrabold text-slate-800 transition-all cursor-pointer"
          >
            Open Full Catalog →
          </button>
        </div>

        {loadingRecipes && rankedRecipes.length === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-80 rounded-3xl bg-white border border-slate-200 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {rankedRecipes.slice(0, 6).map((r) => {
              const saved = Boolean(savedRecipesMap[r.id]);
              const totalTime = (Number(r.prepTimeMins) || 0) + (Number(r.cookTimeMins) || 0);
              return (
                <article
                  key={r.id || r.title}
                  className="bg-white border border-slate-200 rounded-3xl overflow-hidden hover:border-amber-400 hover:shadow-card transition-all flex flex-col justify-between group"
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

                      <button
                        type="button"
                        onClick={() => onToggleSave?.(r)}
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

                      {onboarding && r._matchScore >= 60 && (
                        <span className="absolute bottom-3 left-3 px-2.5 py-0.5 rounded-full bg-emerald-600/95 text-white text-[10.5px] font-extrabold shadow-sm">
                          {r._matchScore}% Profile Match
                        </span>
                      )}
                    </div>

                    <div className="p-5 pb-3">
                      <button
                        type="button"
                        onClick={() => setSelectedRecipe(r)}
                        className="text-left block w-full cursor-pointer"
                      >
                        <h3 className="text-lg font-extrabold text-slate-900 group-hover:text-amber-700 transition-colors leading-snug">
                          {r.title}
                        </h3>
                      </button>
                      <p className="text-xs text-slate-600 leading-relaxed mt-1.5 line-clamp-2">
                        {r.description}
                      </p>
                    </div>
                  </div>

                  <div className="px-5 pb-5">
                    <div className="grid grid-cols-3 gap-2 p-2.5 rounded-2xl bg-[#FAF8F4] border border-slate-100 text-center mb-3">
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
                        <div className="text-[10px] font-bold uppercase text-slate-400">Budget</div>
                        <div className="text-xs font-extrabold text-emerald-700">
                          ₱{r.estimatedCostPhp}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs font-extrabold">
                      <span className="text-slate-500">
                        {(r.ingredients || []).length} ingredients · {r.servings} srv
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedRecipe(r)}
                        className="text-amber-700 hover:text-amber-800 cursor-pointer"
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
      </section>

      {/* ================================================================= */}
      {/* FLAVORS ACROSS THE PHILIPPINES — REGIONAL EXPLORER                */}
      {/* ================================================================= */}
      <section className="bg-white border border-slate-200 rounded-[32px] p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
          <div>
            <div className="text-xs font-extrabold tracking-widest uppercase text-amber-700">
              Regional Culinary Map
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight mt-0.5">
              Flavors Across the Philippines
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Discover authentic regional traditions from Ilocos to Mindanao.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {RECIPE_REGIONS.map((reg) => {
            const count = regionCounts[reg] || 0;
            return (
              <button
                key={reg}
                type="button"
                onClick={() => onExploreCatalog?.({ region: reg })}
                className="p-4 rounded-2xl bg-[#FAF8F4] hover:bg-amber-50/70 border border-slate-200/80 hover:border-amber-400 text-left transition-all cursor-pointer flex flex-col justify-between"
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-sm font-extrabold text-slate-900">{reg}</span>
                  <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[11px] font-extrabold text-amber-800 shrink-0">
                    {count} {count === 1 ? "dish" : "dishes"}
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {REGION_DESCRIPTIONS[reg] || "Regional Filipino homestyle specialties"}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      <RecipeDetailModal
        recipe={selectedRecipe}
        onClose={() => setSelectedRecipe(null)}
        isSaved={Boolean(selectedRecipe && savedRecipesMap[selectedRecipe.id])}
        savedCollectionId={
          selectedRecipe ? savedRecipesMap[selectedRecipe.id]?.collectionId || "favorites" : "favorites"
        }
        collections={collections}
        onToggleSave={onToggleSave}
        onAssignCollection={onAssignCollection}
      />
    </div>
  );
}
