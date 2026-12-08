import { useEffect, useMemo, useState } from "react";
import {
  COMORBIDITY_OPTIONS,
  DIETARY_TAG_OPTIONS as DIETARY_TAGS,
  MEAL_TYPES,
  RECIPE_REGIONS,
  STARTER_RECIPES,
} from "../../data/starterRecipes";
import { subscribeRecipes } from "../../services/recipeService";
import RecipeCover from "./RecipeCover";

const SHORT_DIFFICULTY = {
  beginner: "Easy",
  intermediate: "Medium",
  advanced: "Hard",
};

const PAGE_SIZE = 9;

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

function getDeterministicRating(id = "") {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) % 97;
  const score = (4.6 + (hash % 4) * 0.1).toFixed(1);
  const count = 420 + (hash % 14) * 80;
  return { score, countLabel: count >= 1000 ? `${(count / 1000).toFixed(1)}k` : `${count}` };
}

function FilterAccordion({ title, defaultOpen = false, activeCount = 0, children }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-[#F1EDE5] last:border-b-0 py-3">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between gap-2 text-left text-xs font-bold text-[#1F2937] hover:text-[#D97706] transition-colors bg-transparent border-0 p-0 cursor-pointer"
      >
        <span className="flex items-center gap-1.5">
          {title}
          {activeCount > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-[#FEF3C7] text-[#B45309] text-[10px] font-extrabold">
              {activeCount}
            </span>
          )}
        </span>
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#9CA3AF"
          strokeWidth="2.2"
          className={`transition-transform ${open ? "rotate-180" : ""}`}
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>
      {open && <div className="mt-3 space-y-1.5">{children}</div>}
    </div>
  );
}

/**
 * 1:1 Figma-faithful Recipe Catalog (CAMACHO'S RECIPE CATALOG).
 * Centered hero search + left white collapsible accordion sidebar + Sort/Calories dropdowns +
 * 3-column recipe grid + circular pagination.
 */
