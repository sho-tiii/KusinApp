import { useMemo, useState } from "react";
import RecipeCover from "../recipes/RecipeCover";

const SHORT_DIFFICULTY = {
  beginner: "Easy",
  intermediate: "Medium",
  advanced: "Hard",
};

function getDishCarouselMeta(dish) {
  const r = (dish?.region || "").toLowerCase();
  const method = (dish?.cookingMethod || "").toLowerCase();
  const title = (dish?.title || "").toLowerCase();
  if (title.includes("adobo")) {
    return { tag: "MOST LOVED", heritage: "Luzon Heritage", category: "TRADITIONAL RECIPE" };
  }
  if (title.includes("sinigang")) {
    return { tag: "COMFORT FOOD", heritage: "Sour Broth Classic", category: "REGIONAL SOUP" };
  }
  if (r.includes("bicol") || title.includes("bicol") || title.includes("laing")) {
    return { tag: "SPICY & CREAMY", heritage: "Bicol Region", category: "COCONUT MILK STEW" };
  }
  if (r.includes("ilocano")) {
    return { tag: "LUTONG BAHAY", heritage: "Ilocos Heritage", category: "VEGETABLE CLASSIC" };
  }
  if (method.includes("sabaw")) {
    return { tag: "FAMILY FAVORITE", heritage: "Home Comfort", category: "HEIRLOOM BROTH" };
  }
  return {
    tag: "FEATURED",
    heritage: `${(dish?.region || "Luzon").split(" / ")[0]} Heritage`,
    category: (dish?.cookingMethod || "FILIPINO CLASSIC").toUpperCase(),
  };
}

const MOOD_CARDS = [
  {
    id: "mabilis",
    title: "Mabilis Lutuin",
    subtitle: "Under 25 mins",
    preferredRecipeId: "starter-tortang-talong",
    pillTag: "Oras",
    icon: "clock",
    preset: { sortBy: "fastest" },
  },
  {
    id: "budget",
    title: "Budget-Friendly",
    subtitle: "Under ₱150",
    preferredRecipeId: "starter-ginisang-monggo",
    pillTag: "Budget",
    icon: "wallet",
    preset: { sortBy: "budget", budgetTier: "tipid" },
  },
  {
    id: "comfort",
    title: "Lutong Bahay",
    subtitle: "Pure Comfort",
    preferredRecipeId: "starter-chicken-tinola",
    pillTag: "Craving",
    icon: "home",
    preset: { cookingMethod: "Sabaw / Soup" },
  },
  {
    id: "healthy",
    title: "Healthy Choices",
    subtitle: "Light and Nutrient",
    preferredRecipeId: "starter-pinakbet-ilocano",
    pillTag: "Craving",
    icon: "leaf",
    preset: { maxCalories: "350" },
  },
  {
    id: "pamilya",
    title: "Pang Pamilya",
    subtitle: "Feast and Sharing",
    preferredRecipeId: "starter-beef-nilaga",
    pillTag: "Kasalo",
    icon: "users",
    preset: { mealType: "Dinner" },
  },
];

