import { ref, get, set, update, remove, push, onValue, serverTimestamp } from "firebase/database";
import { db } from "../config/firebase";
import { STARTER_RECIPES } from "../data/starterRecipes";

const STARTER_PHOTO_MAP = Object.fromEntries(
  STARTER_RECIPES.map((r) => [
    r.id,
    {
      imageUrl: r.imageUrl || "",
      imageFallbackUrl: r.imageFallbackUrl || "",
      imageCredit: r.imageCredit || "",
    },
  ])
);

export function sanitizeImageUrl(url) {
  const trimmed = String(url || "").trim();
  if (!trimmed) return "";
  if (/^(https?:\/\/|\/)/i.test(trimmed)) return trimmed;
  return "";
}

/**
 * Normalizes a Firebase recipes snapshot object into an array sorted by updatedAt desc.
 * Enriches previously seeded starter recipes with verified free cover images if not yet stored.
 */
function normalizeRecipesSnapshot(val, { includeDrafts = false } = {}) {
  if (!val || typeof val !== "object") return [];
  return Object.entries(val)
    .map(([id, item]) => {
      const starterPhoto = STARTER_PHOTO_MAP[id];
      const imageUrl = sanitizeImageUrl(item?.imageUrl) || starterPhoto?.imageUrl || "";
      const imageFallbackUrl =
        sanitizeImageUrl(item?.imageFallbackUrl) || starterPhoto?.imageFallbackUrl || "";
      const imageCredit = String(item?.imageCredit || starterPhoto?.imageCredit || "").trim();
      return {
        id,
        ...item,
        imageUrl,
        imageFallbackUrl,
        imageCredit,
        ingredients: Array.isArray(item?.ingredients) ? item.ingredients : [],
        instructions: Array.isArray(item?.instructions) ? item.instructions : [],
        dietaryTags: Array.isArray(item?.dietaryTags) ? item.dietaryTags : [],
        comorbidityFriendly: Array.isArray(item?.comorbidityFriendly)
          ? item.comorbidityFriendly
          : [],
        status: item?.status === "published" ? "published" : "draft",
      };
    })
    .filter((r) => includeDrafts || r.status === "published")
    .sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));
}

/**
 * Validates recipe payload for US-16.
 * Drafts only require a recipe title so incomplete recipes can remain in draft status.
 * Published recipes enforce full required metadata, ingredients, and cooking steps.
 */
