import { useEffect, useMemo, useRef, useState } from "react";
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
import useModalFocusTrap from "../../hooks/useModalFocusTrap";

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

const SHORT_DIFFICULTY = {
  beginner: "Easy",
  intermediate: "Medium",
  advanced: "Hard",
};

function getPerServingCost(recipe) {
  return Math.max(
    15,
    Math.round((Number(recipe.estimatedCostPhp) || 0) / Math.max(1, Number(recipe.servings) || 2))
  );
}

function getBudgetTier(recipe) {
  const perPax = getPerServingCost(recipe);
  if (perPax <= 65) return { key: "tipid", label: "Tipid", perPax };
  if (perPax <= 115) return { key: "standard", label: "Standard", perPax };
  return { key: "fiesta", label: "Fiesta", perPax };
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

const WIZARD_STEPS = [
  [1, "Basic Info"],
  [2, "Ingredients"],
  [3, "Steps & Photo"],
  [4, "Review"],
];

/**
 * Admin Recipe Management (US-16) with bulk actions, sortable table columns,
 * missing-photo filter, keyboard shortcuts (/ search, N new), and validated 4-step Wizard.
 */
export default function AdminRecipeManager({
  user,
  profile,
  initialStatusFilter = "all",
  initialPhotoFilter = "all",
}) {
  const [recipes, setRecipes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState("table");

  const [search, setSearch] = useState("");
  const [regionFilter, setRegionFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState(initialStatusFilter || "all");
  const [photoFilter, setPhotoFilter] = useState(initialPhotoFilter || "all");
  const [difficultyFilter, setDifficultyFilter] = useState("all");
  const [budgetFilter, setBudgetFilter] = useState("all");

  const [sortField, setSortField] = useState("title");
  const [sortDir, setSortDir] = useState("asc");
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkBusy, setBulkBusy] = useState(false);

  const [banner, setBanner] = useState({ type: "", text: "" });
  const [seeding, setSeeding] = useState(false);
  const [togglingId, setTogglingId] = useState("");

  // 4-step Add/Edit Modal state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [isDirty, setIsDirty] = useState(false);
  const [wizardStep, setWizardStep] = useState(1);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const [previewRecipe, setPreviewRecipe] = useState(null);
  const searchInputRef = useRef(null);

  const [confirmState, setConfirmState] = useState({
    isOpen: false,
    title: "",
    message: "",
    confirmText: "Confirm",
    variant: "primary",
    onConfirm: null,
  });

  const requestCloseEditor = () => {
    if (saving) return;
    if (isDirty) {
      setConfirmState({
        isOpen: true,
        title: "Discard unsaved changes?",
        message: "You have unsaved edits in this recipe form. Close without saving?",
        confirmText: "Discard",
        variant: "danger",
        onConfirm: () => {
          setConfirmState((p) => ({ ...p, isOpen: false }));
          setEditorOpen(false);
          setIsDirty(false);
        },
      });
      return;
    }
    setEditorOpen(false);
  };

  const wizardModalRef = useModalFocusTrap({
    isOpen: editorOpen && !confirmState.isOpen,
    onClose: requestCloseEditor,
    closeOnEscape: !saving,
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
    const missingPhoto = recipes.filter((r) => !r.imageUrl).length;
    return { total: recipes.length, published, drafts: recipes.length - published, missingPhoto };
  }, [recipes]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = recipes.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (photoFilter === "missing" && Boolean(r.imageUrl)) return false;
      if (photoFilter === "has_photo" && !r.imageUrl) return false;
      if (regionFilter !== "all" && r.region !== regionFilter) return false;
      if (difficultyFilter !== "all" && r.difficulty !== difficultyFilter) return false;
      if (budgetFilter !== "all" && getBudgetTier(r).key !== budgetFilter) return false;
      if (!q) return true;
      return `${r.title} ${r.region} ${r.mealType} ${r.cookingMethod}`.toLowerCase().includes(q);
    });

    const dir = sortDir === "desc" ? -1 : 1;
    list.sort((a, b) => {
      if (sortField === "budget") {
        return (getPerServingCost(a) - getPerServingCost(b)) * dir;
      }
      if (sortField === "status") {
        return String(a.status || "").localeCompare(String(b.status || "")) * dir;
      }
      if (sortField === "updated") {
        const at = Number(a.updatedAt || a.createdAt || 0);
        const bt = Number(b.updatedAt || b.createdAt || 0);
        return (at - bt) * dir;
      }
      return String(a.title || "").localeCompare(String(b.title || "")) * dir;
    });

    return list;
  }, [
    recipes,
    search,
    regionFilter,
    statusFilter,
    photoFilter,
    difficultyFilter,
    budgetFilter,
    sortField,
    sortDir,
  ]);

  const visibleSelectedIds = useMemo(() => {
    const visibleSet = new Set(filtered.map((r) => r.id));
    return selectedIds.filter((id) => visibleSet.has(id));
  }, [filtered, selectedIds]);

  const allVisibleSelected =
    filtered.length > 0 && visibleSelectedIds.length === filtered.length;

  const toggleSort = (field) => {
    if (sortField === field) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir(field === "updated" ? "desc" : "asc");
    }
  };

  const resetFilters = () => {
    setSearch("");
    setRegionFilter("all");
    setStatusFilter("all");
    setPhotoFilter("all");
    setDifficultyFilter("all");
    setBudgetFilter("all");
  };

  const updateFormField = (updater) => {
    setIsDirty(true);
    setForm(updater);
  };

  const openCreateModal = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setIsDirty(false);
    setWizardStep(1);
    setFormError("");
    setEditorOpen(true);
  };

  // Keyboard shortcuts: "/" focuses search, "n" opens New Recipe wizard
  useEffect(() => {
    const onKeyDown = (e) => {
      if (editorOpen || previewRecipe || confirmState.isOpen) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target?.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || e.target?.isContentEditable) {
        return;
      }
      if (e.key === "/") {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key.toLowerCase() === "n") {
        e.preventDefault();
        openCreateModal();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editorOpen, previewRecipe, confirmState.isOpen]);

  const handleBulkExport = () => {
    const headers = [
      "Title",
      "Region",
      "Method",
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
      r.cookingMethod || "",
      r.mealType,
      SHORT_DIFFICULTY[r.difficulty] || r.difficulty,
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
    setIsDirty(false);
    setWizardStep(1);
    setFormError("");
    setEditorOpen(true);
  };

  const toggleFormArray = (field, val) => {
    updateFormField((prev) => {
      const list = prev[field] || [];
      return {
        ...prev,
        [field]: list.includes(val) ? list.filter((x) => x !== val) : [...list, val],
      };
    });
  };

  const updateIngredient = (idx, key, val) => {
    updateFormField((prev) => {
      const next = [...prev.ingredients];
      next[idx] = { ...next[idx], [key]: val };
      return { ...prev, ingredients: next };
    });
  };

  const addIngredientRow = () =>
    updateFormField((prev) => ({
      ...prev,
      ingredients: [...prev.ingredients, { name: "", quantity: 1, unit: "pc" }],
    }));

  const removeIngredientRow = (idx) =>
    updateFormField((prev) => ({
      ...prev,
      ingredients:
        prev.ingredients.length > 1
          ? prev.ingredients.filter((_, i) => i !== idx)
          : [{ name: "", quantity: 1, unit: "pc" }],
    }));

  const updateInstruction = (idx, val) => {
    updateFormField((prev) => {
      const next = [...prev.instructions];
      next[idx] = val;
      return { ...prev, instructions: next };
    });
  };

  const addInstructionRow = () =>
    updateFormField((prev) => ({ ...prev, instructions: [...prev.instructions, ""] }));

  const removeInstructionRow = (idx) =>
    updateFormField((prev) => ({
      ...prev,
      instructions:
        prev.instructions.length > 1 ? prev.instructions.filter((_, i) => i !== idx) : [""],
    }));

  const validateSingleStep = (stepNum) => {
    if (stepNum === 1) {
      if (!form.title.trim() || form.title.trim().length < 2) {
        return "Please enter a recipe title (at least 2 characters) before continuing.";
      }
      if (Number(form.servings) < 1) {
        return "Servings must be at least 1 pax.";
      }
    }
    if (stepNum === 2) {
      if (form.ingredients.filter((i) => i.name.trim()).length === 0) {
        return "Add at least one ingredient before moving to cooking instructions.";
      }
    }
    if (stepNum === 3) {
      if (form.instructions.filter((s) => s.trim()).length === 0) {
        return "Add at least one cooking instruction step before reviewing.";
      }
    }
    return "";
  };

  const handleGoToWizardStep = (targetStep) => {
    setFormError("");
    if (targetStep <= wizardStep) {
      setWizardStep(targetStep);
      return;
    }
    for (let s = wizardStep; s < targetStep; s += 1) {
      const err = validateSingleStep(s);
      if (err) {
        setWizardStep(s);
        setFormError(err);
        return;
      }
    }
    setWizardStep(targetStep);
  };

  const handleNextWizardStep = () => {
    handleGoToWizardStep(Math.min(4, wizardStep + 1));
  };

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
      setIsDirty(false);
      setEditorOpen(false);
    } catch (err) {
      setFormError(err.message || "Failed to save recipe.");
    } finally {
      setSaving(false);
    }
  };

  const handleQuickToggleStatus = async (recipe) => {
    if (togglingId) return;
    const nextStatus = recipe.status === "published" ? "draft" : "published";
    if (nextStatus === "published") {
      const check = validateRecipeData(recipe, { forPublish: true });
      if (!check.valid) {
        setBanner({
          type: "error",
          text: `Cannot publish "${recipe.title}": ${check.errors[0]}`,
        });
        return;
      }
    }
    setTogglingId(recipe.id);
    try {
      await updateRecipe(recipe.id, { ...recipe, status: nextStatus }, recipe, adminContext);
      setBanner({
        type: "success",
        text: `"${recipe.title}" is now ${nextStatus === "published" ? "Published" : "Draft"}.`,
      });
    } catch (err) {
      setBanner({ type: "error", text: err.message || "Could not update status." });
    } finally {
      setTogglingId("");
    }
  };

  const handleBulkStatus = async (targetStatus) => {
    if (bulkBusy || visibleSelectedIds.length === 0) return;
    setBulkBusy(true);
    let updatedCount = 0;
    const skipped = [];
    try {
      for (const id of visibleSelectedIds) {
        const recipe = recipes.find((r) => r.id === id);
        if (!recipe || recipe.status === targetStatus) continue;
        if (targetStatus === "published") {
          const check = validateRecipeData(recipe, { forPublish: true });
          if (!check.valid) {
            skipped.push(recipe.title);
            continue;
          }
        }
        await updateRecipe(recipe.id, { ...recipe, status: targetStatus }, recipe, adminContext);
        updatedCount += 1;
      }
      setSelectedIds([]);
      setBanner({
        type: skipped.length > 0 && updatedCount === 0 ? "error" : "success",
        text:
          skipped.length > 0
            ? `Updated ${updatedCount} recipe(s). Skipped ${skipped.length} incomplete draft(s): ${skipped.slice(0, 2).join(", ")}.`
            : `Updated ${updatedCount} recipe(s) to ${targetStatus === "published" ? "Published" : "Draft"}.`,
      });
    } catch (err) {
      setBanner({ type: "error", text: err.message || "Bulk update failed." });
    } finally {
      setBulkBusy(false);
    }
  };

  const requestBulkDelete = () => {
    if (visibleSelectedIds.length === 0) return;
    const count = visibleSelectedIds.length;
    setConfirmState({
      isOpen: true,
      title: `Delete ${count} selected ${count === 1 ? "recipe" : "recipes"}?`,
      message:
        "This permanently removes the selected recipes from Firebase and logs each removal in Activity Logs.",
      confirmText: `Delete ${count}`,
      variant: "danger",
      onConfirm: async () => {
        setBulkBusy(true);
        try {
          for (const id of visibleSelectedIds) {
            const recipe = recipes.find((r) => r.id === id);
            if (recipe) await deleteRecipe(recipe, adminContext);
          }
          setSelectedIds([]);
          setBanner({ type: "success", text: `Deleted ${count} selected recipe(s).` });
        } catch (err) {
          setBanner({ type: "error", text: err.message || "Bulk delete failed." });
        } finally {
          setBulkBusy(false);
          setConfirmState((p) => ({ ...p, isOpen: false }));
        }
      },
    });
  };

  const handleSeedStarter = async () => {
    setSeeding(true);
    setBanner({ type: "", text: "" });
    try {
      const res = await seedStarterRecipes(adminContext);
      setBanner({
        type: "success",
        text: res?.seeded
          ? `Seeded ${res.count} starter Filipino recipes with verified Wikimedia photography.`
          : "Recipe database already contains all starter recipes.",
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
          setSelectedIds((prev) => prev.filter((id) => id !== recipe.id));
          setBanner({ type: "success", text: `Deleted "${recipe.title}".` });
        } catch (err) {
          setBanner({ type: "error", text: err.message || "Failed to delete recipe." });
        } finally {
          setConfirmState((p) => ({ ...p, isOpen: false }));
        }
      },
    });
  };

  const toggleRowSelection = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleAllVisible = () => {
    if (allVisibleSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filtered.map((r) => r.id));
    }
  };

  const sortIndicator = (field) => {
    if (sortField !== field) return "";
    return sortDir === "asc" ? " ↑" : " ↓";
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-[#1C1917] tracking-tight">
            Recipe Management
          </h1>
          <p className="text-xs sm:text-sm text-[#57534E] mt-0.5 tabular-nums">
            {stats.total} recipes · {stats.published} published · {stats.drafts} drafts
            {stats.missingPhoto > 0 ? ` · ${stats.missingPhoto} missing photo` : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {recipes.length < 18 && (
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeedStarter}
              className="h-10 px-4 rounded-full bg-[#FDF8EE] hover:bg-[#FEF3C7] border border-[#F59E0B] text-xs font-bold text-[#92400E] cursor-pointer disabled:opacity-50"
            >
              {seeding ? "Seeding..." : "Seed Starter Recipes"}
            </button>
          )}
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={handleBulkExport}
            className="h-10 px-4 rounded-full bg-white hover:bg-[#FAF7F2] border border-[#D6CEC0] text-xs font-bold text-[#1C1917] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
          >
            <svg
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.1"
              aria-hidden="true"
            >
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="h-10 px-4 rounded-full btn-amber text-xs font-bold inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
          >
            <span aria-hidden="true">+</span>
            <span>Add Recipe</span>
          </button>
        </div>
      </div>

      {banner.text && (
        <div
          role={banner.type === "error" ? "alert" : "status"}
          className={`px-4 py-3 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 ${
            banner.type === "error"
              ? "bg-red-50 border-red-200 text-red-700"
              : "bg-emerald-50 border-emerald-200 text-emerald-800"
          }`}
        >
          <span>{banner.text}</span>
          <button
            type="button"
            aria-label="Dismiss message"
            onClick={() => setBanner({ type: "", text: "" })}
            className="w-8 h-8 grid place-items-center bg-transparent border-0 text-current font-bold cursor-pointer"
          >
            ×
          </button>
        </div>
      )}

      {/* Unified Filter Bar */}
      <div className="bg-white border border-[#EAE4D8] rounded-xl p-4 space-y-3 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-[440px]">
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#57534E"
              strokeWidth="2.1"
              aria-hidden="true"
              className="absolute left-3 top-1/2 -translate-y-1/2"
            >
              <circle cx="11" cy="11" r="7" />
              <line x1="20" y1="20" x2="16.65" y2="16.65" />
            </svg>
            <input
              ref={searchInputRef}
              type="search"
              aria-label="Search admin recipes"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search recipes by title, region, or method..."
              className="w-full h-10 pl-9 pr-3 rounded-lg bg-[#FAF7F2] focus:bg-white border border-[#EAE4D8] focus:border-[#F59E0B] text-xs text-[#1C1917] placeholder:text-[#57534E] outline-none"
            />
          </div>

          <div className="flex items-center gap-3 self-start sm:self-auto">
            <span className="hidden lg:inline text-xs text-[#57534E]">
              Shortcuts: <kbd className="px-1.5 py-0.5 rounded bg-[#FAF7F2] border border-[#EAE4D8] font-mono">/</kbd> search ·{" "}
              <kbd className="px-1.5 py-0.5 rounded bg-[#FAF7F2] border border-[#EAE4D8] font-mono">N</kbd> new
            </span>
            <div className="inline-flex p-0.5 rounded-lg bg-[#FAF7F2] border border-[#EAE4D8]">
              <button
                type="button"
                aria-pressed={viewMode === "table"}
                onClick={() => setViewMode("table")}
                className={`h-9 px-3 rounded-md text-xs font-bold transition-colors cursor-pointer border-0 ${
                  viewMode === "table"
                    ? "bg-white text-[#1C1917] shadow-sm"
                    : "bg-transparent text-[#57534E]"
                }`}
              >
                Table
              </button>
              <button
                type="button"
                aria-pressed={viewMode === "cards"}
                onClick={() => setViewMode("cards")}
                className={`h-9 px-3 rounded-md text-xs font-bold transition-colors cursor-pointer border-0 ${
                  viewMode === "cards"
                    ? "bg-white text-[#1C1917] shadow-sm"
                    : "bg-transparent text-[#57534E]"
                }`}
              >
                Cards
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 px-2.5 rounded-lg bg-white border border-[#D6CEC0] text-xs font-medium text-[#1C1917] outline-none focus:border-[#F59E0B] cursor-pointer"
          >
            <option value="all">Status: All</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
          </select>

          <select
            aria-label="Filter by photo coverage"
            value={photoFilter}
            onChange={(e) => setPhotoFilter(e.target.value)}
            className="h-9 px-2.5 rounded-lg bg-white border border-[#D6CEC0] text-xs font-medium text-[#1C1917] outline-none focus:border-[#F59E0B] cursor-pointer"
          >
            <option value="all">Photo: All</option>
            <option value="missing">Missing Photo</option>
            <option value="has_photo">Has Cover Photo</option>
          </select>

          <select
            aria-label="Filter by region"
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value)}
            className="h-9 px-2.5 rounded-lg bg-white border border-[#D6CEC0] text-xs font-medium text-[#1C1917] outline-none focus:border-[#F59E0B] cursor-pointer"
          >
            <option value="all">Region: All</option>
            {RECIPE_REGIONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by difficulty"
            value={difficultyFilter}
            onChange={(e) => setDifficultyFilter(e.target.value)}
            className="h-9 px-2.5 rounded-lg bg-white border border-[#D6CEC0] text-xs font-medium text-[#1C1917] outline-none focus:border-[#F59E0B] cursor-pointer"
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
            className="h-9 px-2.5 rounded-lg bg-white border border-[#D6CEC0] text-xs font-medium text-[#1C1917] outline-none focus:border-[#F59E0B] cursor-pointer"
          >
            <option value="all">Budget: All</option>
            <option value="tipid">Tipid (≤ ₱65/pax)</option>
            <option value="standard">Standard (₱66–₱115)</option>
            <option value="fiesta">Fiesta (₱115+)</option>
          </select>

          <button
            type="button"
            onClick={resetFilters}
            className="h-9 px-2.5 text-xs font-semibold text-[#57534E] hover:text-[#1C1917] bg-transparent border-0 cursor-pointer"
          >
            Reset
          </button>
        </div>
      </div>

      {/* Bulk Action Bar */}
      {visibleSelectedIds.length > 0 && viewMode === "table" && (
        <div className="bg-[#FDF8EE] border border-[#F59E0B] rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-bold text-[#92400E] tabular-nums">
            {visibleSelectedIds.length}{" "}
            {visibleSelectedIds.length === 1 ? "recipe" : "recipes"} selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => handleBulkStatus("published")}
              className="h-9 px-3.5 rounded-lg bg-white border border-[#D6CEC0] hover:border-[#F59E0B] text-xs font-bold text-[#1C1917] cursor-pointer disabled:opacity-50"
            >
              Publish Selected
            </button>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => handleBulkStatus("draft")}
              className="h-9 px-3.5 rounded-lg bg-white border border-[#D6CEC0] hover:border-[#F59E0B] text-xs font-bold text-[#1C1917] cursor-pointer disabled:opacity-50"
            >
              Move to Draft
            </button>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={requestBulkDelete}
              className="h-9 px-3.5 rounded-lg bg-red-50 border border-red-200 hover:bg-red-100 text-xs font-bold text-red-700 cursor-pointer disabled:opacity-50"
            >
              Delete Selected
            </button>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => setSelectedIds([])}
              className="h-9 px-2.5 text-xs font-semibold text-[#57534E] hover:text-[#1C1917] bg-transparent border-0 cursor-pointer"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Table View / Cards View */}
      {loading ? (
        <div className="bg-white border border-[#EAE4D8] rounded-xl p-10 text-center text-xs text-[#57534E]">
          Loading recipes...
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-[#EAE4D8] rounded-xl p-12 text-center">
          <div className="text-sm font-bold text-[#1C1917]">No recipes matched</div>
          <p className="text-xs text-[#57534E] mt-1">
            Add a new Filipino recipe or reset your active filters.
          </p>
        </div>
      ) : viewMode === "table" ? (
        <div className="bg-white border border-[#EAE4D8] rounded-xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#EAE4D8] bg-[#FAF7F2] text-xs font-bold text-[#57534E]">
                  <th className="py-3 pl-4 pr-2 w-10">
                    <input
                      type="checkbox"
                      aria-label="Select all visible recipes"
                      checked={allVisibleSelected}
                      onChange={toggleAllVisible}
                      className="w-4 h-4 accent-[#B45309] cursor-pointer"
                    />
                  </th>
                  <th className="py-3 px-3">
                    <button
                      type="button"
                      onClick={() => toggleSort("title")}
                      className="bg-transparent border-0 p-0 font-bold text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                    >
                      Recipe{sortIndicator("title")}
                    </button>
                  </th>
                  <th className="py-3 px-3">Method &amp; Region</th>
                  <th className="py-3 px-3">Specs</th>
                  <th className="py-3 px-3">
                    <button
                      type="button"
                      onClick={() => toggleSort("budget")}
                      className="bg-transparent border-0 p-0 font-bold text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                    >
                      Budget{sortIndicator("budget")}
                    </button>
                  </th>
                  <th className="py-3 px-3">
                    <button
                      type="button"
                      onClick={() => toggleSort("status")}
                      className="bg-transparent border-0 p-0 font-bold text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                    >
                      Status{sortIndicator("status")}
                    </button>
                  </th>
                  <th className="py-3 px-3">
                    <button
                      type="button"
                      onClick={() => toggleSort("updated")}
                      className="bg-transparent border-0 p-0 font-bold text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                    >
                      Updated{sortIndicator("updated")}
                    </button>
                  </th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAE4D8] text-xs">
                {filtered.map((r) => {
                  const budget = getBudgetTier(r);
                  const totalMins =
                    (Number(r.prepTimeMins) || 0) + (Number(r.cookTimeMins) || 0);
                  const isBusy = togglingId === r.id;
                  const isSelected = visibleSelectedIds.includes(r.id);
                  const draftCheck =
                    r.status !== "published"
                      ? validateRecipeData(r, { forPublish: true })
                      : { valid: true, errors: [] };

                  return (
                    <tr
                      key={r.id}
                      className={`transition-colors ${
                        isSelected ? "bg-[#FDF8EE]/70" : "hover:bg-[#FAF7F2]/60"
                      }`}
                    >
                      <td className="py-3 pl-4 pr-2">
                        <input
                          type="checkbox"
                          aria-label={`Select ${r.title}`}
                          checked={isSelected}
                          onChange={() => toggleRowSelection(r.id)}
                          className="w-4 h-4 accent-[#B45309] cursor-pointer"
                        />
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-3 min-w-[200px]">
                          <RecipeCover
                            recipe={r}
                            className="w-10 h-10 shrink-0"
                            roundedClass="rounded-lg"
                            scrim="none"
                          />
                          <div className="min-w-0">
                            <div className="font-bold text-[#1C1917] leading-snug line-clamp-1">
                              {r.title}
                            </div>
                            <div className="text-xs text-[#57534E]">
                              {r.mealType} · {(r.ingredients || []).length} items
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-[#1C1917] whitespace-nowrap">
                          {r.cookingMethod?.split(" / ")[0] || "Lutong Bahay"}
                        </div>
                        <div className="text-xs text-[#57534E] whitespace-nowrap">
                          {r.region?.split(" / ")[0] || "Luzon"}
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap tabular-nums">
                        <div className="text-[#1C1917] font-medium">
                          {SHORT_DIFFICULTY[r.difficulty] || "Easy"} · {totalMins}m
                        </div>
                        <div className="text-xs text-[#57534E]">
                          {r.caloriesPerServing} kcal · {r.servings} pax
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap tabular-nums">
                        <div className="font-bold text-[#B45309]">₱{budget.perPax}/pax</div>
                        <div className="text-xs text-[#57534E]">{budget.label}</div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleQuickToggleStatus(r)}
                          title={
                            r.status === "published"
                              ? "Click to move to Draft"
                              : draftCheck.valid
                              ? "Click to Publish"
                              : `Cannot publish yet: ${draftCheck.errors[0]}`
                          }
                          className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1 rounded-full border border-[#EAE4D8] bg-white hover:border-[#F59E0B] text-xs font-bold text-[#1C1917] cursor-pointer disabled:opacity-50"
                        >
                          <span
                            className={`w-2 h-2 rounded-full ${
                              r.status === "published" ? "bg-emerald-600" : "bg-[#F59E0B]"
                            }`}
                            aria-hidden="true"
                          />
                          <span>
                            {isBusy
                              ? "Saving..."
                              : r.status === "published"
                              ? "Published"
                              : "Draft"}
                          </span>
                        </button>
                        {!draftCheck.valid && (
                          <div className="mt-1 text-xs text-red-700 max-w-[160px] truncate" title={draftCheck.errors[0]}>
                            Needs info before publish
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 text-[#57534E] whitespace-nowrap tabular-nums">
                        {formatDateShort(r.updatedAt || r.createdAt)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPreviewRecipe(r)}
                            className="h-9 px-2.5 rounded-lg bg-[#FAF7F2] hover:bg-[#F5EFE3] text-xs font-semibold text-[#1C1917] border-0 cursor-pointer"
                          >
                            Preview
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(r)}
                            className="h-9 px-2.5 rounded-lg bg-[#FEF3C7] hover:bg-[#FDE68A] text-xs font-bold text-[#92400E] border-0 cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => requestDelete(r)}
                            className="h-9 px-2.5 rounded-lg bg-red-50 hover:bg-red-100 text-xs font-semibold text-red-700 border-0 cursor-pointer"
                          >
                            Delete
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
              className="bg-white border border-[#EAE4D8] rounded-xl overflow-hidden flex flex-col shadow-sm"
            >
              <RecipeCover recipe={r} className="h-36" roundedClass="rounded-none" scrim="none" />
              <div className="p-4 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-sm font-display font-bold text-[#1C1917] line-clamp-1">
                      {r.title}
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#57534E] shrink-0">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          r.status === "published" ? "bg-emerald-600" : "bg-[#F59E0B]"
                        }`}
                        aria-hidden="true"
                      />
                      {r.status === "published" ? "Published" : "Draft"}
                    </span>
                  </div>
                  <div className="text-xs text-[#57534E] mt-1 tabular-nums">
                    {r.region?.split(" / ")[0]} · {r.cookingMethod?.split(" / ")[0]} ·{" "}
                    {r.caloriesPerServing} kcal
                  </div>
                </div>
                <div className="mt-3 pt-3 border-t border-[#EAE4D8] flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => handleQuickToggleStatus(r)}
                    className="h-9 px-2.5 rounded-lg bg-[#FAF7F2] border border-[#EAE4D8] text-xs font-bold text-[#1C1917] cursor-pointer"
                  >
                    {r.status === "published" ? "Unpublish" : "Publish"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewRecipe(r)}
                    className="h-9 px-2.5 rounded-lg bg-[#FAF7F2] text-xs font-bold text-[#1C1917] border-0 cursor-pointer"
                  >
                    Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditModal(r)}
                    className="h-9 px-2.5 rounded-lg bg-[#FEF3C7] text-xs font-bold text-[#92400E] border-0 cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => requestDelete(r)}
                    className="h-9 px-2.5 rounded-lg bg-red-50 text-xs font-bold text-red-700 border-0 cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 4-STEP ADD / EDIT RECIPE WIZARD MODAL */}
      {editorOpen && (
        <div
          className="fixed inset-0 z-[9990] flex items-center justify-center p-3 sm:p-5 bg-[#1C1917]/55 backdrop-blur-sm animate-fade-in"
          onClick={requestCloseEditor}
          role="presentation"
        >
          <div
            ref={wizardModalRef}
            tabIndex={-1}
            className="w-full max-w-[740px] max-h-[92vh] bg-white border border-[#EAE4D8] rounded-[20px] shadow-modal flex flex-col overflow-hidden motion-modal outline-none"
            role="dialog"
            aria-modal="true"
            aria-labelledby="recipe-wizard-title"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header + Validated 4-Step Stepper */}
            <div className="px-6 pt-5 pb-4 border-b border-[#EAE4D8]">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2
                    id="recipe-wizard-title"
                    className="text-base font-display font-bold text-[#1C1917]"
                  >
                    {editingId ? "Edit Recipe" : "Add New Recipe"}
                  </h2>
                  <p className="text-xs text-[#57534E] mt-0.5">
                    Enter recipe details, regional heritage, and nutritional guidelines.
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Close recipe editor"
                  onClick={requestCloseEditor}
                  className="w-11 h-11 rounded-full bg-[#FAF7F2] border border-[#EAE4D8] hover:bg-[#F5EFE3] text-[#57534E] grid place-items-center text-lg cursor-pointer"
                >
                  ×
                </button>
              </div>

              <div className="mt-4 grid grid-cols-4 gap-2">
                {WIZARD_STEPS.map(([stepNum, label]) => {
                  const active = wizardStep === stepNum;
                  const done = wizardStep > stepNum;
                  return (
                    <button
                      key={stepNum}
                      type="button"
                      onClick={() => handleGoToWizardStep(stepNum)}
                      className="flex flex-col items-center text-center bg-transparent border-0 p-1 cursor-pointer"
                    >
                      <span
                        className={`w-7 h-7 rounded-full grid place-items-center text-xs font-bold transition-colors tabular-nums ${
                          active
                            ? "bg-[#F59E0B] text-[#1C1917]"
                            : done
                            ? "bg-[#FEF3C7] text-[#92400E] border border-[#F59E0B]"
                            : "bg-white border border-[#D6CEC0] text-[#57534E]"
                        }`}
                      >
                        {done ? "✓" : stepNum}
                      </span>
                      <span
                        className={`mt-1.5 text-xs leading-tight ${
                          active
                            ? "font-bold text-[#92400E]"
                            : done
                            ? "font-semibold text-[#1C1917]"
                            : "text-[#57534E]"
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
                <div
                  role="alert"
                  className="px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700"
                >
                  {formError}
                </div>
              )}

              {/* STEP 1: BASIC INFO & DETAILS */}
              {wizardStep === 1 && (
                <div className="space-y-5">
                  <div>
                    <div className="text-xs font-bold text-[#1C1917] mb-3">
                      1. Basic information
                    </div>
                    <div className="space-y-3">
                      <div>
                        <label
                          htmlFor="wiz-title"
                          className="block text-xs font-bold text-[#1C1917] mb-1"
                        >
                          Recipe title <span className="text-red-600">*</span>
                        </label>
                        <input
                          id="wiz-title"
                          type="text"
                          value={form.title}
                          onChange={(e) =>
                            updateFormField((p) => ({ ...p, title: e.target.value }))
                          }
                          placeholder="e.g., Chicken Adobo sa Gata"
                          className="w-full h-10 px-3 rounded-xl bg-[#FAF7F2] focus:bg-white border border-[#EAE4D8] focus:border-[#F59E0B] text-xs text-[#1C1917] placeholder:text-[#57534E] outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <div>
                          <label
                            htmlFor="wiz-region"
                            className="block text-xs font-bold text-[#1C1917] mb-1"
                          >
                            Regional origin
                          </label>
                          <select
                            id="wiz-region"
                            value={form.region}
                            onChange={(e) =>
                              updateFormField((p) => ({ ...p, region: e.target.value }))
                            }
                            className="w-full h-10 px-2.5 rounded-xl bg-[#FAF7F2] focus:bg-white border border-[#EAE4D8] text-xs text-[#1C1917] outline-none focus:border-[#F59E0B]"
                          >
                            {RECIPE_REGIONS.map((r) => (
                              <option key={r} value={r}>
                                {r}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label
                            htmlFor="wiz-meal-type"
                            className="block text-xs font-bold text-[#1C1917] mb-1"
                          >
                            Meal type
                          </label>
                          <select
                            id="wiz-meal-type"
                            value={form.mealType}
                            onChange={(e) =>
                              updateFormField((p) => ({ ...p, mealType: e.target.value }))
                            }
                            className="w-full h-10 px-2.5 rounded-xl bg-[#FAF7F2] focus:bg-white border border-[#EAE4D8] text-xs text-[#1C1917] outline-none focus:border-[#F59E0B]"
                          >
                            {MEAL_TYPES.map((m) => (
                              <option key={m} value={m}>
                                {m}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label
                            htmlFor="wiz-difficulty"
                            className="block text-xs font-bold text-[#1C1917] mb-1"
                          >
                            Difficulty
                          </label>
                          <select
                            id="wiz-difficulty"
                            value={form.difficulty}
                            onChange={(e) =>
                              updateFormField((p) => ({ ...p, difficulty: e.target.value }))
                            }
                            className="w-full h-10 px-2.5 rounded-xl bg-[#FAF7F2] focus:bg-white border border-[#EAE4D8] text-xs text-[#1C1917] outline-none focus:border-[#F59E0B]"
                          >
                            <option value="beginner">Easy</option>
                            <option value="intermediate">Medium</option>
                            <option value="advanced">Hard</option>
                          </select>
                        </div>

                        <div>
                          <label
                            htmlFor="wiz-method"
                            className="block text-xs font-bold text-[#1C1917] mb-1"
                          >
                            Cooking method
                          </label>
                          <select
                            id="wiz-method"
                            value={form.cookingMethod}
                            onChange={(e) =>
                              updateFormField((p) => ({ ...p, cookingMethod: e.target.value }))
                            }
                            className="w-full h-10 px-2.5 rounded-xl bg-[#FAF7F2] focus:bg-white border border-[#EAE4D8] text-xs text-[#1C1917] outline-none focus:border-[#F59E0B]"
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
                        <label
                          htmlFor="wiz-description"
                          className="block text-xs font-bold text-[#1C1917] mb-1"
                        >
                          Short description &amp; cultural context
                        </label>
                        <textarea
                          id="wiz-description"
                          rows={2}
                          value={form.description}
                          onChange={(e) =>
                            updateFormField((p) => ({ ...p, description: e.target.value }))
                          }
                          placeholder="Enter short description and cultural background..."
                          className="w-full p-3 rounded-xl bg-[#FAF7F2] focus:bg-white border border-[#EAE4D8] focus:border-[#F59E0B] text-xs text-[#1C1917] placeholder:text-[#57534E] outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-bold text-[#1C1917] mb-3">
                      2. Logistics, budget &amp; caloric profile
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                      {[
                        ["Prep (min)", "prepTimeMins"],
                        ["Cook (min)", "cookTimeMins"],
                        ["Servings (pax)", "servings"],
                        ["Total Cost (₱)", "estimatedCostPhp"],
                        ["Calories / pax", "caloriesPerServing"],
                      ].map(([lbl, key]) => (
                        <div key={key}>
                          <label
                            htmlFor={`wiz-${key}`}
                            className="block text-xs font-bold text-[#1C1917] mb-1"
                          >
                            {lbl}
                          </label>
                          <input
                            id={`wiz-${key}`}
                            type="number"
                            min={0}
                            value={form[key]}
                            onChange={(e) =>
                              updateFormField((p) => ({ ...p, [key]: e.target.value }))
                            }
                            className="w-full h-10 px-2.5 rounded-xl bg-[#FAF7F2] focus:bg-white border border-[#EAE4D8] focus:border-[#F59E0B] text-xs text-[#1C1917] tabular-nums outline-none"
                          />
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 gap-3 mt-3">
                      <div>
                        <label
                          htmlFor="wiz-spice"
                          className="block text-xs font-bold text-[#1C1917] mb-1"
                        >
                          Spice level
                        </label>
                        <select
                          id="wiz-spice"
                          value={form.spiceLevel}
                          onChange={(e) =>
                            updateFormField((p) => ({ ...p, spiceLevel: e.target.value }))
                          }
                          className="w-full h-10 px-2.5 rounded-xl bg-[#FAF7F2] focus:bg-white border border-[#EAE4D8] text-xs text-[#1C1917] outline-none focus:border-[#F59E0B]"
                        >
                          {SPICE_LEVELS.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label
                          htmlFor="wiz-veg"
                          className="block text-xs font-bold text-[#1C1917] mb-1"
                        >
                          Vegetable texture
                        </label>
                        <select
                          id="wiz-veg"
                          value={form.vegTexture}
                          onChange={(e) =>
                            updateFormField((p) => ({ ...p, vegTexture: e.target.value }))
                          }
                          className="w-full h-10 px-2.5 rounded-xl bg-[#FAF7F2] focus:bg-white border border-[#EAE4D8] text-xs text-[#1C1917] outline-none focus:border-[#F59E0B]"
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
                      <div className="text-xs font-bold text-[#1C1917]">1. Ingredients</div>
                      <span className="text-xs text-[#57534E] tabular-nums">
                        {form.ingredients.filter((i) => i.name.trim()).length} items added
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      {form.ingredients.map((ing, idx) => (
                        <div
                          key={idx}
                          className="grid grid-cols-1 sm:grid-cols-[1fr_80px_90px_36px] gap-2"
                        >
                          <input
                            type="text"
                            aria-label={`Ingredient ${idx + 1} name`}
                            value={ing.name}
                            onChange={(e) => updateIngredient(idx, "name", e.target.value)}
                            placeholder="Ingredient name (e.g., Chicken thigh)"
                            className="h-10 px-3 rounded-xl border border-[#EAE4D8] bg-[#FAF7F2] focus:bg-white text-xs text-[#1C1917] placeholder:text-[#57534E] outline-none focus:border-[#F59E0B]"
                          />
                          <div className="grid grid-cols-[1fr_1fr_36px] sm:contents gap-2">
                            <input
                              type="text"
                              aria-label={`Ingredient ${idx + 1} quantity`}
                              value={ing.quantity}
                              onChange={(e) => updateIngredient(idx, "quantity", e.target.value)}
                              placeholder="Qty"
                              className="h-10 px-2.5 rounded-xl border border-[#EAE4D8] bg-[#FAF7F2] focus:bg-white text-xs text-[#1C1917] placeholder:text-[#57534E] outline-none focus:border-[#F59E0B]"
                            />
                            <input
                              type="text"
                              aria-label={`Ingredient ${idx + 1} unit`}
                              value={ing.unit}
                              onChange={(e) => updateIngredient(idx, "unit", e.target.value)}
                              placeholder="g / tbsp"
                              className="h-10 px-2.5 rounded-xl border border-[#EAE4D8] bg-[#FAF7F2] focus:bg-white text-xs text-[#1C1917] placeholder:text-[#57534E] outline-none focus:border-[#F59E0B]"
                            />
                            <button
                              type="button"
                              aria-label={`Remove ingredient ${idx + 1}`}
                              onClick={() => removeIngredientRow(idx)}
                              className="h-10 rounded-xl text-[#57534E] hover:text-red-700 hover:bg-red-50 border-0 bg-transparent cursor-pointer"
                            >
                              ×
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={addIngredientRow}
                      className="mt-3 h-10 px-4 rounded-full bg-[#FDF8EE] border border-[#FDE68A] text-xs font-bold text-[#92400E] cursor-pointer"
                    >
                      + Add Ingredient Row
                    </button>
                  </div>

                  <div>
                    <div className="text-xs font-bold text-[#1C1917] mb-2.5">
                      2. Dietary &amp; health flags
                    </div>
                    <div className="flex flex-wrap gap-1.5 mb-3">
                      {DIETARY_TAGS.map((tag) => {
                        const on = form.dietaryTags.includes(tag);
                        return (
                          <button
                            key={tag}
                            type="button"
                            aria-pressed={on}
                            onClick={() => toggleFormArray("dietaryTags", tag)}
                            className={`px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer ${
                              on
                                ? "bg-[#FEF3C7] border-[#F59E0B] text-[#92400E]"
                                : "bg-white border-[#EAE4D8] text-[#57534E]"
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
                            aria-pressed={on}
                            onClick={() => toggleFormArray("comorbidityFriendly", c.id)}
                            className={`px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer ${
                              on
                                ? "bg-emerald-50 border-emerald-600 text-emerald-800"
                                : "bg-white border-[#EAE4D8] text-[#57534E]"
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
                    <div className="text-xs font-bold text-[#1C1917] mb-3">
                      1. Recipe cover photography (Wikimedia Commons / free HTTPS URL)
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-[180px_1fr] gap-4 items-start">
                      <RecipeCover
                        recipe={form}
                        className="h-28"
                        roundedClass="rounded-xl"
                        scrim="none"
                      />
                      <div className="space-y-2.5">
                        <div>
                          <label
                            htmlFor="wiz-img-url"
                            className="block text-xs font-bold text-[#1C1917] mb-1"
                          >
                            Image URL <span className="font-normal text-[#57534E]">(optional)</span>
                          </label>
                          <input
                            id="wiz-img-url"
                            type="url"
                            value={form.imageUrl}
                            onChange={(e) =>
                              updateFormField((p) => ({ ...p, imageUrl: e.target.value }))
                            }
                            placeholder="https://upload.wikimedia.org/..."
                            className="w-full h-10 px-3 rounded-xl border border-[#EAE4D8] bg-[#FAF7F2] focus:bg-white focus:border-[#F59E0B] text-xs text-[#1C1917] placeholder:text-[#57534E] outline-none"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="wiz-img-credit"
                            className="block text-xs font-bold text-[#1C1917] mb-1"
                          >
                            Photo attribution credit{" "}
                            <span className="font-normal text-[#57534E]">(optional)</span>
                          </label>
                          <input
                            id="wiz-img-credit"
                            type="text"
                            value={form.imageCredit}
                            onChange={(e) =>
                              updateFormField((p) => ({ ...p, imageCredit: e.target.value }))
                            }
                            placeholder="Photo: Author / Wikimedia Commons (CC0)"
                            className="w-full h-10 px-3 rounded-xl border border-[#EAE4D8] bg-[#FAF7F2] focus:bg-white focus:border-[#F59E0B] text-xs text-[#1C1917] placeholder:text-[#57534E] outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-bold text-[#1C1917] mb-3">
                      2. Step-by-step instructions
                    </div>
                    <div className="space-y-2.5">
                      {form.instructions.map((step, idx) => (
                        <div key={idx} className="flex items-start gap-2">
                          <span className="w-7 h-7 mt-1.5 rounded-full bg-[#FEF3C7] text-[#92400E] grid place-items-center text-xs font-bold shrink-0 tabular-nums">
                            {idx + 1}
                          </span>
                          <textarea
                            rows={2}
                            aria-label={`Instruction step ${idx + 1}`}
                            value={step}
                            onChange={(e) => updateInstruction(idx, e.target.value)}
                            placeholder={`Describe step ${idx + 1}...`}
                            className="flex-1 p-2.5 rounded-xl border border-[#EAE4D8] bg-[#FAF7F2] focus:bg-white focus:border-[#F59E0B] text-xs text-[#1C1917] placeholder:text-[#57534E] outline-none"
                          />
                          <button
                            type="button"
                            aria-label={`Remove step ${idx + 1}`}
                            onClick={() => removeInstructionRow(idx)}
                            className="h-9 w-8 text-[#57534E] hover:text-red-700 border-0 bg-transparent cursor-pointer"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={addInstructionRow}
                      className="mt-3 h-10 px-4 rounded-full bg-[#FDF8EE] border border-[#FDE68A] text-xs font-bold text-[#92400E] cursor-pointer"
                    >
                      + Add Instruction Step
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 4: REVIEW & PUBLISH */}
              {wizardStep === 4 && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-4 p-4 rounded-xl bg-[#FAF7F2] border border-[#EAE4D8]">
                    <RecipeCover recipe={form} className="h-32" roundedClass="rounded-xl" scrim="none" />
                    <div>
                      <div className="text-base font-display font-bold text-[#1C1917]">
                        {form.title || "Untitled Recipe"}
                      </div>
                      <p className="text-xs text-[#57534E] mt-1">
                        {form.description || "No description yet."}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold text-[#1C1917] tabular-nums">
                        <span>{form.region}</span>
                        <span>·</span>
                        <span>{form.cookingMethod}</span>
                        <span>·</span>
                        <span>{form.caloriesPerServing} kcal</span>
                        <span>·</span>
                        <span>
                          ₱{form.estimatedCostPhp} ({form.servings} pax)
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div className="p-4 rounded-xl border border-[#EAE4D8]">
                      <div className="font-bold text-[#1C1917] mb-2">
                        Ingredients ({form.ingredients.filter((i) => i.name.trim()).length})
                      </div>
                      <ul className="space-y-1 text-[#57534E] list-disc pl-4 m-0">
                        {form.ingredients
                          .filter((i) => i.name.trim())
                          .map((i, idx) => (
                            <li key={idx}>
                              {i.name} — {i.quantity} {i.unit}
                            </li>
                          ))}
                      </ul>
                    </div>
                    <div className="p-4 rounded-xl border border-[#EAE4D8]">
                      <div className="font-bold text-[#1C1917] mb-2">
                        Instructions ({form.instructions.filter((s) => s.trim()).length} steps)
                      </div>
                      <ol className="space-y-1 text-[#57534E] list-decimal pl-4 m-0">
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

            {/* Modal Footer */}
            <div className="px-6 py-4 border-t border-[#EAE4D8] bg-[#FAF7F2] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  disabled={saving}
                  onClick={requestCloseEditor}
                  className="min-h-[40px] px-1 text-xs font-bold text-[#57534E] hover:text-[#1C1917] bg-transparent border-0 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => submitSave("draft")}
                  className="min-h-[40px] px-1 text-xs font-bold text-[#B45309] hover:underline bg-transparent border-0 cursor-pointer"
                >
                  Save as Draft
                </button>
              </div>

              <div className="flex items-center gap-2">
                {wizardStep > 1 && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => {
                      setFormError("");
                      setWizardStep((s) => Math.max(1, s - 1));
                    }}
                    className="h-10 px-4 rounded-full bg-white border border-[#D6CEC0] text-xs font-bold text-[#1C1917] cursor-pointer"
                  >
                    ‹ Back
                  </button>
                )}
                {wizardStep < 4 ? (
                  <button
                    type="button"
                    onClick={handleNextWizardStep}
                    className="h-10 px-5 rounded-full btn-amber text-xs font-bold cursor-pointer"
                  >
                    Next: {WIZARD_STEPS[wizardStep][1]} ›
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => submitSave("published")}
                    className="h-10 px-5 rounded-full btn-amber text-xs font-bold shadow-sm disabled:opacity-55 cursor-pointer"
                  >
                    {saving ? "Publishing..." : "Publish Recipe"}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <RecipeDetailModal recipe={previewRecipe} onClose={() => setPreviewRecipe(null)} />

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
