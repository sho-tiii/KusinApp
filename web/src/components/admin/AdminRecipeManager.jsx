import { useEffect, useMemo, useState } from "react";
import {
  COMORBIDITY_OPTIONS,
  COOKING_METHODS,
  DIETARY_TAG_OPTIONS as DIETARY_TAGS,
  MEAL_TYPES,
  RECIPE_REGIONS,
  SPICE_LEVELS,
  VEG_TEXTURES,
} from "../../data/starterRecipes";
import {
  createRecipe,
  deleteRecipe,
  seedStarterRecipes,
  subscribeRecipes,
  updateRecipe,
  validateRecipeData,
} from "../../services/recipeService";
import ConfirmationModal from "../common/ConfirmationModal";
import RecipeCover from "../recipes/RecipeCover";
import RecipeDetailModal from "../recipes/RecipeDetailModal";

const EMPTY_FORM = {
  title: "",
  description: "",
  imageUrl: "",
  imageCredit: "",
  region: "Tagalog / Southern Luzon",
  mealType: "Lunch",
  prepTimeMins: 15,
  cookTimeMins: 25,
  servings: 4,
  caloriesPerServing: 320,
  estimatedCostPhp: 180,
  difficulty: "beginner",
  cookingMethod: "Gisa / Sauté",
  spiceLevel: "Mild",
  vegTexture: "Balanced",
  dietaryTags: [],
  comorbidityFriendly: [],
  ingredients: [{ name: "", quantity: 1, unit: "pc" }],
  instructions: [""],
};

const DIFFICULTY_BADGE = {
  beginner: { label: "Easy", cls: "bg-[#ECFDF5] text-[#059669]" },
  intermediate: { label: "Medium", cls: "bg-[#FEF3C7] text-[#D97706]" },
  advanced: { label: "Hard", cls: "bg-[#FEE2E2] text-[#DC2626]" },
};

function getBudgetTier(recipe) {
  const perPax = Math.round(
    (Number(recipe.estimatedCostPhp) || 0) / Math.max(1, Number(recipe.servings) || 2)
  );
  if (perPax <= 65) return { key: "tipid", label: "Tipid", cls: "bg-[#ECFDF5] text-[#059669]" };
  if (perPax <= 115) return { key: "standard", label: "Standard", cls: "bg-[#F3F4F6] text-[#4B5563]" };
  return { key: "fiesta", label: "Fiesta", cls: "bg-[#FEF3C7] text-[#B45309]" };
}

