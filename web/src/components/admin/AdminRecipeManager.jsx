import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  COOKING_METHODS,
  COMORBIDITY_OPTIONS,
  DIETARY_TAG_OPTIONS,
  DIFFICULTY_LEVELS,
  MEAL_TYPES,
  RECIPE_REGIONS,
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
  region: RECIPE_REGIONS[0],
  mealType: MEAL_TYPES[1],
  prepTimeMins: 15,
  cookTimeMins: 25,
  servings: 4,
  caloriesPerServing: 300,
  estimatedCostPhp: 180,
  difficulty: "beginner",
  cookingMethod: COOKING_METHODS[0],
  spiceLevel: "Mild",
  vegTexture: "Balanced",
  dietaryTags: [],
  comorbidityFriendly: [],
  ingredients: [{ name: "", quantity: 1, unit: "pc" }],
  instructions: [""],
  status: "draft",
};

/**
 * US-16: Admin Recipe / Content Management
 * Supports adding, reviewing, editing, deleting, filtering, cover photo URL previews,
 * and draft/published workflows connected to the centralized Firebase recipe database.
 */
export default function AdminRecipeManager({ user, profile }) {
  const [recipes, setRecipes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState("");
  const [statusNotice, setStatusNotice] = useState("");

  // Filters (US-16 AC7)
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [regionFilter, setRegionFilter] = useState("All");
  const [mealFilter, setMealFilter] = useState("All");

  // View Recipe Preview Modal (ADMIN - VIEW RECIPE MODAL)
  const [previewRecipe, setPreviewRecipe] = useState(null);

  // Add/Edit + Review Modal
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingRecipe, setEditingRecipe] = useState(null);
  const [editorTab, setEditorTab] = useState("edit"); // 'edit' | 'review'
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  // Confirmation modal (delete / seed)
  const [confirmConfig, setConfirmConfig] = useState({
    isOpen: false,
    title: "",
    message: "",
    confirmText: "Confirm",
    variant: "primary",
    onConfirm: () => {},
  });
  const [actionBusy, setActionBusy] = useState(false);

  const adminContext = useMemo(
    () => ({
      uid: user?.uid || "",
      displayName: user?.displayName || profile?.displayName || "Administrator",
      email: user?.email || profile?.email || "",
      role: profile?.role || "admin",
    }),
    [user, profile]
  );

  useEffect(() => {
    const unsub = subscribeRecipes(
      (list) => {
        setRecipes(list);
        setLoading(false);
        setErrorBanner("");
      },
      {
        includeDrafts: true,
        onError: (err) => {
          setErrorBanner(
            err?.message ||
              "Could not load recipes from Firebase. Verify Realtime Database rules are deployed."
          );
          setLoading(false);
        },
      }
    );
    return () => unsub();
  }, []);

  const stats = useMemo(() => {
    const published = recipes.filter((r) => r.status === "published").length;
    const drafts = recipes.length - published;
    const regions = new Set(recipes.map((r) => r.region).filter(Boolean)).size;
    return { total: recipes.length, published, drafts, regions };
  }, [recipes]);

  const filteredRecipes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return recipes.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (regionFilter !== "All" && r.region !== regionFilter) return false;
      if (mealFilter !== "All" && r.mealType !== mealFilter) return false;
      if (q) {
        const hay = `${r.title} ${r.description} ${r.region} ${r.mealType}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [recipes, search, statusFilter, regionFilter, mealFilter]);

  const openCreateModal = () => {
    setEditingRecipe(null);
    setForm({
      ...EMPTY_FORM,
      ingredients: [{ name: "", quantity: 1, unit: "pc" }],
      instructions: [""],
    });
    setEditorTab("edit");
    setFormError("");
    setEditorOpen(true);
  };

  const openEditModal = (recipe) => {
    setEditingRecipe(recipe);
    setForm({
      title: recipe.title || "",
      description: recipe.description || "",
      imageUrl: recipe.imageUrl || "",
      imageCredit: recipe.imageCredit || "",
      region: recipe.region || RECIPE_REGIONS[0],
      mealType: recipe.mealType || MEAL_TYPES[1],
      prepTimeMins: recipe.prepTimeMins ?? 15,
      cookTimeMins: recipe.cookTimeMins ?? 25,
      servings: recipe.servings ?? 4,
      caloriesPerServing: recipe.caloriesPerServing ?? 300,
      estimatedCostPhp: recipe.estimatedCostPhp ?? 150,
      difficulty: recipe.difficulty || "beginner",
      cookingMethod: recipe.cookingMethod || COOKING_METHODS[0],
      spiceLevel: recipe.spiceLevel || "Mild",
      vegTexture: recipe.vegTexture || "Balanced",
      dietaryTags: Array.isArray(recipe.dietaryTags) ? recipe.dietaryTags : [],
      comorbidityFriendly: Array.isArray(recipe.comorbidityFriendly)
        ? recipe.comorbidityFriendly
        : [],
      ingredients:
        Array.isArray(recipe.ingredients) && recipe.ingredients.length > 0
          ? recipe.ingredients.map((i) => ({ ...i }))
          : [{ name: "", quantity: 1, unit: "pc" }],
      instructions:
        Array.isArray(recipe.instructions) && recipe.instructions.length > 0
          ? [...recipe.instructions]
          : [""],
      status: recipe.status === "published" ? "published" : "draft",
    });
    setEditorTab("edit");
    setFormError("");
    setEditorOpen(true);
  };

  const toggleTag = (field, val) => {
    setForm((prev) => ({
      ...prev,
      [field]: prev[field].includes(val)
        ? prev[field].filter((x) => x !== val)
        : [...prev[field], val],
    }));
  };

  const updateIngredient = (idx, key, val) => {
    setForm((prev) => ({
      ...prev,
      ingredients: prev.ingredients.map((item, i) => (i === idx ? { ...item, [key]: val } : item)),
    }));
  };

  const addIngredientRow = () => {
    setForm((prev) => ({
      ...prev,
      ingredients: [...prev.ingredients, { name: "", quantity: 1, unit: "pc" }],
    }));
  };

  const removeIngredientRow = (idx) => {
    setForm((prev) => ({
      ...prev,
      ingredients:
        prev.ingredients.length > 1
          ? prev.ingredients.filter((_, i) => i !== idx)
          : [{ name: "", quantity: 1, unit: "pc" }],
    }));
  };

  const updateStep = (idx, val) => {
    setForm((prev) => ({
      ...prev,
      instructions: prev.instructions.map((s, i) => (i === idx ? val : s)),
    }));
  };

  const addStepRow = () => {
    setForm((prev) => ({ ...prev, instructions: [...prev.instructions, ""] }));
  };

  const removeStepRow = (idx) => {
    setForm((prev) => ({
      ...prev,
      instructions:
        prev.instructions.length > 1 ? prev.instructions.filter((_, i) => i !== idx) : [""],
    }));
  };

  const handleSave = async (targetStatus) => {
    setFormError("");
    setStatusNotice("");
    const payload = { ...form, status: targetStatus };
    const check = validateRecipeData(payload, { forPublish: targetStatus === "published" });
    if (!check.valid) {
      setFormError(check.errors[0]);
      return;
    }

    setSaving(true);
    try {
      if (editingRecipe) {
        await updateRecipe(editingRecipe.id, payload, editingRecipe, adminContext);
        setStatusNotice(
          `Updated "${payload.title.trim()}" (${targetStatus === "published" ? "Published" : "Saved as Draft"}).`
        );
      } else {
        await createRecipe(payload, adminContext);
        setStatusNotice(
          targetStatus === "published"
            ? `Created and published "${payload.title.trim()}".`
            : `Saved "${payload.title.trim()}" as a draft.`
        );
      }
      setEditorOpen(false);
    } catch (err) {
      setFormError(err.message || "Failed to save recipe. Check your Firebase permissions.");
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatusToggle = async (recipe) => {
    setErrorBanner("");
    setStatusNotice("");
    const nextStatus = recipe.status === "published" ? "draft" : "published";
    if (nextStatus === "published") {
      const check = validateRecipeData(recipe, { forPublish: true });
      if (!check.valid) {
        openEditModal(recipe);
        setFormError(`Cannot publish yet: ${check.errors[0]}`);
        return;
      }
    }
    try {
      await updateRecipe(recipe.id, { ...recipe, status: nextStatus }, recipe, adminContext);
      setStatusNotice(
        nextStatus === "published"
          ? `Published "${recipe.title}" to the live catalog.`
          : `Moved "${recipe.title}" back to Draft.`
      );
    } catch (err) {
      setErrorBanner(err.message || "Could not update recipe publication status.");
    }
  };

  const requestDelete = (recipe) => {
    setConfirmConfig({
      isOpen: true,
      title: "Delete Recipe",
      message: `Are you sure you want to permanently delete "${recipe.title}"? This action will be recorded in Super Admin Content Oversight logs.`,
      confirmText: "Delete Recipe",
      variant: "danger",
      onConfirm: async () => {
        setActionBusy(true);
        try {
          await deleteRecipe(recipe, adminContext);
          setStatusNotice(`Deleted "${recipe.title}".`);
        } catch (err) {
          setErrorBanner(err.message || "Failed to delete recipe.");
        } finally {
          setActionBusy(false);
          setConfirmConfig((p) => ({ ...p, isOpen: false }));
        }
      },
    });
  };

  const requestSeed = () => {
    setConfirmConfig({
      isOpen: true,
      title: "Seed 16 Starter Filipino Recipes",
      message:
        "This will add 16 curated Filipino homestyle recipes (Tinola, Monggo, Sinigang na Bangus, Pinakbet, Tortang Talong, Adobo sa Gata, and more) directly to Firebase Realtime Database without overwriting existing entries.",
      confirmText: "Seed Starter Recipes",
      variant: "primary",
      onConfirm: async () => {
        setActionBusy(true);
        setErrorBanner("");
        try {
          const added = await seedStarterRecipes(adminContext);
          setStatusNotice(
            added > 0
              ? `Seeded ${added} Filipino starter recipes into Firebase!`
              : "All 16 starter recipes are already present in Firebase."
          );
        } catch (err) {
          setErrorBanner(err.message || "Failed to seed starter recipes.");
        } finally {
          setActionBusy(false);
          setConfirmConfig((p) => ({ ...p, isOpen: false }));
        }
      },
    });
  };

  const publishValidation = useMemo(
    () => validateRecipeData(form, { forPublish: true }),
    [form]
  );

  return (
    <div className="space-y-6">
      {/* Header + Primary Actions */}
      <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-extrabold tracking-widest uppercase text-amber-700">
            US-16 · Centralized Filipino Recipe Database
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight mt-0.5">
            Recipe &amp; Content Management
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Add, review, edit, filter, publish, or keep incomplete Filipino recipes in draft status.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={requestSeed}
            className="h-11 px-4 rounded-2xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-extrabold transition-all cursor-pointer"
          >
            Seed Starter Recipes (16)
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="h-11 px-5 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white text-xs sm:text-sm font-extrabold shadow-sm transition-all cursor-pointer"
          >
            + Add New Recipe
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          ["Total Recipes", stats.total, "text-slate-900"],
          ["Published (Live)", stats.published, "text-emerald-700"],
          ["Drafts", stats.drafts, "text-amber-700"],
          ["Regions Covered", stats.regions, "text-indigo-700"],
        ].map(([label, val, color]) => (
          <div
            key={label}
            className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm"
          >
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              {label}
            </div>
            <div className={`text-2xl font-extrabold mt-1 ${color}`}>{val}</div>
          </div>
        ))}
      </div>

      {statusNotice && (
        <div
          role="status"
          className="px-4 py-3 rounded-2xl border border-emerald-200 bg-emerald-50 text-emerald-800 text-xs font-bold flex items-center justify-between"
        >
          <span>✓ {statusNotice}</span>
          <button
            type="button"
            onClick={() => setStatusNotice("")}
            className="text-emerald-700 font-extrabold cursor-pointer"
          >
            ×
          </button>
        </div>
      )}

      {errorBanner && (
        <div
          role="alert"
          className="px-4 py-3 rounded-2xl border border-red-200 bg-red-50 text-red-700 text-xs font-bold"
        >
          {errorBanner}
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-3xl p-4 sm:p-5 shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search recipes by title, description, or region..."
            className="md:col-span-5 h-11 px-4 bg-slate-50 focus:bg-white border border-slate-200 rounded-xl text-sm text-slate-900 outline-none focus:border-amber-500"
          />
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="md:col-span-2 h-11 px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 outline-none focus:border-amber-500 cursor-pointer"
          >
            <option value="all">All Status</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
          </select>
          <select
            aria-label="Filter by meal type"
            value={mealFilter}
            onChange={(e) => setMealFilter(e.target.value)}
            className="md:col-span-2 h-11 px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 outline-none focus:border-amber-500 cursor-pointer"
          >
            <option value="All">All Meals</option>
            {MEAL_TYPES.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by region"
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value)}
            className="md:col-span-3 h-11 px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 outline-none focus:border-amber-500 cursor-pointer"
          >
            <option value="All">All Regions</option>
            {RECIPE_REGIONS.map((reg) => (
              <option key={reg} value={reg}>
                {reg}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Recipes Table / List */}
      <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm font-semibold text-slate-500">
            Loading centralized recipe database…
          </div>
        ) : filteredRecipes.length === 0 ? (
          <div className="p-10 text-center">
            <h2 className="text-lg font-extrabold text-slate-900">
              {recipes.length === 0 ? "No recipes in Firebase yet" : "No recipes match your filters"}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-md mx-auto">
              {recipes.length === 0
                ? "Click 'Seed Starter Recipes (16)' to populate the database right away, or add a custom Filipino recipe."
                : "Try adjusting your search query, status, or region filter."}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredRecipes.map((recipe) => {
              const isPub = recipe.status === "published";
              return (
                <div
                  key={recipe.id}
                  className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-[#FAF8F4]/70 transition-colors"
                >
                  <div className="flex items-start gap-4 flex-1 min-w-0">
                    <button
                      type="button"
                      onClick={() => setPreviewRecipe(recipe)}
                      aria-label={`Preview ${recipe.title}`}
                      className="w-20 h-20 rounded-2xl overflow-hidden shrink-0 cursor-pointer border border-slate-200/80"
                    >
                      <RecipeCover
                        recipe={recipe}
                        className="w-20 h-20"
                        roundedClass="rounded-none"
                        showBadges={false}
                      />
                    </button>

                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider ${
                            isPub
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {isPub ? "● Published" : "○ Draft"}
                        </span>
                        <span className="text-xs font-bold text-slate-500">{recipe.mealType}</span>
                        <span className="text-slate-300">·</span>
                        <span className="text-xs font-semibold text-slate-500">{recipe.region}</span>
                      </div>
                      <h3 className="text-base font-extrabold text-slate-900 truncate">
                        {recipe.title}
                      </h3>
                      <p className="text-xs text-slate-500 line-clamp-1 mt-0.5">
                        {recipe.description || "No description yet (draft)"}
                      </p>
                      <div className="flex flex-wrap items-center gap-3 mt-2 text-[11.5px] font-semibold text-slate-600">
                        <span>{recipe.caloriesPerServing || 0} kcal</span>
                        <span>₱{recipe.estimatedCostPhp || 0}</span>
                        <span>{(recipe.ingredients || []).length} ingredients</span>
                        <span>{(recipe.instructions || []).length} steps</span>
                        {recipe.updatedByName && (
                          <span className="text-slate-400">Updated by {recipe.updatedByName}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setPreviewRecipe(recipe)}
                      className="h-9 px-3 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
                    >
                      View
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(recipe)}
                      className="h-9 px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-colors cursor-pointer"
                    >
                      Edit / Review
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickStatusToggle(recipe)}
                      className={`h-9 px-3.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                        isPub
                          ? "bg-amber-50 hover:bg-amber-100 border-amber-200 text-amber-800"
                          : "bg-emerald-50 hover:bg-emerald-100 border-emerald-200 text-emerald-800"
                      }`}
                    >
                      {isPub ? "Move to Draft" : "Publish"}
                    </button>
                    <button
                      type="button"
                      onClick={() => requestDelete(recipe)}
                      className="h-9 px-3.5 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-xs font-bold transition-colors cursor-pointer"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add / Edit + Review Before Publish Modal */}
      {editorOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-sm animate-fade-in"
            onClick={() => !saving && setEditorOpen(false)}
            role="presentation"
          >
            <div
              className="w-full max-w-[780px] max-h-[92vh] overflow-y-auto bg-white border border-slate-200 rounded-3xl shadow-2xl p-6 sm:p-7 animate-scale-in"
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-xl font-extrabold text-slate-900">
                    {editingRecipe ? "Edit Recipe" : "Add New Filipino Recipe"}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Save incomplete work as a Draft, or review and Publish to KusinApp Web &amp; Mobile.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setEditorOpen(false)}
                  className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 grid place-items-center cursor-pointer"
                >
                  ×
                </button>
              </div>

              {/* Edit vs Review Before Publish Switcher (US-16 AC2) */}
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-2xl mb-5">
                <button
                  type="button"
                  onClick={() => setEditorTab("edit")}
                  className={`py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                    editorTab === "edit"
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  1. Edit Details
                </button>
                <button
                  type="button"
                  onClick={() => setEditorTab("review")}
                  className={`py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                    editorTab === "review"
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  2. Review Before Publishing
                </button>
              </div>

              {formError && (
                <div
                  role="alert"
                  className="mb-4 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold"
                >
                  {formError}
                </div>
              )}

              {editorTab === "edit" ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                        Recipe Title *
                      </label>
                      <input
                        type="text"
                        value={form.title}
                        onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                        placeholder="e.g., Sinigang na Baboy sa Kamias"
                        className="w-full h-11 px-3.5 bg-slate-50 focus:bg-white border border-slate-200 rounded-xl text-sm text-slate-900 outline-none focus:border-amber-500"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                        Description
                      </label>
                      <textarea
                        rows={2}
                        value={form.description}
                        onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                        placeholder="Short overview of flavors, ingredients, and nutrition highlights..."
                        className="w-full p-3 bg-slate-50 focus:bg-white border border-slate-200 rounded-xl text-sm text-slate-900 outline-none focus:border-amber-500"
                      />
                    </div>

                    {/* Cover Image URL + Live Preview (with automatic fallback cover) */}
                    <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-12 gap-3 p-3.5 rounded-2xl bg-[#FAF8F4] border border-slate-200/80">
                      <div className="sm:col-span-8 space-y-2.5">
                        <div>
                          <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                            Cover Photo URL (Optional)
                          </label>
                          <input
                            type="url"
                            value={form.imageUrl}
                            onChange={(e) => setForm((p) => ({ ...p, imageUrl: e.target.value }))}
                            placeholder="https://upload.wikimedia.org/... (leave blank for default cover)"
                            className="w-full h-10 px-3 bg-white border border-slate-200 rounded-xl text-xs text-slate-900 outline-none focus:border-amber-500"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                            Photo Credit / Source (Optional)
                          </label>
                          <input
                            type="text"
                            value={form.imageCredit}
                            onChange={(e) => setForm((p) => ({ ...p, imageCredit: e.target.value }))}
                            placeholder="e.g., Photo: Wikimedia Commons (CC BY-SA 4.0)"
                            className="w-full h-9 px-3 bg-white border border-slate-200 rounded-xl text-xs text-slate-900 outline-none focus:border-amber-500"
                          />
                        </div>
                      </div>
                      <div className="sm:col-span-4 flex flex-col">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                          Live Preview
                        </span>
                        <RecipeCover
                          recipe={form}
                          className="h-28 w-full flex-1"
                          roundedClass="rounded-xl"
                          showBadges={false}
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                        Region
                      </label>
                      <select
                        value={form.region}
                        onChange={(e) => setForm((p) => ({ ...p, region: e.target.value }))}
                        className="w-full h-11 px-3 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 outline-none focus:border-amber-500"
                      >
                        {RECIPE_REGIONS.map((reg) => (
                          <option key={reg} value={reg}>
                            {reg}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                        Meal Type
                      </label>
                      <select
                        value={form.mealType}
                        onChange={(e) => setForm((p) => ({ ...p, mealType: e.target.value }))}
                        className="w-full h-11 px-3 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 outline-none focus:border-amber-500"
                      >
                        {MEAL_TYPES.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Numeric Metrics */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                    {[
                      ["prepTimeMins", "Prep (min)"],
                      ["cookTimeMins", "Cook (min)"],
                      ["servings", "Servings"],
                      ["caloriesPerServing", "kcal / srv"],
                      ["estimatedCostPhp", "Est. PHP"],
                    ].map(([key, label]) => (
                      <div key={key}>
                        <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                          {label}
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={form[key]}
                          onChange={(e) => setForm((p) => ({ ...p, [key]: e.target.value }))}
                          className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-900 outline-none focus:border-amber-500"
                        />
                      </div>
                    ))}
                  </div>

                  {/* Cooking Attributes */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                        Difficulty
                      </label>
                      <select
                        value={form.difficulty}
                        onChange={(e) => setForm((p) => ({ ...p, difficulty: e.target.value }))}
                        className="w-full h-10 px-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800"
                      >
                        {DIFFICULTY_LEVELS.map((d) => (
                          <option key={d.value} value={d.value}>
                            {d.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                        Method
                      </label>
                      <select
                        value={form.cookingMethod}
                        onChange={(e) => setForm((p) => ({ ...p, cookingMethod: e.target.value }))}
                        className="w-full h-10 px-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800"
                      >
                        {COOKING_METHODS.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                        Spice Level
                      </label>
                      <select
                        value={form.spiceLevel}
                        onChange={(e) => setForm((p) => ({ ...p, spiceLevel: e.target.value }))}
                        className="w-full h-10 px-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800"
                      >
                        {["Mild", "Medium", "Spicy"].map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                        Veg Texture
                      </label>
                      <select
                        value={form.vegTexture}
                        onChange={(e) => setForm((p) => ({ ...p, vegTexture: e.target.value }))}
                        className="w-full h-10 px-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800"
                      >
                        {["Crisp-Tender", "Balanced", "Soft"].map((v) => (
                          <option key={v} value={v}>
                            {v}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Dietary & Comorbidity Tags */}
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1.5">
                      Dietary Tags
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {DIETARY_TAG_OPTIONS.map((tag) => {
                        const sel = form.dietaryTags.includes(tag);
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => toggleTag("dietaryTags", tag)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                              sel
                                ? "bg-emerald-50 border-emerald-500 text-emerald-800"
                                : "bg-white border-slate-200 text-slate-600"
                            }`}
                          >
                            {sel ? "✓ " : ""}
                            {tag}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1.5">
                      Health-Condition Friendly
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {COMORBIDITY_OPTIONS.map((c) => {
                        const sel = form.comorbidityFriendly.includes(c.id);
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => toggleTag("comorbidityFriendly", c.id)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                              sel
                                ? "bg-amber-50 border-amber-500 text-amber-800"
                                : "bg-white border-slate-200 text-slate-600"
                            }`}
                          >
                            {sel ? "✓ " : ""}
                            {c.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Dynamic Ingredients List */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-bold uppercase text-slate-700">
                        Ingredients
                      </label>
                      <button
                        type="button"
                        onClick={addIngredientRow}
                        className="text-xs font-extrabold text-amber-700 hover:underline cursor-pointer"
                      >
                        + Add Ingredient
                      </button>
                    </div>
                    <div className="space-y-2">
                      {form.ingredients.map((ing, idx) => (
                        <div key={idx} className="grid grid-cols-12 gap-2">
                          <input
                            type="text"
                            value={ing.name}
                            onChange={(e) => updateIngredient(idx, "name", e.target.value)}
                            placeholder="Ingredient name (e.g., Chicken breast)"
                            className="col-span-6 h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900"
                          />
                          <input
                            type="number"
                            step="any"
                            value={ing.quantity}
                            onChange={(e) => updateIngredient(idx, "quantity", e.target.value)}
                            placeholder="Qty"
                            className="col-span-2 h-10 px-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900"
                          />
                          <input
                            type="text"
                            value={ing.unit}
                            onChange={(e) => updateIngredient(idx, "unit", e.target.value)}
                            placeholder="Unit (g/pc/cup)"
                            className="col-span-3 h-10 px-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900"
                          />
                          <button
                            type="button"
                            onClick={() => removeIngredientRow(idx)}
                            className="col-span-1 h-10 rounded-xl bg-red-50 text-red-600 font-bold text-sm cursor-pointer"
                            aria-label="Remove ingredient"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Dynamic Instructions List */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-bold uppercase text-slate-700">
                        Cooking Instructions
                      </label>
                      <button
                        type="button"
                        onClick={addStepRow}
                        className="text-xs font-extrabold text-amber-700 hover:underline cursor-pointer"
                      >
                        + Add Step
                      </button>
                    </div>
                    <div className="space-y-2">
                      {form.instructions.map((stepText, idx) => (
                        <div key={idx} className="flex items-start gap-2">
                          <span className="w-6 h-6 rounded-full bg-amber-100 text-amber-800 text-xs font-extrabold grid place-items-center shrink-0 mt-2">
                            {idx + 1}
                          </span>
                          <input
                            type="text"
                            value={stepText}
                            onChange={(e) => updateStep(idx, e.target.value)}
                            placeholder={`Step ${idx + 1} instruction...`}
                            className="flex-1 h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900"
                          />
                          <button
                            type="button"
                            onClick={() => removeStepRow(idx)}
                            className="w-9 h-10 rounded-xl bg-red-50 text-red-600 font-bold text-sm cursor-pointer"
                            aria-label="Remove step"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                /* REVIEW BEFORE PUBLISHING TAB (US-16 AC2) */
                <div className="space-y-4">
                  <div
                    className={`p-4 rounded-2xl border text-xs ${
                      publishValidation.valid
                        ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                        : "bg-amber-50 border-amber-200 text-amber-900"
                    }`}
                  >
                    {publishValidation.valid ? (
                      <strong>✓ Ready to Publish! All required recipe fields are complete.</strong>
                    ) : (
                      <div>
                        <strong>Incomplete for Publishing (can still be saved as Draft):</strong>
                        <ul className="list-disc pl-5 mt-1 space-y-0.5">
                          {publishValidation.errors.map((e) => (
                            <li key={e}>{e}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-[#FAF8F4] overflow-hidden">
                    <RecipeCover recipe={form} className="h-44" roundedClass="rounded-none" />
                    <div className="p-5">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-amber-700 mb-1">
                        <span>{form.mealType}</span>
                        <span>•</span>
                        <span>{form.region}</span>
                        <span>•</span>
                        <span>{form.caloriesPerServing} kcal / serving</span>
                        <span>•</span>
                        <span>₱{form.estimatedCostPhp}</span>
                      </div>
                      <h3 className="text-xl font-extrabold text-slate-900">
                        {form.title || "Untitled Recipe"}
                      </h3>
                      <p className="text-sm text-slate-600 mt-1">
                        {form.description || "No description provided yet."}
                      </p>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
                        <div>
                          <div className="text-xs font-extrabold uppercase text-slate-700 mb-1.5">
                            Ingredients
                          </div>
                          <ul className="space-y-1 text-xs text-slate-700">
                            {form.ingredients
                              .filter((i) => i.name.trim())
                              .map((i, idx) => (
                                <li key={idx}>
                                  • {i.quantity} {i.unit} {i.name}
                                </li>
                              ))}
                          </ul>
                        </div>
                        <div>
                          <div className="text-xs font-extrabold uppercase text-slate-700 mb-1.5">
                            Steps
                          </div>
                          <ol className="space-y-1 text-xs text-slate-700 list-decimal pl-4">
                            {form.instructions
                              .filter((s) => s.trim())
                              .map((s, idx) => (
                                <li key={idx}>{s}</li>
                              ))}
                          </ol>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Footer Actions: Save as Draft vs Publish */}
              <div className="flex flex-wrap items-center justify-end gap-2.5 mt-6 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setEditorOpen(false)}
                  className="h-11 px-4 rounded-full bg-white border border-slate-200 text-slate-600 text-xs font-extrabold hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSave("draft")}
                  className="h-11 px-5 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold disabled:opacity-50 cursor-pointer"
                >
                  {saving ? "Saving..." : "Save as Draft"}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSave("published")}
                  className="h-11 px-5 rounded-full bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold shadow-sm disabled:opacity-50 cursor-pointer"
                >
                  {saving ? "Publishing..." : "Publish Recipe"}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      <RecipeDetailModal
        recipe={previewRecipe}
        onClose={() => setPreviewRecipe(null)}
        readOnly={true}
      />

      <ConfirmationModal
        isOpen={confirmConfig.isOpen}
        onClose={() => setConfirmConfig((p) => ({ ...p, isOpen: false }))}
        onConfirm={confirmConfig.onConfirm}
        title={confirmConfig.title}
        message={confirmConfig.message}
        confirmText={confirmConfig.confirmText}
        variant={confirmConfig.variant}
        isLoading={actionBusy}
      />
    </div>
  );
}
