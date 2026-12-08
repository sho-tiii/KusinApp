import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Modal,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { colors, shadow } from "../theme";
import { ConfirmationModal, Icon, SAFE_TOP_PAD } from "../components/ui";
import MobileHomeTab from "../components/home/MobileHomeTab";
import MobileRecipesTab from "../components/home/MobileRecipesTab";
import MobileSavedTab from "../components/home/MobileSavedTab";
import MobileRecipeDetailModal from "../components/home/MobileRecipeDetailModal";
import { logoutMobileUser } from "../services/authService";
import {
  assignMobileRecipeCollection,
  createMobileCollection,
  getTodayDateKey,
  saveMobileDailyBudget,
  saveQuickMealSlot,
  scoreRecipeForUser,
  subscribeMobileCollections,
  subscribeMobileDailyBudget,
  subscribeMobileRecipes,
  subscribeMobileSavedRecipes,
  subscribeTodayQuickMeals,
  toggleMobileSavedRecipe,
} from "../services/recipeService";
import { STARTER_RECIPES } from "../data/starterRecipes";

const CONDITION_LABELS = {
  none: "None",
  hypertension: "Hypertension",
  diabetes: "Diabetes",
  high_cholesterol: "High Cholesterol",
  hyperuricemia_gout: "Gout",
  gerd_acid_reflux: "Acid Reflux / GERD",
};

const SKILL_LABELS = {
  beginner: "Beginner",
  intermediate: "Home Cook",
  advanced: "Confident",
};

const MEAL_SLOTS = [
  { key: "breakfast", label: "Almusal" },
  { key: "lunch", label: "Tanghalian" },
  { key: "dinner", label: "Hapunan" },
  { key: "merienda", label: "Merienda" },
];

const BUDGET_PRESETS = [250, 350, 450, 600, 800];

function getBmiDotPercent(bmiValue) {
  const n = Number(bmiValue);
  if (!n || Number.isNaN(n)) return 0;
  const clamped = Math.max(15, Math.min(35, n));
  return Math.round(((clamped - 15) / 20) * 100);
}

/**
 * Modular KusinApp Mobile Shell:
 * - Clean 4-tab bottom navigation (Home | Recipes | Saved | Profile).
 * - BMI gauge moved into Profile tab so Home stays focused on cooking & daily meal budget.
 * - Persists dailyBudget & collections in Firebase RTDB.
 * - Preserves per-recipe ingredient/step checkoffs across modal closes & meal plan assignment.
 * - Non-blocking Undo toast bar for unsaved dishes.
 */