const ARCHIPELAGO_DATA = {
  LUZON: [
    {
      key: "tagalog",
      label: "Tagalog",
      badge: "HOME COOKING",
      eyebrow: "SOUTHERN LUZON · TAGALOG",
      title: "Taste of Tagalog & Southern Luzon",
      description:
        "Rich soy-vinegar braises, comforting tamarind broths, and hearty slow-simmered ulam crafted around everyday family tables.",
      signatureTitle: "Chicken Adobo sa Gata",
      signatureDesc:
        "Savory garlic-braised chicken simmered in cane vinegar, soy sauce, bay leaves, and silky coconut milk.",
      signatureRecipeId: "starter-chicken-adobo-gata",
      alsoDiscover: ["Sinigang na Bangus", "Hearty Beef Nilaga", "Lumpiang Sariwa"],
      filterRegion: "Tagalog / Southern Luzon",
    },
    {
      key: "ilocos",
      label: "Ilocos",
      badge: "NORTHERN HERITAGE",
      eyebrow: "NORTHERN LUZON · ILOCOS",
      title: "Taste of Ilocos & the North",
      description:
        "Sun-ripened garden vegetables, crisp grilled fish, and bold umami seasonings perfected along the rugged northern coast.",
      signatureTitle: "Pinakbet Ilocano sa Kamatis",
      signatureDesc:
        "Ampalaya, kalabasa, sitaw, and okra simmered gently in fresh tomatoes, ginger, and savory aromatics.",
      signatureRecipeId: "starter-pinakbet-ilocano",
      alsoDiscover: ["Pan-Seared Daing na Bangus", "Tortang Talong", "Ginisang Sayote"],
      filterRegion: "Ilocano / Northern Luzon",
    },
    {
      key: "bicol",
      label: "Bicol",
      badge: "GATA & SILI",
      eyebrow: "BICOL PENINSULA · LUZON",
      title: "Taste of Bicolandia",
      description:
        "Velvety coconut cream infused with fragrant ginger, lemongrass, and bright bird's eye chili heat in every spoonful.",
      signatureTitle: "Creamy Bicolano Laing sa Gata",
      signatureDesc:
        "Slow-simmered dried taro leaves steeped in pure coconut milk, aromatics, and gentle chili warmth.",
      signatureRecipeId: "starter-laing-sa-gata",
      alsoDiscover: ["Light Chicken & Sitaw Bicol Express", "Ginataang Gulay", "Siling Labuyo Dishes"],
      filterRegion: "Bicolano",
    },
    {
      key: "central",
      label: "Central Luzon",
      badge: "CULINARY HEARTLAND",
      eyebrow: "CENTRAL LUZON · PAMPANGA & BULACAN",
      title: "Taste of Central Luzon",
      description:
        "Warm rice porridges, Friday monggo classics, and backyard grilled fish loved across Pampanga, Bulacan, and Nueva Ecija.",
      signatureTitle: "Ginisang Monggo with Tinapa",
      signatureDesc:
        "Creamy sautéed mung beans enriched with flaky smoked fish, tender ampalaya, and malunggay leaves.",
      signatureRecipeId: "starter-ginisang-monggo",
      alsoDiscover: ["Ginger Chicken Arroz Caldo", "Stuffed Inihaw na Tilapia", "Lumpiang Sariwa"],
      filterRegion: "Central Luzon",
    },
  ],
  VISAYAS: [
    {
      key: "visayan-classics",
      label: "Cebu & Iloilo",
      badge: "ISLAND FLAVORS",
      eyebrow: "CENTRAL & WESTERN VISAYAS",
      title: "Taste of Visayan Coastal Kitchens",
      description:
        "Bright calamansi-kissed salads, fresh market harvests, and comforting tablea breakfast classics from Cebu, Iloilo, and Negros.",
      signatureTitle: "Ensaladang Talong at Mangga",
      signatureDesc:
        "Smoky charred eggplant tossed with crisp green mango, ripe tomatoes, red onions, and bright calamansi.",
      signatureRecipeId: "starter-ensaladang-talong",
      alsoDiscover: ["Tablea Oatmeal Champorado", "Inihaw na Isda", "Sinigang na Bangus"],
      filterRegion: "Visayan",
    },
  ],
  MINDANAO: [
    {
      key: "mindanao-flavors",
      label: "Davao & Zamboanga",
      badge: "SPICE & COCONUT",
      eyebrow: "SOUTHERN PHILIPPINES · MINDANAO",
      title: "Taste of Mindanao's Spice Trails",
      description:
        "Char-grilled freshwater fish, fragrant ginger-lemongrass broths, and tropical coconut dishes rooted in Mindanao heritage.",
      signatureTitle: "Stuffed Inihaw na Tilapia",
      signatureDesc:
        "Whole tilapia stuffed with ripe tomatoes, ginger, and onions, grilled over glowing coals with fresh ensalada.",
      signatureRecipeId: "starter-inihaw-na-tilapia",
      alsoDiscover: ["Chicken Tinola sa Luya", "Chicken Adobo sa Gata", "Sinigang na Bangus"],
      filterRegion: "All",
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
 * 1:1 Figma-faithful KusinApp Web Home (CAMACHO'S GUEST & LOGGED-IN HOME).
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
  const [activePiliTag, setActivePiliTag] = useState("");

  const recipeById = useMemo(
    () => Object.fromEntries(recipes.map((r) => [r.id, r])),
    [recipes]
  );

  // Pick 5 distinct signature Filipino dishes for the 3D coverflow carousel
  const featuredSlides = useMemo(() => {
    const preferredIds = [
      "starter-chicken-adobo-gata",
      "starter-sinigang-na-bangus",
      "starter-pinakbet-ilocano",
      "starter-chicken-tinola",
      "starter-bicol-express-light",
    ];
    const picked = preferredIds.map((id) => recipeById[id]).filter(Boolean);
    const remaining = recipes.filter((r) => !picked.some((p) => p.id === r.id));
    return [...picked, ...remaining].slice(0, 5);
  }, [recipeById, recipes]);

  const safeSlideCount = Math.max(1, featuredSlides.length);
  const currentIdx = ((activeSlide % safeSlideCount) + safeSlideCount) % safeSlideCount;

  const subRegions = ARCHIPELAGO_DATA[islandGroup] || ARCHIPELAGO_DATA.LUZON;
  const activeRegion =
    subRegions.find((sr) => sr.key === subRegionKey) || subRegions[0];
  const activeRegionRecipe =
    recipeById[activeRegion?.signatureRecipeId] || recipes[0] || null;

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

  return (
    <div className="w-full">
      {/* ================================================================= */}
      {/* 1. CENTERED HERO SECTION (1:1 Figma Warm Cream Canvas)            */}
      {/* ================================================================= */}
      <section className="max-w-[920px] mx-auto px-4 sm:px-6 pt-14 sm:pt-20 pb-12 text-center">
        <h1 className="text-[36px] sm:text-[52px] font-extrabold text-[#111827] tracking-[-0.03em] leading-[1.12]">
          What&apos;s Cooking in Your{" "}
          <span className="text-[#F59E0B] relative inline-block">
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
                opacity="0.45"
              />
            </svg>
          </span>
        </h1>

        <p className="mt-4 text-sm sm:text-[15.5px] text-[#6B7280] max-w-[540px] mx-auto leading-relaxed">
          Explore traditional and modern Filipino dishes, discover new favorites, and find
          something delicious to cook today.
        </p>

        {/* Floating White Pill Search Bar */}
        <form
          onSubmit={handleHeroSearch}
          className="mt-7 max-w-[580px] mx-auto flex items-center gap-2 bg-white rounded-full p-1.5 pl-5 border border-[#ECE7DD] shadow-[0_8px_28px_rgba(17,24,39,0.07)] focus-within:border-[#F59E0B] transition-colors"
        >
          <svg
            width="17"
            height="17"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#9CA3AF"
            strokeWidth="2.1"
            className="shrink-0"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="7" />
            <line x1="20" y1="20" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="text"
            value={heroQuery}
            onChange={(e) => setHeroQuery(e.target.value)}
            placeholder="Search by recipe, category, or ingredient — try Adobo, Sinigang..."
            className="flex-1 min-w-0 h-10 bg-transparent text-[13.5px] text-[#111827] placeholder:text-[#9CA3AF] outline-none"
          />
          <button
            type="submit"
            className="h-10 px-5 rounded-full bg-[#F59E0B] hover:bg-[#D97706] text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
          >
            Search <span aria-hidden="true">→</span>
          </button>
        </form>

        {/* Centered Secondary Amber CTA */}
        <div className="mt-6">
          <button
            type="button"
            onClick={() => onExploreCatalog?.({})}
            className="h-10 px-6 rounded-full bg-[#F59E0B] hover:bg-[#D97706] text-white text-xs font-bold inline-flex items-center gap-2 shadow-[0_6px_18px_rgba(245,158,11,0.3)] transition-all cursor-pointer"
          >
            Browse All Recipes <span aria-hidden="true">→</span>
          </button>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 2. FEATURED FILIPINO RECIPES — 5-CARD 3D COVERFLOW CAROUSEL       */}
      {/* ================================================================= */}
      <section
        id="featured-recipes"
        className="max-w-[1140px] mx-auto px-4 sm:px-6 pt-6 pb-14 text-center"
      >
        <div className="inline-flex items-center gap-1.5 text-[10.5px] font-extrabold tracking-[0.12em] uppercase text-[#DC2626] mb-1.5">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12 2c.5 3.5-2 5.5-2 8.5a4 4 0 0 0 8 0c0-3.5-3-6.5-6-8.5z" />
          </svg>
          Featured Recipes
        </div>
        <h2 className="text-2xl sm:text-[32px] font-extrabold text-[#111827] tracking-tight">
          Featured Filipino Recipes
        </h2>
        <p className="mt-2 text-xs sm:text-[13.5px] text-[#6B7280] max-w-[440px] mx-auto leading-relaxed">
          Signature heirloom and slow-cooked culinary dishes celebrated across the archipelago.
        </p>

        {/* 3D Coverflow Stage */}
        {featuredSlides.length > 0 && (
          <div className="relative mt-9 h-[390px] sm:h-[420px] flex items-center justify-center overflow-hidden">
            {/* Prev Button */}
            <button
              type="button"
              onClick={() => setActiveSlide((i) => i - 1)}
              aria-label="Previous featured recipe"
              className="absolute left-1 sm:left-8 z-40 w-9 h-9 rounded-full bg-white hover:bg-[#FAF8F4] border border-[#E5E7EB] text-[#4B5563] shadow-sm grid place-items-center cursor-pointer transition-colors"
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

                let transformStyle = "translateX(0%) scale(1)";
                let zClass = "z-30";
                let opacityClass = "opacity-100";

                if (offset === -1) {
                  transformStyle = "translateX(-64%) scale(0.86)";
                  zClass = "z-20";
                  opacityClass = "opacity-90";
                } else if (offset === 1) {
                  transformStyle = "translateX(64%) scale(0.86)";
                  zClass = "z-20";
                  opacityClass = "opacity-90";
                } else if (offset === -2) {
                  transformStyle = "translateX(-115%) scale(0.73)";
                  zClass = "z-10";
                  opacityClass = "opacity-55 hidden sm:block";
                } else if (offset === 2) {
                  transformStyle = "translateX(115%) scale(0.73)";
                  zClass = "z-10";
                  opacityClass = "opacity-55 hidden sm:block";
                } else if (abs > 2) {
                  opacityClass = "opacity-0 pointer-events-none";
                }

                return (
                  <div
                    key={dish.id}
                    onClick={() => (isCenter ? onOpenRecipe?.(dish) : setActiveSlide(idx))}
                    style={{ transform: transformStyle }}
                    className={`absolute w-[275px] sm:w-[305px] h-[370px] sm:h-[395px] rounded-[20px] overflow-hidden transition-all duration-500 ease-out cursor-pointer ${zClass} ${opacityClass} ${
                      isCenter
                        ? "shadow-[0_24px_48px_rgba(17,24,39,0.28)] ring-1 ring-black/10"
                        : "shadow-[0_14px_28px_rgba(17,24,39,0.16)]"
                    }`}
                  >
                    <RecipeCover
                      recipe={dish}
                      className="w-full h-full"
                      roundedClass="rounded-none"
                      scrim="strong"
                    >
                      {/* Top pills */}
                      <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center gap-1.5">
                        <span className="px-2.5 py-0.5 rounded-full bg-[#F59E0B] text-[9.5px] font-extrabold uppercase tracking-wider text-white">
                          {meta.tag}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-white/95 text-[10px] font-semibold text-[#1F2937]">
                          {meta.heritage}
                        </span>
                      </div>

                      {/* Bottom dark overlay content */}
                      <div className="absolute bottom-4 left-4 right-4 text-left">
                        <div className="text-[9.5px] font-bold uppercase tracking-wider text-[#FBBF24]">
                          {meta.category} • Difficulty:{" "}
                          {SHORT_DIFFICULTY[dish.difficulty] || "Easy"}
                        </div>
                        <h3 className="mt-1 text-[19px] font-extrabold text-white leading-tight line-clamp-2">
                          {dish.title}
                        </h3>

                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                          <span className="px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-sm text-[10.5px] font-semibold text-white">
                            {mins} mins
                          </span>
                          <span className="px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-sm text-[10.5px] font-semibold text-white">
                            {dish.caloriesPerServing} kcal
                          </span>
                          <span className="px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-sm text-[10.5px] font-semibold text-white">
                            <span className="text-[#F59E0B]">★</span> 4.9
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenRecipe?.(dish);
                          }}
                          className="mt-3.5 w-full h-9 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          View Full Recipe
                          <svg
                            width="12"
                            height="12"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.3"
                          >
                            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                            <polyline points="15 3 21 3 21 9" />
                            <line x1="10" y1="14" x2="21" y2="3" />
                          </svg>
                        </button>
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
              className="absolute right-1 sm:right-8 z-40 w-9 h-9 rounded-full bg-white hover:bg-[#FAF8F4] border border-[#E5E7EB] text-[#4B5563] shadow-sm grid place-items-center cursor-pointer transition-colors"
            >
              ›
            </button>
          </div>
        )}

        {/* Carousel Dot Pagination */}
        <div className="mt-4 flex items-center justify-center gap-1.5">
          {featuredSlides.map((dish, idx) => {
            const active = idx === currentIdx;
            return (
              <button
                key={dish.id}
                type="button"
                aria-label={`Show ${dish.title}`}
                onClick={() => setActiveSlide(idx)}
                className={`h-1.5 rounded-full transition-all cursor-pointer border-0 p-0 ${
                  active ? "w-6 bg-[#F59E0B]" : "w-1.5 bg-[#D6D3CD] hover:bg-[#F59E0B]/60"
                }`}
              />
            );
          })}
        </div>

        {/* 3-Column Mini Trust Strip (1:1 Figma) */}
        <div className="mt-8 max-w-[680px] mx-auto grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#EAE5DC]">
          {[
            ["AUTHENTIC FLAVORS", "Recipes from every region"],
            ["TIME-TESTED", "Generations of goodness"],
            ["MADE FOR SHARING", "Food brings us together"],
          ].map(([heading, sub], i) => (
            <div key={heading} className="py-3 sm:py-1 px-4 flex flex-col items-center">
              <div className="w-7 h-7 rounded-full bg-[#FEF3E2] text-[#F59E0B] grid place-items-center mb-2">
                {i === 0 ? (
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <circle cx="12" cy="12" r="9" />
                    <path d="M12 8v4l2.5 2.5" />
                  </svg>
                ) : i === 1 ? (
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <path d="M12 2l2.4 7.4h7.6l-6.2 4.5 2.4 7.4L12 16.8 5.8 21.3l2.4-7.4L2 9.4h7.6z" />
                  </svg>
                ) : (
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78z" />
                  </svg>
                )}
              </div>
              <div className="text-[10px] font-extrabold tracking-wider uppercase text-[#1F2937]">
                {heading}
              </div>
              <div className="text-[11px] text-[#9CA3AF] mt-0.5">{sub}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ================================================================= */}
      {/* 3. ANONG ULAM TODAY? (Full-Bleed Soft White Band + 5 Mood Cards)  */}
      {/* ================================================================= */}
      <section
        id="anong-ulam"
        className="w-full bg-[#FFFEFB] border-y border-[#F0ECE4] py-16 px-4 sm:px-6 relative overflow-hidden"
      >
        {/* Subtle decorative corner line-art citrus watermark matching Figma */}
        <svg
          width="110"
          height="110"
          viewBox="0 0 100 100"
          fill="none"
          stroke="#E5DEC9"
          strokeWidth="1.4"
          className="hidden lg:block absolute top-8 left-4 opacity-50 pointer-events-none"
          aria-hidden="true"
        >
          <circle cx="50" cy="50" r="42" />
          <circle cx="50" cy="50" r="35" />
          <line x1="50" y1="15" x2="50" y2="85" />
          <line x1="15" y1="50" x2="85" y2="50" />
          <line x1="25" y1="25" x2="75" y2="75" />
          <line x1="75" y1="25" x2="25" y2="75" />
        </svg>

        <div className="max-w-[1060px] mx-auto text-center relative">
          <div className="text-[10.5px] font-extrabold tracking-[0.12em] uppercase text-[#DC2626] mb-1.5">
            Inspirasyon sa Araw-Araw
          </div>
          <h2 className="text-2xl sm:text-[34px] font-extrabold text-[#111827] tracking-tight">
            Anong Ulam Today?
          </h2>
          <p className="mt-2 text-xs sm:text-[13.5px] text-[#6B7280]">
            Not sure what to cook? Find something that fits your time, budget, or craving.
          </p>

          {/* PILI AYON SA: inline pill strip */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <span className="text-[10px] font-bold tracking-wider uppercase text-[#9CA3AF] mr-1">
              Pili ayon sa:
            </span>
            {["Oras", "Budget", "Craving", "Kasalo"].map((tag) => {
              const active = activePiliTag === tag;
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setActivePiliTag((prev) => (prev === tag ? "" : tag))}
                  className={`px-3 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                    active
                      ? "bg-[#FEF3C7] border-[#F59E0B] text-[#B45309]"
                      : "bg-[#FAF8F4] border-[#ECE7DD] text-[#4B5563] hover:border-[#F59E0B]"
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>

          {/* 5 Tall Portrait Photo Cards */}
          <div className="mt-8 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {MOOD_CARDS.map((card) => {
              const matchedRecipe = recipeById[card.preferredRecipeId] || recipes[0];
              const dimmed = activePiliTag && card.pillTag !== activePiliTag;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => onExploreCatalog?.(card.preset)}
                  className={`group relative h-[255px] sm:h-[275px] rounded-[18px] overflow-hidden text-left transition-all duration-300 cursor-pointer border-0 p-0 shadow-[0_6px_20px_rgba(17,24,39,0.08)] hover:-translate-y-1 ${
                    dimmed ? "opacity-45" : "opacity-100"
                  }`}
                >
                  <RecipeCover
                    recipe={matchedRecipe}
                    className="w-full h-full"
                    roundedClass="rounded-none"
                    scrim="mood"
                    imgClassName="group-hover:scale-105"
                  >
                    <div className="absolute bottom-4 left-4 right-4">
                      <span className="w-8 h-8 rounded-full bg-[#F59E0B] text-white grid place-items-center mb-2.5 shadow-sm">
                        <MoodIcon type={card.icon} />
                      </span>
                      <div className="text-[14.5px] font-extrabold text-white leading-tight">
                        {card.title}
                      </div>
                      <div className="text-[11px] text-white/80 mt-0.5">{card.subtitle}</div>
                    </div>
                  </RecipeCover>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 4. FLAVORS ACROSS THE PHILIPPINES (Regional Archipelago Explorer) */}
      {/* ================================================================= */}
      <section
        id="regional-explorer"
        className="max-w-[1040px] mx-auto px-4 sm:px-6 py-16 text-center"
      >
        <div className="text-[10.5px] font-extrabold tracking-[0.12em] uppercase text-[#DC2626] mb-1.5">
          Explore the Archipelago
        </div>
        <h2 className="text-2xl sm:text-[34px] font-extrabold text-[#111827] tracking-tight">
          Flavors Across the Philippines
        </h2>
        <p className="mt-2 text-xs sm:text-[13.5px] text-[#6B7280] max-w-[480px] mx-auto">
          Discover iconic dishes and regional food traditions, one destination at a time.
        </p>

        {/* LUZON | VISAYAS | MINDANAO underline tabs */}
        <div className="mt-6 flex items-center justify-center gap-7 border-b border-[#EAE5DC] max-w-[340px] mx-auto">
          {["LUZON", "VISAYAS", "MINDANAO"].map((group) => {
            const active = islandGroup === group;
            return (
              <button
                key={group}
                type="button"
                onClick={() => handleIslandChange(group)}
                className={`pb-2.5 text-[11px] font-extrabold tracking-[0.1em] uppercase transition-colors cursor-pointer bg-transparent border-0 border-b-2 -mb-[1px] ${
                  active
                    ? "border-[#111827] text-[#111827]"
                    : "border-transparent text-[#9CA3AF] hover:text-[#4B5563]"
                }`}
              >
                {group}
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
                onClick={() => setSubRegionKey(sr.key)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                  active
                    ? "bg-[#FFFBF2] border-[#F59E0B] text-[#B45309]"
                    : "bg-white border-[#ECE7DD] text-[#6B7280] hover:border-[#D1D5DB]"
                }`}
              >
                {active && <span className="w-1.5 h-1.5 rounded-full bg-[#F59E0B]" />}
                {sr.label}
              </button>
            );
          })}
        </div>

        {/* Large Single White Feature Card (1:1 Figma) */}
        {activeRegion && (
          <div className="mt-7 max-w-[920px] mx-auto bg-white border border-[#EFECE6] rounded-[24px] p-5 sm:p-7 shadow-[0_8px_32px_rgba(17,24,39,0.05)] text-left grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 items-center">
            <RecipeCover
              recipe={activeRegionRecipe}
              className="h-[250px] sm:h-[310px]"
              roundedClass="rounded-[18px]"
              scrim="subtle"
            >
              <span className="absolute top-3.5 left-3.5 px-3 py-1 rounded-full bg-white/95 text-[10px] font-bold tracking-wider uppercase text-[#1F2937] inline-flex items-center gap-1.5 shadow-sm">
                <span className="w-1.5 h-1.5 rounded-full bg-[#F59E0B]" />
                {activeRegion.badge}
              </span>
            </RecipeCover>

            <div>
              <div className="text-[10.5px] font-extrabold tracking-[0.1em] uppercase text-[#D97706]">
                {activeRegion.eyebrow}
              </div>
              <h3 className="mt-1.5 text-2xl sm:text-[28px] font-extrabold text-[#111827] tracking-tight leading-tight">
                {activeRegion.title}
              </h3>
              <p className="mt-2.5 text-[13px] text-[#6B7280] leading-relaxed">
                {activeRegion.description}
              </p>

              {/* Cream SIGNATURE DISH box */}
              <button
                type="button"
                onClick={() => activeRegionRecipe && onOpenRecipe?.(activeRegionRecipe)}
                className="mt-4 w-full text-left rounded-xl bg-[#FDF8EE] hover:bg-[#FCEFD7] border border-[#F3E5C8] p-3.5 flex items-start gap-3 transition-colors cursor-pointer"
              >
                <span className="w-8 h-8 rounded-lg bg-[#FEF3C7] text-[#D97706] grid place-items-center shrink-0 mt-0.5">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <path d="M3 11h18M5 11v2a7 7 0 0 0 14 0v-2M9 21h6" />
                  </svg>
                </span>
                <div>
                  <div className="text-[9.5px] font-extrabold tracking-wider uppercase text-[#D97706]">
                    Signature Dish
                  </div>
                  <div className="text-xs font-extrabold text-[#111827] mt-0.5">
                    {activeRegion.signatureTitle}
                  </div>
                  <p className="text-[11.5px] text-[#6B7280] mt-0.5 leading-snug">
                    {activeRegion.signatureDesc}
                  </p>
                </div>
              </button>

              <div className="mt-4">
                <div className="text-[9.5px] font-bold tracking-wider uppercase text-[#9CA3AF]">
                  Also Discover
                </div>
                <div className="mt-1 text-xs font-medium text-[#4B5563]">
                  {activeRegion.alsoDiscover.join(" · ")}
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
                className="mt-5 inline-flex items-center gap-1.5 text-xs font-extrabold text-[#D97706] hover:text-[#B45309] bg-transparent border-0 p-0 cursor-pointer"
              >
                Explore {activeRegion.label} Recipes <span aria-hidden="true">→</span>
              </button>
            </div>
          </div>
        )}

        {/* Bottom prompt row */}
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <span className="text-xs text-[#6B7280]">Ready to explore beyond the regions?</span>
          <button
            type="button"
            onClick={() => onExploreCatalog?.({})}
            className="h-9 px-5 rounded-full bg-[#F59E0B] hover:bg-[#D97706] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
          >
            Browse All Recipes <span aria-hidden="true">→</span>
          </button>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 5. MOBILE APP PROMO BANNER (1:1 Figma Dual Phone Mockups)         */}
      {/* ================================================================= */}
      <section className="max-w-[1120px] mx-auto px-4 sm:px-6 pb-16">
        <div className="rounded-[28px] bg-gradient-to-br from-[#FFFDF9] via-[#FFF9EE] to-[#FDF2DC] border border-[#EFE7D7] p-7 sm:p-11 grid grid-cols-1 lg:grid-cols-2 gap-10 items-center overflow-hidden relative">
          {/* Left Copy */}
          <div>
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FEF3DC] text-[10px] font-extrabold tracking-[0.1em] uppercase text-[#B45309]">
              <span className="w-3 h-[1.5px] bg-[#F59E0B]" />
              Take it to the kitchen
            </span>

            <h2 className="mt-4 text-3xl sm:text-[38px] font-extrabold text-[#111827] tracking-tight leading-[1.12]">
              Your Filipino Kitchen,
              <br />
              Right in Your Pocket.
            </h2>

            <p className="mt-3.5 text-sm text-[#6B7280] leading-relaxed max-w-[420px]">
              Save your favorite recipes, discover what to cook, and follow every recipe from prep
              to plate—all from your phone.
            </p>

            {/* 3 Warm Cream Feature Pills */}
            <div className="mt-5 flex flex-wrap gap-2">
              {["Save Favorites", "Plan Your Ulam", "Cook Step-by-Step"].map((feat) => (
                <span
                  key={feat}
                  className="px-3 py-1.5 rounded-full bg-[#FFF7E6] border border-[#F3E2BE] text-[11px] font-semibold text-[#78350F]"
                >
                  {feat}
                </span>
              ))}
            </div>

            {/* Dark Store Badges */}
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={onOpenMobileModal}
                className="h-11 px-5 rounded-xl bg-[#111827] hover:bg-[#1F2937] text-white inline-flex items-center gap-2.5 transition-colors cursor-pointer"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.33c.64-.78 1.08-1.86.96-2.94-.93.04-2.06.62-2.72 1.4-.58.68-1.1 1.79-.96 2.84 1.04.08 2.09-.52 2.72-1.3z" />
                </svg>
                <span className="text-left leading-tight">
                  <span className="block text-[8.5px] uppercase tracking-wider text-white/70">
                    Download on the
                  </span>
                  <span className="block text-xs font-bold">App Store</span>
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenMobileModal}
                className="h-11 px-5 rounded-xl bg-[#111827] hover:bg-[#1F2937] text-white inline-flex items-center gap-2.5 transition-colors cursor-pointer"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <polygon points="5 3 19 12 5 21 5 3" />
                </svg>
                <span className="text-left leading-tight">
                  <span className="block text-[8.5px] uppercase tracking-wider text-white/70">
                    Get it on
                  </span>
                  <span className="block text-xs font-bold">Google Play</span>
                </span>
              </button>
            </div>
          </div>

          {/* Right: 2 Overlapping Clean Mobile Phone Mockups (1:1 Figma Visual) */}
          <div className="relative h-[300px] sm:h-[330px] flex items-center justify-center">
            <div className="absolute w-64 h-64 rounded-full bg-[#F59E0B]/20 blur-3xl pointer-events-none" />
            <div className="hidden sm:block absolute left-10 w-10 h-44 rounded-2xl bg-[#F59E0B]" />

            {/* Back Phone (Goals & Preferences) */}
            <div className="relative translate-x-10 -translate-y-3 w-[170px] sm:w-[185px] h-[285px] rounded-[28px] bg-white border-[5px] border-[#111827] shadow-xl p-3.5 text-left flex flex-col justify-between">
              <div>
                <div className="w-12 h-1 bg-[#111827] rounded-full mx-auto mb-3" />
                <div className="text-[10px] font-extrabold text-[#111827]">
                  Your goals &amp; preferences
                </div>
                <div className="mt-2 flex flex-wrap gap-1">
                  <span className="px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[8.5px] font-bold text-[#B45309]">
                    Low Sodium
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-[#F3F4F6] text-[8.5px] font-semibold text-[#4B5563]">
                    Peanut-free
                  </span>
                </div>
                <div className="mt-3 space-y-2">
                  <div className="p-2 rounded-lg bg-[#FAF8F4] border border-[#EFECE6]">
                    <div className="text-[8px] text-[#9CA3AF]">Weekly Food Budget</div>
                    <div className="text-xs font-extrabold text-[#111827]">₱2,500</div>
                  </div>
                  <div className="p-2 rounded-lg bg-[#FAF8F4] border border-[#EFECE6]">
                    <div className="text-[8px] text-[#9CA3AF]">Daily Calorie Goal</div>
                    <div className="text-xs font-extrabold text-[#111827]">2,000 kcal</div>
                  </div>
                </div>
              </div>
              <div className="h-7 rounded-full bg-[#F59E0B] text-white text-[9.5px] font-bold grid place-items-center">
                Complete Profile →
              </div>
            </div>

            {/* Front Phone (KusinApp Mobile Home / Welcome) */}
            <div className="absolute -translate-x-12 translate-y-3 w-[175px] sm:w-[190px] h-[295px] rounded-[28px] bg-white border-[5px] border-[#111827] shadow-2xl p-4 text-center flex flex-col justify-between">
              <div>
                <div className="w-12 h-1 bg-[#111827] rounded-full mx-auto mb-3" />
                <img
                  src="/assets/kusinapp-logo-horizontal.png"
                  alt="KusinApp"
                  className="h-7 w-auto mx-auto object-contain mb-2"
                />
                <div className="text-xs font-extrabold text-[#111827]">Welcome back!</div>
                <div className="text-[9px] text-[#9CA3AF] mt-0.5">
                  Plan delicious homestyle Filipino meals every day
                </div>
                <div className="mt-3 space-y-2 text-left">
                  <div className="h-7 rounded-lg bg-[#FAF8F4] border border-[#E5E7EB] px-2.5 flex items-center text-[9px] text-[#9CA3AF]">
                    juan@kusinapp.ph
                  </div>
                  <div className="h-7 rounded-lg bg-[#FAF8F4] border border-[#E5E7EB] px-2.5 flex items-center text-[9px] text-[#9CA3AF]">
                    ••••••••••
                  </div>
                </div>
                <div className="mt-3 h-7 rounded-full bg-[#F59E0B] text-white text-[10px] font-bold grid place-items-center">
                  Log In
                </div>
                <div className="mt-2.5 flex items-center gap-1.5">
                  <span className="flex-1 h-px bg-[#E5E7EB]" />
                  <span className="text-[7px] font-bold uppercase tracking-wider text-[#9CA3AF]">
                    OR CONTINUE WITH
                  </span>
                  <span className="flex-1 h-px bg-[#E5E7EB]" />
                </div>
                <div className="mt-2 h-7 rounded-full bg-white border border-[#E5E7EB] text-[9px] font-semibold text-[#374151] grid place-items-center">
                  Continue with Google
                </div>
              </div>
              <div className="text-[8px] text-[#9CA3AF]">
                Don&apos;t have an account? <span className="text-[#F59E0B] font-bold">Sign up</span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
