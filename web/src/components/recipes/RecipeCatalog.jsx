import { useEffect, useMemo, useState } from "react";
import {
  COMORBIDITY_OPTIONS,
  DIETARY_TAG_OPTIONS as DIETARY_TAGS,
  MEAL_TYPES,
  RECIPE_REGIONS,
  STARTER_RECIPES,
} from "../../data/starterRecipes";
import { subscribeRecipes } from "../../services/recipeService";
import useModalFocusTrap from "../../hooks/useModalFocusTrap";
import RecipeCover from "./RecipeCover";

const SHORT_DIFFICULTY = {
  beginner: "Easy",
  intermediate: "Medium",
  advanced: "Hard",
};

const PAGE_SIZE = 24;

function getPerServingCost(recipe) {
  return Math.max(
    15,
    Math.round((Number(recipe?.estimatedCostPhp) || 0) / Math.max(1, Number(recipe?.servings) || 2))
  );
}

function FilterAccordion({ title, defaultOpen = false, activeCount = 0, children }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-[#EAE4D8] last:border-b-0 py-2">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="w-full min-h-[44px] flex items-center justify-between gap-2 text-left text-xs font-bold text-[#1C1917] hover:text-[#B45309] transition-colors bg-transparent border-0 px-0 py-1 cursor-pointer"
      >
        <span className="flex items-center gap-2">
          <span>{title}</span>
          {activeCount > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E] text-xs font-bold tabular-nums">
              {activeCount}
            </span>
          )}
        </span>
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#57534E"
          strokeWidth="2.2"
          aria-hidden="true"
          className={`transition-transform duration-150 ${open ? "rotate-180" : ""}`}
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>
      {open && <div className="pb-2 space-y-1 motion-panel">{children}</div>}
    </div>
  );
}

/**
 * Filipino Recipe Catalog with strict allergy/comorbidity filtering,
 * responsive mobile filter drawer, live non-empty facet counts, and clean photo-first cards.
 */
