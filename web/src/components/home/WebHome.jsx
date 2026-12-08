import { useMemo, useRef, useState } from "react";
import RecipeCover from "../recipes/RecipeCover";
import MobileShowcaseStage from "./MobileShowcaseStage";

const SHORT_DIFFICULTY = {
  beginner: "Easy",
  intermediate: "Medium",
  advanced: "Hard",
};

const QUICK_CRAVINGS = [
  { label: "Adobo", preset: { search: "Adobo" } },
  { label: "Sinigang", preset: { search: "Sinigang" } },
  { label: "Tipid ≤ ₱65", preset: { budgetTier: "tipid", sortBy: "budget" } },
  { label: "Mindanao", preset: { region: "Mindanao" } },
];

function getDishCarouselMeta(dish) {
  const r = (dish?.region || "").toLowerCase();
  const method = (dish?.cookingMethod || "").toLowerCase();
  const title = (dish?.title || "").toLowerCase();
  if (title.includes("adobo")) {
    return { tag: "Signature", heritage: "Luzon Heritage", category: "Traditional Braise" };
  }
  if (title.includes("sinigang")) {
    return { tag: "Comfort Food", heritage: "Central Luzon", category: "Tamarind Broth" };
  }
  if (r.includes("mindanao") || title.includes("kinilaw") || title.includes("pastil")) {
    return { tag: "Mindanao Pick", heritage: "Mindanao Heritage", category: "Southern Classic" };
  }
  if (r.includes("bicol") || title.includes("bicol") || title.includes("laing")) {
    return { tag: "Spicy & Creamy", heritage: "Bicol Region", category: "Coconut Milk Stew" };
  }
  if (r.includes("ilocano")) {
    return { tag: "Lutong Bahay", heritage: "Ilocos Heritage", category: "Vegetable Classic" };
  }
  if (method.includes("sabaw")) {
    return { tag: "Family Favorite", heritage: "Home Comfort", category: "Heirloom Broth" };
  }
  return {
    tag: "Featured",
    heritage: `${(dish?.region || "Luzon").split(" / ")[0]} Heritage`,
    category: dish?.cookingMethod || "Filipino Classic",
  };
}

const MOOD_CARDS = [
  {
    id: "mabilis",
    title: "Mabilis Lutuin",
    subtitle: "30 mins or less",
    preferredRecipeId: "starter-tortang-talong",
    icon: "clock",
    preset: { maxTime: "30", sortBy: "fastest" },
  },
  {
    id: "budget",
    title: "Budget-Friendly",
    subtitle: "Tipid · Under ₱65/pax",
    preferredRecipeId: "starter-ginisang-monggo",
    icon: "wallet",
    preset: { sortBy: "budget", budgetTier: "tipid" },
  },
  {
    id: "comfort",
    title: "Lutong Bahay",
    subtitle: "Warm Sabaw & Comfort",
    preferredRecipeId: "starter-chicken-tinola",
    icon: "home",
    preset: { cookingMethod: "Sabaw / Soup" },
  },
  {
    id: "healthy",
    title: "Healthy Choices",
    subtitle: "Light & Nutritious",
    preferredRecipeId: "starter-pinakbet-ilocano",
    icon: "leaf",
    preset: { maxCalories: "350" },
  },
  {
    id: "pamilya",
    title: "Pang Pamilya",
    subtitle: "Feast & Sharing",
    preferredRecipeId: "starter-beef-nilaga",
    icon: "users",
    preset: { mealType: "Dinner" },
  },
];

