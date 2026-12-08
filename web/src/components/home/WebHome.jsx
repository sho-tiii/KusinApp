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
  { label: "Mindanao", preset: { region: "Mindanao" } },
];

const MOOD_CARDS = [
  {
    id: "mabilis",
    title: "Mabilis Lutuin",
    subtitle: "30 mins or less",
    preferredRecipeId: "starter-tortang-talong",
    preset: { maxTime: "30", sortBy: "fastest" },
  },
  {
    id: "budget",
    title: "Budget-Friendly",
    subtitle: "Tipid · Under ₱65/pax",
    preferredRecipeId: "starter-ginisang-monggo",
    preset: { sortBy: "budget", budgetTier: "tipid" },
  },
  {
    id: "comfort",
    title: "Lutong Bahay",
    subtitle: "Warm Sabaw & Comfort",
    preferredRecipeId: "starter-chicken-tinola",
    preset: { cookingMethod: "Sabaw / Soup" },
  },
  {
    id: "healthy",
    title: "Healthy Choices",
    subtitle: "Light & Nutritious",
    preferredRecipeId: "starter-pinakbet-ilocano",
    preset: { maxCalories: "350" },
  },
];

const ARCHIPELAGO_DATA = {
  LUZON: [
    {
      key: "tagalog",
      label: "Tagalog",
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
      location: "Central Luzon · Bulacan & Pangasinan",
      title: "Taste of Central Luzon",
      description:
        "Bright tamarind broths, vinegar-marinated bangus, and backyard grilled fish loved across Bulacan and Pangasinan.",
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
      label: "Visayas",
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
      label: "Mindanao",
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

/**
 * Distilled KusinApp Web Home:
 * - Focused Hero search + 3 quick cravings + 1 browse link (≤4 options)
 * - Unobstructed Featured showcase (zero clipped overlap, zero photo text pills)
 * - 4 balanced Mood cards (2x2 on mobile, 4-col on desktop)
 * - Simplified Regional Explorer (no redundant CTA strips or card-in-card nesting)
 * - Honest Stageshow Mobile Companion Beta section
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

  // Pick 6 distinct signature Filipino dishes spanning Luzon, Visayas, and Mindanao
  const featuredSlides = useMemo(() => {
    const preferredIds = [
      "starter-chicken-adobo-gata",
      "starter-sinigang-na-bangus",
      "starter-kinilaw-mindanao",
      "starter-chicken-pastil",
      "starter-laing-sa-gata",
      "starter-arroz-caldo",
    ];
    const picked = preferredIds.map((id) => recipeById[id]).filter(Boolean);
    const remaining = recipes.filter((r) => !picked.some((p) => p.id === r.id));
    return [...picked, ...remaining].slice(0, 6);
  }, [recipeById, recipes]);

  const safeSlideCount = Math.max(1, featuredSlides.length);
  const currentIdx = ((activeSlide % safeSlideCount) + safeSlideCount) % safeSlideCount;
  const desktopSlides = useMemo(
    () =>
      [0, 1, 2]
        .map((offset) => featuredSlides[(currentIdx + offset) % safeSlideCount])
        .filter(Boolean),
    [featuredSlides, currentIdx, safeSlideCount]
  );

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
      <section className="max-w-[880px] mx-auto px-4 sm:px-6 pt-12 sm:pt-16 pb-10 text-center">
        <h1 className="text-[34px] sm:text-[52px] font-display font-bold text-[#1C1917] tracking-[-0.03em] leading-[1.1]">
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

        <p className="mt-4 text-sm sm:text-base text-[#57534E] max-w-[520px] mx-auto leading-relaxed">
          Explore everyday Filipino dishes filtered by market budget and household health needs.
        </p>

        {/* Primary Floating Pill Search Bar (True 44px touch controls) */}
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

        {/* <= 4 Quiet Quick Cravings + Browse Link */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          {QUICK_CRAVINGS.map((chip) => (
            <button
              key={chip.label}
              type="button"
              onClick={() => onExploreCatalog?.(chip.preset)}
              className="min-h-[40px] px-4 py-2 rounded-full bg-white hover:bg-[#FDF8EE] border border-[#EAE4D8] hover:border-[#F59E0B] text-xs font-semibold text-[#57534E] hover:text-[#1C1917] transition-colors cursor-pointer"
            >
              {chip.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => onExploreCatalog?.({})}
            className="min-h-[40px] px-3.5 py-2 rounded-full bg-transparent text-xs font-bold text-[#B45309] hover:underline border-0 cursor-pointer inline-flex items-center gap-1"
          >
            <span>Browse all {recipes.length || 18} recipes</span>
            <span aria-hidden="true">→</span>
          </button>
        </div>
      </section>

      {/* 2. FEATURED FILIPINO RECIPES — CALM NON-OVERLAPPING SHOWCASE */}
      <section
        id="featured-recipes"
        className="max-w-[1100px] mx-auto px-4 sm:px-6 pt-2 pb-14"
      >
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="text-2xl sm:text-[30px] font-display font-bold text-[#1C1917] tracking-tight">
              Featured Filipino Recipes
            </h2>
            <p className="mt-1 text-sm text-[#57534E]">
              Heirloom and weeknight classics across Luzon, Visayas, and Mindanao.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveSlide((i) => i - 1)}
              aria-label="Previous featured recipe"
              className="w-11 h-11 rounded-full bg-white hover:bg-[#FAF7F2] border border-[#D6CEC0] text-[#1C1917] shadow-sm grid place-items-center cursor-pointer transition-colors press-scale text-lg font-bold"
            >
              ‹
            </button>
            <button
              type="button"
              onClick={() => setActiveSlide((i) => i + 1)}
              aria-label="Next featured recipe"
              className="w-11 h-11 rounded-full bg-white hover:bg-[#FAF7F2] border border-[#D6CEC0] text-[#1C1917] shadow-sm grid place-items-center cursor-pointer transition-colors press-scale text-lg font-bold"
            >
              ›
            </button>
          </div>
        </div>

        {/* Desktop (md+): Calm 3-card row with zero clipped side-card shards */}
        {featuredSlides.length > 0 && (
          <div
            tabIndex={0}
            role="region"
            aria-roledescription="carousel"
            aria-label="Featured Filipino recipes"
            onKeyDown={handleCarouselKeyDown}
            onPointerDown={handleCarouselPointerDown}
            onPointerUp={handleCarouselPointerUp}
            className="focus-visible:outline-2 rounded-2xl"
          >
            {/* Desktop 3-Up Grid */}
            <div className="hidden md:grid grid-cols-3 gap-5">
              {desktopSlides.map((dish, idx) => {
                const mins = (Number(dish.prepTimeMins) || 0) + (Number(dish.cookTimeMins) || 0);
                const perServing = Math.max(
                  15,
                  Math.round(
                    (Number(dish.estimatedCostPhp) || 0) / Math.max(1, Number(dish.servings) || 2)
                  )
                );
                return (
                  <article
                    key={dish.id}
                    className="group relative bg-white border border-[#EAE4D8] hover:border-[#F59E0B]/80 rounded-[20px] overflow-hidden shadow-sm hover-card flex flex-col"
                  >
                    <RecipeCover
                      recipe={dish}
                      className="h-[220px]"
                      roundedClass="rounded-none"
                      scrim="subtle"
                      priority={idx === 0}
                      imgClassName="group-hover:scale-105"
                    />
                    <div className="p-4 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="text-xs font-medium text-[#57534E]">
                          {dish.region?.split(" / ")[0] || "Filipino"} ·{" "}
                          {SHORT_DIFFICULTY[dish.difficulty] || "Easy"}
                        </div>
                        <h3 className="mt-1 text-base font-display font-bold text-[#1C1917] leading-snug line-clamp-1">
                          <button
                            type="button"
                            onClick={() => onOpenRecipe?.(dish)}
                            className="text-left bg-transparent border-0 p-0 text-inherit font-inherit cursor-pointer group-hover:text-[#B45309] transition-colors after:content-[''] after:absolute after:inset-0"
                          >
                            {dish.title}
                          </button>
                        </h3>
                      </div>
                      <div className="mt-3 text-xs text-[#57534E] tabular-nums flex items-center gap-1.5">
                        <span>{mins} mins</span>
                        <span aria-hidden="true">·</span>
                        <span>{dish.caloriesPerServing} kcal</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-bold text-[#B45309]">₱{perServing}/pax</span>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Mobile (<md): Single crisp full-width featured card (zero clipped side titles) */}
            {featuredSlides[currentIdx] && (() => {
              const dish = featuredSlides[currentIdx];
              const mins = (Number(dish.prepTimeMins) || 0) + (Number(dish.cookTimeMins) || 0);
              const perServing = Math.max(
                15,
                Math.round(
                  (Number(dish.estimatedCostPhp) || 0) / Math.max(1, Number(dish.servings) || 2)
                )
              );
              return (
                <article className="md:hidden group relative bg-white border border-[#EAE4D8] rounded-[20px] overflow-hidden shadow-sm">
                  <RecipeCover
                    recipe={dish}
                    className="h-[220px]"
                    roundedClass="rounded-none"
                    scrim="subtle"
                    priority
                  />
                  <div className="p-4">
                    <div className="text-xs font-medium text-[#57534E]">
                      {dish.region?.split(" / ")[0] || "Filipino"} ·{" "}
                      {SHORT_DIFFICULTY[dish.difficulty] || "Easy"}
                    </div>
                    <h3 className="mt-1 text-lg font-display font-bold text-[#1C1917] leading-snug">
                      <button
                        type="button"
                        onClick={() => onOpenRecipe?.(dish)}
                        className="text-left bg-transparent border-0 p-0 text-inherit font-inherit cursor-pointer after:content-[''] after:absolute after:inset-0"
                      >
                        {dish.title}
                      </button>
                    </h3>
                    <div className="mt-2.5 text-xs text-[#57534E] tabular-nums flex items-center gap-1.5">
                      <span>{mins} mins</span>
                      <span aria-hidden="true">·</span>
                      <span>{dish.caloriesPerServing} kcal</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-bold text-[#B45309]">₱{perServing}/pax</span>
                    </div>
                  </div>
                </article>
              );
            })()}
          </div>
        )}

        {/* Accessible Slide Indicator */}
        <div
          className="mt-4 flex items-center justify-center gap-1.5"
          role="tablist"
          aria-label="Choose featured recipe"
        >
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
                className="h-9 min-w-[28px] px-1.5 inline-flex items-center justify-center bg-transparent border-0 cursor-pointer"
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
      </section>

      {/* 3. ANONG ULAM TODAY? (4 Balanced Mood Cards -> crisp 2x2 on Mobile, 4-col on Desktop) */}
      <section
        id="anong-ulam"
        className="w-full bg-white border-y border-[#EAE4D8] py-14 px-4 sm:px-6"
      >
        <div className="max-w-[1060px] mx-auto text-center">
          <h2 className="text-2xl sm:text-[32px] font-display font-bold text-[#1C1917] tracking-tight">
            Anong Ulam Today?
          </h2>
          <p className="mt-2 text-sm text-[#57534E]">
            Pick a card that matches your time, budget, or craving.
          </p>

          <div className="mt-7 grid grid-cols-2 lg:grid-cols-4 gap-4">
            {MOOD_CARDS.map((card) => {
              const matchedRecipe = resolveRecipe(card.preferredRecipeId);
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => onExploreCatalog?.(card.preset)}
                  className="group relative h-[210px] sm:h-[250px] rounded-[20px] overflow-hidden text-left hover-card cursor-pointer border-0 p-0 shadow-sm"
                >
                  <RecipeCover
                    recipe={matchedRecipe}
                    className="w-full h-full"
                    roundedClass="rounded-none"
                    scrim="mood"
                    imgClassName="group-hover:scale-105"
                  >
                    <div className="absolute inset-0 z-10 flex flex-col justify-end p-4">
                      <div className="text-[15px] sm:text-base font-display font-bold text-white leading-tight">
                        {card.title}
                      </div>
                      <div className="text-xs text-white/95 mt-0.5">{card.subtitle}</div>
                    </div>
                  </RecipeCover>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. FLAVORS ACROSS THE PHILIPPINES (Simplified Regional Explorer) */}
      <section
        id="regional-explorer"
        className="max-w-[1000px] mx-auto px-4 sm:px-6 py-14 text-center"
      >
        <h2 className="text-2xl sm:text-[32px] font-display font-bold text-[#1C1917] tracking-tight">
          Flavors Across the Philippines
        </h2>
        <p className="mt-2 text-sm text-[#57534E] max-w-[460px] mx-auto">
          Regional culinary traditions from Luzon, Visayas, and Mindanao.
        </p>

        {/* LUZON | VISAYAS | MINDANAO underline tabs */}
        <div
          role="tablist"
          aria-label="Philippine island groups"
          className="mt-6 flex items-center justify-center gap-6 border-b border-[#EAE4D8] max-w-[360px] mx-auto"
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
                className={`min-h-[44px] px-2 text-xs font-bold tracking-wide transition-colors cursor-pointer bg-transparent border-0 border-b-2 -mb-[1px] ${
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

        {/* Sub-region selector only when an island has multiple regions (Luzon) */}
        {subRegions.length > 1 && (
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {subRegions.map((sr) => {
              const active = sr.key === activeRegion?.key;
              return (
                <button
                  key={sr.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSubRegionKey(sr.key)}
                  className={`min-h-[40px] px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                    active
                      ? "bg-[#FDF8EE] border-[#F59E0B] text-[#92400E] font-bold"
                      : "bg-white border-[#EAE4D8] text-[#57534E] hover:border-[#D6CEC0]"
                  }`}
                >
                  {sr.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Feature Card (clean unobstructed photo + flattened content) */}
        {activeRegion && (
          <div
            key={activeRegion.key}
            className="mt-6 max-w-[920px] mx-auto bg-white border border-[#EAE4D8] rounded-[20px] p-5 sm:p-7 shadow-sm text-left grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 items-center motion-panel"
          >
            <RecipeCover
              recipe={activeRegionRecipe}
              className="h-[240px] sm:h-[300px]"
              roundedClass="rounded-[16px]"
              scrim="subtle"
            />

            <div>
              <div className="text-xs font-semibold text-[#B45309]">
                {activeRegion.location}
              </div>
              <h3 className="mt-1 text-2xl sm:text-[26px] font-display font-bold text-[#1C1917] tracking-tight leading-tight">
                {activeRegion.title}
              </h3>
              <p className="mt-2.5 text-sm text-[#57534E] leading-relaxed">
                {activeRegion.description}
              </p>

              {/* Signature Dish Inline Link Row (flat hairline divider, zero nested cards) */}
              <div className="mt-4 pt-4 border-t border-[#EAE4D8]">
                <button
                  type="button"
                  onClick={() => activeRegionRecipe && onOpenRecipe?.(activeRegionRecipe)}
                  className="w-full text-left bg-transparent border-0 p-0 cursor-pointer group"
                >
                  <div className="text-xs font-bold text-[#B45309]">Signature dish</div>
                  <div className="text-sm font-display font-bold text-[#1C1917] group-hover:text-[#B45309] transition-colors mt-0.5">
                    {activeRegion.signatureTitle} →
                  </div>
                  <p className="text-xs text-[#57534E] mt-1 leading-snug m-0">
                    {activeRegion.signatureDesc}
                  </p>
                </button>
              </div>

              {/* Quick Dish Links */}
              <div className="mt-4">
                <div className="text-xs font-semibold text-[#57534E] mb-1.5">Also discover</div>
                <div className="flex flex-wrap items-center gap-1.5">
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
                        className="min-h-[38px] px-3 py-1.5 rounded-full bg-[#FAF7F2] hover:bg-[#FDF8EE] border border-[#EAE4D8] hover:border-[#F59E0B] text-xs font-semibold text-[#1C1917] transition-colors cursor-pointer"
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
                className="mt-4 min-h-[44px] inline-flex items-center gap-1.5 text-xs font-bold text-[#B45309] hover:underline bg-transparent border-0 p-0 cursor-pointer"
              >
                <span>Explore {activeRegion.label} Recipes</span>
                <span aria-hidden="true">→</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* 5. MOBILE COMPANION PROMO BANNER (Stageshow Interactive Dual-Phone Preview + Honest Beta CTA) */}
      <section className="max-w-[1060px] mx-auto px-4 sm:px-6 pb-14">
        <div className="rounded-[24px] bg-gradient-to-br from-white via-[#FDF8EE] to-[#F7ECDA] border border-[#EAE4D8] p-7 sm:p-11 grid grid-cols-1 lg:grid-cols-2 gap-10 items-center overflow-hidden relative">
          {/* Left Copy */}
          <div>
            <h2 className="text-2xl sm:text-[36px] font-display font-bold text-[#1C1917] tracking-tight leading-[1.12]">
              Your Filipino Kitchen,
              <br />
              Right in Your Pocket.
            </h2>

            <p className="mt-3.5 text-sm text-[#57534E] leading-relaxed max-w-[430px]">
              Check off ingredients hands-free while cooking, keep daily calories and market budgets on track, and sync saved recipes between web and phone.
            </p>

            <p className="mt-3 text-xs font-semibold text-[#1C1917]">
              Daily Meal Plan · PHP Budget Tracker · Synced Collections
            </p>

            <div className="mt-6">
              <button
                type="button"
                onClick={onOpenMobileModal}
                className="h-11 px-6 rounded-full bg-[#1C1917] hover:bg-[#292524] text-white text-xs font-bold inline-flex items-center gap-2 press-scale cursor-pointer"
              >
                <span>Preview Mobile Companion (Beta)</span>
                <span aria-hidden="true">→</span>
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
