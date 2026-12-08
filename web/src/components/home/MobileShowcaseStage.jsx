import { useMemo, useState } from "react";
import RecipeCover from "../recipes/RecipeCover";

const SHOWCASE_SLOTS = [
  {
    id: "starter-chicken-tinola",
    label: "Tinola",
    mealSlot: "Lunch · Planned",
    kcal: 320,
    costPerPax: 53,
    servings: 4,
    checkedItems: [
      { name: "Chicken thighs", qty: "600 g", done: true },
      { name: "Green papaya", qty: "250 g", done: true },
      { name: "Malunggay leaves", qty: "1.5 cups", done: false },
      { name: "Fresh ginger", qty: "30 g", done: false },
    ],
  },
  {
    id: "starter-kinilaw-mindanao",
    label: "Kinilaw",
    mealSlot: "Mindanao Pick",
    kcal: 240,
    costPerPax: 59,
    servings: 4,
    checkedItems: [
      { name: "Fresh tanigue", qty: "500 g", done: true },
      { name: "Sukang tuba", qty: "0.5 cup", done: true },
      { name: "Calamansi juice", qty: "4 tbsp", done: false },
      { name: "Siling labuyo", qty: "2 pcs", done: false },
    ],
  },
  {
    id: "starter-chicken-pastil",
    label: "Pastil",
    mealSlot: "Tipid · ₱35/pax",
    kcal: 360,
    costPerPax: 35,
    servings: 4,
    checkedItems: [
      { name: "Shredded chicken", qty: "400 g", done: true },
      { name: "Steamed rice", qty: "4 cups", done: true },
      { name: "Garlic & onion", qty: "5 cloves", done: false },
      { name: "Banana leaves", qty: "4 sheets", done: false },
    ],
  },
];

/**
 * Stageshow-crafted interactive dual-phone product preview showing real KusinApp Mobile UI:
 * - Front phone: Mobile Home Dashboard (calories, budget, live dish preview & How To Cook CTA)
 * - Back phone: Mobile Recipe Detail (scaled 4-pax checklist & Add to Meal Plan CTA)
 * Zero login forms, zero clipped text, and clean reduced-motion behavior.
 */