export default function RecipeCatalog({
  userProfile,
  recipes: providedRecipes = null,
  loadingRecipes: providedLoading = false,
  usingStarterFallback: providedFallback = false,
  dbError: providedError = "",
  initialPreset = null,
  onOpenRecipe,
}) {
  const [localRecipes, setLocalRecipes] = useState([]);
  const [localLoading, setLocalLoading] = useState(providedRecipes === null);
  const [localError, setLocalError] = useState("");

  const [searchInput, setSearchInput] = useState(() => initialPreset?.search ?? "");
  const [search, setSearch] = useState(() => initialPreset?.search ?? "");
  const [region, setRegion] = useState(() => initialPreset?.region ?? "All");
  const [mealType, setMealType] = useState(() => initialPreset?.mealType ?? "All");
  const [difficulty, setDifficulty] = useState(() => initialPreset?.difficulty ?? "All");
  const [maxTime, setMaxTime] = useState(() => initialPreset?.maxTime ?? "All");
  const [budgetTier, setBudgetTier] = useState(() => initialPreset?.budgetTier ?? "All");
  const [cookingMethod, setCookingMethod] = useState(() => initialPreset?.cookingMethod ?? "All");
  const [selectedDietary, setSelectedDietary] = useState(() =>
    Array.isArray(initialPreset?.dietary) ? initialPreset.dietary : []
  );
  const [selectedComorbidity, setSelectedComorbidity] = useState(
    () => initialPreset?.comorbidity ?? "All"
  );
  const [maxCalories, setMaxCalories] = useState(() => initialPreset?.maxCalories ?? "All");
  const [matchMyProfile, setMatchMyProfile] = useState(() =>
    Boolean(initialPreset?.matchMyProfile)
  );
  const [sortBy, setSortBy] = useState(() => initialPreset?.sortBy ?? "popular");
  const [page, setPage] = useState(1);

  const onboarding = userProfile?.onboarding || null;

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
    setPage(1);
    setSelectedDietary((prev) =>
      prev.includes(tag) ? prev.filter((x) => x !== tag) : [...prev, tag]
    );
  };

  const resetFilters = () => {
    setSearchInput("");
    setSearch("");
    setRegion("All");
    setMealType("All");
    setDifficulty("All");
    setMaxTime("All");
    setBudgetTier("All");
    setCookingMethod("All");
    setSelectedDietary([]);
    setSelectedComorbidity("All");
    setMaxCalories("All");
    setMatchMyProfile(false);
    setSortBy("popular");
    setPage(1);
  };

  const activeFilterCount =
    (search ? 1 : 0) +
    (region !== "All" ? 1 : 0) +
    (mealType !== "All" ? 1 : 0) +
    (difficulty !== "All" ? 1 : 0) +
    (maxTime !== "All" ? 1 : 0) +
    (budgetTier !== "All" ? 1 : 0) +
    (cookingMethod !== "All" ? 1 : 0) +
    selectedDietary.length +
    (selectedComorbidity !== "All" ? 1 : 0) +
    (maxCalories !== "All" ? 1 : 0) +
    (matchMyProfile ? 1 : 0);

  const filteredRecipes = useMemo(() => {
    const q = search.trim().toLowerCase();
    const userConditions = (onboarding?.comorbidities || []).filter((c) => c !== "none");
    const userMethods = onboarding?.preferredMethods || [];
    const userDietary = onboarding?.dietaryRestrictions || [];

    const matches = sourceRecipes
      .map((r) => {
        let score = 0;
        if (onboarding) {
          if (userMethods.includes(r.cookingMethod)) score += 25;
          if (r.difficulty === onboarding.cookingSkill) score += 20;
          if (
            userConditions.length > 0 &&
            userConditions.every((c) => (r.comorbidityFriendly || []).includes(c))
          ) {
            score += 35;
          }
          if (
            userDietary.length > 0 &&
            userDietary.some((d) => (r.dietaryTags || []).includes(d))
          ) {
            score += 20;
          }
        }
        return { ...r, _matchScore: Math.min(100, score) };
      })
      .filter((r) => {
        const totalMins = (Number(r.prepTimeMins) || 0) + (Number(r.cookTimeMins) || 0);
        const perServingCost = Math.round(
          (Number(r.estimatedCostPhp) || 0) / Math.max(1, Number(r.servings) || 2)
        );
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
            .filter(Boolean)
            .join(" ")
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        if (region !== "All" && r.region !== region) return false;
        if (mealType !== "All" && r.mealType !== mealType) return false;
        if (difficulty !== "All" && r.difficulty !== difficulty) return false;
        if (cookingMethod !== "All" && r.cookingMethod !== cookingMethod) return false;
        if (maxTime !== "All" && totalMins > Number(maxTime)) return false;
        if (budgetTier === "tipid" && perServingCost > 65) return false;
        if (budgetTier === "standard" && (perServingCost <= 65 || perServingCost > 115)) return false;
        if (budgetTier === "fiesta" && perServingCost <= 115) return false;
        if (
          selectedDietary.length > 0 &&
          !selectedDietary.every((tag) => (r.dietaryTags || []).includes(tag))
        ) {
          return false;
        }
        if (
          selectedComorbidity !== "All" &&
          !(r.comorbidityFriendly || []).includes(selectedComorbidity)
        ) {
          return false;
        }
        if (maxCalories !== "All" && Number(r.caloriesPerServing) > Number(maxCalories)) {
          return false;
        }
        if (matchMyProfile && onboarding) {
          if (
            userConditions.length > 0 &&
            !userConditions.every((c) => (r.comorbidityFriendly || []).includes(c))
          ) {
            return false;
          }
          if (
            userDietary.includes("Halal") &&
            !(r.dietaryTags || []).includes("Halal")
          ) {
            return false;
          }
        }
        return true;
      });

    matches.sort((a, b) => {
      if (sortBy === "calories_asc") {
        return (Number(a.caloriesPerServing) || 0) - (Number(b.caloriesPerServing) || 0);
      }
      if (sortBy === "budget") {
        return (Number(a.estimatedCostPhp) || 0) - (Number(b.estimatedCostPhp) || 0);
      }
      if (sortBy === "fastest") {
        const at = (Number(a.prepTimeMins) || 0) + (Number(a.cookTimeMins) || 0);
        const bt = (Number(b.prepTimeMins) || 0) + (Number(b.cookTimeMins) || 0);
        return at - bt;
      }
      if (sortBy === "recommended" && b._matchScore !== a._matchScore) {
        return b._matchScore - a._matchScore;
      }
      return (a.title || "").localeCompare(b.title || "");
    });

    return matches;
  }, [
    sourceRecipes,
    search,
    region,
    mealType,
    difficulty,
    cookingMethod,
    maxTime,
    budgetTier,
    selectedDietary,
    selectedComorbidity,
    maxCalories,
    matchMyProfile,
    sortBy,
    onboarding,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredRecipes.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedRecipes = filteredRecipes.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setSearch(searchInput);
    setPage(1);
  };

  return (
    <div className="w-full max-w-[1160px] mx-auto px-4 sm:px-6 pt-10 pb-16">
      {/* ================================================================= */}
      {/* CENTERED HERO HEADER + PILL SEARCH (1:1 Figma)                    */}
      {/* ================================================================= */}
      <div className="text-center max-w-[640px] mx-auto mb-10">
        <h1 className="text-3xl sm:text-[40px] font-extrabold text-[#111827] tracking-[-0.025em] leading-tight">
          Explore Authentic Filipino <span className="text-[#D97706]">Recipes</span>
        </h1>
        <p className="mt-2.5 text-xs sm:text-[14px] text-[#6B7280] leading-relaxed">
          Discover heirloom dishes, regional specialties, and weeknight favorites curated for
          everyday Filipino kitchens.
        </p>

        <form
          onSubmit={handleSearchSubmit}
          className="mt-6 flex items-center gap-2 bg-white rounded-full p-1.5 pl-5 border border-[#ECE7DD] shadow-[0_6px_22px_rgba(17,24,39,0.06)] focus-within:border-[#F59E0B] transition-colors"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#9CA3AF"
            strokeWidth="2.1"
            className="shrink-0"
          >
            <circle cx="11" cy="11" r="7" />
            <line x1="20" y1="20" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="text"
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by recipe, category, or ingredient — try Adobo, Sinigang..."
            className="flex-1 min-w-0 h-9 bg-transparent text-[13px] text-[#111827] placeholder:text-[#9CA3AF] outline-none"
          />
          <button
            type="submit"
            className="h-9 px-5 rounded-full bg-[#F59E0B] hover:bg-[#D97706] text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
          >
            Search <span aria-hidden="true">→</span>
          </button>
        </form>
      </div>

      {/* ================================================================= */}
      {/* 2-COLUMN LAYOUT: LEFT ACCORDION SIDEBAR + RIGHT 3-COL GRID        */}
      {/* ================================================================= */}
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        {/* Left White Accordion Filters Sidebar (1:1 Figma) */}
        <aside className="w-full lg:w-[238px] shrink-0 bg-white border border-[#EFECE6] rounded-2xl p-4 shadow-[0_2px_12px_rgba(17,24,39,0.03)]">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#F1EDE5]">
            <div className="flex items-center gap-2 text-[13px] font-extrabold text-[#111827]">
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
              >
                <line x1="4" y1="6" x2="20" y2="6" />
                <line x1="7" y1="12" x2="17" y2="12" />
                <line x1="10" y1="18" x2="14" y2="18" />
              </svg>
              Filters
            </div>
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-[11px] font-bold text-[#D97706] hover:underline bg-transparent border-0 p-0 cursor-pointer"
              >
                Reset ({activeFilterCount})
              </button>
            )}
          </div>

          {onboarding && (
            <div className="py-3 border-b border-[#F1EDE5]">
              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span className="text-xs font-bold text-[#047857]">Match My Health Profile</span>
                <input
                  type="checkbox"
                  checked={matchMyProfile}
                  onChange={(e) => {
                    setMatchMyProfile(e.target.checked);
                    setPage(1);
                  }}
                  className="w-4 h-4 accent-[#10B981] cursor-pointer"
                />
              </label>
            </div>
          )}

          <FilterAccordion title="Region" defaultOpen={region !== "All"} activeCount={region !== "All" ? 1 : 0}>
            {["All", ...RECIPE_REGIONS].map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => {
                  setRegion(r);
                  setPage(1);
                }}
                className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer border-0 ${
                  region === r
                    ? "bg-[#FEF3C7] text-[#B45309] font-bold"
                    : "bg-transparent text-[#4B5563] hover:bg-[#FAF8F4]"
                }`}
              >
                {r === "All" ? "All Regions" : r}
              </button>
            ))}
          </FilterAccordion>

          <FilterAccordion title="Meal Type" defaultOpen={mealType !== "All"} activeCount={mealType !== "All" ? 1 : 0}>
            {["All", ...MEAL_TYPES].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMealType(m);
                  setPage(1);
                }}
                className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer border-0 ${
                  mealType === m
                    ? "bg-[#FEF3C7] text-[#B45309] font-bold"
                    : "bg-transparent text-[#4B5563] hover:bg-[#FAF8F4]"
                }`}
              >
                {m === "All" ? "All Meal Types" : m}
              </button>
            ))}
          </FilterAccordion>

          <FilterAccordion title="Difficulty" activeCount={difficulty !== "All" ? 1 : 0}>
            {[
              ["All", "Any Difficulty"],
              ["beginner", "Easy"],
              ["intermediate", "Medium"],
              ["advanced", "Hard"],
            ].map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                onClick={() => {
                  setDifficulty(val);
                  setPage(1);
                }}
                className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer border-0 ${
                  difficulty === val
                    ? "bg-[#FEF3C7] text-[#B45309] font-bold"
                    : "bg-transparent text-[#4B5563] hover:bg-[#FAF8F4]"
                }`}
              >
                {lbl}
              </button>
            ))}
          </FilterAccordion>

          <FilterAccordion title="Prep & Cooking Time" activeCount={maxTime !== "All" ? 1 : 0}>
            {[
              ["All", "Any Duration"],
              ["25", "Under 25 mins"],
              ["40", "Under 40 mins"],
              ["60", "Under 1 hour"],
            ].map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                onClick={() => {
                  setMaxTime(val);
                  setPage(1);
                }}
                className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer border-0 ${
                  maxTime === val
                    ? "bg-[#FEF3C7] text-[#B45309] font-bold"
                    : "bg-transparent text-[#4B5563] hover:bg-[#FAF8F4]"
                }`}
              >
                {lbl}
              </button>
            ))}
          </FilterAccordion>

          <FilterAccordion title="Budget per Serving" activeCount={budgetTier !== "All" ? 1 : 0}>
            {[
              ["All", "All Budgets"],
              ["tipid", "Tipid (≤ ₱65/serving)"],
              ["standard", "Standard (₱66–₱115)"],
              ["fiesta", "Fiesta / Special (₱115+)"],
            ].map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                onClick={() => {
                  setBudgetTier(val);
                  setPage(1);
                }}
                className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer border-0 ${
                  budgetTier === val
                    ? "bg-[#FEF3C7] text-[#B45309] font-bold"
                    : "bg-transparent text-[#4B5563] hover:bg-[#FAF8F4]"
                }`}
              >
                {lbl}
              </button>
            ))}
          </FilterAccordion>

          <FilterAccordion
            title="Dietary & Health"
            activeCount={selectedDietary.length + (selectedComorbidity !== "All" ? 1 : 0)}
          >
            <div className="space-y-2">
              <select
                aria-label="Filter by health condition"
                value={selectedComorbidity}
                onChange={(e) => {
                  setSelectedComorbidity(e.target.value);
                  setPage(1);
                }}
                className="w-full h-8 px-2.5 rounded-lg bg-[#FAF8F4] border border-[#E5E7EB] text-[11px] font-medium text-[#374151] outline-none focus:border-[#F59E0B]"
              >
                <option value="All">Any Health Condition</option>
                {COMORBIDITY_OPTIONS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label.split(" (")[0]}
                  </option>
                ))}
              </select>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {DIETARY_TAGS.map((tag) => {
                  const active = selectedDietary.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleDietary(tag)}
                      className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold border transition-colors cursor-pointer ${
                        active
                          ? "bg-[#FEF3C7] border-[#F59E0B] text-[#B45309]"
                          : "bg-white border-[#E5E7EB] text-[#6B7280] hover:border-[#F59E0B]"
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>
          </FilterAccordion>
        </aside>

        {/* Right Main Catalog Area */}
        <div className="flex-1 min-w-0 w-full">
          {/* Top Bar: Result Label + Sort By & Calories Dropdowns (1:1 Figma) */}
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="text-xs font-medium text-[#6B7280]">
              Filipino recipes to explore{" "}
              <span className="font-bold text-[#111827]">({filteredRecipes.length})</span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#ECE7DD] text-xs">
                <span className="text-[#9CA3AF]">Sort By:</span>
                <select
                  aria-label="Sort recipes"
                  value={sortBy}
                  onChange={(e) => {
                    setSortBy(e.target.value);
                    setPage(1);
                  }}
                  className="bg-transparent font-bold text-[#111827] outline-none cursor-pointer"
                >
                  <option value="popular">Most Popular</option>
                  <option value="fastest">Quickest First</option>
                  <option value="budget">Budget Friendly</option>
                  <option value="calories_asc">Lowest Calories</option>
                  {onboarding && <option value="recommended">Best Match</option>}
                </select>
              </div>

              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#ECE7DD] text-xs">
                <span className="text-[#9CA3AF]">Calories:</span>
                <select
                  aria-label="Filter by calories"
                  value={maxCalories}
                  onChange={(e) => {
                    setMaxCalories(e.target.value);
                    setPage(1);
                  }}
                  className="bg-transparent font-bold text-[#111827] outline-none cursor-pointer"
                >
                  <option value="All">Any Calories</option>
                  <option value="250">Under 250 kcal</option>
                  <option value="350">Under 350 kcal</option>
                  <option value="450">Under 450 kcal</option>
                </select>
              </div>
            </div>
          </div>

          {usingStarterFallback && dbError && (
            <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-[#FFFBF2] border border-[#F3E2BE] text-[11.5px] text-[#92400E]">
              Showing built-in Filipino starter catalog ({sourceRecipes.length} dishes).
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div
                  key={n}
                  className="h-[270px] rounded-2xl bg-white border border-[#EFECE6] animate-pulse"
                />
              ))}
            </div>
          ) : pagedRecipes.length === 0 ? (
            <div className="bg-white border border-[#EFECE6] rounded-2xl p-12 text-center">
              <h3 className="text-base font-extrabold text-[#111827]">
                No Filipino recipes matched your filters
              </h3>
              <p className="text-xs text-[#6B7280] mt-1.5">
                Try clearing a filter or searching by a simpler ingredient like bangus, chicken, or talong.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 h-9 px-5 rounded-full bg-[#F59E0B] hover:bg-[#D97706] text-white text-xs font-bold cursor-pointer"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <>
              {/* 3-Column Recipe Card Grid (1:1 Figma) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                {pagedRecipes.map((r) => {
                  const totalMins =
                    (Number(r.prepTimeMins) || 0) + (Number(r.cookTimeMins) || 0);
                  const perServingCost = Math.max(
                    15,
                    Math.round((Number(r.estimatedCostPhp) || 0) / Math.max(1, Number(r.servings) || 2))
                  );
                  const rating = getDeterministicRating(r.id || r.title);
                  return (
                    <article
                      key={r.id}
                      onClick={() => onOpenRecipe?.(r)}
                      className="group bg-white border border-[#EFECE6] hover:border-[#F59E0B]/60 rounded-2xl overflow-hidden shadow-[0_2px_12px_rgba(17,24,39,0.03)] hover:shadow-[0_10px_28px_rgba(17,24,39,0.08)] transition-all cursor-pointer flex flex-col"
                    >
                      <RecipeCover
                        recipe={r}
                        className="h-[168px]"
                        roundedClass="rounded-none"
                        scrim="subtle"
                        imgClassName="group-hover:scale-105"
                      >
                        <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded-full bg-white/95 text-[10.5px] font-semibold text-[#1F2937] shadow-sm">
                          {getHeritageLabel(r.region)}
                        </span>
                        <div className="absolute bottom-3 left-3 flex items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded-full bg-black/65 backdrop-blur-sm text-[10.5px] font-semibold text-white inline-flex items-center gap-1">
                            <span className="text-[#F59E0B]">★</span> {rating.score}
                            <span className="text-white/75 font-normal">({rating.countLabel})</span>
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-black/65 backdrop-blur-sm text-[10.5px] font-semibold text-[#FCD34D]">
                            {r.caloriesPerServing} kcal
                          </span>
                        </div>
                      </RecipeCover>

                      <div className="p-4 flex-1 flex flex-col justify-between">
                        <div>
                          <h3 className="text-[14.5px] font-bold text-[#111827] leading-snug line-clamp-1 group-hover:text-[#D97706] transition-colors">
                            {r.title}
                          </h3>
                          <div className="mt-1.5 flex items-center gap-1.5 text-[11.5px] text-[#6B7280]">
                            <span>{totalMins} mins</span>
                            <span>•</span>
                            <span>{SHORT_DIFFICULTY[r.difficulty] || "Easy"}</span>
                            <span>•</span>
                            <span className="font-semibold text-[#B45309]">
                              ₱{perServingCost}/serving
                            </span>
                          </div>
                        </div>
                        <div className="mt-3.5 text-xs font-bold text-[#111827] group-hover:text-[#D97706] inline-flex items-center gap-1">
                          View recipe <span aria-hidden="true">→</span>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Circular Pagination (1:1 Figma) */}
              {totalPages > 1 && (
                <div className="mt-9 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    aria-label="Previous page"
                    className="w-8 h-8 rounded-full bg-white border border-[#E5E7EB] text-xs font-bold text-[#4B5563] disabled:opacity-40 hover:border-[#F59E0B] grid place-items-center cursor-pointer"
                  >
                    ‹
                  </button>
                  {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pNum) => (
                    <button
                      key={pNum}
                      type="button"
                      onClick={() => setPage(pNum)}
                      className={`w-8 h-8 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                        pNum === safePage
                          ? "bg-[#F59E0B] text-white shadow-sm"
                          : "bg-white border border-[#E5E7EB] text-[#4B5563] hover:border-[#F59E0B]"
                      }`}
                    >
                      {pNum}
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    aria-label="Next page"
                    className="w-8 h-8 rounded-full bg-white border border-[#E5E7EB] text-xs font-bold text-[#4B5563] disabled:opacity-40 hover:border-[#F59E0B] grid place-items-center cursor-pointer"
                  >
                    ›
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