const ARCHIPELAGO_DATA = {
  LUZON: [
    {
      key: "tagalog",
      label: "Tagalog",
      badge: "Home Cooking",
      location: "Southern Luzon · Tagalog",
      title: "Taste of Tagalog & Southern Luzon",
      description:
        "Rich soy-vinegar braises, comforting tamarind broths, and hearty slow-simmered ulam crafted around everyday family tables.",
      signatureTitle: "Chicken Adobo sa Gata",
      signatureDesc:
        "Savory garlic-braised chicken simmered in cane vinegar, soy sauce, bay leaves, and silky coconut milk.",
      signatureRecipeId: "starter-chicken-adobo-gata",
      alsoDiscover: [
        { label: "Sinigang na Bangus", id: "starter-sinigang-na-bangus" },
        { label: "Hearty Beef Nilaga", id: "starter-beef-nilaga" },
        { label: "Ginger Chicken Arroz Caldo", id: "starter-arroz-caldo" },
      ],
      filterRegion: "Tagalog / Southern Luzon",
    },
    {
      key: "ilocos",
      label: "Ilocos",
      badge: "Northern Heritage",
      location: "Northern Luzon · Ilocos",
      title: "Taste of Ilocos & the North",
      description:
        "Sun-ripened garden vegetables, crisp grilled fish, and bold umami seasonings perfected along the rugged northern coast.",
      signatureTitle: "Pinakbet Ilocano sa Kamatis",
      signatureDesc:
        "Ampalaya, kalabasa, sitaw, and okra simmered gently in fresh tomatoes, ginger, and savory aromatics.",
      signatureRecipeId: "starter-pinakbet-ilocano",
      alsoDiscover: [
        { label: "Ginisang Monggo", id: "starter-ginisang-monggo" },
        { label: "Tortang Talong", id: "starter-tortang-talong" },
        { label: "Ginisang Sayote", id: "starter-ginisang-sayote-tofu" },
      ],
      filterRegion: "Ilocano / Northern Luzon",
    },
    {
      key: "bicol",
      label: "Bicol",
      badge: "Gata & Sili",
      location: "Bicol Peninsula · Luzon",
      title: "Taste of Bicolandia",
      description:
        "Velvety coconut cream infused with fragrant ginger, lemongrass, and bright bird's eye chili heat in every spoonful.",
      signatureTitle: "Creamy Bicolano Laing sa Gata",
      signatureDesc:
        "Slow-simmered dried taro leaves steeped in pure coconut milk, aromatics, and gentle chili warmth.",
      signatureRecipeId: "starter-laing-sa-gata",
      alsoDiscover: [
        { label: "Light Chicken Bicol Express", id: "starter-bicol-express-light" },
        { label: "Chicken Adobo sa Gata", id: "starter-chicken-adobo-gata" },
      ],
      filterRegion: "Bicolano",
    },
    {
      key: "central",
      label: "Central Luzon",
      badge: "Culinary Heartland",
      location: "Central Luzon · Pampanga & Bulacan",
      title: "Taste of Central Luzon",
      description:
        "Bright tamarind broths, vinegar-marinated bangus, and backyard grilled fish loved across Pampanga, Bulacan, and Pangasinan.",
      signatureTitle: "Sinigang na Bangus sa Sampalok",
      signatureDesc:
        "Tender milkfish belly simmered in natural tamarind broth with kangkong, radish, sitaw, and okra.",
      signatureRecipeId: "starter-sinigang-na-bangus",
      alsoDiscover: [
        { label: "Daing na Bangus", id: "starter-daing-na-bangus" },
        { label: "Stuffed Inihaw na Tilapia", id: "starter-inihaw-na-tilapia" },
      ],
      filterRegion: "Central Luzon",
    },
  ],
  VISAYAS: [
    {
      key: "visayan-classics",
      label: "Cebu & Bohol",
      badge: "Island Flavors",
      location: "Central & Western Visayas",
      title: "Taste of Visayan Coastal Kitchens",
      description:
        "Bright calamansi-kissed salads, fresh ubod wraps, and vibrant market harvests from Cebu, Bohol, Iloilo, and Negros.",
      signatureTitle: "Ensaladang Talong at Mangga",
      signatureDesc:
        "Smoky charred eggplant tossed with crisp green mango, ripe tomatoes, red onions, and bright calamansi.",
      signatureRecipeId: "starter-ensaladang-talong",
      alsoDiscover: [
        { label: "Lumpiang Sariwa", id: "starter-lumpiang-sariwa" },
        { label: "Tablea Oatmeal Champorado", id: "starter-oatmeal-champorado" },
      ],
      filterRegion: "Visayan",
    },
  ],
  MINDANAO: [
    {
      key: "mindanao-flavors",
      label: "Northern Mindanao & Maguindanao",
      badge: "Southern Heritage",
      location: "Southern Philippines · Mindanao",
      title: "Taste of Mindanao's Coastal & Spice Trails",
      description:
        "Bright citrus-cured kinilaw, fragrant banana-leaf-wrapped chicken pastil, and halal-friendly dishes rooted in Mindanao's diverse culinary heritage.",
      signatureTitle: "Northern Mindanao Kinilaw na Tanigue",
      signatureDesc:
        "Fresh fish cubes cured in natural sukang tuba, calamansi, ginger, red shallots, cucumber, and siling labuyo.",
      signatureRecipeId: "starter-kinilaw-mindanao",
      alsoDiscover: [
        { label: "Maguindanao Chicken Pastil", id: "starter-chicken-pastil" },
        { label: "Stuffed Inihaw na Tilapia", id: "starter-inihaw-na-tilapia" },
      ],
      filterRegion: "Mindanao",
    },
  ],
};