export function validateRecipeData(data, { forPublish = false } = {}) {
  const errors = [];
  const title = String(data?.title || "").trim();
  const description = String(data?.description || "").trim();
  const region = String(data?.region || "").trim();
  const mealType = String(data?.mealType || "").trim();
  const rawImageUrl = String(data?.imageUrl || "").trim();
  const calories = Number(data?.caloriesPerServing);
  const servings = Number(data?.servings);
  const prepTime = Number(data?.prepTimeMins);
  const cookTime = Number(data?.cookTimeMins);
  const cost = Number(data?.estimatedCostPhp);

  const ingredients = Array.isArray(data?.ingredients)
    ? data.ingredients.filter((ing) => String(ing?.name || "").trim())
    : [];
  const instructions = Array.isArray(data?.instructions)
    ? data.instructions.map((s) => String(s || "").trim()).filter(Boolean)
    : [];

  if (title.length < 3) {
    errors.push("Recipe title must be at least 3 characters.");
  }
  if (rawImageUrl && !/^(https?:\/\/|\/)/i.test(rawImageUrl)) {
    errors.push("Recipe image URL must start with https:// or http:// (or leave blank for default cover).");
  }

  if (forPublish) {
    if (description.length < 10) {
      errors.push("Please provide a short recipe description (at least 10 characters) before publishing.");
    }
    if (!region) errors.push("Region is required before publishing.");
    if (!mealType) errors.push("Meal type is required before publishing.");
    if (!servings || servings < 1) errors.push("Servings must be at least 1.");
    if (!calories || calories < 10) errors.push("Estimated calories per serving must be at least 10 kcal.");
    if (Number.isNaN(prepTime) || prepTime < 0) errors.push("Prep time must be 0 or greater.");
    if (Number.isNaN(cookTime) || cookTime < 0) errors.push("Cook time must be 0 or greater.");
    if (Number.isNaN(cost) || cost < 0) errors.push("Estimated cost (PHP) cannot be negative.");
    if (ingredients.length < 1) errors.push("Add at least 1 ingredient before publishing.");
    if (instructions.length < 1) errors.push("Add at least 1 cooking instruction step before publishing.");
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Records an administrative content change for US-26 Super Admin Content Oversight.
 */
export async function logContentChange({
  entityType = "recipe",
  entityId,
  entityTitle,
  action,
  summary,
  changes = [],
  adminContext,
}) {
  if (!adminContext?.uid) return;
  const logsRef = ref(db, "contentChangeLogs");
  const newLogRef = push(logsRef);
  await set(newLogRef, {
    id: newLogRef.key,
    entityType,
    entityId: entityId || "",
    entityTitle: entityTitle || "Untitled",
    action,
    summary: summary || "",
    changes: Array.isArray(changes) ? changes : [],
    adminUid: adminContext.uid,
    adminName: adminContext.displayName || adminContext.email || "Administrator",
    adminEmail: adminContext.email || "",
    adminRole: adminContext.role || "admin",
    timestamp: serverTimestamp(),
  });
}

function buildRecipeDiff(prev, next) {
  if (!prev) return [];
  const trackedFields = [
    ["title", "Title"],
    ["status", "Status"],
    ["region", "Region"],
    ["mealType", "Meal Type"],
    ["imageUrl", "Cover Image URL"],
    ["caloriesPerServing", "Calories/Serving"],
    ["estimatedCostPhp", "Estimated Cost (PHP)"],
    ["servings", "Servings"],
    ["difficulty", "Difficulty"],
    ["cookingMethod", "Cooking Method"],
    ["spiceLevel", "Spice Level"],
    ["vegTexture", "Vegetable Texture"],
  ];
  const diffs = [];
  for (const [key, label] of trackedFields) {
    const beforeVal = prev[key] ?? "";
    const afterVal = next[key] ?? "";
    if (String(beforeVal) !== String(afterVal)) {
      diffs.push({ field: label, before: String(beforeVal), after: String(afterVal) });
    }
  }
  const prevIngCount = Array.isArray(prev.ingredients) ? prev.ingredients.length : 0;
  const nextIngCount = Array.isArray(next.ingredients) ? next.ingredients.length : 0;
  if (prevIngCount !== nextIngCount) {
    diffs.push({
      field: "Ingredients Count",
      before: `${prevIngCount} items`,
      after: `${nextIngCount} items`,
    });
  }
  const prevStepCount = Array.isArray(prev.instructions) ? prev.instructions.length : 0;
  const nextStepCount = Array.isArray(next.instructions) ? next.instructions.length : 0;
  if (prevStepCount !== nextStepCount) {
    diffs.push({
      field: "Instructions Count",
      before: `${prevStepCount} steps`,
      after: `${nextStepCount} steps`,
    });
  }
  return diffs;
}

/**
 * US-04 & US-16: Realtime subscription to centralized Firebase recipe database.
 */
export function subscribeRecipes(onData, { includeDrafts = false, onError } = {}) {
  if (!db) {
    const timer = setTimeout(() => {
      onData([]);
      if (typeof onError === "function") {
        onError(new Error("Offline starter catalog active (configure web/.env for live Firebase sync)."));
      }
    }, 0);
    return () => clearTimeout(timer);
  }

  let settled = false;
  const fallbackTimer = setTimeout(() => {
    if (!settled) {
      onData([]);
      if (typeof onError === "function") {
        onError(new Error("Connecting to live database — showing starter Filipino recipe catalog."));
      }
    }
  }, 2500);

  const recipesRef = ref(db, "recipes");
  const unsub = onValue(
    recipesRef,
    (snapshot) => {
      settled = true;
      clearTimeout(fallbackTimer);
      const list = normalizeRecipesSnapshot(snapshot.exists() ? snapshot.val() : null, {
        includeDrafts,
      });
      onData(list);
    },
    (error) => {
      settled = true;
      clearTimeout(fallbackTimer);
      if (typeof onError === "function") onError(error);
    }
  );

  return () => {
    clearTimeout(fallbackTimer);
    unsub();
  };
}

/**
 * US-16: Create a new recipe (as draft or published) and log change for US-26.
 */
export async function createRecipe(recipeInput, adminContext) {
  const status = recipeInput.status === "published" ? "published" : "draft";
  const validation = validateRecipeData(recipeInput, { forPublish: status === "published" });
  if (!validation.valid) {
    throw new Error(validation.errors[0]);
  }

  const recipesRef = ref(db, "recipes");
  const newRef = push(recipesRef);
  const cleanIngredients = (recipeInput.ingredients || [])
    .filter((i) => String(i?.name || "").trim())
    .map((i) => ({
      name: String(i.name).trim(),
      quantity: i.quantity !== "" && i.quantity != null ? Number(i.quantity) || i.quantity : 1,
      unit: String(i.unit || "pc").trim(),
    }));
  const cleanInstructions = (recipeInput.instructions || [])
    .map((s) => String(s || "").trim())
    .filter(Boolean);

  const payload = {
    id: newRef.key,
    title: String(recipeInput.title || "").trim(),
    description: String(recipeInput.description || "").trim(),
    imageUrl: sanitizeImageUrl(recipeInput.imageUrl),
    imageCredit: String(recipeInput.imageCredit || "").trim(),
    region: String(recipeInput.region || "Tagalog / Southern Luzon").trim(),
    mealType: String(recipeInput.mealType || "Lunch").trim(),
    prepTimeMins: Number(recipeInput.prepTimeMins) || 0,
    cookTimeMins: Number(recipeInput.cookTimeMins) || 0,
    servings: Number(recipeInput.servings) || 1,
    caloriesPerServing: Number(recipeInput.caloriesPerServing) || 0,
    estimatedCostPhp: Number(recipeInput.estimatedCostPhp) || 0,
    difficulty: recipeInput.difficulty || "beginner",
    cookingMethod: recipeInput.cookingMethod || "Gisa / Sauté",
    spiceLevel: recipeInput.spiceLevel || "Mild",
    vegTexture: recipeInput.vegTexture || "Balanced",
    dietaryTags: Array.isArray(recipeInput.dietaryTags) ? recipeInput.dietaryTags : [],
    comorbidityFriendly: Array.isArray(recipeInput.comorbidityFriendly)
      ? recipeInput.comorbidityFriendly
      : [],
    ingredients: cleanIngredients,
    instructions: cleanInstructions,
    status,
    createdBy: adminContext?.uid || "",
    createdByName: adminContext?.displayName || adminContext?.email || "Administrator",
    createdAt: serverTimestamp(),
    updatedBy: adminContext?.uid || "",
    updatedByName: adminContext?.displayName || adminContext?.email || "Administrator",
    updatedAt: serverTimestamp(),
  };

  await set(newRef, payload);

  await logContentChange({
    entityType: "recipe",
    entityId: newRef.key,
    entityTitle: payload.title,
    action: status === "published" ? "published" : "created",
    summary:
      status === "published"
        ? `Created and published recipe "${payload.title}" (${payload.region}, ${payload.caloriesPerServing} kcal).`
        : `Created draft recipe "${payload.title}".`,
    changes: [
      { field: "Status", before: "—", after: status },
      { field: "Region", before: "—", after: payload.region },
      { field: "Meal Type", before: "—", after: payload.mealType },
    ],
    adminContext,
  });

  return payload;
}

/**
 * US-16: Update an existing recipe or its publication status and log change for US-26.
 */
export async function updateRecipe(recipeId, recipeInput, previousRecipe, adminContext) {
  if (!recipeId) throw new Error("Recipe ID is required.");
  const status = recipeInput.status === "published" ? "published" : "draft";
  const validation = validateRecipeData(recipeInput, { forPublish: status === "published" });
  if (!validation.valid) {
    throw new Error(validation.errors[0]);
  }

  const cleanIngredients = (recipeInput.ingredients || [])
    .filter((i) => String(i?.name || "").trim())
    .map((i) => ({
      name: String(i.name).trim(),
      quantity: i.quantity !== "" && i.quantity != null ? Number(i.quantity) || i.quantity : 1,
      unit: String(i.unit || "pc").trim(),
    }));
  const cleanInstructions = (recipeInput.instructions || [])
    .map((s) => String(s || "").trim())
    .filter(Boolean);

  const updates = {
    title: String(recipeInput.title || "").trim(),
    description: String(recipeInput.description || "").trim(),
    imageUrl: sanitizeImageUrl(recipeInput.imageUrl),
    imageCredit: String(recipeInput.imageCredit || "").trim(),
    region: String(recipeInput.region || "Tagalog / Southern Luzon").trim(),
    mealType: String(recipeInput.mealType || "Lunch").trim(),
    prepTimeMins: Number(recipeInput.prepTimeMins) || 0,
    cookTimeMins: Number(recipeInput.cookTimeMins) || 0,
    servings: Number(recipeInput.servings) || 1,
    caloriesPerServing: Number(recipeInput.caloriesPerServing) || 0,
    estimatedCostPhp: Number(recipeInput.estimatedCostPhp) || 0,
    difficulty: recipeInput.difficulty || "beginner",
    cookingMethod: recipeInput.cookingMethod || "Gisa / Sauté",
    spiceLevel: recipeInput.spiceLevel || "Mild",
    vegTexture: recipeInput.vegTexture || "Balanced",
    dietaryTags: Array.isArray(recipeInput.dietaryTags) ? recipeInput.dietaryTags : [],
    comorbidityFriendly: Array.isArray(recipeInput.comorbidityFriendly)
      ? recipeInput.comorbidityFriendly
      : [],
    ingredients: cleanIngredients,
    instructions: cleanInstructions,
    status,
    updatedBy: adminContext?.uid || "",
    updatedByName: adminContext?.displayName || adminContext?.email || "Administrator",
    updatedAt: serverTimestamp(),
  };

  await update(ref(db, `recipes/${recipeId}`), updates);

  const diffs = buildRecipeDiff(previousRecipe, updates);
  let action = "updated";
  if (previousRecipe?.status !== "published" && status === "published") {
    action = "published";
  } else if (previousRecipe?.status === "published" && status === "draft") {
    action = "unpublished";
  }

  await logContentChange({
    entityType: "recipe",
    entityId: recipeId,
    entityTitle: updates.title,
    action,
    summary:
      action === "published"
        ? `Published recipe "${updates.title}".`
        : action === "unpublished"
        ? `Moved recipe "${updates.title}" back to draft.`
        : `Updated recipe "${updates.title}" (${diffs.length || 1} change${diffs.length === 1 ? "" : "s"}).`,
    changes: diffs,
    adminContext,
  });

  return { id: recipeId, ...updates };
}

/**
 * US-16: Delete an existing recipe and log removal for US-26.
 */
export async function deleteRecipe(recipe, adminContext) {
  if (!recipe?.id) throw new Error("Recipe ID is required.");
  await remove(ref(db, `recipes/${recipe.id}`));

  await logContentChange({
    entityType: "recipe",
    entityId: recipe.id,
    entityTitle: recipe.title || "Untitled Recipe",
    action: "deleted",
    summary: `Deleted recipe "${recipe.title}" (was ${recipe.status || "draft"}).`,
    changes: [
      { field: "Status", before: recipe.status || "draft", after: "Deleted" },
      { field: "Region", before: recipe.region || "—", after: "Removed" },
    ],
    adminContext,
  });
}

/**
 * US-16: One-click idempotent seed of 18 curated Filipino starter recipes into Firebase RTDB.
 */
export async function seedStarterRecipes(adminContext) {
  const snapshot = await get(ref(db, "recipes"));
  const existing = snapshot.exists() ? snapshot.val() : {};

  let seededCount = 0;
  for (const recipe of STARTER_RECIPES) {
    if (!existing[recipe.id]) {
      await set(ref(db, `recipes/${recipe.id}`), {
        ...recipe,
        createdBy: adminContext?.uid || "",
        createdByName: adminContext?.displayName || adminContext?.email || "Administrator",
        createdAt: serverTimestamp(),
        updatedBy: adminContext?.uid || "",
        updatedByName: adminContext?.displayName || adminContext?.email || "Administrator",
        updatedAt: serverTimestamp(),
      });
      seededCount++;
    }
  }

  if (seededCount > 0) {
    await logContentChange({
      entityType: "recipe",
      entityId: "starter-catalog",
      entityTitle: `Filipino Starter Catalog (${seededCount} recipes)`,
      action: "seeded",
      summary: `Seeded ${seededCount} curated Filipino starter recipes into the centralized recipe database.`,
      changes: [{ field: "Recipes Added", before: "0", after: `${seededCount} published recipes` }],
      adminContext,
    });
  }

  return { seeded: seededCount > 0, count: seededCount };
}

/**
 * US-26: Subscribe to administrative content change logs (strictly Super Admin only).
 */
export function subscribeContentChangeLogs(role, onData, onError) {
  if (role !== "super_admin") {
    if (typeof onError === "function") {
      onError(new Error("Access Restricted: Content oversight is limited to authorized Super Admin accounts."));
    }
    return () => {};
  }

  const logsRef = ref(db, "contentChangeLogs");
  return onValue(
    logsRef,
    (snapshot) => {
      if (!snapshot.exists()) {
        onData([]);
        return;
      }
      const list = Object.entries(snapshot.val())
        .map(([id, item]) => ({
          id,
          ...item,
          changes: Array.isArray(item?.changes) ? item.changes : [],
        }))
        .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
      onData(list);
    },
    (error) => {
      if (typeof onError === "function") onError(error);
    }
  );
}

/**
 * Computes a profile-alignment match score (0–100) for a recipe based on a user's US-03 onboarding profile.
 */
export function scoreRecipeForUser(recipe, onboarding) {
  if (!onboarding || !recipe) return { score: 0, reasons: [] };
  let score = 50;
  const reasons = [];

  const userDiets = Array.isArray(onboarding.dietaryRestrictions) ? onboarding.dietaryRestrictions : [];
  const recipeTags = Array.isArray(recipe.dietaryTags) ? recipe.dietaryTags : [];
  for (const diet of userDiets) {
    if (recipeTags.includes(diet)) {
      score += 12;
      reasons.push(diet);
    } else {
      score -= 18;
    }
  }

  const userConds = (Array.isArray(onboarding.comorbidities) ? onboarding.comorbidities : []).filter(
    (c) => c !== "none"
  );
  const recipeConds = Array.isArray(recipe.comorbidityFriendly) ? recipe.comorbidityFriendly : [];
  for (const cond of userConds) {
    if (recipeConds.includes(cond)) {
      score += 14;
      reasons.push("Health-Aligned");
    } else {
      score -= 12;
    }
  }

  if (onboarding.cookingSkill && recipe.difficulty === onboarding.cookingSkill) {
    score += 10;
    reasons.push("Skill Match");
  }
  if (onboarding.spiceLevel && recipe.spiceLevel === onboarding.spiceLevel) {
    score += 6;
  }
  if (onboarding.vegTexture && recipe.vegTexture === onboarding.vegTexture) {
    score += 6;
  }
  if (
    Array.isArray(onboarding.preferredMethods) &&
    onboarding.preferredMethods.includes(recipe.cookingMethod)
  ) {
    score += 8;
    reasons.push(recipe.cookingMethod);
  }

  return {
    score: Math.max(0, Math.min(100, score)),
    reasons: [...new Set(reasons)].slice(0, 3),
  };
}

/**
 * Subscribe to the signed-in user's saved recipes map (`users/{uid}/savedRecipes`).
 * Shared across Web and Mobile for real-time bookmark sync.
 */
export function subscribeSavedRecipes(uid, onData) {
  if (!uid) {
    onData({});
    return () => {};
  }
  const savedRef = ref(db, `users/${uid}/savedRecipes`);
  return onValue(
    savedRef,
    (snapshot) => {
      onData(snapshot.exists() ? snapshot.val() : {});
    },
    () => {
      onData({});
    }
  );
}

/**
 * Toggle bookmark status for a recipe in the user's Saved Recipes list.
 */
export async function toggleSavedRecipe(uid, recipe, isCurrentlySaved, collectionId = "favorites") {
  if (!uid || !recipe?.id) throw new Error("Sign in to save recipes.");
  const itemRef = ref(db, `users/${uid}/savedRecipes/${recipe.id}`);
  if (isCurrentlySaved) {
    await remove(itemRef);
    return false;
  }
  await set(itemRef, {
    recipeId: recipe.id,
    title: recipe.title || "",
    region: recipe.region || "",
    mealType: recipe.mealType || "",
    imageUrl: sanitizeImageUrl(recipe.imageUrl),
    collectionId: collectionId || "favorites",
    savedAt: serverTimestamp(),
  });
  return true;
}

/**
 * Move an already-saved recipe (or save a new one) into a specific collection.
 */
export async function assignRecipeToCollection(uid, recipe, collectionId) {
  if (!uid || !recipe?.id) throw new Error("Sign in to organize collections.");
  const itemRef = ref(db, `users/${uid}/savedRecipes/${recipe.id}`);
  await update(itemRef, {
    recipeId: recipe.id,
    title: recipe.title || "",
    region: recipe.region || "",
    mealType: recipe.mealType || "",
    imageUrl: sanitizeImageUrl(recipe.imageUrl),
    collectionId: collectionId || "favorites",
    savedAt: serverTimestamp(),
  });
}

/**
 * Subscribe to the user's custom recipe collections (`users/{uid}/collections`).
 */
export function subscribeUserCollections(uid, onData) {
  if (!uid) {
    onData([]);
    return () => {};
  }
  const colRef = ref(db, `users/${uid}/collections`);
  return onValue(
    colRef,
    (snapshot) => {
      if (!snapshot.exists()) {
        onData([]);
        return;
      }
      const list = Object.entries(snapshot.val())
        .map(([id, item]) => ({ id, ...item }))
        .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
      onData(list);
    },
    () => {
      onData([]);
    }
  );
}

/**
 * Create a new custom collection (e.g., "Weeknight Ulam", "Healthy Picks").
 */
export async function createUserCollection(uid, name, description = "") {
  if (!uid) throw new Error("Sign in to create collections.");
  const trimmed = String(name || "").trim();
  if (trimmed.length < 2) {
    throw new Error("Collection name must be at least 2 characters.");
  }
  const colRef = push(ref(db, `users/${uid}/collections`));
  const payload = {
    id: colRef.key,
    name: trimmed,
    description: String(description || "").trim(),
    createdAt: serverTimestamp(),
  };
  await set(colRef, payload);
  return payload;
}

/**
 * Delete a custom collection and safely re-assign its recipes back to "favorites".
 */
export async function deleteUserCollection(uid, collectionId, savedRecipesMap = {}) {
  if (!uid || !collectionId) return;
  const affected = Object.entries(savedRecipesMap || {}).filter(
    ([, item]) => item?.collectionId === collectionId
  );
  for (const [recipeId] of affected) {
    await update(ref(db, `users/${uid}/savedRecipes/${recipeId}`), {
      collectionId: "favorites",
    });
  }
  await remove(ref(db, `users/${uid}/collections/${collectionId}`));
}

