import React, { useEffect, useMemo, useState } from "react";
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
  getTodayDateKey,
  saveQuickMealSlot,
  scoreRecipeForUser,
  subscribeMobileCollections,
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

/**
 * Modular KusinApp Mobile Shell.
 * Fixes P0 ConfirmationModal onClose traps & blank PrimaryButton,
 * computes real per-serving budget math, wires direct meal-slot selection & removal,
 * and adds Android/iOS safe-area insets + native accessibility roles.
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

  // Recipe Detail interactive states
  const [selectedRecipe, setSelectedRecipe] = useState(null);
  const [detailPax, setDetailPax] = useState(2);
  const [checkedIngredients, setCheckedIngredients] = useState({});
  const [completedSteps, setCompletedSteps] = useState({});

  // Sheets & Modals
  const [planSheetOpen, setPlanSheetOpen] = useState(false);
  const [slotPickerFor, setSlotPickerFor] = useState(null);
  const [budgetModalOpen, setBudgetModalOpen] = useState(false);
  const [logoutModal, setLogoutModal] = useState(false);
  const [updatePrefModal, setUpdatePrefModal] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [errorModal, setErrorModal] = useState(null);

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
    return () => {
      unsubMeals?.();
      unsubSaved?.();
      unsubCols?.();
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
        if (homeChip === "sabaw" && !String(r.cookingMethod || "").includes("Sabaw")) return false;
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
    setDetailPax(Math.max(1, Number(recipe?.servings) || 2));
    setCheckedIngredients({});
    setCompletedSteps({});
  };

  const handleToggleSave = async (recipe) => {
    if (!user?.uid || !recipe?.id) return;
    const isSaved = Boolean(savedRecipesMap?.[recipe.id]);
    try {
      await toggleMobileSavedRecipe(user.uid, recipe, isSaved);
    } catch (err) {
      setErrorModal(err?.message || "Failed to update saved recipe.");
    }
  };

  const handleAssignSlot = async (slotKey, recipe) => {
    if (!user?.uid) return;
    try {
      await saveQuickMealSlot(user.uid, dateKey, slotKey, recipe);
      setSlotPickerFor(null);
      setPendingSlotKey(null);
    } catch (err) {
      setErrorModal(err?.message || "Failed to update today's meal plan.");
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
          onOpenRecipes={() => setActiveTab("recipes")}
          onOpenRecipeDetail={openRecipeDetail}
          onJumpToStyle={jumpToStyle}
          onEditBudget={() => setBudgetModalOpen(true)}
          onOpenBmiAction={() => (ob ? setUpdatePrefModal(true) : onFinishSetup?.())}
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
                  BMI, household size, allergies, and health conditions.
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
                  <Row label="BMI" value={`${ob.bmi} (${ob.bmiCategory})`} />
                  <Row label="Daily BMR" value={`~${ob.bmr} kcal`} />
                  <Row label="Household" value={`${ob.householdSize} pax`} />
                  <Row label="Cooking Skill" value={SKILL_LABELS[ob.cookingSkill] || "Beginner"} />
                  <Row
                    label="Health Conditions"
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

      {/* 5-Slot Bottom Navigation with Raised Center Amber "+" FAB */}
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

        <View style={s.fabSlot}>
          <TouchableOpacity
            style={s.fabBtn}
            onPress={() => setPlanSheetOpen(true)}
            activeOpacity={0.9}
            accessibilityRole="button"
            accessibilityLabel="Open today's meal plan"
          >
            <Icon name="plus" size={26} color={colors.primaryInk} />
          </TouchableOpacity>
        </View>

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
            size={20}
            color={activeTab === "recipes" ? colors.primaryDark : colors.inkMuted}
          />
          <Text style={[s.tabLabel, activeTab === "recipes" && s.tabLabelActive]}>Recipes</Text>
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
            size={20}
            color={activeTab === "profile" ? colors.primaryDark : colors.inkMuted}
          />
          <Text style={[s.tabLabel, activeTab === "profile" && s.tabLabelActive]}>Profile</Text>
        </TouchableOpacity>
      </View>

      {/* Full-Screen Recipe Detail Modal */}
      <MobileRecipeDetailModal
        recipe={selectedRecipe}
        detailPax={detailPax}
        setDetailPax={setDetailPax}
        checkedIngredients={checkedIngredients}
        setCheckedIngredients={setCheckedIngredients}
        completedSteps={completedSteps}
        setCompletedSteps={setCompletedSteps}
        isSaved={Boolean(selectedRecipe && savedRecipesMap?.[selectedRecipe.id])}
        onClose={() => setSelectedRecipe(null)}
        onToggleSave={handleToggleSave}
        onAddToPlan={(r) => {
          setSelectedRecipe(null);
          setSlotPickerFor(r);
        }}
      />

      {/* Today's Meal Plan Sheet (Choose wires directly via pendingSlotKey + Remove button!) */}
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

      {/* Slot Picker Modal */}
      <Modal
        visible={Boolean(slotPickerFor)}
        transparent
        animationType="fade"
        onRequestClose={() => setSlotPickerFor(null)}
      >
        <View style={s.sheetBackdrop}>
          <View style={s.sheetCard} accessibilityViewIsModal>
            <View style={s.sheetHeader}>
              <Text style={s.sheetTitle}>Assign to Meal Slot</Text>
              <TouchableOpacity
                onPress={() => setSlotPickerFor(null)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                accessibilityRole="button"
                accessibilityLabel="Close slot picker"
              >
                <Icon name="close" size={20} color={colors.inkMuted} />
              </TouchableOpacity>
            </View>
            <Text style={s.sheetSub} numberOfLines={2}>
              Choose when you want to cook &ldquo;{slotPickerFor?.title}&rdquo; today:
            </Text>
            <View style={{ gap: 8, marginTop: 8 }}>
              {MEAL_SLOTS.map((slot) => (
                <TouchableOpacity
                  key={slot.key}
                  style={s.slotPickOption}
                  accessibilityRole="button"
                  onPress={() => handleAssignSlot(slot.key, slotPickerFor)}
                >
                  <Text style={s.slotPickOptionTxt}>{slot.label}</Text>
                  <Icon name="chevron-right" size={16} color={colors.primaryDark} />
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>
      </Modal>

      {/* Daily Budget Target Picker Modal */}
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
                    onPress={() => {
                      setDailyBudget(amt);
                      setBudgetModalOpen(false);
                    }}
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

      {/* P0 FIXED: All 3 ConfirmationModals pass `onClose` cleanly */}
      <ConfirmationModal
        visible={updatePrefModal}
        title="Update Kusina Preferences"
        message="Update your BMI, household size, allergies, and health conditions?"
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
  scroll: { paddingHorizontal: 18, paddingTop: 14, paddingBottom: 116 },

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
  prefBanner: {
    width: "100%",
    marginTop: 16,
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

  bottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    minHeight: Platform.OS === "ios" ? 80 : 70,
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
  tabLabel: { fontSize: 11, fontWeight: "700", color: colors.inkMuted },
  tabLabelActive: { color: colors.primaryDark },
  fabSlot: { flex: 1, alignItems: "center", justifyContent: "center" },
  fabBtn: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    marginTop: -28,
    borderWidth: 4,
    borderColor: colors.canvas,
    ...shadow.button,
  },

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
  slotLabel: { fontSize: 11.5, fontWeight: "800", color: colors.primaryDark },
  slotDish: { fontSize: 14, fontWeight: "700", color: colors.ink, marginTop: 2 },
  slotActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  slotRemoveBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: colors.redSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  slotActionBtn: {
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  slotActionTxt: { fontSize: 12, fontWeight: "800", color: colors.primaryDark },
  slotPickOption: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 14,
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.border,
  },
  slotPickOptionTxt: { fontSize: 14.5, fontWeight: "700", color: colors.ink },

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