export default function HomeScreen({
  user,
  profile,
  onFinishSetup,
  onUpdatePreferences,
  onLoggedOut,
}) {
  const first = (user?.displayName || profile?.displayName || "Chef").split(" ")[0];
  const ob = profile?.onboarding;
  const dateKey = useMemo(() => getTodayDateKey(), []);

  const [activeTab, setActiveTab] = useState("home");
  const [dbRecipes, setDbRecipes] = useState([]);
  const [loadingRecipes, setLoadingRecipes] = useState(true);
  const [todayMeals, setTodayMeals] = useState({});
  const [savedRecipesMap, setSavedRecipesMap] = useState({});
  const [collections, setCollections] = useState([]);
  const [dailyBudget, setDailyBudget] = useState(450);

  // Home quick filter state
  const [homeQuery, setHomeQuery] = useState("");
  const [homeChip, setHomeChip] = useState("all");

  // Recipes tab state
  const [recipeMode, setRecipeMode] = useState("all");
  const [recipeViewMode, setRecipeViewMode] = useState("grid");
  const [search, setSearch] = useState("");
  const [mealFilter, setMealFilter] = useState("All");
  const [styleFilter, setStyleFilter] = useState("all");
  const [pendingSlotKey, setPendingSlotKey] = useState(null);

  // Recipe Detail interactive states preserved per recipeId
  const [selectedRecipe, setSelectedRecipe] = useState(null);
  const [paxByRecipe, setPaxByRecipe] = useState({});
  const [checkedByRecipe, setCheckedByRecipe] = useState({});
  const [stepsByRecipe, setStepsByRecipe] = useState({});

  // Sheets, Modals & Undo Toast
  const [planSheetOpen, setPlanSheetOpen] = useState(false);
  const [budgetModalOpen, setBudgetModalOpen] = useState(false);
  const [logoutModal, setLogoutModal] = useState(false);
  const [updatePrefModal, setUpdatePrefModal] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [errorModal, setErrorModal] = useState(null);
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  const showToast = (message, undoAction = null) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ message, undoAction });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, 4500);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const unsub = subscribeMobileRecipes(
      (list) => {
        setDbRecipes(list);
        setLoadingRecipes(false);
      },
      () => {
        setLoadingRecipes(false);
      }
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!user?.uid) return undefined;
    const unsubMeals = subscribeTodayQuickMeals(user.uid, dateKey, setTodayMeals);
    const unsubSaved = subscribeMobileSavedRecipes(user.uid, setSavedRecipesMap);
    const unsubCols = subscribeMobileCollections(user.uid, setCollections);
    const unsubBudget = subscribeMobileDailyBudget(user.uid, setDailyBudget);
    return () => {
      unsubMeals?.();
      unsubSaved?.();
      unsubCols?.();
      unsubBudget?.();
    };
  }, [user?.uid, dateKey]);

  const usingFallback = !loadingRecipes && dbRecipes.length === 0;
  const allRecipes = usingFallback ? STARTER_RECIPES : dbRecipes;

  const rankedRecipes = useMemo(() => {
    return allRecipes
      .map((r) => {
        const m = ob ? scoreRecipeForUser(r, ob) : { score: 0, reasons: [] };
        return { ...r, _score: m.score, _reasons: m.reasons };
      })
      .sort((a, b) => (ob ? b._score - a._score : (a.title || "").localeCompare(b.title || "")));
  }, [allRecipes, ob]);

  const savedRecipesList = useMemo(
    () => rankedRecipes.filter((r) => Boolean(savedRecipesMap?.[r.id])),
    [rankedRecipes, savedRecipesMap]
  );

  const homeFeaturedRecipes = useMemo(() => {
    const q = homeQuery.trim().toLowerCase();
    return rankedRecipes
      .filter((r) => {
        const hay = `${r.title} ${r.description} ${r.region} ${r.cookingMethod} ${(r.ingredients || [])
          .map((i) => i.name)
          .join(" ")}`.toLowerCase();
        if (q && !hay.includes(q)) return false;
        if (homeChip === "chicken" && !hay.includes("chicken") && !hay.includes("manok")) return false;
        if (
          homeChip === "fish" &&
          !hay.includes("bangus") &&
          !hay.includes("tilapia") &&
          !hay.includes("tinapa") &&
          !hay.includes("tanigue") &&
          !hay.includes("tuna") &&
          !hay.includes("fish")
        ) {
          return false;
        }
        if (
          homeChip === "gulay" &&
          !hay.includes("pinakbet") &&
          !hay.includes("monggo") &&
          !hay.includes("sayote") &&
          !hay.includes("talong") &&
          !hay.includes("lumpia") &&
          !hay.includes("laing")
        ) {
          return false;
        }
        if (homeChip === "profile" && ob && r._score < 50) return false;
        return true;
      })
      .slice(0, 6);
  }, [rankedRecipes, homeQuery, homeChip, ob]);

  const filteredRecipes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rankedRecipes.filter((r) => {
      if (recipeMode === "matches" && ob && r._score < 45) return false;
      if (mealFilter !== "All" && r.mealType !== mealFilter) return false;
      if (styleFilter === "quick") {
        const total = (Number(r.prepTimeMins) || 0) + (Number(r.cookTimeMins) || 0);
        if (total > 35) return false;
      }
      if (styleFilter === "budget") {
        const perPax = Math.round(
          (Number(r.estimatedCostPhp) || 0) / Math.max(1, Number(r.servings) || 2)
        );
        if (perPax > 65) return false;
      }
      if (styleFilter === "comfort" && r.difficulty === "advanced") return false;
      if (styleFilter === "healthy" && (Number(r.caloriesPerServing) || 0) > 350) return false;
      if (styleFilter === "sabaw" && !String(r.cookingMethod || "").includes("Sabaw")) return false;
      if (!q) return true;
      const hay = [
        r.title,
        r.description,
        r.region,
        r.mealType,
        ...(r.dietaryTags || []),
        ...(r.ingredients || []).map((i) => i.name),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [rankedRecipes, recipeMode, mealFilter, styleFilter, search, ob]);

  // Accurate per-serving daily calorie & budget computation
  const plannedSummary = useMemo(() => {
    const entries = Object.values(todayMeals || {}).filter(Boolean);
    const totalKcal = entries.reduce((sum, item) => sum + (Number(item.caloriesPerServing) || 0), 0);
    const spentBudget = entries.reduce((sum, item) => {
      if (item.costPerServing) return sum + Number(item.costPerServing);
      const servings = Math.max(1, Number(item.servings) || 4);
      return sum + Math.round((Number(item.estimatedCostPhp) || 0) / servings);
    }, 0);
    const targetKcal = Math.max(1200, Number(ob?.bmr) || 2000);
    const pctKcal = Math.min(100, Math.round((totalKcal / targetKcal) * 100));
    const remainingKcal = Math.max(0, targetKcal - totalKcal);
    const remainingBudget = Math.max(0, dailyBudget - spentBudget);
    const pctBudget = Math.min(100, Math.round((spentBudget / Math.max(1, dailyBudget)) * 100));
    return {
      count: entries.length,
      totalKcal,
      targetKcal,
      pctKcal,
      remainingKcal,
      dailyBudget,
      spentBudget,
      remainingBudget,
      pctBudget,
    };
  }, [todayMeals, ob, dailyBudget]);

  const savedCount = Object.keys(savedRecipesMap || {}).length;
  const matchCount = useMemo(
    () => (ob ? rankedRecipes.filter((r) => r._score >= 45).length : rankedRecipes.length),
    [rankedRecipes, ob]
  );

  const openRecipeDetail = (recipe) => {
    setSelectedRecipe(recipe);
  };

  const selectedId = selectedRecipe?.id || "";
  const activeDetailPax =
    (selectedId && paxByRecipe[selectedId]) || Math.max(1, Number(selectedRecipe?.servings) || 2);
  const activeChecked = (selectedId && checkedByRecipe[selectedId]) || {};
  const activeSteps = (selectedId && stepsByRecipe[selectedId]) || {};

  const setActiveDetailPax = (updater) => {
    if (!selectedId) return;
    setPaxByRecipe((prev) => {
      const current = prev[selectedId] || Math.max(1, Number(selectedRecipe?.servings) || 2);
      const nextVal = typeof updater === "function" ? updater(current) : updater;
      return { ...prev, [selectedId]: nextVal };
    });
  };

  const setActiveChecked = (updater) => {
    if (!selectedId) return;
    setCheckedByRecipe((prev) => {
      const current = prev[selectedId] || {};
      const nextVal = typeof updater === "function" ? updater(current) : updater;
      return { ...prev, [selectedId]: nextVal };
    });
  };

  const setActiveSteps = (updater) => {
    if (!selectedId) return;
    setStepsByRecipe((prev) => {
      const current = prev[selectedId] || {};
      const nextVal = typeof updater === "function" ? updater(current) : updater;
      return { ...prev, [selectedId]: nextVal };
    });
  };

  const handleToggleSave = async (recipe) => {
    if (!user?.uid || !recipe?.id) return;
    const prevMeta = savedRecipesMap?.[recipe.id];
    const isSaved = Boolean(prevMeta);
    try {
      await toggleMobileSavedRecipe(user.uid, recipe, isSaved, prevMeta?.collectionId || "favorites");
      if (isSaved) {
        showToast(`Removed "${recipe.title}" from Saved`, async () => {
          await toggleMobileSavedRecipe(
            user.uid,
            recipe,
            false,
            prevMeta?.collectionId || "favorites"
          );
          setToast(null);
        });
      } else {
        showToast(`Saved "${recipe.title}"`);
      }
    } catch (err) {
      setErrorModal(err?.message || "Failed to update saved recipe.");
    }
  };

  const handleAssignSlot = async (slotKey, recipe) => {
    if (!user?.uid) return;
    try {
      await saveQuickMealSlot(user.uid, dateKey, slotKey, recipe);
      setPendingSlotKey(null);
      const slotLabel = MEAL_SLOTS.find((m) => m.key === slotKey)?.label || slotKey;
      showToast(
        recipe
          ? `Added "${recipe.title}" to ${slotLabel}`
          : `Removed dish from ${slotLabel}`
      );
    } catch (err) {
      setErrorModal(err?.message || "Failed to update today's meal plan.");
    }
  };

  const handleBudgetSelect = async (amt) => {
    setDailyBudget(amt);
    setBudgetModalOpen(false);
    try {
      await saveMobileDailyBudget(user?.uid, amt);
      showToast(`Daily budget set to ₱${amt}`);
    } catch (err) {
      setErrorModal(err?.message || "Could not save daily budget.");
    }
  };

  const handleCreateCollection = async (name, description = "") => {
    return createMobileCollection(user?.uid, name, description);
  };

  const handleAssignCollection = async (recipe, collectionId) => {
    if (!user?.uid || !recipe?.id) return;
    try {
      await assignMobileRecipeCollection(user.uid, recipe.id, collectionId);
      const colName =
        collectionId === "favorites"
          ? "All saved"
          : collections.find((c) => c.id === collectionId)?.name || "Collection";
      showToast(`Moved "${recipe.title}" to ${colName}`);
    } catch (err) {
      setErrorModal(err?.message || "Could not update collection.");
    }
  };

  const handleSelectRecipeFromExplorer = (recipe) => {
    if (pendingSlotKey) {
      handleAssignSlot(pendingSlotKey, recipe);
      setPlanSheetOpen(true);
      return;
    }
    openRecipeDetail(recipe);
  };

  const handleLogoutConfirm = async () => {
    setLoggingOut(true);
    try {
      await logoutMobileUser();
      setLogoutModal(false);
      onLoggedOut?.();
    } catch (err) {
      setLogoutModal(false);
      setErrorModal(err?.message || "Failed to log out. Please try again.");
    } finally {
      setLoggingOut(false);
    }
  };

  const jumpToStyle = (styleId) => {
    setStyleFilter(styleId);
    setMealFilter("All");
    setRecipeMode("all");
    setPendingSlotKey(null);
    setActiveTab("recipes");
  };

  const handleViewAllFromHome = () => {
    if (homeQuery.trim()) setSearch(homeQuery.trim());
    setStyleFilter("all");
    setMealFilter("All");
    setRecipeMode(homeChip === "profile" ? "matches" : "all");
    setActiveTab("recipes");
  };

  const hasBmi = Boolean(ob && Number(ob.bmi) > 0);
  const bmiDotLeft = getBmiDotPercent(ob?.bmi);

  return (
    <SafeAreaView style={s.safe}>
      {activeTab === "home" && (
        <MobileHomeTab
          first={first}
          ob={ob}
          plannedSummary={plannedSummary}
          homeQuery={homeQuery}
          setHomeQuery={setHomeQuery}
          homeChip={homeChip}
          setHomeChip={setHomeChip}
          homeFeaturedRecipes={homeFeaturedRecipes}
          onOpenProfile={() => setActiveTab("profile")}
          onOpenMealPlan={() => setPlanSheetOpen(true)}
          onViewAllRecipes={handleViewAllFromHome}
          onOpenRecipeDetail={openRecipeDetail}
          onJumpToStyle={jumpToStyle}
          onEditBudget={() => setBudgetModalOpen(true)}
        />
      )}

      {activeTab === "recipes" && (
        <MobileRecipesTab
          totalDishCount={allRecipes.length}
          filteredRecipes={filteredRecipes}
          recipeMode={recipeMode}
          setRecipeMode={setRecipeMode}
          recipeViewMode={recipeViewMode}
          setRecipeViewMode={setRecipeViewMode}
          search={search}
          setSearch={setSearch}
          mealFilter={mealFilter}
          setMealFilter={setMealFilter}
          styleFilter={styleFilter}
          setStyleFilter={setStyleFilter}
          matchCount={matchCount}
          savedRecipesMap={savedRecipesMap}
          pendingSlotKey={pendingSlotKey}
          onClearPendingSlot={() => setPendingSlotKey(null)}
          onSelectRecipe={handleSelectRecipeFromExplorer}
          onToggleSave={handleToggleSave}
        />
      )}

      {activeTab === "saved" && (
        <MobileSavedTab
          savedRecipesList={savedRecipesList}
          savedRecipesMap={savedRecipesMap}
          collections={collections}
          onOpenRecipeDetail={openRecipeDetail}
          onToggleSave={handleToggleSave}
          onBrowseRecipes={() => setActiveTab("recipes")}
          onCreateCollection={handleCreateCollection}
          onAssignCollection={handleAssignCollection}
        />
      )}

      {activeTab === "profile" && (
        <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
          <View style={s.profileCard}>
            <View style={s.profileAvatarLg}>
              <Text style={s.profileAvatarLgTxt}>{first[0]?.toUpperCase() || "K"}</Text>
            </View>
            <Text style={s.profileName}>
              {user?.displayName || profile?.displayName || "KusinApp User"}
            </Text>
            <Text style={s.profileEmail}>{user?.email || ""}</Text>

            {/* Your BMI & Health Profile Gauge (Moved from Home to Profile for calm UX) */}
            <View style={s.bmiCard}>
              <View style={s.bmiHeader}>
                <Text style={s.bmiTitle}>Your BMI</Text>
                <TouchableOpacity
                  onPress={() => (ob ? setUpdatePrefModal(true) : onFinishSetup?.())}
                  activeOpacity={0.7}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  accessibilityRole="button"
                  accessibilityLabel={hasBmi ? "Update BMI details" : "Set up your BMI profile"}
                >
                  <Text style={s.bmiLink}>{hasBmi ? "Update ›" : "Set Up ›"}</Text>
                </TouchableOpacity>
              </View>

              {hasBmi ? (
                <>
                  <View style={s.bmiBadgeWrap}>
                    <View style={s.bmiStatusPill}>
                      <Text style={s.bmiStatusTxt}>{ob.bmiCategory || "Healthy range"}</Text>
                    </View>
                  </View>

                  <View style={s.bmiTrackWrap}>
                    <View style={s.bmiTrack}>
                      <View style={[s.bmiSeg, { flex: 18, backgroundColor: "#3B82F6" }]} />
                      <View style={[s.bmiSeg, { flex: 33, backgroundColor: "#15803D" }]} />
                      <View style={[s.bmiSeg, { flex: 25, backgroundColor: "#F59E0B" }]} />
                      <View style={[s.bmiSeg, { flex: 24, backgroundColor: "#DC2626" }]} />
                    </View>
                    <View style={[s.bmiDot, { left: `${bmiDotLeft}%` }]} />
                  </View>

                  <View style={s.bmiScaleRow}>
                    <Text style={s.bmiScaleMark}>18.5</Text>
                    <Text style={s.bmiBigNumber}>{ob.bmi}</Text>
                    <Text style={s.bmiScaleMark}>25.0</Text>
                    <Text style={s.bmiScaleMark}>30.0</Text>
                  </View>
                </>
              ) : (
                <View style={s.bmiEmptyWrap}>
                  <Text style={s.bmiEmptyTitle}>No body metrics saved yet</Text>
                  <Text style={s.bmiEmptySub}>
                    Add your height and weight in Kusina Setup to calculate BMI and daily calories.
                  </Text>
                </View>
              )}
            </View>

            <TouchableOpacity
              style={s.prefBanner}
              accessibilityRole="button"
              onPress={() => (ob ? setUpdatePrefModal(true) : onFinishSetup?.())}
            >
              <View style={{ flex: 1 }}>
                <Text style={s.prefBannerTitle}>
                  {ob ? "Update Kusina Preferences" : "Finish Setting Up Your Kusina"}
                </Text>
                <Text style={s.prefBannerSub}>
                  Household size, allergies, cooking style, and health needs.
                </Text>
              </View>
              <Icon name="chevron-right" size={18} color={colors.primaryDark} />
            </TouchableOpacity>

            <View style={s.profileRows}>
              <Row label="Saved Recipes" value={`${savedCount} dishes`} />
              <Row label="Today's Planned" value={`${plannedSummary.count} / 4 slots`} />
              <Row label="Daily Budget Target" value={`₱${dailyBudget}`} />
              {ob ? (
                <>
                  {ob.bmr > 0 ? (
                    <Row label="Daily Calorie Guide" value={`~${ob.bmr} kcal`} />
                  ) : null}
                  <Row label="Household" value={`${ob.householdSize} pax`} />
                  <Row label="Cooking Skill" value={SKILL_LABELS[ob.cookingSkill] || "Beginner"} />
                  <Row
                    label="Health Needs"
                    value={(ob.comorbidities || ["none"])
                      .map((c) => CONDITION_LABELS[c] || c)
                      .join(", ")}
                  />
                </>
              ) : null}
            </View>

            <TouchableOpacity
              style={s.logoutBtn}
              accessibilityRole="button"
              accessibilityLabel="Sign out of KusinApp"
              onPress={() => setLogoutModal(true)}
            >
              <Text style={s.logoutTxt}>Sign Out</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      )}

      {/* Non-Blocking Toast / Undo Bar */}
      {toast ? (
        <View style={s.toastWrap} pointerEvents="box-none">
          <View style={s.toastBar} accessibilityRole="alert">
            <Text style={s.toastTxt} numberOfLines={2}>
              {toast.message}
            </Text>
            {typeof toast.undoAction === "function" ? (
              <TouchableOpacity
                onPress={toast.undoAction}
                style={s.toastUndoBtn}
                accessibilityRole="button"
                accessibilityLabel="Undo last action"
              >
                <Text style={s.toastUndoTxt}>Undo</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>
      ) : null}

      {/* Clean 4-Tab Bottom Navigation: Home | Recipes | Saved | Profile */}
      <View style={s.bottomBar} accessibilityRole="tablist">
        <TouchableOpacity
          style={s.tabItem}
          onPress={() => setActiveTab("home")}
          activeOpacity={0.75}
          accessibilityRole="tab"
          accessibilityLabel="Home tab"
          accessibilityState={{ selected: activeTab === "home" }}
        >
          <Icon
            name="home"
            size={21}
            color={activeTab === "home" ? colors.primaryDark : colors.inkMuted}
          />
          <Text style={[s.tabLabel, activeTab === "home" && s.tabLabelActive]}>Home</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={s.tabItem}
          onPress={() => setActiveTab("recipes")}
          activeOpacity={0.75}
          accessibilityRole="tab"
          accessibilityLabel="Recipes tab"
          accessibilityState={{ selected: activeTab === "recipes" }}
        >
          <Icon
            name="book"
            size={21}
            color={activeTab === "recipes" ? colors.primaryDark : colors.inkMuted}
          />
          <Text style={[s.tabLabel, activeTab === "recipes" && s.tabLabelActive]}>Recipes</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={s.tabItem}
          onPress={() => setActiveTab("saved")}
          activeOpacity={0.75}
          accessibilityRole="tab"
          accessibilityLabel={`Saved recipes tab, ${savedCount} saved`}
          accessibilityState={{ selected: activeTab === "saved" }}
        >
          <Icon
            name={activeTab === "saved" ? "bookmark-filled" : "bookmark"}
            size={20}
            color={activeTab === "saved" ? colors.primaryDark : colors.inkMuted}
          />
          <Text style={[s.tabLabel, activeTab === "saved" && s.tabLabelActive]}>
            Saved{savedCount > 0 ? ` (${savedCount})` : ""}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={s.tabItem}
          onPress={() => setActiveTab("profile")}
          activeOpacity={0.75}
          accessibilityRole="tab"
          accessibilityLabel="Profile tab"
          accessibilityState={{ selected: activeTab === "profile" }}
        >
          <Icon
            name="user"
            size={21}
            color={activeTab === "profile" ? colors.primaryDark : colors.inkMuted}
          />
          <Text style={[s.tabLabel, activeTab === "profile" && s.tabLabelActive]}>Profile</Text>
        </TouchableOpacity>
      </View>

      {/* Full-Screen Recipe Detail Modal (Retains Cooking Progress & Hosts In-Modal Slot Picker) */}
      <MobileRecipeDetailModal
        recipe={selectedRecipe}
        detailPax={activeDetailPax}
        setDetailPax={setActiveDetailPax}
        checkedIngredients={activeChecked}
        setCheckedIngredients={setActiveChecked}
        completedSteps={activeSteps}
        setCompletedSteps={setActiveSteps}
        todayMeals={todayMeals}
        isSaved={Boolean(selectedRecipe && savedRecipesMap?.[selectedRecipe.id])}
        onClose={() => setSelectedRecipe(null)}
        onToggleSave={handleToggleSave}
        onAssignMealSlot={handleAssignSlot}
      />

      {/* Today's Meal Plan Sheet */}
      <Modal
        visible={planSheetOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setPlanSheetOpen(false)}
      >
        <View style={s.sheetBackdrop}>
          <View style={s.sheetCard} accessibilityViewIsModal>
            <View style={s.sheetHeader}>
              <Text style={s.sheetTitle}>Today&apos;s Meal Plan</Text>
              <TouchableOpacity
                onPress={() => setPlanSheetOpen(false)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                accessibilityRole="button"
                accessibilityLabel="Close today's meal plan"
              >
                <Icon name="close" size={20} color={colors.inkMuted} />
              </TouchableOpacity>
            </View>
            <Text style={s.sheetSub}>
              {plannedSummary.totalKcal} / {plannedSummary.targetKcal} kcal · ₱
              {plannedSummary.spentBudget} / ₱{plannedSummary.dailyBudget} est.
            </Text>

            {MEAL_SLOTS.map((slot) => {
              const planned = todayMeals?.[slot.key];
              return (
                <View key={slot.key} style={s.slotRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.slotLabel}>{slot.label}</Text>
                    <Text style={s.slotDish} numberOfLines={1}>
                      {planned ? planned.title : "Tap Choose to assign a dish"}
                    </Text>
                  </View>
                  <View style={s.slotActions}>
                    {planned ? (
                      <TouchableOpacity
                        style={s.slotRemoveBtn}
                        accessibilityRole="button"
                        accessibilityLabel={`Remove ${planned.title} from ${slot.label}`}
                        onPress={() => handleAssignSlot(slot.key, null)}
                      >
                        <Icon name="trash" size={15} color={colors.red} />
                      </TouchableOpacity>
                    ) : null}
                    <TouchableOpacity
                      style={s.slotActionBtn}
                      accessibilityRole="button"
                      onPress={() => {
                        setPendingSlotKey(slot.key);
                        setPlanSheetOpen(false);
                        setActiveTab("recipes");
                      }}
                    >
                      <Text style={s.slotActionTxt}>{planned ? "Change" : "Choose"}</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}
          </View>
        </View>
      </Modal>

      {/* Daily Budget Target Picker Modal (Persisted in Firebase RTDB) */}
      <Modal
        visible={budgetModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setBudgetModalOpen(false)}
      >
        <View style={s.sheetBackdrop}>
          <View style={s.sheetCard} accessibilityViewIsModal>
            <View style={s.sheetHeader}>
              <Text style={s.sheetTitle}>Daily Food Budget</Text>
              <TouchableOpacity
                onPress={() => setBudgetModalOpen(false)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                accessibilityRole="button"
                accessibilityLabel="Close budget picker"
              >
                <Icon name="close" size={20} color={colors.inkMuted} />
              </TouchableOpacity>
            </View>
            <Text style={s.sheetSub}>
              Choose your target per-person daily ulam budget (PHP):
            </Text>
            <View style={s.budgetChoicesRow}>
              {BUDGET_PRESETS.map((amt) => {
                const active = dailyBudget === amt;
                return (
                  <TouchableOpacity
                    key={amt}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                    onPress={() => handleBudgetSelect(amt)}
                    style={[s.budgetChoice, active && s.budgetChoiceActive]}
                  >
                    <Text style={[s.budgetChoiceTxt, active && s.budgetChoiceTxtActive]}>
                      ₱{amt}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>
      </Modal>

      <ConfirmationModal
        visible={updatePrefModal}
        title="Update Kusina Preferences"
        message="Update your BMI, household size, allergies, and health needs?"
        confirmText="Update Setup"
        cancelText="Cancel"
        onClose={() => setUpdatePrefModal(false)}
        onConfirm={() => {
          setUpdatePrefModal(false);
          onUpdatePreferences?.();
        }}
      />

      <ConfirmationModal
        visible={logoutModal}
        title="Sign Out of KusinApp"
        message="Are you sure you want to log out of your account?"
        confirmText="Log Out"
        cancelText="Cancel"
        variant="danger"
        loading={loggingOut}
        onClose={() => setLogoutModal(false)}
        onConfirm={handleLogoutConfirm}
      />

      <ConfirmationModal
        visible={Boolean(errorModal)}
        title="Something went wrong"
        message={errorModal || ""}
        confirmText="OK"
        cancelText=""
        onClose={() => setErrorModal(null)}
        onConfirm={() => setErrorModal(null)}
      />
    </SafeAreaView>
  );
}

function Row({ label, value }) {
  return (
    <View style={s.infoRow}>
      <Text style={s.infoLabel}>{label}</Text>
      <Text style={s.infoVal}>{value}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.canvas, paddingTop: SAFE_TOP_PAD },
  scroll: { paddingHorizontal: 18, paddingTop: 14, paddingBottom: 108 },

  profileCard: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
    alignItems: "center",
    ...shadow.card,
  },
  profileAvatarLg: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.primarySoft,
    borderWidth: 2,
    borderColor: colors.primaryGlow,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  profileAvatarLgTxt: { fontSize: 24, fontWeight: "800", color: colors.primaryDark },
  profileName: { fontSize: 18, fontWeight: "800", color: colors.ink },
  profileEmail: { fontSize: 13, color: colors.inkMuted, marginTop: 2 },

  bmiCard: {
    width: "100%",
    marginTop: 16,
    backgroundColor: colors.canvas,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
  },
  bmiHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  bmiTitle: { fontSize: 14, fontWeight: "800", color: colors.ink },
  bmiLink: { fontSize: 12.5, fontWeight: "700", color: colors.primaryDark },
  bmiBadgeWrap: { alignItems: "center", marginTop: 6, marginBottom: 8 },
  bmiStatusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
    backgroundColor: colors.greenSoft,
  },
  bmiStatusTxt: { fontSize: 12, fontWeight: "800", color: colors.green },
  bmiTrackWrap: { position: "relative", justifyContent: "center", height: 16 },
  bmiTrack: { flexDirection: "row", height: 6, borderRadius: 4, overflow: "hidden", gap: 2 },
  bmiSeg: { height: "100%", borderRadius: 3 },
  bmiDot: {
    position: "absolute",
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: colors.surface,
    borderWidth: 3,
    borderColor: colors.green,
    marginLeft: -7,
  },
  bmiScaleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    marginTop: 6,
  },
  bmiScaleMark: { fontSize: 11.5, fontWeight: "600", color: colors.inkMuted },
  bmiBigNumber: { fontSize: 20, fontWeight: "800", color: colors.green },
  bmiEmptyWrap: { marginTop: 8 },
  bmiEmptyTitle: { fontSize: 13.5, fontWeight: "700", color: colors.ink },
  bmiEmptySub: { fontSize: 12, color: colors.inkMuted, marginTop: 3, lineHeight: 17 },

  prefBanner: {
    width: "100%",
    marginTop: 14,
    padding: 14,
    borderRadius: 14,
    backgroundColor: colors.surfaceTint,
    borderWidth: 1,
    borderColor: colors.primaryGlow,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  prefBannerTitle: { fontSize: 13.5, fontWeight: "800", color: colors.ink },
  prefBannerSub: { fontSize: 12, color: colors.inkMuted, marginTop: 2 },
  profileRows: { width: "100%", marginTop: 14 },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: 12,
  },
  infoLabel: { fontSize: 13, color: colors.inkMuted },
  infoVal: { fontSize: 13, fontWeight: "700", color: colors.ink, textAlign: "right", flexShrink: 1 },
  logoutBtn: {
    width: "100%",
    marginTop: 18,
    minHeight: 46,
    borderRadius: 999,
    backgroundColor: colors.redSoft,
    borderWidth: 1,
    borderColor: "#FECACA",
    alignItems: "center",
    justifyContent: "center",
  },
  logoutTxt: { fontSize: 14, fontWeight: "800", color: colors.red },

  toastWrap: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: Platform.OS === "ios" ? 90 : 80,
    alignItems: "center",
  },
  toastBar: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    backgroundColor: colors.ink,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 14,
    ...shadow.card,
  },
  toastTxt: { flex: 1, fontSize: 13, fontWeight: "600", color: "#FFFFFF" },
  toastUndoBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.14)",
  },
  toastUndoTxt: { fontSize: 12.5, fontWeight: "800", color: "#FDE68A" },

  bottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    minHeight: Platform.OS === "ios" ? 80 : 68,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    paddingBottom: Platform.OS === "ios" ? 16 : 8,
    paddingTop: 6,
  },
  tabItem: { flex: 1, minHeight: 48, alignItems: "center", justifyContent: "center", gap: 3 },
  tabLabel: { fontSize: 11.5, fontWeight: "700", color: colors.inkMuted },
  tabLabelActive: { color: colors.primaryDark },

  sheetBackdrop: {
    flex: 1,
    backgroundColor: "rgba(28,25,23,0.48)",
    justifyContent: "flex-end",
  },
  sheetCard: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: Platform.OS === "ios" ? 34 : 26,
  },
  sheetHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  sheetTitle: { fontSize: 18, fontWeight: "800", color: colors.ink },
  sheetSub: { fontSize: 13, color: colors.inkMuted, marginBottom: 14 },
  slotRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: 10,
  },
  slotLabel: { fontSize: 12, fontWeight: "800", color: colors.primaryDark },
  slotDish: { fontSize: 14, fontWeight: "700", color: colors.ink, marginTop: 2 },
  slotActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  slotRemoveBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: colors.redSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  slotActionBtn: {
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  slotActionTxt: { fontSize: 12, fontWeight: "800", color: colors.primaryDark },

  budgetChoicesRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  budgetChoice: {
    minWidth: 84,
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 999,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  budgetChoiceActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  budgetChoiceTxt: { fontSize: 14, fontWeight: "700", color: colors.ink },
  budgetChoiceTxtActive: { color: colors.primaryInk },
});