function formatDateShort(ts) {
  if (!ts) return "—";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function escapeCsvCell(value) {
  const str = String(value ?? "");
  if (/[",\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
}

/**
 * 1:1 Figma-faithful Admin Recipe Management (US-16).
 * Matches ADMIN - Recipe Management (Table View / Cards View toggle, Bulk Export, + Add New Recipe)
 * and 4-step Add/Edit Recipe Wizard Modal.
 */
export default function AdminRecipeManager({ user, profile }) {
  const [recipes, setRecipes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState("table"); // 'table' | 'cards'

  const [search, setSearch] = useState("");
  const [regionFilter, setRegionFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [difficultyFilter, setDifficultyFilter] = useState("all");
  const [budgetFilter, setBudgetFilter] = useState("all");

  const [banner, setBanner] = useState({ type: "", text: "" });
  const [seeding, setSeeding] = useState(false);

  // 4-step Add/Edit Modal state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [wizardStep, setWizardStep] = useState(1); // 1 | 2 | 3 | 4
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  // Read-only detail preview modal
  const [previewRecipe, setPreviewRecipe] = useState(null);

  // Confirm dialog state
  const [confirmState, setConfirmState] = useState({
    isOpen: false,
    title: "",
    message: "",
    confirmText: "Confirm",
    variant: "primary",
    onConfirm: null,
  });

  const adminContext = useMemo(
    () => ({
      uid: user?.uid || "",
      displayName: user?.displayName || profile?.displayName || "Administrator",
      email: user?.email || "",
      role: profile?.role || "admin",
    }),
    [user, profile]
  );

  useEffect(() => {
    const unsub = subscribeRecipes(
      (list) => {
        setRecipes(list);
        setLoading(false);
      },
      {
        includeDrafts: true,
        onError: (err) => {
          setBanner({ type: "error", text: err?.message || "Failed to load recipes." });
          setLoading(false);
        },
      }
    );
    return () => unsub();
  }, []);

  const stats = useMemo(() => {
    const published = recipes.filter((r) => r.status === "published").length;
    return { total: recipes.length, published, drafts: recipes.length - published };
  }, [recipes]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return recipes.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (regionFilter !== "all" && r.region !== regionFilter) return false;
      if (difficultyFilter !== "all" && r.difficulty !== difficultyFilter) return false;
      if (budgetFilter !== "all" && getBudgetTier(r).key !== budgetFilter) return false;
      if (!q) return true;
      return `${r.title} ${r.region} ${r.mealType} ${r.cookingMethod}`.toLowerCase().includes(q);
    });
  }, [recipes, search, regionFilter, statusFilter, difficultyFilter, budgetFilter]);

  const resetFilters = () => {
    setSearch("");
    setRegionFilter("all");
    setStatusFilter("all");
    setDifficultyFilter("all");
    setBudgetFilter("all");
  };

  const handleBulkExport = () => {
    const headers = [
      "Title",
      "Region",
      "Meal Type",
      "Difficulty",
      "Prep Mins",
      "Cook Mins",
      "Servings",
      "Calories/Serving",
      "Estimated Cost PHP",
      "Status",
      "Image URL",
    ];
    const rows = filtered.map((r) => [
      r.title,
      r.region,
      r.mealType,
      DIFFICULTY_BADGE[r.difficulty]?.label || r.difficulty,
      r.prepTimeMins,
      r.cookTimeMins,
      r.servings,
      r.caloriesPerServing,
      r.estimatedCostPhp,
      r.status,
      r.imageUrl || "",
    ]);
    const csv = [headers, ...rows].map((row) => row.map(escapeCsvCell).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `kusinapp-recipes-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const openCreateModal = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setWizardStep(1);
    setFormError("");
    setEditorOpen(true);
  };

  const openEditModal = (recipe) => {
    setEditingId(recipe.id);
    setForm({
      title: recipe.title || "",
      description: recipe.description || "",
      imageUrl: recipe.imageUrl || "",
      imageCredit: recipe.imageCredit || "",
      region: recipe.region || "Tagalog / Southern Luzon",
      mealType: recipe.mealType || "Lunch",
      prepTimeMins: recipe.prepTimeMins ?? 15,
      cookTimeMins: recipe.cookTimeMins ?? 25,
      servings: recipe.servings ?? 4,
      caloriesPerServing: recipe.caloriesPerServing ?? 320,
      estimatedCostPhp: recipe.estimatedCostPhp ?? 180,
      difficulty: recipe.difficulty || "beginner",
      cookingMethod: recipe.cookingMethod || "Gisa / Sauté",
      spiceLevel: recipe.spiceLevel || "Mild",
      vegTexture: recipe.vegTexture || "Balanced",
      dietaryTags: Array.isArray(recipe.dietaryTags) ? recipe.dietaryTags : [],
      comorbidityFriendly: Array.isArray(recipe.comorbidityFriendly)
        ? recipe.comorbidityFriendly
        : [],
      ingredients:
        Array.isArray(recipe.ingredients) && recipe.ingredients.length > 0
          ? recipe.ingredients.map((i) => ({
              name: i.name || "",
              quantity: i.quantity ?? 1,
              unit: i.unit || "pc",
            }))
          : [{ name: "", quantity: 1, unit: "pc" }],
      instructions:
        Array.isArray(recipe.instructions) && recipe.instructions.length > 0
          ? [...recipe.instructions]
          : [""],
    });
    setWizardStep(1);
    setFormError("");
    setEditorOpen(true);
  };

  const toggleFormArray = (field, val) => {
    setForm((prev) => {
      const list = prev[field] || [];
      return {
        ...prev,
        [field]: list.includes(val) ? list.filter((x) => x !== val) : [...list, val],
      };
    });
  };

  const updateIngredient = (idx, key, val) => {
    setForm((prev) => {
      const next = [...prev.ingredients];
      next[idx] = { ...next[idx], [key]: val };
      return { ...prev, ingredients: next };
    });
  };

  const addIngredientRow = () =>
    setForm((prev) => ({
      ...prev,
      ingredients: [...prev.ingredients, { name: "", quantity: 1, unit: "pc" }],
    }));

  const removeIngredientRow = (idx) =>
    setForm((prev) => ({
      ...prev,
      ingredients:
        prev.ingredients.length > 1
          ? prev.ingredients.filter((_, i) => i !== idx)
          : [{ name: "", quantity: 1, unit: "pc" }],
    }));

  const updateInstruction = (idx, val) => {
    setForm((prev) => {
      const next = [...prev.instructions];
      next[idx] = val;
      return { ...prev, instructions: next };
    });
  };

  const addInstructionRow = () =>
    setForm((prev) => ({ ...prev, instructions: [...prev.instructions, ""] }));

  const removeInstructionRow = (idx) =>
    setForm((prev) => ({
      ...prev,
      instructions:
        prev.instructions.length > 1 ? prev.instructions.filter((_, i) => i !== idx) : [""],
    }));

  const submitSave = async (targetStatus) => {
    setFormError("");
    const check = validateRecipeData(form, { forPublish: targetStatus === "published" });
    if (!check.valid) {
      setFormError(check.errors[0]);
      return;
    }

    setSaving(true);
    try {
      const payload = { ...form, status: targetStatus };
      if (editingId) {
        const previousRecipe = recipes.find((r) => r.id === editingId) || null;
        await updateRecipe(editingId, payload, previousRecipe, adminContext);
        setBanner({
          type: "success",
          text: `Updated "${form.title.trim()}" (${targetStatus === "published" ? "Published" : "Draft"}).`,
        });
      } else {
        await createRecipe(payload, adminContext);
        setBanner({
          type: "success",
          text: `Created "${form.title.trim()}" as ${targetStatus === "published" ? "Published" : "Draft"}.`,
        });
      }
      setEditorOpen(false);
    } catch (err) {
      setFormError(err.message || "Failed to save recipe.");
    } finally {
      setSaving(false);
    }
  };

  const handleSeedStarter = async () => {
    setSeeding(true);
    setBanner({ type: "", text: "" });
    try {
      const res = await seedStarterRecipes(adminContext);
      setBanner({
        type: "success",
        text: res?.seeded
          ? `Seeded ${res.count || 16} starter Filipino recipes with verified Wikimedia photography.`
          : "Recipe database already contains recipes.",
      });
    } catch (err) {
      setBanner({ type: "error", text: err.message || "Failed to seed starter recipes." });
    } finally {
      setSeeding(false);
    }
  };

  const requestDelete = (recipe) => {
    setConfirmState({
      isOpen: true,
      title: `Delete "${recipe.title}"?`,
      message:
        "This permanently removes the recipe from the centralized database and records an entry in Activity Logs.",
      confirmText: "Delete Recipe",
      variant: "danger",
      onConfirm: async () => {
        try {
          await deleteRecipe(recipe, adminContext);
          setBanner({ type: "success", text: `Deleted "${recipe.title}".` });
        } catch (err) {
          setBanner({ type: "error", text: err.message || "Failed to delete recipe." });
        } finally {
          setConfirmState((p) => ({ ...p, isOpen: false }));
        }
      },
    });
  };

  const WIZARD_STEPS = [
    [1, "Basic Info & Details"],
    [2, "Ingredients & Allergens"],
    [3, "Instructions & Photo"],
    [4, "Review & Publish"],
  ];

  return (
    <div className="space-y-5">
      {/* Header Row (1:1 Figma ADMIN - Recipe Management) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#111827] tracking-tight">
            Recipe Management
          </h1>
          <p className="text-xs text-[#6B7280] mt-0.5 max-w-[460px]">
            Maintain the Filipino recipe database that powers the Smart Recipe Engine, mobile app,
            and companion recipe viewer.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {recipes.length === 0 && (
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeedStarter}
              className="h-9 px-4 rounded-lg bg-[#FFFBF2] hover:bg-[#FEF3C7] border border-[#F59E0B] text-xs font-bold text-[#B45309] cursor-pointer disabled:opacity-50"
            >
              {seeding ? "Seeding..." : "Seed 16 Starter Recipes"}
            </button>
          )}
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={handleBulkExport}
            className="h-9 px-3.5 rounded-lg bg-white hover:bg-[#F9FAFB] border border-[#E5E7EB] text-xs font-bold text-[#374151] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            Bulk Export
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="h-9 px-4 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm cursor-pointer transition-colors"
          >
            <span>+</span> Add New Recipe
          </button>
        </div>
      </div>

      {banner.text && (
        <div
          className={`px-4 py-3 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 ${
            banner.type === "error"
              ? "bg-red-50 border-red-200 text-red-700"
              : "bg-emerald-50 border-emerald-200 text-emerald-800"
          }`}
        >
          <span>{banner.text}</span>
          <button
            type="button"
            onClick={() => setBanner({ type: "", text: "" })}
            className="bg-transparent border-0 text-current font-bold cursor-pointer"
          >
            ×
          </button>
        </div>
      )}

      {/* 2 Summary KPI Cards (1:1 Figma) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white border border-[#EBEBEB] rounded-xl p-5 flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-[#6B7280]">Total Recipes</div>
            <div className="mt-1.5 text-2xl font-extrabold text-[#111827]">{stats.total}</div>
          </div>
          <span className="w-10 h-10 rounded-lg bg-[#FFF7E6] border border-[#FDE68A]/60 text-[#D97706] grid place-items-center">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
              <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
            </svg>
          </span>
        </div>

        <div className="bg-white border border-[#EBEBEB] rounded-xl p-5 flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-[#6B7280]">Drafts Pending</div>
            <div className="mt-1.5 text-2xl font-extrabold text-[#D97706]">{stats.drafts}</div>
          </div>
          <span className="w-10 h-10 rounded-lg bg-[#FEF2F2] border border-[#FECACA]/60 text-[#E11D48] grid place-items-center">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 20h9" />
              <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
            </svg>
          </span>
        </div>
      </div>

      {/* Unified Filter Bar Card (1:1 Figma) */}
      <div className="bg-white border border-[#EBEBEB] rounded-xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-[440px]">
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#9CA3AF"
              strokeWidth="2.1"
              className="absolute left-3 top-1/2 -translate-y-1/2"
            >
              <circle cx="11" cy="11" r="7" />
              <line x1="20" y1="20" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search recipes..."
              className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#FAFAFA] focus:bg-white border border-[#E5E7EB] focus:border-[#F59E0B] text-xs outline-none"
            />
          </div>

          {/* Table View | Cards View Segmented Toggle */}
          <div className="inline-flex p-0.5 rounded-lg bg-[#F3F4F6] border border-[#E5E7EB] self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`h-8 px-3 rounded-md text-xs font-bold transition-all cursor-pointer border-0 ${
                viewMode === "table"
                  ? "bg-white text-[#111827] shadow-sm"
                  : "bg-transparent text-[#6B7280]"
              }`}
            >
              ≡ Table View
            </button>
            <button
              type="button"
              onClick={() => setViewMode("cards")}
              className={`h-8 px-3 rounded-md text-xs font-bold transition-all cursor-pointer border-0 ${
                viewMode === "cards"
                  ? "bg-white text-[#111827] shadow-sm"
                  : "bg-transparent text-[#6B7280]"
              }`}
            >
              ⊞ Cards View
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by region"
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value)}
            className="h-8 px-2.5 rounded-lg bg-white border border-[#E5E7EB] text-[11.5px] font-medium text-[#374151] outline-none focus:border-[#F59E0B] cursor-pointer"
          >
            <option value="all">Region: All regions</option>
            {RECIPE_REGIONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-8 px-2.5 rounded-lg bg-white border border-[#E5E7EB] text-[11.5px] font-medium text-[#374151] outline-none focus:border-[#F59E0B] cursor-pointer"
          >
            <option value="all">Status: All statuses</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
          </select>

          <select
            aria-label="Filter by difficulty"
            value={difficultyFilter}
            onChange={(e) => setDifficultyFilter(e.target.value)}
            className="h-8 px-2.5 rounded-lg bg-white border border-[#E5E7EB] text-[11.5px] font-medium text-[#374151] outline-none focus:border-[#F59E0B] cursor-pointer"
          >
            <option value="all">Difficulty: All</option>
            <option value="beginner">Easy</option>
            <option value="intermediate">Medium</option>
            <option value="advanced">Hard</option>
          </select>

          <select
            aria-label="Filter by budget tier"
            value={budgetFilter}
            onChange={(e) => setBudgetFilter(e.target.value)}
            className="h-8 px-2.5 rounded-lg bg-white border border-[#E5E7EB] text-[11.5px] font-medium text-[#374151] outline-none focus:border-[#F59E0B] cursor-pointer"
          >
            <option value="all">Budget: All Budget Tiers</option>
            <option value="tipid">Tipid (≤ ₱65/serving)</option>
            <option value="standard">Standard (₱66–₱115)</option>
            <option value="fiesta">Fiesta (₱115+)</option>
          </select>

          <button
            type="button"
            onClick={resetFilters}
            className="h-8 px-2.5 text-[11.5px] font-semibold text-[#6B7280] hover:text-[#111827] bg-transparent border-0 cursor-pointer"
          >
            ↺ Reset Filters
          </button>
        </div>
      </div>

      {/* Table View / Cards View */}
      {loading ? (
        <div className="bg-white border border-[#EBEBEB] rounded-xl p-10 text-center text-xs text-[#9CA3AF]">
          Loading recipes...
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-[#EBEBEB] rounded-xl p-12 text-center">
          <div className="text-sm font-bold text-[#111827]">No recipes matched</div>
          <p className="text-xs text-[#6B7280] mt-1">
            Add a new Filipino recipe or reset your active filters.
          </p>
        </div>
      ) : viewMode === "table" ? (
        <div className="bg-white border border-[#EBEBEB] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#F3F4F6] bg-[#FAFAFA] text-[10.5px] font-bold text-[#6B7280]">
                  <th className="py-3 px-4">Recipe</th>
                  <th className="py-3 px-3">Category / Region</th>
                  <th className="py-3 px-3">Meal Type</th>
                  <th className="py-3 px-3">Difficulty</th>
                  <th className="py-3 px-3">Ingredients</th>
                  <th className="py-3 px-3">Prep Time</th>
                  <th className="py-3 px-3">Budget / Serving</th>
                  <th className="py-3 px-3">Calories</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Last Modified</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3F4F6] text-xs">
                {filtered.map((r) => {
                  const diff = DIFFICULTY_BADGE[r.difficulty] || DIFFICULTY_BADGE.beginner;
                  const budget = getBudgetTier(r);
                  const totalMins =
                    (Number(r.prepTimeMins) || 0) + (Number(r.cookTimeMins) || 0);
                  return (
                    <tr key={r.id} className="hover:bg-[#FAFAFA] transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3 min-w-[200px]">
                          <RecipeCover
                            recipe={r}
                            className="w-10 h-10 shrink-0"
                            roundedClass="rounded-lg"
                            scrim="none"
                          />
                          <span className="font-bold text-[#111827] leading-snug line-clamp-2">
                            {r.title}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex flex-col gap-1 items-start">
                          <span className="px-2 py-0.5 rounded bg-[#FEF3E2] text-[#B45309] text-[10px] font-semibold whitespace-nowrap">
                            Traditional
                          </span>
                          <span className="px-2 py-0.5 rounded bg-[#F3F4F6] text-[#4B5563] text-[10px] font-medium whitespace-nowrap">
                            {r.region?.split(" / ")[0] || "Luzon"}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-[#4B5563] whitespace-nowrap">{r.mealType}</td>
                      <td className="py-3 px-3">
                        <span
                          className={`px-2 py-0.5 rounded text-[10.5px] font-bold ${diff.cls}`}
                        >
                          {diff.label}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-[#4B5563] whitespace-nowrap">
                        {(r.ingredients || []).length} items
                      </td>
                      <td className="py-3 px-3 text-[#4B5563] whitespace-nowrap">
                        {totalMins} min
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`px-2 py-0.5 rounded text-[10.5px] font-bold ${budget.cls}`}
                        >
                          {budget.label}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-[#4B5563] whitespace-nowrap">
                        {r.caloriesPerServing} kcal
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#111827]">
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              r.status === "published" ? "bg-[#10B981]" : "bg-[#F59E0B]"
                            }`}
                          />
                          {r.status === "published" ? "Published" : "Draft"}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-[#6B7280] whitespace-nowrap">
                        {formatDateShort(r.updatedAt || r.createdAt)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPreviewRecipe(r)}
                            title="Preview recipe"
                            className="w-7 h-7 rounded-lg hover:bg-[#F3F4F6] text-[#6B7280] hover:text-[#111827] grid place-items-center border-0 bg-transparent cursor-pointer"
                          >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                              <circle cx="12" cy="12" r="3" />
                            </svg>
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(r)}
                            title="Edit recipe"
                            className="w-7 h-7 rounded-lg hover:bg-[#FEF3C7] text-[#6B7280] hover:text-[#B45309] grid place-items-center border-0 bg-transparent cursor-pointer"
                          >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M12 20h9" />
                              <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                            </svg>
                          </button>
                          <button
                            type="button"
                            onClick={() => requestDelete(r)}
                            title="Delete recipe"
                            className="w-7 h-7 rounded-lg hover:bg-red-50 text-[#6B7280] hover:text-[#DC2626] grid place-items-center border-0 bg-transparent cursor-pointer"
                          >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <polyline points="3 6 5 6 21 6" />
                              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                              <path d="M10 11v6M14 11v6" />
                            </svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((r) => (
            <div
              key={r.id}
              className="bg-white border border-[#EBEBEB] rounded-xl overflow-hidden flex flex-col"
            >
              <RecipeCover recipe={r} className="h-36" roundedClass="rounded-none" scrim="subtle">
                <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full bg-white/95 text-[10px] font-bold text-[#111827]">
                  {r.status === "published" ? "● Published" : "● Draft"}
                </span>
              </RecipeCover>
              <div className="p-4 flex-1 flex flex-col justify-between">
                <div>
                  <div className="text-sm font-bold text-[#111827]">{r.title}</div>
                  <div className="text-[11px] text-[#6B7280] mt-1">
                    {r.region?.split(" / ")[0]} · {r.mealType} · {r.caloriesPerServing} kcal
                  </div>
                </div>
                <div className="mt-3 pt-3 border-t border-[#F3F4F6] flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewRecipe(r)}
                    className="h-7 px-2.5 rounded-lg bg-[#F3F4F6] text-[11px] font-bold text-[#374151] border-0 cursor-pointer"
                  >
                    View
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditModal(r)}
                    className="h-7 px-2.5 rounded-lg bg-[#FEF3C7] text-[11px] font-bold text-[#B45309] border-0 cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => requestDelete(r)}
                    className="h-7 px-2.5 rounded-lg bg-red-50 text-[11px] font-bold text-[#DC2626] border-0 cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ================================================================= */}
      {/* 4-STEP ADD / EDIT RECIPE WIZARD MODAL (1:1 FIGMA)                 */}
      {/* ================================================================= */}
      {editorOpen && (
        <div
          className="fixed inset-0 z-[9990] flex items-center justify-center p-3 sm:p-5 bg-slate-900/55 backdrop-blur-sm"
          onClick={() => !saving && setEditorOpen(false)}
          role="presentation"
        >
          <div
            className="w-full max-w-[740px] max-h-[92vh] bg-white border border-[#EBEBEB] rounded-2xl shadow-2xl flex flex-col overflow-hidden"
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header + 4-Step Horizontal Stepper (1:1 Figma) */}
            <div className="px-6 pt-5 pb-4 border-b border-[#F3F4F6]">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="w-9 h-9 rounded-lg bg-[#FFF7E6] border border-[#FDE68A] text-[#D97706] grid place-items-center shrink-0">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                    </svg>
                  </span>
                  <div>
                    <h2 className="text-base font-extrabold text-[#111827]">
                      {editingId ? "Edit Recipe" : "Add New Recipe"}
                    </h2>
                    <p className="text-[11px] text-[#6B7280]">
                      Enter recipe details, regional heritage, and nutritional guidelines for the Smart Recipe Engine.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => !saving && setEditorOpen(false)}
                  className="w-8 h-8 rounded-lg hover:bg-[#F3F4F6] text-[#6B7280] grid place-items-center border-0 bg-transparent cursor-pointer"
                >
                  ×
                </button>
              </div>

              {/* 4-Step Progress Bar */}
              <div className="mt-5 grid grid-cols-4 gap-2">
                {WIZARD_STEPS.map(([stepNum, label]) => {
                  const active = wizardStep === stepNum;
                  const done = wizardStep > stepNum;
                  return (
                    <button
                      key={stepNum}
                      type="button"
                      onClick={() => setWizardStep(stepNum)}
                      className="flex flex-col items-center text-center bg-transparent border-0 p-0 cursor-pointer"
                    >
                      <span
                        className={`w-6 h-6 rounded-full grid place-items-center text-[11px] font-extrabold transition-colors ${
                          active
                            ? "bg-[#F59E0B] text-white"
                            : done
                            ? "bg-[#FEF3C7] text-[#B45309] border border-[#F59E0B]"
                            : "bg-white border border-[#D1D5DB] text-[#9CA3AF]"
                        }`}
                      >
                        {done ? "✓" : stepNum}
                      </span>
                      <span
                        className={`mt-1.5 text-[10.5px] leading-tight ${
                          active
                            ? "font-bold text-[#D97706]"
                            : done
                            ? "font-semibold text-[#111827]"
                            : "text-[#9CA3AF]"
                        }`}
                      >
                        {label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Scrollable Step Body */}
            <div className="p-6 overflow-y-auto flex-1 space-y-5">
              {formError && (
                <div className="px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
                  {formError}
                </div>
              )}

              {/* STEP 1: BASIC INFO & DETAILS */}
              {wizardStep === 1 && (
                <div className="space-y-5">
                  <div>
                    <div className="flex items-center gap-2 text-[10.5px] font-extrabold tracking-wider uppercase text-[#111827] mb-3">
                      <span className="w-4 h-4 rounded-full bg-[#FEF3C7] text-[#B45309] grid place-items-center text-[9px]">
                        1
                      </span>
                      Basic Information
                    </div>
                    <div className="space-y-3">
                      <div>
                        <label className="block text-[11px] font-bold text-[#374151] mb-1">
                          Recipe Title <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={form.title}
                          onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                          placeholder="Enter recipe title (e.g., Chicken Adobo sa Gata)"
                          className="w-full h-9 px-3 rounded-lg bg-white border border-[#E5E7EB] focus:border-[#F59E0B] text-xs outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <div>
                          <label className="block text-[11px] font-bold text-[#374151] mb-1">
                            Regional Origin
                          </label>
                          <select
                            value={form.region}
                            onChange={(e) => setForm((p) => ({ ...p, region: e.target.value }))}
                            className="w-full h-9 px-2.5 rounded-lg bg-white border border-[#E5E7EB] text-xs outline-none focus:border-[#F59E0B]"
                          >
                            {RECIPE_REGIONS.map((r) => (
                              <option key={r} value={r}>
                                {r}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-[#374151] mb-1">
                            Meal Type
                          </label>
                          <select
                            value={form.mealType}
                            onChange={(e) => setForm((p) => ({ ...p, mealType: e.target.value }))}
                            className="w-full h-9 px-2.5 rounded-lg bg-white border border-[#E5E7EB] text-xs outline-none focus:border-[#F59E0B]"
                          >
                            {MEAL_TYPES.map((m) => (
                              <option key={m} value={m}>
                                {m}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-[#374151] mb-1">
                            Difficulty
                          </label>
                          <select
                            value={form.difficulty}
                            onChange={(e) => setForm((p) => ({ ...p, difficulty: e.target.value }))}
                            className="w-full h-9 px-2.5 rounded-lg bg-white border border-[#E5E7EB] text-xs outline-none focus:border-[#F59E0B]"
                          >
                            <option value="beginner">Easy</option>
                            <option value="intermediate">Medium</option>
                            <option value="advanced">Hard</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-[#374151] mb-1">
                            Cooking Method
                          </label>
                          <select
                            value={form.cookingMethod}
                            onChange={(e) =>
                              setForm((p) => ({ ...p, cookingMethod: e.target.value }))
                            }
                            className="w-full h-9 px-2.5 rounded-lg bg-white border border-[#E5E7EB] text-xs outline-none focus:border-[#F59E0B]"
                          >
                            {COOKING_METHODS.map((m) => (
                              <option key={m} value={m}>
                                {m}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-[#374151] mb-1">
                          Short Description &amp; Cultural Context
                        </label>
                        <textarea
                          rows={2}
                          value={form.description}
                          onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                          placeholder="Enter short description and cultural background..."
                          className="w-full p-3 rounded-lg bg-white border border-[#E5E7EB] focus:border-[#F59E0B] text-xs outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center gap-2 text-[10.5px] font-extrabold tracking-wider uppercase text-[#111827] mb-3">
                      <span className="w-4 h-4 rounded-full bg-[#FEF3C7] text-[#B45309] grid place-items-center text-[9px]">
                        2
                      </span>
                      Cooking Logistics, Budget &amp; Caloric Profile
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                      {[
                        ["Prep (min)", "prepTimeMins"],
                        ["Cook (min)", "cookTimeMins"],
                        ["Servings (pax)", "servings"],
                        ["Total Cost (₱)", "estimatedCostPhp"],
                        ["Calories / serving", "caloriesPerServing"],
                      ].map(([lbl, key]) => (
                        <div key={key}>
                          <label className="block text-[11px] font-bold text-[#374151] mb-1">
                            {lbl}
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={form[key]}
                            onChange={(e) => setForm((p) => ({ ...p, [key]: e.target.value }))}
                            className="w-full h-9 px-2.5 rounded-lg bg-white border border-[#E5E7EB] focus:border-[#F59E0B] text-xs outline-none"
                          />
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 gap-3 mt-3">
                      <div>
                        <label className="block text-[11px] font-bold text-[#374151] mb-1">
                          Spice Level
                        </label>
                        <select
                          value={form.spiceLevel}
                          onChange={(e) => setForm((p) => ({ ...p, spiceLevel: e.target.value }))}
                          className="w-full h-9 px-2.5 rounded-lg bg-white border border-[#E5E7EB] text-xs outline-none focus:border-[#F59E0B]"
                        >
                          {SPICE_LEVELS.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-[#374151] mb-1">
                          Vegetable Texture
                        </label>
                        <select
                          value={form.vegTexture}
                          onChange={(e) => setForm((p) => ({ ...p, vegTexture: e.target.value }))}
                          className="w-full h-9 px-2.5 rounded-lg bg-white border border-[#E5E7EB] text-xs outline-none focus:border-[#F59E0B]"
                        >
                          {VEG_TEXTURES.map((v) => (
                            <option key={v} value={v}>
                              {v}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 2: INGREDIENTS & ALLERGENS */}
              {wizardStep === 2 && (
                <div className="space-y-5">
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2 text-[10.5px] font-extrabold tracking-wider uppercase text-[#111827]">
                        <span className="w-4 h-4 rounded-full bg-[#FEF3C7] text-[#B45309] grid place-items-center text-[9px]">
                          1
                        </span>
                        Ingredients
                      </div>
                      <span className="text-[11px] text-[#9CA3AF]">
                        {form.ingredients.filter((i) => i.name.trim()).length} items added
                      </span>
                    </div>

                    <div className="space-y-2">
                      {form.ingredients.map((ing, idx) => (
                        <div key={idx} className="grid grid-cols-[1fr_80px_90px_32px] gap-2">
                          <input
                            type="text"
                            value={ing.name}
                            onChange={(e) => updateIngredient(idx, "name", e.target.value)}
                            placeholder="Ingredient name (e.g., Chicken thigh)"
                            className="h-9 px-3 rounded-lg border border-[#E5E7EB] text-xs outline-none focus:border-[#F59E0B]"
                          />
                          <input
                            type="text"
                            value={ing.quantity}
                            onChange={(e) => updateIngredient(idx, "quantity", e.target.value)}
                            placeholder="Qty"
                            className="h-9 px-2.5 rounded-lg border border-[#E5E7EB] text-xs outline-none focus:border-[#F59E0B]"
                          />
                          <input
                            type="text"
                            value={ing.unit}
                            onChange={(e) => updateIngredient(idx, "unit", e.target.value)}
                            placeholder="g / tbsp"
                            className="h-9 px-2.5 rounded-lg border border-[#E5E7EB] text-xs outline-none focus:border-[#F59E0B]"
                          />
                          <button
                            type="button"
                            onClick={() => removeIngredientRow(idx)}
                            className="h-9 rounded-lg text-[#9CA3AF] hover:text-[#DC2626] hover:bg-red-50 border-0 bg-transparent cursor-pointer"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={addIngredientRow}
                      className="mt-3 h-8 px-3 rounded-lg bg-[#FFFBF2] border border-[#F3DFBC] text-xs font-bold text-[#B45309] cursor-pointer"
                    >
                      + Add Ingredient Row
                    </button>
                  </div>

                  <div>
                    <div className="flex items-center gap-2 text-[10.5px] font-extrabold tracking-wider uppercase text-[#111827] mb-2.5">
                      <span className="w-4 h-4 rounded-full bg-[#FEF3C7] text-[#B45309] grid place-items-center text-[9px]">
                        2
                      </span>
                      Dietary &amp; Health Condition Flags
                    </div>
                    <div className="flex flex-wrap gap-1.5 mb-3">
                      {DIETARY_TAGS.map((tag) => {
                        const on = form.dietaryTags.includes(tag);
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => toggleFormArray("dietaryTags", tag)}
                            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border cursor-pointer ${
                              on
                                ? "bg-[#FEF3C7] border-[#F59E0B] text-[#B45309]"
                                : "bg-white border-[#E5E7EB] text-[#4B5563]"
                            }`}
                          >
                            {tag}
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {COMORBIDITY_OPTIONS.map((c) => {
                        const on = form.comorbidityFriendly.includes(c.id);
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => toggleFormArray("comorbidityFriendly", c.id)}
                            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border cursor-pointer ${
                              on
                                ? "bg-[#ECFDF5] border-[#10B981] text-[#047857]"
                                : "bg-white border-[#E5E7EB] text-[#4B5563]"
                            }`}
                          >
                            ✓ {c.label.split(" (")[0]}-friendly
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 3: INSTRUCTIONS & PHOTO */}
              {wizardStep === 3 && (
                <div className="space-y-5">
                  <div>
                    <div className="flex items-center gap-2 text-[10.5px] font-extrabold tracking-wider uppercase text-[#111827] mb-3">
                      <span className="w-4 h-4 rounded-full bg-[#FEF3C7] text-[#B45309] grid place-items-center text-[9px]">
                        1
                      </span>
                      Recipe Cover Photography (Free URL or Default Cover)
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-[180px_1fr] gap-4 items-start">
                      <RecipeCover
                        recipe={form}
                        className="h-28"
                        roundedClass="rounded-xl"
                        scrim="subtle"
                      />
                      <div className="space-y-2.5">
                        <div>
                          <label className="block text-[11px] font-bold text-[#374151] mb-1">
                            Image URL (optional — Wikimedia Commons / HTTPS)
                          </label>
                          <input
                            type="url"
                            value={form.imageUrl}
                            onChange={(e) => setForm((p) => ({ ...p, imageUrl: e.target.value }))}
                            placeholder="https://upload.wikimedia.org/..."
                            className="w-full h-9 px-3 rounded-lg border border-[#E5E7EB] focus:border-[#F59E0B] text-xs outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-[#374151] mb-1">
                            Photo Attribution Credit (optional)
                          </label>
                          <input
                            type="text"
                            value={form.imageCredit}
                            onChange={(e) =>
                              setForm((p) => ({ ...p, imageCredit: e.target.value }))
                            }
                            placeholder="Photo: Author / Wikimedia Commons (CC BY-SA 4.0)"
                            className="w-full h-9 px-3 rounded-lg border border-[#E5E7EB] focus:border-[#F59E0B] text-xs outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center gap-2 text-[10.5px] font-extrabold tracking-wider uppercase text-[#111827] mb-3">
                      <span className="w-4 h-4 rounded-full bg-[#FEF3C7] text-[#B45309] grid place-items-center text-[9px]">
                        2
                      </span>
                      Step-by-Step Instructions
                    </div>
                    <div className="space-y-2">
                      {form.instructions.map((step, idx) => (
                        <div key={idx} className="flex items-start gap-2">
                          <span className="w-6 h-6 mt-1.5 rounded-full bg-[#FEF3C7] text-[#B45309] grid place-items-center text-[11px] font-extrabold shrink-0">
                            {idx + 1}
                          </span>
                          <textarea
                            rows={2}
                            value={step}
                            onChange={(e) => updateInstruction(idx, e.target.value)}
                            placeholder={`Describe step ${idx + 1}...`}
                            className="flex-1 p-2.5 rounded-lg border border-[#E5E7EB] focus:border-[#F59E0B] text-xs outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => removeInstructionRow(idx)}
                            className="h-8 w-7 text-[#9CA3AF] hover:text-[#DC2626] border-0 bg-transparent cursor-pointer"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={addInstructionRow}
                      className="mt-3 h-8 px-3 rounded-lg bg-[#FFFBF2] border border-[#F3DFBC] text-xs font-bold text-[#B45309] cursor-pointer"
                    >
                      + Add Instruction Step
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 4: REVIEW & PUBLISH */}
              {wizardStep === 4 && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-4 p-4 rounded-xl bg-[#FAF8F4] border border-[#EFECE6]">
                    <RecipeCover recipe={form} className="h-32" roundedClass="rounded-xl" />
                    <div>
                      <div className="text-base font-extrabold text-[#111827]">
                        {form.title || "Untitled Recipe"}
                      </div>
                      <p className="text-xs text-[#6B7280] mt-1">{form.description || "No description yet."}</p>
                      <div className="mt-3 flex flex-wrap gap-2 text-[11px] font-semibold text-[#374151]">
                        <span>{form.region}</span>
                        <span>•</span>
                        <span>{form.mealType}</span>
                        <span>•</span>
                        <span>{form.caloriesPerServing} kcal</span>
                        <span>•</span>
                        <span>₱{form.estimatedCostPhp} ({form.servings} pax)</span>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 text-xs">
                    <div className="p-4 rounded-xl border border-[#EBEBEB]">
                      <div className="font-bold text-[#111827] mb-2">
                        Ingredients ({form.ingredients.filter((i) => i.name.trim()).length})
                      </div>
                      <ul className="space-y-1 text-[#4B5563] list-disc pl-4 m-0">
                        {form.ingredients
                          .filter((i) => i.name.trim())
                          .map((i, idx) => (
                            <li key={idx}>
                              {i.name} — {i.quantity} {i.unit}
                            </li>
                          ))}
                      </ul>
                    </div>
                    <div className="p-4 rounded-xl border border-[#EBEBEB]">
                      <div className="font-bold text-[#111827] mb-2">
                        Instructions ({form.instructions.filter((s) => s.trim()).length} steps)
                      </div>
                      <ol className="space-y-1 text-[#4B5563] list-decimal pl-4 m-0">
                        {form.instructions
                          .filter((s) => s.trim())
                          .map((s, idx) => (
                            <li key={idx}>{s}</li>
                          ))}
                      </ol>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer (1:1 Figma: Cancel | Save as Draft --- < Back | Next / Publish) */}
            <div className="px-6 py-4 border-t border-[#F3F4F6] bg-[#FAFAFA] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setEditorOpen(false)}
                  className="text-xs font-bold text-[#6B7280] hover:text-[#111827] bg-transparent border-0 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => submitSave("draft")}
                  className="text-xs font-bold text-[#D97706] hover:text-[#B45309] bg-transparent border-0 cursor-pointer"
                >
                  Save as Draft
                </button>
              </div>

              <div className="flex items-center gap-2">
                {wizardStep > 1 && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setWizardStep((s) => Math.max(1, s - 1))}
                    className="h-9 px-4 rounded-lg bg-white border border-[#E5E7EB] text-xs font-bold text-[#374151] cursor-pointer"
                  >
                    ‹ Back
                  </button>
                )}
                {wizardStep < 4 ? (
                  <button
                    type="button"
                    onClick={() => setWizardStep((s) => Math.min(4, s + 1))}
                    className="h-9 px-4 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-white text-xs font-bold cursor-pointer"
                  >
                    Next: {WIZARD_STEPS[wizardStep][1]} ›
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => submitSave("published")}
                    className="h-9 px-5 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-white text-xs font-bold shadow-sm disabled:opacity-55 cursor-pointer"
                  >
                    {saving ? "Publishing..." : "Publish Recipe"}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <RecipeDetailModal
        recipe={previewRecipe}
        onClose={() => setPreviewRecipe(null)}
        readOnly
      />

      <ConfirmationModal
        isOpen={confirmState.isOpen}
        onClose={() => setConfirmState((p) => ({ ...p, isOpen: false }))}
        onConfirm={confirmState.onConfirm}
        title={confirmState.title}
        message={confirmState.message}
        confirmText={confirmState.confirmText}
        cancelText="Cancel"
        variant={confirmState.variant}
      />
    </div>
  );
}
