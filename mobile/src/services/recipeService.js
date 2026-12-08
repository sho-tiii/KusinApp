import { ref, onValue, set, push, update, remove, serverTimestamp } from "firebase/database";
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

function normalizePublishedRecipes(val) {
  if (!val || typeof val !== "object") return [];
  return Object.entries(val)
    .map(([id, item]) => {
      const starterPhoto = STARTER_PHOTO_MAP[id];
      return {
        id,
        ...item,
        imageUrl: item?.imageUrl || starterPhoto?.imageUrl || "",
        imageFallbackUrl: item?.imageFallbackUrl || starterPhoto?.imageFallbackUrl || "",
        imageCredit: item?.imageCredit || starterPhoto?.imageCredit || "",
        ingredients: Array.isArray(item?.ingredients) ? item.ingredients : [],
        instructions: Array.isArray(item?.instructions) ? item.instructions : [],
        dietaryTags: Array.isArray(item?.dietaryTags) ? item.dietaryTags : [],
        comorbidityFriendly: Array.isArray(item?.comorbidityFriendly)
          ? item.comorbidityFriendly
          : [],
        status: item?.status === "published" ? "published" : "draft",
      };
    })
    .filter((r) => r.status === "published")
    .sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));
}

export function subscribeMobileRecipes(onData, onError) {
  if (!db) {
    onData([]);
    return () => {};
  }
  const recipesRef = ref(db, "recipes");
  return onValue(
    recipesRef,
    (snapshot) => {
      onData(normalizePublishedRecipes(snapshot.exists() ? snapshot.val() : null));
    },
    (err) => {
      if (typeof onError === "function") onError(err);
    }
  );
}

export function getTodayDateKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function subscribeTodayQuickMeals(uid, dateKey, onData) {
  if (!uid || !db) {
    onData({});
    return () => {};
  }
  const mealsRef = ref(db, `users/${uid}/quickMeals/${dateKey}`);
  return onValue(
    mealsRef,
    (snapshot) => {
      onData(snapshot.exists() ? snapshot.val() : {});
    },
    () => {
      onData({});
    }
  );
}

export async function saveQuickMealSlot(uid, dateKey, slotKey, recipe) {
  if (!uid || !db) return;
  const slotRef = ref(db, `users/${uid}/quickMeals/${dateKey}/${slotKey}`);
  if (!recipe) {
    await remove(slotRef);
    return;
  }
  const servings = Math.max(1, Number(recipe.servings) || 2);
  await set(slotRef, {
    recipeId: recipe.id || recipe.title,
    title: recipe.title,
    caloriesPerServing: Number(recipe.caloriesPerServing) || 0,
    estimatedCostPhp: Number(recipe.estimatedCostPhp) || 0,
    servings,
    costPerServing: Math.round((Number(recipe.estimatedCostPhp) || 0) / servings),
    region: recipe.region || "",
    mealType: recipe.mealType || "",
    updatedAt: serverTimestamp(),
  });
}

export function subscribeMobileDailyBudget(uid, onData) {
  if (!uid || !db) {
    onData(450);
    return () => {};
  }
  const budgetRef = ref(db, `users/${uid}/dailyBudget`);
  return onValue(
    budgetRef,
    (snapshot) => {
      const val = snapshot.exists() ? Number(snapshot.val()) : 450;
      onData(val > 0 ? val : 450);
    },
    () => {
      onData(450);
    }
  );
}

export async function saveMobileDailyBudget(uid, amount) {
  if (!uid || !db) return;
  const clean = Math.max(100, Number(amount) || 450);
  await set(ref(db, `users/${uid}/dailyBudget`), clean);
}

export function subscribeMobileSavedRecipes(uid, onData) {
  if (!uid || !db) {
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

export function subscribeMobileCollections(uid, onData) {
  if (!uid || !db) {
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
      const list = Object.entries(snapshot.val()).map(([id, item]) => ({
        id,
        name: item?.name || "Collection",
        description: item?.description || "",
      }));
      onData(list);
    },
    () => {
      onData([]);
    }
  );
}

export async function createMobileCollection(uid, name, description = "") {
  if (!uid || !db) throw new Error("Sign in to create collections.");
  const trimmed = String(name || "").trim();
  if (trimmed.length < 2) {
    throw new Error("Collection name must be at least 2 characters.");
  }
  const colRef = push(ref(db, `users/${uid}/collections`));
  const payload = {
    name: trimmed,
    description: String(description || "").trim(),
    createdAt: serverTimestamp(),
  };
  await set(colRef, payload);
  return { id: colRef.key, name: trimmed, description: payload.description };
}

export async function assignMobileRecipeCollection(uid, recipeId, collectionId = "favorites") {
  if (!uid || !db || !recipeId) return;
  await update(ref(db, `users/${uid}/savedRecipes/${recipeId}`), {
    collectionId: collectionId || "favorites",
    updatedAt: serverTimestamp(),
  });
}

export async function toggleMobileSavedRecipe(uid, recipe, isCurrentlySaved, collectionId = "favorites") {
  if (!uid || !db || !recipe?.id) return;
  const itemRef = ref(db, `users/${uid}/savedRecipes/${recipe.id}`);
  if (isCurrentlySaved) {
    await remove(itemRef);
    return;
  }
  await set(itemRef, {
    recipeId: recipe.id,
    title: recipe.title || "",
    region: recipe.region || "",
    mealType: recipe.mealType || "",
    imageUrl: recipe.imageUrl || "",
    collectionId: collectionId || "favorites",
    savedAt: serverTimestamp(),
  });
}

export function scoreRecipeForUser(recipe, onboarding) {
  if (!onboarding || !recipe) return { score: 0, reasons: [] };
  let score = 50;
  const reasons = [];

  const userDiets = Array.isArray(onboarding.dietaryRestrictions)
    ? onboarding.dietaryRestrictions
    : [];
  const recipeTags = Array.isArray(recipe.dietaryTags) ? recipe.dietaryTags : [];
  for (const diet of userDiets) {
    if (recipeTags.includes(diet)) {
      score += 12;
      reasons.push(diet);
    } else {
      score -= 18;
    }
  }

  const userConds = (Array.isArray(onboarding.comorbidities)
    ? onboarding.comorbidities
    : []
  ).filter((c) => c !== "none");
  const recipeConds = Array.isArray(recipe.comorbidityFriendly)
    ? recipe.comorbidityFriendly
    : [];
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