function MoodIcon({ type }) {
  const props = {
    width: 15,
    height: 15,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "2.2",
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": "true",
  };
  if (type === "clock") {
    return (
      <svg {...props}>
        <circle cx="12" cy="12" r="9" />
        <polyline points="12 7 12 12 15 14" />
      </svg>
    );
  }
  if (type === "wallet") {
    return (
      <svg {...props}>
        <rect x="2" y="6" width="20" height="12" rx="2" />
        <path d="M16 12h2" />
      </svg>
    );
  }
  if (type === "home") {
    return (
      <svg {...props}>
        <path d="M3 10.5L12 3l9 7.5" />
        <path d="M5 10v10h14V10" />
      </svg>
    );
  }
  if (type === "leaf") {
    return (
      <svg {...props}>
        <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10z" />
        <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
      </svg>
    );
  }
  return (
    <svg {...props}>
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

/**
 * KusinApp Web Home — 1:1 Figma structure upgraded with warm espresso/sand tokens,
 * clean CTA hierarchy, swipeable coverflow (center-only CTA, zero fake ratings),
 * authentic Mindanao heritage, and Stageshow interactive dual-phone preview.
 */
export default function WebHome({
  recipes = [],
  onExploreCatalog,
  onOpenRecipe,
  onOpenMobileModal,
}) {
  const [heroQuery, setHeroQuery] = useState("");
  const [activeSlide, setActiveSlide] = useState(0);
  const [islandGroup, setIslandGroup] = useState("LUZON");
  const [subRegionKey, setSubRegionKey] = useState("tagalog");
  const pointerStartXRef = useRef(null);

  const recipeById = useMemo(
    () => Object.fromEntries(recipes.map((r) => [r.id, r])),
    [recipes]
  );

  // Resolve signature recipes resiliently (ID -> title match -> region match -> fallback)
  const resolveRecipe = (id, titleHint = "", regionHint = "") => {
    if (id && recipeById[id]) return recipeById[id];
    if (titleHint) {
      const lowered = titleHint.toLowerCase();
      const byTitle = recipes.find((r) => (r.title || "").toLowerCase().includes(lowered));
      if (byTitle) return byTitle;
    }
    if (regionHint && regionHint !== "All") {
      const byRegion = recipes.find((r) => r.region === regionHint);
      if (byRegion) return byRegion;
    }
    return recipes[0] || null;
  };

  // Pick 5 distinct signature Filipino dishes spanning Luzon, Visayas, and Mindanao
  const featuredSlides = useMemo(() => {
    const preferredIds = [
      "starter-chicken-adobo-gata",
      "starter-sinigang-na-bangus",
      "starter-kinilaw-mindanao",
      "starter-pinakbet-ilocano",
      "starter-chicken-tinola",
    ];
    const picked = preferredIds.map((id) => recipeById[id]).filter(Boolean);
    const remaining = recipes.filter((r) => !picked.some((p) => p.id === r.id));
    return [...picked, ...remaining].slice(0, 5);
  }, [recipeById, recipes]);

  const safeSlideCount = Math.max(1, featuredSlides.length);
  const currentIdx = ((activeSlide % safeSlideCount) + safeSlideCount) % safeSlideCount;

  const subRegions = ARCHIPELAGO_DATA[islandGroup] || ARCHIPELAGO_DATA.LUZON;
  const activeRegion = subRegions.find((sr) => sr.key === subRegionKey) || subRegions[0];
  const activeRegionRecipe = resolveRecipe(
    activeRegion?.signatureRecipeId,
    activeRegion?.signatureTitle,
    activeRegion?.filterRegion
  );

  const handleIslandChange = (group) => {
    setIslandGroup(group);
    const nextList = ARCHIPELAGO_DATA[group] || [];
    if (nextList[0]) setSubRegionKey(nextList[0].key);
  };

  const handleHeroSearch = (e) => {
    e.preventDefault();
    onExploreCatalog?.({ search: heroQuery.trim() });
  };

  const getCoverflowOffset = (index) => {
    let diff = index - currentIdx;
    if (diff > Math.floor(safeSlideCount / 2)) diff -= safeSlideCount;
    if (diff < -Math.floor(safeSlideCount / 2)) diff += safeSlideCount;
    return diff;
  };

  const handleCarouselPointerDown = (e) => {
    pointerStartXRef.current = e.clientX;
  };

  const handleCarouselPointerUp = (e) => {
    if (pointerStartXRef.current === null) return;
    const delta = e.clientX - pointerStartXRef.current;
    pointerStartXRef.current = null;
    if (Math.abs(delta) >= 42) {
      setActiveSlide((i) => (delta < 0 ? i + 1 : i - 1));
    }
  };

  const handleCarouselKeyDown = (e) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      setActiveSlide((i) => i - 1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      setActiveSlide((i) => i + 1);
    }
  };

  return (
    <div className="w-full">
      {/* 1. CENTERED HERO SECTION */}
      <section className="max-w-[920px] mx-auto px-4 sm:px-6 pt-14 sm:pt-20 pb-12 text-center">
        <h1 className="text-[36px] sm:text-[54px] font-display font-bold text-[#1C1917] tracking-[-0.03em] leading-[1.08]">
          What&apos;s Cooking in Your{" "}
          <span className="text-[#B45309] relative inline-block">
            Kitchen?
            <svg
              viewBox="0 0 220 14"
              fill="none"
              className="absolute -bottom-1.5 left-0 w-full h-3 pointer-events-none"
              aria-hidden="true"
            >
              <path
                d="M4 10C58 2 152 1.5 216 9"
                stroke="#F59E0B"
                strokeWidth="3.5"
                strokeLinecap="round"
                opacity="0.6"
              />
            </svg>
          </span>
        </h1>

        <p className="mt-4 text-sm sm:text-base text-[#57534E] max-w-[540px] mx-auto leading-relaxed">
          Explore traditional and everyday Filipino dishes, filter by budget or health profile, and
          find something delicious to cook today.
        </p>

        {/* Primary Floating Pill Search Bar */}
        <form
          onSubmit={handleHeroSearch}
          role="search"
          aria-label="Search Filipino dishes"
          className="mt-7 max-w-[580px] mx-auto flex items-center gap-2 bg-white rounded-full p-1.5 pl-5 border border-[#EAE4D8] shadow-card focus-within:border-[#F59E0B] focus-within:shadow-amber-ring transition-[border-color,box-shadow]"
        >
          <svg
            width="17"
            height="17"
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
            aria-label="Search Filipino recipes by dish or ingredient"
            value={heroQuery}
            onChange={(e) => setHeroQuery(e.target.value)}
            placeholder="Search by recipe, region, or ingredient — try Adobo, Kinilaw..."
            className="flex-1 min-w-0 h-10 bg-transparent text-sm text-[#1C1917] placeholder:text-[#78716C] outline-none"
          />
          <button
            type="submit"
            className="h-10 px-5 rounded-full btn-amber text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <span>Search</span>
            <span aria-hidden="true">→</span>
          </button>
        </form>

        {/* Quiet Quick Craving Pills + Subtle Secondary Browse Action (calm CTA hierarchy) */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          {QUICK_CRAVINGS.map((chip) => (
            <button
              key={chip.label}
              type="button"
              onClick={() => onExploreCatalog?.(chip.preset)}
              className="px-3.5 py-1.5 rounded-full bg-white hover:bg-[#FDF8EE] border border-[#EAE4D8] hover:border-[#F59E0B] text-xs font-semibold text-[#57534E] hover:text-[#1C1917] transition-colors cursor-pointer"
            >
              {chip.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => onExploreCatalog?.({})}
            className="px-3.5 py-1.5 rounded-full bg-transparent text-xs font-bold text-[#B45309] hover:underline border-0 cursor-pointer inline-flex items-center gap-1"
          >
            <span>Browse all {recipes.length || 18} recipes</span>
            <span aria-hidden="true">→</span>
          </button>
        </div>
      </section>

      {/* 2. FEATURED FILIPINO RECIPES — 5-CARD 3D COVERFLOW CAROUSEL */}
      <section
        id="featured-recipes"
        className="max-w-[1140px] mx-auto px-4 sm:px-6 pt-4 pb-14 text-center"
      >
        <h2 className="text-2xl sm:text-[34px] font-display font-bold text-[#1C1917] tracking-tight">
          Featured Filipino Recipes
        </h2>
        <p className="mt-2 text-sm text-[#57534E] max-w-[460px] mx-auto leading-relaxed">
          Signature heirloom and everyday dishes celebrated across Luzon, Visayas, and Mindanao.
        </p>

        {/* Swipeable + Keyboard-navigable 3D Coverflow Stage */}
        {featuredSlides.length > 0 && (
          <div
            tabIndex={0}
            role="region"
            aria-roledescription="carousel"
            aria-label="Featured Filipino recipes"
            onKeyDown={handleCarouselKeyDown}
            onPointerDown={handleCarouselPointerDown}
            onPointerUp={handleCarouselPointerUp}
            className="relative mt-8 h-[390px] sm:h-[420px] flex items-center justify-center overflow-hidden touch-pan-y rounded-2xl focus-visible:outline-2"
          >
            {/* Prev Button */}
            <button
              type="button"
              onClick={() => setActiveSlide((i) => i - 1)}
              aria-label="Previous featured recipe"
              className="absolute left-2 sm:left-8 z-40 w-10 h-10 rounded-full bg-white hover:bg-[#FAF7F2] border border-[#D6CEC0] text-[#1C1917] shadow-sm grid place-items-center cursor-pointer transition-colors press-scale text-lg font-bold"
            >
              ‹
            </button>

            {/* Overlapping Coverflow Cards */}
            <div className="relative w-full h-full flex items-center justify-center">
              {featuredSlides.map((dish, idx) => {
                const offset = getCoverflowOffset(idx);
                const abs = Math.abs(offset);
                const isCenter = offset === 0;
                const meta = getDishCarouselMeta(dish);
                const mins =
                  (Number(dish.prepTimeMins) || 0) + (Number(dish.cookTimeMins) || 0);
                const perServing = Math.max(
                  15,
                  Math.round(
                    (Number(dish.estimatedCostPhp) || 0) / Math.max(1, Number(dish.servings) || 2)
                  )
                );

                let transformStyle = "translateX(0%) scale(1)";
                let zClass = "z-30";
                let opacityClass = "opacity-100";

                if (offset === -1) {
                  transformStyle = "translateX(-62%) scale(0.86)";
                  zClass = "z-20";
                  opacityClass = "opacity-85";
                } else if (offset === 1) {
                  transformStyle = "translateX(62%) scale(0.86)";
                  zClass = "z-20";
                  opacityClass = "opacity-85";
                } else if (offset === -2) {
                  transformStyle = "translateX(-112%) scale(0.74)";
                  zClass = "z-10";
                  opacityClass = "opacity-50 hidden sm:block";
                } else if (offset === 2) {
                  transformStyle = "translateX(112%) scale(0.74)";
                  zClass = "z-10";
                  opacityClass = "opacity-50 hidden sm:block";
                } else if (abs > 2) {
                  opacityClass = "opacity-0 pointer-events-none";
                }

                return (
                  <div
                    key={dish.id}
                    aria-hidden={!isCenter}
                    onClick={() => (isCenter ? onOpenRecipe?.(dish) : setActiveSlide(idx))}
                    style={{
                      transform: transformStyle,
                      transitionTimingFunction: "cubic-bezier(0.23, 1, 0.32, 1)",
                    }}
                    className={`absolute w-[258px] sm:w-[306px] h-[368px] sm:h-[396px] rounded-[20px] overflow-hidden transition-[transform,opacity] duration-300 cursor-pointer ${zClass} ${opacityClass} ${
                      isCenter
                        ? "shadow-[0_24px_48px_rgba(28,25,23,0.26)] ring-1 ring-black/10"
                        : "shadow-[0_14px_28px_rgba(28,25,23,0.14)]"
                    }`}
                  >
                    <RecipeCover
                      recipe={dish}
                      className="w-full h-full"
                      roundedClass="rounded-none"
                      scrim="strong"
                      priority={isCenter}
                    >
                      <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center gap-1.5">
                        <span className="px-2.5 py-0.5 rounded-full bg-[#F59E0B] text-[10.5px] font-bold text-[#1C1917]">
                          {meta.tag}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-white/95 text-[10.5px] font-semibold text-[#1C1917]">
                          {meta.heritage}
                        </span>
                      </div>

                      <div className="absolute bottom-4 left-4 right-4 text-left">
                        <div className="text-[11px] font-semibold text-[#FDE68A]">
                          {meta.category} · {SHORT_DIFFICULTY[dish.difficulty] || "Easy"}
                        </div>
                        <h3 className="mt-1 text-[20px] font-display font-bold text-white leading-tight line-clamp-2">
                          {dish.title}
                        </h3>

                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 tabular-nums">
                          <span className="px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-sm text-[11px] font-semibold text-white">
                            {mins} mins
                          </span>
                          <span className="px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-sm text-[11px] font-semibold text-white">
                            {dish.caloriesPerServing} kcal
                          </span>
                          <span className="px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-sm text-[11px] font-semibold text-[#FDE68A]">
                            ₱{perServing}/pax
                          </span>
                        </div>

                        {/* Center-only primary CTA (eliminates 5x button clutter) */}
                        {isCenter && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenRecipe?.(dish);
                            }}
                            className="mt-3.5 w-full h-10 rounded-full btn-amber text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <span>View Full Recipe</span>
                            <span aria-hidden="true">→</span>
                          </button>
                        )}
                      </div>
                    </RecipeCover>
                  </div>
                );
              })}
            </div>

            {/* Next Button */}
            <button
              type="button"
              onClick={() => setActiveSlide((i) => i + 1)}
              aria-label="Next featured recipe"
              className="absolute right-2 sm:right-8 z-40 w-10 h-10 rounded-full bg-white hover:bg-[#FAF7F2] border border-[#D6CEC0] text-[#1C1917] shadow-sm grid place-items-center cursor-pointer transition-colors press-scale text-lg font-bold"
            >
              ›
            </button>
          </div>
        )}

        {/* Accessible Carousel Dot Pagination (generous 28x28 clickable target) */}
        <div className="mt-3 flex items-center justify-center gap-1" role="tablist" aria-label="Choose featured recipe">
          {featuredSlides.map((dish, idx) => {
            const active = idx === currentIdx;
            return (
              <button
                key={dish.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={`Show ${dish.title}`}
                onClick={() => setActiveSlide(idx)}
                className="h-7 px-1.5 inline-flex items-center justify-center bg-transparent border-0 cursor-pointer"
              >
                <span
                  className={`h-2 rounded-full transition-[width,background-color] duration-200 ${
                    active ? "w-6 bg-[#F59E0B]" : "w-2 bg-[#D6CEC0] hover:bg-[#B45309]/60"
                  }`}
                />
              </button>
            );
          })}
        </div>

        {/* 3-Column Trust Strip (accurate icons & crisp contrast) */}
        <div className="mt-7 max-w-[700px] mx-auto grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#EAE4D8]">
          {[
            ["Authentic Flavors", "Luzon, Visayas & Mindanao"],
            ["Time-Tested", "Practical everyday steps"],
            ["Made for Sharing", "Scalable family portions"],
          ].map(([heading, sub], i) => (
            <div key={heading} className="py-3 sm:py-1 px-4 flex flex-col items-center">
              <div
                aria-hidden="true"
                className="w-8 h-8 rounded-full bg-[#FEF3C7] text-[#B45309] grid place-items-center mb-2"
              >
                {i === 0 ? (
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                    <circle cx="12" cy="10" r="3" />
                  </svg>
                ) : i === 1 ? (
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                    <circle cx="12" cy="12" r="9" />
                    <polyline points="12 7 12 12 15 14" />
                  </svg>
                ) : (
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                    <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                  </svg>
                )}
              </div>
              <div className="text-xs font-bold text-[#1C1917]">{heading}</div>
              <div className="text-xs text-[#57534E] mt-0.5">{sub}</div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. ANONG ULAM TODAY? (Soft White Band + 5 Mood Cards) */}
      <section
        id="anong-ulam"
        className="w-full bg-white border-y border-[#EAE4D8] py-16 px-4 sm:px-6 relative overflow-hidden"
      >
        <div className="max-w-[1060px] mx-auto text-center relative">
          <p className="text-xs font-semibold text-[#B45309] mb-1">
            Inspirasyon sa araw-araw
          </p>
          <h2 className="text-2xl sm:text-[34px] font-display font-bold text-[#1C1917] tracking-tight">
            Anong Ulam Today?
          </h2>
          <p className="mt-2 text-sm text-[#57534E]">
            Not sure what to cook? Pick a card that fits your time, budget, or craving.
          </p>

          {/* 5 Tall Portrait Photo Cards (no dimming strip) */}
          <div className="mt-8 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {MOOD_CARDS.map((card) => {
              const matchedRecipe = resolveRecipe(card.preferredRecipeId);
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => onExploreCatalog?.(card.preset)}
                  className="group relative h-[255px] sm:h-[275px] rounded-[20px] overflow-hidden text-left hover-card cursor-pointer border-0 p-0 shadow-sm"
                >
                  <RecipeCover
                    recipe={matchedRecipe}
                    className="w-full h-full"
                    roundedClass="rounded-none"
                    scrim="mood"
                    imgClassName="group-hover:scale-105"
                  >
                    <div className="absolute bottom-4 left-4 right-4">
                      <span className="w-8 h-8 rounded-full bg-[#F59E0B] text-[#1C1917] grid place-items-center mb-2.5 shadow-sm">
                        <MoodIcon type={card.icon} />
                      </span>
                      <div className="text-[15px] font-display font-bold text-white leading-tight">
                        {card.title}
                      </div>
                      <div className="text-xs text-white/90 mt-0.5">{card.subtitle}</div>
                    </div>
                  </RecipeCover>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. FLAVORS ACROSS THE PHILIPPINES (Regional Archipelago Explorer) */}
      <section
        id="regional-explorer"
        className="max-w-[1040px] mx-auto px-4 sm:px-6 py-16 text-center"
      >
        <h2 className="text-2xl sm:text-[34px] font-display font-bold text-[#1C1917] tracking-tight">
          Flavors Across the Philippines
        </h2>
        <p className="mt-2 text-sm text-[#57534E] max-w-[480px] mx-auto">
          Discover iconic dishes and regional food traditions from Luzon, Visayas, and Mindanao.
        </p>

        {/* LUZON | VISAYAS | MINDANAO accessible underline tabs */}
        <div
          role="tablist"
          aria-label="Philippine island groups"
          className="mt-6 flex items-center justify-center gap-7 border-b border-[#EAE4D8] max-w-[360px] mx-auto"
        >
          {["LUZON", "VISAYAS", "MINDANAO"].map((group) => {
            const active = islandGroup === group;
            return (
              <button
                key={group}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleIslandChange(group)}
                className={`pb-2.5 text-xs font-bold tracking-wide transition-colors cursor-pointer bg-transparent border-0 border-b-2 -mb-[1px] ${
                  active
                    ? "border-[#1C1917] text-[#1C1917]"
                    : "border-transparent text-[#57534E] hover:text-[#1C1917]"
                }`}
              >
                {group.charAt(0) + group.slice(1).toLowerCase()}
              </button>
            );
          })}
        </div>

        {/* Sub-region pill selector */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          {subRegions.map((sr) => {
            const active = sr.key === activeRegion?.key;
            return (
              <button
                key={sr.key}
                type="button"
                aria-pressed={active}
                onClick={() => setSubRegionKey(sr.key)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                  active
                    ? "bg-[#FDF8EE] border-[#F59E0B] text-[#92400E] font-bold"
                    : "bg-white border-[#EAE4D8] text-[#57534E] hover:border-[#D6CEC0]"
                }`}
              >
                {active && <span className="w-1.5 h-1.5 rounded-full bg-[#F59E0B]" aria-hidden="true" />}
                <span>{sr.label}</span>
              </button>
            );
          })}
        </div>

        {/* Large Feature Card */}
        {activeRegion && (
          <div
            key={activeRegion.key}
            className="mt-7 max-w-[920px] mx-auto bg-white border border-[#EAE4D8] rounded-[20px] p-5 sm:p-7 shadow-card text-left grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 items-center motion-panel"
          >
            <RecipeCover
              recipe={activeRegionRecipe}
              className="h-[250px] sm:h-[310px]"
              roundedClass="rounded-[16px]"
              scrim="subtle"
            >
              <span className="absolute top-3.5 left-3.5 px-3 py-1 rounded-full bg-white/95 text-[11px] font-bold text-[#1C1917] inline-flex items-center gap-1.5 shadow-sm">
                <span className="w-1.5 h-1.5 rounded-full bg-[#F59E0B]" aria-hidden="true" />
                {activeRegion.badge}
              </span>
            </RecipeCover>

            <div>
              <div className="text-xs font-semibold text-[#B45309]">
                {activeRegion.location}
              </div>
              <h3 className="mt-1 text-2xl sm:text-[28px] font-display font-bold text-[#1C1917] tracking-tight leading-tight">
                {activeRegion.title}
              </h3>
              <p className="mt-2.5 text-sm text-[#57534E] leading-relaxed">
                {activeRegion.description}
              </p>

              {/* Clickable Signature Dish card */}
              <button
                type="button"
                onClick={() => activeRegionRecipe && onOpenRecipe?.(activeRegionRecipe)}
                className="mt-4 w-full text-left rounded-xl bg-[#FDF8EE] hover:bg-[#FEF3C7]/70 border border-[#FDE68A] p-3.5 flex items-start gap-3 transition-colors cursor-pointer"
              >
                <span
                  aria-hidden="true"
                  className="w-8 h-8 rounded-lg bg-[#FEF3C7] text-[#B45309] grid place-items-center shrink-0 mt-0.5"
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                    <path d="M3 11h18M5 11v2a7 7 0 0 0 14 0v-2M9 21h6" />
                  </svg>
                </span>
                <div>
                  <div className="text-[11px] font-bold text-[#B45309]">Signature dish</div>
                  <div className="text-sm font-display font-bold text-[#1C1917] mt-0.5">
                    {activeRegion.signatureTitle}
                  </div>
                  <p className="text-xs text-[#57534E] mt-0.5 leading-snug m-0">
                    {activeRegion.signatureDesc}
                  </p>
                </div>
              </button>

              {/* Clickable Also Discover dish links */}
              <div className="mt-4">
                <div className="text-xs font-semibold text-[#57534E]">Also discover</div>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  {activeRegion.alsoDiscover.map((item) => {
                    const matched = resolveRecipe(item.id, item.label);
                    return (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() =>
                          matched
                            ? onOpenRecipe?.(matched)
                            : onExploreCatalog?.({ search: item.label })
                        }
                        className="px-2.5 py-1 rounded-full bg-[#FAF7F2] hover:bg-[#FDF8EE] border border-[#EAE4D8] hover:border-[#F59E0B] text-xs font-semibold text-[#1C1917] transition-colors cursor-pointer"
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  onExploreCatalog?.(
                    activeRegion.filterRegion === "All"
                      ? {}
                      : { region: activeRegion.filterRegion }
                  )
                }
                className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold text-[#B45309] hover:underline bg-transparent border-0 p-0 cursor-pointer"
              >
                <span>Explore {activeRegion.label} Recipes</span>
                <span aria-hidden="true">→</span>
              </button>
            </div>
          </div>
        )}

        {/* Bottom prompt row */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <span className="text-sm text-[#57534E]">Ready to explore beyond the regions?</span>
          <button
            type="button"
            onClick={() => onExploreCatalog?.({})}
            className="h-10 px-5 rounded-full btn-amber text-xs font-bold inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
          >
            <span>Browse All Recipes</span>
            <span aria-hidden="true">→</span>
          </button>
        </div>
      </section>

      {/* 5. MOBILE COMPANION PROMO BANNER (Stageshow Dual-Phone Interactive Preview) */}
      <section className="max-w-[1120px] mx-auto px-4 sm:px-6 pb-16">
        <div className="rounded-[24px] bg-gradient-to-br from-white via-[#FDF8EE] to-[#F7ECDA] border border-[#EAE4D8] p-7 sm:p-11 grid grid-cols-1 lg:grid-cols-2 gap-10 items-center overflow-hidden relative">
          {/* Left Copy */}
          <div>
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FEF3C7] text-xs font-bold text-[#92400E]">
              Mobile Companion · Beta
            </span>

            <h2 className="mt-4 text-3xl sm:text-[38px] font-display font-bold text-[#1C1917] tracking-tight leading-[1.12]">
              Your Filipino Kitchen,
              <br />
              Right in Your Pocket.
            </h2>

            <p className="mt-3.5 text-sm text-[#57534E] leading-relaxed max-w-[430px]">
              Track daily calories and market budgets, check off ingredients hands-free while
              cooking, and keep your saved recipes synced between web and phone.
            </p>

            <div className="mt-5 flex flex-wrap gap-2">
              {["Daily Meal Plan", "PHP Budget Tracker", "Synced Collections"].map((feat) => (
                <span
                  key={feat}
                  className="px-3 py-1.5 rounded-full bg-white border border-[#EAE4D8] text-xs font-semibold text-[#1C1917]"
                >
                  {feat}
                </span>
              ))}
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={onOpenMobileModal}
                className="h-12 px-5 rounded-xl bg-[#1C1917] hover:bg-[#292524] text-white inline-flex items-center gap-2.5 press-scale cursor-pointer"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.33c.64-.78 1.08-1.86.96-2.94-.93.04-2.06.62-2.72 1.4-.58.68-1.1 1.79-.96 2.84 1.04.08 2.09-.52 2.72-1.3z" />
                </svg>
                <span className="text-left leading-tight">
                  <span className="block text-[10px] text-white/75">iOS Companion</span>
                  <span className="block text-xs font-bold">Preview Beta</span>
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenMobileModal}
                className="h-12 px-5 rounded-xl bg-[#1C1917] hover:bg-[#292524] text-white inline-flex items-center gap-2.5 press-scale cursor-pointer"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <polygon points="5 3 19 12 5 21 5 3" />
                </svg>
                <span className="text-left leading-tight">
                  <span className="block text-[10px] text-white/75">Android Companion</span>
                  <span className="block text-xs font-bold">Preview Beta</span>
                </span>
              </button>
            </div>
          </div>

          {/* Right: Stageshow Interactive Dual-Phone Product Preview */}
          <MobileShowcaseStage recipes={recipes} />
        </div>
      </section>
    </div>
  );
}