export default function MobileShowcaseStage({ recipes = [] }) {
  const [activeIndex, setActiveIndex] = useState(0);

  const slots = useMemo(() => {
    const byId = Object.fromEntries(recipes.map((r) => [r.id, r]));
    return SHOWCASE_SLOTS.map((slot, idx) => ({
      ...slot,
      recipe: byId[slot.id] || recipes[idx] || null,
    }));
  }, [recipes]);

  const current = slots[activeIndex] || slots[0];
  const recipe = current.recipe;
  const totalMins = recipe
    ? (Number(recipe.prepTimeMins) || 0) + (Number(recipe.cookTimeMins) || 0)
    : 35;

  return (
    <div className="relative flex flex-col items-center justify-center py-2">
      {/* Subtle warm radial backdrop */}
      <div
        aria-hidden="true"
        className="absolute w-72 h-72 rounded-full bg-[#F59E0B]/15 blur-3xl pointer-events-none"
      />

      {/* Interactive Dual-Phone Stage */}
      <div className="relative w-full max-w-[448px] py-2 flex items-center justify-center sm:gap-3.5">
        {/* Front Primary Phone — Real Mobile Home Dashboard */}
        <div className="relative z-10 sm:-translate-y-2 w-[218px] h-[346px] sm:h-[358px] rounded-[30px] bg-[#FAF7F2] border-[5px] border-[#1C1917] shadow-modal overflow-hidden flex flex-col justify-between text-left shrink-0">
          {/* Status bar & header */}
          <div className="px-3.5 pt-2.5 pb-2 bg-white border-b border-[#EAE4D8]">
            <div className="flex items-center justify-between text-[9px] font-bold text-[#1C1917] mb-1.5">
              <span>9:41</span>
              <span className="w-12 h-1.5 rounded-full bg-[#1C1917]" aria-hidden="true" />
              <span>5G</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[9px] font-semibold text-[#57534E]">Magandang araw</div>
                <div className="text-xs font-display font-bold text-[#1C1917] leading-tight">
                  Today&apos;s Kusina
                </div>
              </div>
              <span className="w-6 h-6 rounded-full bg-[#FEF3C7] border border-[#F59E0B]/40 text-[9px] font-bold text-[#92400E] grid place-items-center">
                JD
              </span>
            </div>
          </div>

          {/* Body: Calorie / Budget summary + Live Filipino Dish Card */}
          <div className="flex-1 p-3 space-y-2.5 overflow-hidden">
            {/* Compact Calorie & Budget tracker */}
            <div className="p-2.5 rounded-xl bg-white border border-[#EAE4D8] shadow-sm">
              <div className="flex items-center justify-between text-[9.5px]">
                <span className="font-semibold text-[#57534E]">Daily target</span>
                <span className="font-bold text-[#1C1917] tabular-nums">1,240 / 1,850 kcal</span>
              </div>
              <div className="mt-1.5 h-1.5 rounded-full bg-[#F5EFE3] overflow-hidden">
                <div className="h-full w-[67%] rounded-full bg-[#F59E0B]" />
              </div>
              <div className="mt-1.5 flex items-center justify-between text-[9px] text-[#57534E] tabular-nums">
                <span>Budget: ₱195 / ₱350</span>
                <span className="font-semibold text-emerald-700">On track</span>
              </div>
            </div>

            {/* Active Dish Preview Card */}
            <div
              key={current.id}
              className="rounded-xl bg-white border border-[#EAE4D8] overflow-hidden shadow-sm motion-panel"
            >
              <RecipeCover
                recipe={recipe}
                className="h-[92px]"
                roundedClass="rounded-none"
                scrim="subtle"
              >
                <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-white/95 text-[9px] font-bold text-[#1C1917]">
                  {current.mealSlot}
                </span>
              </RecipeCover>
              <div className="p-2.5">
                <div className="text-[11px] font-display font-bold text-[#1C1917] line-clamp-1">
                  {recipe?.title || current.label}
                </div>
                <div className="mt-0.5 text-[9.5px] text-[#57534E] tabular-nums">
                  {totalMins} mins · {current.kcal} kcal · ₱{current.costPerPax}/pax
                </div>
                <div className="mt-2 h-6 rounded-full bg-[#F59E0B] text-[#1C1917] text-[9.5px] font-bold grid place-items-center">
                  How To Cook →
                </div>
              </div>
            </div>
          </div>

          {/* Authentic Bottom Tab Bar */}
          <div className="px-3 py-2 bg-white border-t border-[#EAE4D8] grid grid-cols-4 text-center text-[8.5px] font-semibold">
            <span className="text-[#B45309] font-bold">Home</span>
            <span className="text-[#57534E]">Recipes</span>
            <span className="text-[#57534E]">Saved</span>
            <span className="text-[#57534E]">Profile</span>
          </div>
        </div>

        {/* Companion Secondary Phone — Real Mobile Recipe Detail & Ingredient Checklist */}
        <div
          aria-hidden="true"
          className="hidden sm:flex sm:translate-y-4 w-[204px] h-[330px] rounded-[28px] bg-[#FAF7F2] border-[5px] border-[#1C1917] shadow-card overflow-hidden flex-col justify-between p-3 text-left shrink-0"
        >
          <div>
            <div className="w-12 h-1 bg-[#1C1917]/80 rounded-full mx-auto mb-2.5" />
            <div className="flex items-center justify-between text-[9.5px] font-semibold text-[#57534E] mb-1.5">
              <span>Ingredients</span>
              <span className="px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E] font-bold tabular-nums">
                {current.servings} pax
              </span>
            </div>

            <div className="text-[11px] font-display font-bold text-[#1C1917] leading-tight line-clamp-1 mb-2">
              {recipe?.title || current.label}
            </div>

            <div className="space-y-1.5">
              {current.checkedItems.map((item) => (
                <div
                  key={item.name}
                  className={`flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-lg border text-[9.5px] ${
                    item.done
                      ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                      : "bg-white border-[#EAE4D8] text-[#1C1917]"
                  }`}
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={`w-3 h-3 rounded-[4px] grid place-items-center text-[8px] font-bold shrink-0 ${
                        item.done
                          ? "bg-emerald-700 text-white"
                          : "border border-[#D6CEC0] bg-white"
                      }`}
                    >
                      {item.done ? "✓" : ""}
                    </span>
                    <span className={`truncate ${item.done ? "line-through opacity-75" : ""}`}>
                      {item.name}
                    </span>
                  </span>
                  <span className="font-bold text-[#B45309] shrink-0 tabular-nums">
                    {item.qty}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-2 border-t border-[#EAE4D8]">
            <div className="flex items-center justify-between text-[9.5px] text-[#57534E] mb-1.5 tabular-nums">
              <span>Est. total</span>
              <span className="font-bold text-[#1C1917]">
                ₱{current.costPerPax * current.servings}
              </span>
            </div>
            <div className="h-7 rounded-full bg-[#F59E0B] text-[#1C1917] text-[9.5px] font-bold grid place-items-center">
              Add to Meal Plan →
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Dish Preview Switcher */}
      <div
        className="mt-6 inline-flex items-center gap-1.5 p-1 rounded-full bg-white border border-[#EAE4D8] shadow-sm"
        role="tablist"
        aria-label="Preview mobile dishes"
      >
        {slots.map((slot, idx) => {
          const active = idx === activeIndex;
          return (
            <button
              key={slot.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveIndex(idx)}
              className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer border-0 ${
                active
                  ? "bg-[#F59E0B] text-[#1C1917] font-bold"
                  : "bg-transparent text-[#57534E] hover:text-[#1C1917]"
              }`}
            >
              {slot.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