export default function RecipeCatalog({
  userProfile,
  recipes: providedRecipes = null,
  loadingRecipes: providedLoading = false,
  usingStarterFallback: providedFallback = false,
  dbError: providedError = "",
  initialPreset = null,
  savedRecipesMap = {},
  onToggleSave,
  onOpenRecipe,
}) {
  const [localRecipes, setLocalRecipes] = useState([]);
  const [localLoading, setLocalLoading] = useState(providedRecipes === null);
  const [localError, setLocalError] = useState("");
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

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
  const [sortBy, setSortBy] = useState(() => {
    const raw = initialPreset?.sortBy ?? "featured";
    return raw === "popular" ? "featured" : raw;
  });
  const [page, setPage] = useState(1);

  const onboarding = userProfile?.onboarding || null;

  const mobileDrawerRef = useModalFocusTrap({
    isOpen: mobileFiltersOpen,
    onClose: () => setMobileFiltersOpen(false),
  });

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

  // Live facet counts so zero-match dead options are hidden unless explicitly selected
  const facetCounts = useMemo(() => {
    const mealCounts = {};
    const regionCounts = {};
    const budgetCounts = { tipid: 0, standard: 0, fiesta: 0 };
    const dietaryCounts = {};
    const comorbidityCounts = {};

    sourceRecipes.forEach((r) => {
      if (r.mealType) mealCounts[r.mealType] = (mealCounts[r.mealType] || 0) + 1;
      if (r.region) regionCounts[r.region] = (regionCounts[r.region] || 0) + 1;

      const perPax = getPerServingCost(r);
      if (perPax <= 65) budgetCounts.tipid += 1;
      else if (perPax <= 115) budgetCounts.standard += 1;
      else budgetCounts.fiesta += 1;

      (r.dietaryTags || []).forEach((tag) => {
        dietaryCounts[tag] = (dietaryCounts[tag] || 0) + 1;
      });
      (r.comorbidityFriendly || []).forEach((cid) => {
        comorbidityCounts[cid] = (comorbidityCounts[cid] || 0) + 1;
      });
    });

    return { mealCounts, regionCounts, budgetCounts, dietaryCounts, comorbidityCounts };
  }, [sourceRecipes]);

  const visibleMealTypes = useMemo(
    () => MEAL_TYPES.filter((m) => (facetCounts.mealCounts[m] || 0) > 0 || mealType === m),
    [facetCounts.mealCounts, mealType]
  );

  const visibleRegions = useMemo(
    () => RECIPE_REGIONS.filter((r) => (facetCounts.regionCounts[r] || 0) > 0 || region === r),
    [facetCounts.regionCounts, region]
  );

  const visibleBudgetOptions = useMemo(() => {
    const defs = [
      { id: "tipid", label: "Tipid (≤ ₱65/pax)", count: facetCounts.budgetCounts.tipid },
      { id: "standard", label: "Standard (₱66–₱115)", count: facetCounts.budgetCounts.standard },
      { id: "fiesta", label: "Fiesta (₱115+)", count: facetCounts.budgetCounts.fiesta },
    ];
    return defs.filter((b) => b.count > 0 || budgetTier === b.id);
  }, [facetCounts.budgetCounts, budgetTier]);

  const visibleComorbidities = useMemo(
    () =>
      COMORBIDITY_OPTIONS.filter(
        (c) => (facetCounts.comorbidityCounts[c.id] || 0) > 0 || selectedComorbidity === c.id
      ),
    [facetCounts.comorbidityCounts, selectedComorbidity]
  );

  const visibleDietaryTags = useMemo(
    () =>
      DIETARY_TAGS.filter(
        (tag) => (facetCounts.dietaryCounts[tag] || 0) > 0 || selectedDietary.includes(tag)
      ),
    [facetCounts.dietaryCounts, selectedDietary]
  );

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
    setSortBy("featured");
    setPage(1);
  };

  const activeChips = useMemo(() => {
    const chips = [];
    if (matchMyProfile && onboarding) {
      chips.push({
        key: "profile",
        label: "Matched to Health Profile",
        onRemove: () => {
          setMatchMyProfile(false);
          setPage(1);
        },
      });
    }
    if (search) {
      chips.push({
        key: "search",
        label: `Search: "${search}"`,
        onRemove: () => {
          setSearchInput("");
          setSearch("");
          setPage(1);
        },
      });
    }
    if (region !== "All") {
      chips.push({
        key: "region",
        label: region,
        onRemove: () => {
          setRegion("All");
          setPage(1);
        },
      });
    }
    if (mealType !== "All") {
      chips.push({
        key: "mealType",
        label: mealType,
        onRemove: () => {
          setMealType("All");
          setPage(1);
        },
      });
    }
    if (difficulty !== "All") {
      chips.push({
        key: "difficulty",
        label: `Difficulty: ${SHORT_DIFFICULTY[difficulty] || difficulty}`,
        onRemove: () => {
          setDifficulty("All");
          setPage(1);
        },
      });
    }
    if (maxTime !== "All") {
      chips.push({
        key: "maxTime",
        label: `≤ ${maxTime} mins`,
        onRemove: () => {
          setMaxTime("All");
          setPage(1);
        },
      });
    }
    if (budgetTier !== "All") {
      const budgetLabel =
        budgetTier === "tipid"
          ? "Tipid (≤ ₱65/pax)"
          : budgetTier === "standard"
          ? "Standard (₱66–₱115)"
          : "Fiesta (₱115+)";
      chips.push({
        key: "budget",
        label: budgetLabel,
        onRemove: () => {
          setBudgetTier("All");
          setPage(1);
        },
      });
    }
    if (cookingMethod !== "All") {
      chips.push({
        key: "method",
        label: cookingMethod,
        onRemove: () => {
          setCookingMethod("All");
          setPage(1);
        },
      });
    }
    if (maxCalories !== "All") {
      chips.push({
        key: "calories",
        label: `≤ ${maxCalories} kcal`,
        onRemove: () => {
          setMaxCalories("All");
          setPage(1);
        },
      });
    }
    if (selectedComorbidity !== "All") {
      const lbl =
        COMORBIDITY_OPTIONS.find((c) => c.id === selectedComorbidity)?.label.split(" (")[0] ||
        selectedComorbidity;
      chips.push({
        key: "comorbidity",
        label: `${lbl}-friendly`,
        onRemove: () => {
          setSelectedComorbidity("All");
          setPage(1);
        },
      });
    }
    selectedDietary.forEach((tag) => {
      chips.push({
        key: `diet-${tag}`,
        label: tag,
        onRemove: () => toggleDietary(tag),
      });
    });
    return chips;
  }, [
    matchMyProfile,
    onboarding,
    search,
    region,
    mealType,
    difficulty,
    maxTime,
    budgetTier,
    cookingMethod,
    maxCalories,
    selectedComorbidity,
    selectedDietary,
  ]);

  const activeFilterCount = activeChips.length;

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
            userDietary.every((d) => (r.dietaryTags || []).includes(d))
          ) {
            score += 20;
          }
        }
        return { ...r, _matchScore: Math.min(100, score), _perServingCost: getPerServingCost(r) };
      })
      .filter((r) => {
        const totalMins = (Number(r.prepTimeMins) || 0) + (Number(r.cookTimeMins) || 0);
        const perServingCost = r._perServingCost;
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
        if (budgetTier === "standard" && (perServingCost <= 65 || perServingCost > 115)) {
          return false;
        }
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
        // Strict food safety: enforce ALL user comorbidities and ALL dietary/allergy restrictions
        if (matchMyProfile && onboarding) {
          if (
            userConditions.length > 0 &&
            !userConditions.every((c) => (r.comorbidityFriendly || []).includes(c))
          ) {
            return false;
          }
          if (
            userDietary.length > 0 &&
            !userDietary.every((tag) => (r.dietaryTags || []).includes(tag))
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
        return a._perServingCost - b._perServingCost;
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

  const handlePageChange = (nextPage) => {
    setPage(nextPage);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setSearch(searchInput);
    setPage(1);
  };

  const profileRestrictionsSummary = useMemo(() => {
    if (!onboarding) return [];
    const diets = onboarding.dietaryRestrictions || [];
    const conds = (onboarding.comorbidities || [])
      .filter((c) => c !== "none")
      .map((c) => COMORBIDITY_OPTIONS.find((o) => o.id === c)?.label.split(" (")[0] || c);
    return [...diets, ...conds];
  }, [onboarding]);

  const renderFilterGroups = (idPrefix) => (
    <>
      {onboarding && (
        <div className="py-3 border-b border-[#EAE4D8]">
          <label className="flex items-center justify-between gap-2 min-h-[36px] cursor-pointer">
            <span className="text-xs font-bold text-emerald-800">Match My Health Profile</span>
            <input
              type="checkbox"
              checked={matchMyProfile}
              onChange={(e) => {
                setMatchMyProfile(e.target.checked);
                setPage(1);
              }}
              className="w-5 h-5 accent-emerald-700 cursor-pointer shrink-0"
            />
          </label>
          <p className="mt-1 text-xs text-[#57534E] leading-snug">
            {matchMyProfile && profileRestrictionsSummary.length > 0
              ? `Enforcing: ${profileRestrictionsSummary.join(", ")}`
              : "Hides dishes that conflict with your dietary and health needs."}
          </p>
        </div>
      )}

      <FilterAccordion title="Meal Type" defaultOpen activeCount={mealType !== "All" ? 1 : 0}>
        <button
          type="button"
          aria-pressed={mealType === "All"}
          onClick={() => {
            setMealType("All");
            setPage(1);
          }}
          className={`w-full min-h-[40px] flex items-center justify-between px-2.5 py-2 rounded-lg text-xs transition-colors cursor-pointer border-0 ${
            mealType === "All"
              ? "bg-[#FEF3C7] text-[#92400E] font-bold"
              : "bg-transparent text-[#57534E] hover:bg-[#FAF7F2] hover:text-[#1C1917]"
          }`}
        >
          <span>All Meal Types</span>
          <span className="tabular-nums">{sourceRecipes.length}</span>
        </button>
        {visibleMealTypes.map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={mealType === m}
            onClick={() => {
              setMealType(m);
              setPage(1);
            }}
            className={`w-full min-h-[40px] flex items-center justify-between px-2.5 py-2 rounded-lg text-xs transition-colors cursor-pointer border-0 ${
              mealType === m
                ? "bg-[#FEF3C7] text-[#92400E] font-bold"
                : "bg-transparent text-[#57534E] hover:bg-[#FAF7F2] hover:text-[#1C1917]"
            }`}
          >
            <span>{m}</span>
            <span className="tabular-nums">{facetCounts.mealCounts[m] || 0}</span>
          </button>
        ))}
      </FilterAccordion>

      <FilterAccordion
        title="Budget per Serving"
        defaultOpen
        activeCount={budgetTier !== "All" ? 1 : 0}
      >
        <button
          type="button"
          aria-pressed={budgetTier === "All"}
          onClick={() => {
            setBudgetTier("All");
            setPage(1);
          }}
          className={`w-full min-h-[40px] flex items-center justify-between px-2.5 py-2 rounded-lg text-xs transition-colors cursor-pointer border-0 ${
            budgetTier === "All"
              ? "bg-[#FEF3C7] text-[#92400E] font-bold"
              : "bg-transparent text-[#57534E] hover:bg-[#FAF7F2] hover:text-[#1C1917]"
          }`}
        >
          <span>All Budgets</span>
          <span className="tabular-nums">{sourceRecipes.length}</span>
        </button>
        {visibleBudgetOptions.map((opt) => (
          <button
            key={opt.id}
            type="button"
            aria-pressed={budgetTier === opt.id}
            onClick={() => {
              setBudgetTier(opt.id);
              setPage(1);
            }}
            className={`w-full min-h-[40px] flex items-center justify-between px-2.5 py-2 rounded-lg text-xs transition-colors cursor-pointer border-0 ${
              budgetTier === opt.id
                ? "bg-[#FEF3C7] text-[#92400E] font-bold"
                : "bg-transparent text-[#57534E] hover:bg-[#FAF7F2] hover:text-[#1C1917]"
            }`}
          >
            <span>{opt.label}</span>
            <span className="tabular-nums">{opt.count}</span>
          </button>
        ))}
      </FilterAccordion>

      <FilterAccordion
        title="Region"
        defaultOpen={region !== "All"}
        activeCount={region !== "All" ? 1 : 0}
      >
        <button
          type="button"
          aria-pressed={region === "All"}
          onClick={() => {
            setRegion("All");
            setPage(1);
          }}
          className={`w-full min-h-[40px] flex items-center justify-between px-2.5 py-2 rounded-lg text-xs transition-colors cursor-pointer border-0 ${
            region === "All"
              ? "bg-[#FEF3C7] text-[#92400E] font-bold"
              : "bg-transparent text-[#57534E] hover:bg-[#FAF7F2] hover:text-[#1C1917]"
          }`}
        >
          <span>All Regions</span>
          <span className="tabular-nums">{sourceRecipes.length}</span>
        </button>
        {visibleRegions.map((r) => (
          <button
            key={r}
            type="button"
            aria-pressed={region === r}
            onClick={() => {
              setRegion(r);
              setPage(1);
            }}
            className={`w-full min-h-[40px] flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs transition-colors cursor-pointer border-0 text-left ${
              region === r
                ? "bg-[#FEF3C7] text-[#92400E] font-bold"
                : "bg-transparent text-[#57534E] hover:bg-[#FAF7F2] hover:text-[#1C1917]"
            }`}
          >
            <span className="truncate">{r}</span>
            <span className="tabular-nums shrink-0">
              {facetCounts.regionCounts[r] || 0}
            </span>
          </button>
        ))}
      </FilterAccordion>

      <FilterAccordion
        title="Health & Diet"
        defaultOpen={selectedDietary.length > 0 || selectedComorbidity !== "All"}
        activeCount={selectedDietary.length + (selectedComorbidity !== "All" ? 1 : 0)}
      >
        <div className="space-y-3">
          <div>
            <label htmlFor={`${idPrefix}-health-select`} className="sr-only">
              Filter by health need
            </label>
            <select
              id={`${idPrefix}-health-select`}
              value={selectedComorbidity}
              onChange={(e) => {
                setSelectedComorbidity(e.target.value);
                setPage(1);
              }}
              className="w-full h-11 px-3 rounded-lg bg-[#FAF7F2] border border-[#EAE4D8] text-xs font-medium text-[#1C1917] outline-none focus:border-[#F59E0B]"
            >
              <option value="All">Any Health Need</option>
              {visibleComorbidities.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label.split(" (")[0]} ({facetCounts.comorbidityCounts[c.id] || 0})
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {visibleDietaryTags.map((tag) => {
              const active = selectedDietary.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleDietary(tag)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                    active
                      ? "bg-[#FEF3C7] border-[#F59E0B] text-[#92400E]"
                      : "bg-white border-[#EAE4D8] text-[#57534E] hover:border-[#D6CEC0]"
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>
        </div>
      </FilterAccordion>
    </>
  );

  return (
    <div className="w-full max-w-[1160px] mx-auto px-4 sm:px-8 pt-8 sm:pt-10 pb-16">
      {/* Centered Hero Header + Pill Search */}
      <div className="text-center max-w-[640px] mx-auto mb-8 sm:mb-10">
        <h1 className="text-3xl sm:text-[42px] font-display font-bold text-[#1C1917] tracking-[-0.025em] leading-tight">
          Explore Authentic Filipino <span className="text-[#B45309]">Recipes</span>
        </h1>
        <p className="mt-2.5 text-sm text-[#57534E] leading-relaxed">
          Heirloom dishes, regional specialties, and weeknight favorites curated for everyday
          Filipino kitchens.
        </p>

        <form
          onSubmit={handleSearchSubmit}
          role="search"
          aria-label="Search Filipino recipes"
          className="mt-5 flex items-center gap-2 bg-white rounded-full p-1.5 pl-4 sm:pl-5 border border-[#EAE4D8] shadow-sm focus-within:border-[#F59E0B] focus-within:shadow-amber-ring transition-[border-color,box-shadow]"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#57534E"
            strokeWidth="2.1"
            className="shrink-0"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="7" />
            <line x1="20" y1="20" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="search"
            aria-label="Search recipes by title, region, or ingredient"
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search Adobo, Bangus, Sinigang, or Bicol..."
            className="flex-1 min-w-0 h-11 bg-transparent text-sm text-[#1C1917] placeholder:text-[#57534E] outline-none"
          />
          <button
            type="submit"
            className="h-11 px-5 rounded-full btn-amber text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <span>Search</span>
            <span aria-hidden="true">→</span>
          </button>
        </form>
      </div>

      {/* 2-Column Layout: Desktop Sidebar + Main Catalog Grid */}
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        <aside
          aria-label="Recipe filters"
          className="hidden lg:block w-[256px] shrink-0 bg-white border border-[#EAE4D8] rounded-[20px] p-4 shadow-sm"
        >
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EAE4D8]">
            <div className="flex items-center gap-2 text-xs font-bold text-[#1C1917]">
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                aria-hidden="true"
              >
                <line x1="4" y1="6" x2="20" y2="6" />
                <line x1="7" y1="12" x2="17" y2="12" />
                <line x1="10" y1="18" x2="14" y2="18" />
              </svg>
              <span>Filters</span>
            </div>
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-bold text-[#B45309] hover:underline bg-transparent border-0 p-1 cursor-pointer"
              >
                Reset ({activeFilterCount})
              </button>
            )}
          </div>

          {renderFilterGroups("desktop-catalog")}
        </aside>

        {/* Right Main Catalog Area */}
        <div className="flex-1 min-w-0 w-full">
          {/* Top Bar: Heading + Mobile Filter Trigger + Sort */}
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-sm font-semibold text-[#57534E]">
                Filipino recipes to explore{" "}
                <span className="font-bold text-[#1C1917] tabular-nums">
                  ({filteredRecipes.length})
                </span>
              </h2>
              {sortBy === "recommended" && onboarding && (
                <p className="mt-0.5 text-xs text-[#57534E]">
                  Ordered by your cooking skill, methods, and health profile.
                </p>
              )}
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(true)}
                className="lg:hidden h-11 px-4 rounded-xl bg-white border border-[#D6CEC0] hover:border-[#F59E0B] text-xs font-bold text-[#1C1917] inline-flex items-center gap-2 cursor-pointer shrink-0"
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
                  <line x1="4" y1="6" x2="20" y2="6" />
                  <line x1="7" y1="12" x2="17" y2="12" />
                  <line x1="10" y1="18" x2="14" y2="18" />
                </svg>
                <span>Filters</span>
                {activeFilterCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E] text-xs font-bold tabular-nums">
                    {activeFilterCount}
                  </span>
                )}
              </button>

              <div className="flex-1 sm:flex-initial h-11 inline-flex items-center gap-1.5 px-3.5 rounded-xl bg-white border border-[#EAE4D8] text-xs">
                <label htmlFor="catalog-sort-select" className="text-[#57534E] shrink-0">
                  Sort by:
                </label>
                <select
                  id="catalog-sort-select"
                  value={sortBy}
                  onChange={(e) => {
                    setSortBy(e.target.value);
                    setPage(1);
                  }}
                  className="flex-1 sm:flex-initial bg-transparent font-bold text-[#1C1917] outline-none cursor-pointer h-full"
                >
                  <option value="featured">Featured</option>
                  <option value="fastest">Quickest First</option>
                  <option value="budget">Budget Friendly</option>
                  <option value="calories_asc">Lowest Calories</option>
                  {onboarding && <option value="recommended">Best Match</option>}
                </select>
              </div>
            </div>
          </div>

          {/* Active Filter Chips Bar */}
          {activeChips.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 mb-5" aria-label="Active filters">
              {activeChips.map((chip) => (
                <span
                  key={chip.key}
                  className="inline-flex items-center gap-1 pl-3 pr-1.5 py-1 rounded-full bg-[#FDF8EE] border border-[#FDE68A] text-xs font-semibold text-[#92400E]"
                >
                  <span>{chip.label}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${chip.label} filter`}
                    onClick={chip.onRemove}
                    className="w-7 h-7 rounded-full hover:bg-[#FEF3C7] text-[#92400E] grid place-items-center cursor-pointer border-0 bg-transparent text-sm leading-none"
                  >
                    ×
                  </button>
                </span>
              ))}
              <button
                type="button"
                onClick={resetFilters}
                className="min-h-[36px] px-2 text-xs font-bold text-[#57534E] hover:text-[#1C1917] underline bg-transparent border-0 cursor-pointer"
              >
                Clear all
              </button>
            </div>
          )}

          {usingStarterFallback && dbError && (
            <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-[#FDF8EE] border border-[#FDE68A] text-xs text-[#92400E]">
              Showing built-in Filipino starter catalog ({sourceRecipes.length} dishes).
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div
                  key={n}
                  className="h-[264px] rounded-[20px] bg-white border border-[#EAE4D8] animate-pulse"
                />
              ))}
            </div>
          ) : pagedRecipes.length === 0 ? (
            <div className="bg-white border border-[#EAE4D8] rounded-[20px] p-10 sm:p-12 text-center">
              <h3 className="text-lg font-display font-bold text-[#1C1917]">
                No Filipino recipes matched your filters
              </h3>
              <p className="text-sm text-[#57534E] mt-1.5 max-w-[400px] mx-auto">
                Try clearing a filter or searching by a simpler ingredient like bangus, chicken, or
                talong.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-5 h-11 px-6 rounded-full btn-amber text-xs font-bold cursor-pointer"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                {pagedRecipes.map((r) => {
                  const totalMins =
                    (Number(r.prepTimeMins) || 0) + (Number(r.cookTimeMins) || 0);
                  const perServingCost = r._perServingCost;
                  const isSaved = Boolean(savedRecipesMap[r.id]);
                  const shortRegion = r.region?.split(" / ")[0] || "Luzon";

                  return (
                    <article
                      key={r.id}
                      className="group relative bg-white border border-[#EAE4D8] hover:border-[#F59E0B]/70 rounded-[20px] overflow-hidden shadow-sm hover-card flex flex-col"
                    >
                      <RecipeCover
                        recipe={r}
                        className="h-[184px]"
                        roundedClass="rounded-none"
                        scrim="none"
                        imgClassName="group-hover:scale-105"
                      >
                        {typeof onToggleSave === "function" && (
                          <button
                            type="button"
                            aria-label={isSaved ? `Remove ${r.title} from saved` : `Save ${r.title}`}
                            aria-pressed={isSaved}
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleSave(r);
                            }}
                            className={`absolute z-20 top-2.5 right-2.5 w-11 h-11 rounded-full bg-white/95 hover:bg-white shadow-sm grid place-items-center cursor-pointer transition-transform press-scale ${
                              isSaved
                                ? "text-[#DC2626] motion-heart-pop"
                                : "text-[#57534E] hover:text-[#1C1917]"
                            }`}
                          >
                            <svg
                              width="17"
                              height="17"
                              viewBox="0 0 24 24"
                              fill={isSaved ? "currentColor" : "none"}
                              stroke="currentColor"
                              strokeWidth="2.1"
                              aria-hidden="true"
                            >
                              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                            </svg>
                          </button>
                        )}
                      </RecipeCover>

                      <div className="p-4 flex-1 flex flex-col justify-between gap-2">
                        <h3 className="text-[16px] font-display font-bold text-[#1C1917] leading-snug line-clamp-1">
                          <button
                            type="button"
                            onClick={() => onOpenRecipe?.(r)}
                            className="text-left bg-transparent border-0 p-0 text-inherit font-inherit cursor-pointer group-hover:text-[#B45309] transition-colors after:content-[''] after:absolute after:inset-0 after:z-10"
                          >
                            {r.title}
                          </button>
                        </h3>
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5 text-xs text-[#57534E] tabular-nums">
                            <span>{totalMins} mins</span>
                            <span aria-hidden="true">·</span>
                            <span>{r.caloriesPerServing} kcal</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-bold text-[#B45309]">₱{perServingCost}/pax</span>
                          </div>
                          <div className="text-xs text-[#57534E]">
                            {shortRegion} · {SHORT_DIFFICULTY[r.difficulty] || "Easy"}
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              {totalPages > 1 && (
                <nav
                  aria-label="Catalog pagination"
                  className="mt-9 flex items-center justify-center gap-2"
                >
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => handlePageChange(Math.max(1, safePage - 1))}
                    aria-label="Previous page"
                    className="w-11 h-11 rounded-full bg-white border border-[#D6CEC0] text-sm font-bold text-[#1C1917] disabled:opacity-40 hover:border-[#F59E0B] grid place-items-center cursor-pointer"
                  >
                    ‹
                  </button>
                  {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pNum) => (
                    <button
                      key={pNum}
                      type="button"
                      aria-current={pNum === safePage ? "page" : undefined}
                      onClick={() => handlePageChange(pNum)}
                      className={`w-11 h-11 rounded-full text-xs font-bold tabular-nums transition-colors cursor-pointer ${
                        pNum === safePage
                          ? "btn-amber shadow-sm"
                          : "bg-white border border-[#D6CEC0] text-[#1C1917] hover:border-[#F59E0B]"
                      }`}
                    >
                      {pNum}
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => handlePageChange(Math.min(totalPages, safePage + 1))}
                    aria-label="Next page"
                    className="w-11 h-11 rounded-full bg-white border border-[#D6CEC0] text-sm font-bold text-[#1C1917] disabled:opacity-40 hover:border-[#F59E0B] grid place-items-center cursor-pointer"
                  >
                    ›
                  </button>
                </nav>
              )}
            </>
          )}
        </div>
      </div>

      {/* Mobile Slide-Over Filter Drawer */}
      {mobileFiltersOpen && (
        <div
          className="lg:hidden fixed inset-0 z-[9990] flex justify-end bg-[#1C1917]/50 backdrop-blur-xs animate-fade-in"
          onClick={() => setMobileFiltersOpen(false)}
          role="presentation"
        >
          <div
            ref={mobileDrawerRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="mobile-filters-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[340px] h-full bg-white flex flex-col shadow-modal outline-none"
          >
            <div className="flex items-center justify-between gap-2 px-5 py-4 border-b border-[#EAE4D8]">
              <h2
                id="mobile-filters-title"
                className="text-base font-display font-bold text-[#1C1917]"
              >
                Filters
              </h2>
              <div className="flex items-center gap-2">
                {activeFilterCount > 0 && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="min-h-[40px] px-2 text-xs font-bold text-[#B45309] hover:underline bg-transparent border-0 cursor-pointer"
                  >
                    Reset ({activeFilterCount})
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Close filters"
                  onClick={() => setMobileFiltersOpen(false)}
                  className="w-11 h-11 rounded-full bg-[#FAF7F2] border border-[#EAE4D8] text-[#1C1917] grid place-items-center text-lg cursor-pointer"
                >
                  ×
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-2">
              {renderFilterGroups("mobile-catalog")}
            </div>

            <div className="p-4 border-t border-[#EAE4D8] bg-white">
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="w-full h-11 rounded-full btn-amber text-xs font-bold shadow-sm cursor-pointer tabular-nums"
              >
                Show {filteredRecipes.length} {filteredRecipes.length === 1 ? "recipe" : "recipes"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
