import React, { useEffect, useMemo, useState } from "react";
import {
  Image,
  Modal,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { colors, shadow } from "../theme";
import {
  ConfirmationModal,
  FadeIn,
  Icon,
  LOGO_ICON,
  PrimaryButton,
  ScalePress,
} from "../components/ui";
import RecipeCoverMobile from "../components/RecipeCoverMobile";
import { logoutMobileUser } from "../services/authService";
import {
  getTodayDateKey,
  saveQuickMealSlot,
  scoreRecipeForUser,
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

const SHORT_DIFFICULTY = {
  beginner: "Quick & Easy",
  intermediate: "Home Cook",
  advanced: "Chef Style",
};

const MEAL_SLOTS = [
  { key: "breakfast", label: "Almusal" },
  { key: "lunch", label: "Tanghalian" },
  { key: "dinner", label: "Hapunan" },
  { key: "merienda", label: "Merienda" },
];

const FILIPINO_MEAL_PILLS = [
  { id: "All", label: "Lahat (All)" },
  { id: "Breakfast", label: "Almusal" },
  { id: "Lunch", label: "Tanghalian" },
  { id: "Dinner", label: "Hapunan" },
  { id: "Merienda", label: "Merienda" },
];

const HOME_INGREDIENT_CHIPS = [
  { id: "all", label: "All" },
  { id: "chicken", label: "Chicken" },
  { id: "fish", label: "Fish" },
  { id: "gulay", label: "Gulay" },
  { id: "sabaw", label: "Sabaw" },
  { id: "profile", label: "Match My Profile", highlight: true },
];

const EAT_TODAY_TILES = [
  { id: "quick", label: "Quick &\nEasy", icon: "clock-outline", bg: "#FFF7ED", border: "#FED7AA", accent: "#EA580C" },
  { id: "budget", label: "Budget-\nFriendly", icon: "piggy-bank-outline", bg: "#F0FDF4", border: "#BBF7D0", accent: "#15803D" },
  { id: "comfort", label: "Lutong\nBahay", icon: "home", bg: "#FEFCE8", border: "#FEF08A", accent: "#CA8A04" },
  { id: "healthy", label: "Healthy\nChoices", icon: "carrot", bg: "#ECFDF5", border: "#A7F3D0", accent: "#059669" },
  { id: "sabaw", label: "Sabaw\nSpecials", icon: "fire", bg: "#FFF1F2", border: "#FECDD3", accent: "#E11D48" },
];

function formatScaledQty(qty, multiplier) {
  const num = Number(qty);
  if (Number.isNaN(num) || num === 0) return String(qty ?? "");
  const scaled = num * multiplier;
  return Number.isInteger(scaled) ? String(scaled) : scaled.toFixed(2).replace(/\.?0+$/, "");
}

function getBmiDotPercent(bmiValue) {
  const n = Number(bmiValue);
  if (!n || Number.isNaN(n)) return 46;
  const clamped = Math.max(15, Math.min(35, n));
  return Math.round(((clamped - 15) / 20) * 100);
}

/**
 * 1:1 Figma-faithful KusinApp Mobile Experience (PUERTA + ALCANTARA Workspaces).
 * Features:
 * - Home Dashboard (Puerta): Calories Consumed ring + Daily Budget progress, 4-color BMI scale bar,
 *   "What's Cooking in Your Kitchen?" search + ingredient chips, Featured Filipino Recipes cards
 *   with "How To Cook" CTA, and "What's to Eat Today?" 5 pastel square tiles.
 * - Recipes Tab (Alcantara): "Best Matches / Explore All" toggle, Search + Grid/List switcher,
 *   Lahat (All) / Almusal / Tanghalian / Hapunan pills, 2-col photo grid with "Cook Now" button
 *   AND compact list view ([kcal] (ing count)).
 * - Saved Tab: Bookmarked Filipino recipes synced with Web in real time.
 * - Raised Center Amber "+" FAB: Quick-plan today's meal slots (Breakfast/Lunch/Dinner/Merienda).
 * - Recipe Detail Modal (Puerta): Back + Bookmark header, 3 crisp metric cards, Ingredients card
 *   with green checkmarks & pax stepper, Cooking steps, and sticky amber "Start Cooking / Add to Plan" CTA.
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

  const [activeTab, setActiveTab] = useState("home"); // 'home' | 'saved' | 'recipes' | 'profile'
  const [dbRecipes, setDbRecipes] = useState([]);
  const [loadingRecipes, setLoadingRecipes] = useState(true);
  const [todayMeals, setTodayMeals] = useState({});
  const [savedRecipesMap, setSavedRecipesMap] = useState({});

  // Home quick filter state
  const [homeQuery, setHomeQuery] = useState("");
  const [homeChip, setHomeChip] = useState("all");

  // Recipes tab state (Alcantara)
  const [recipeMode, setRecipeMode] = useState("all"); // 'matches' | 'all'
  const [recipeViewMode, setRecipeViewMode] = useState("grid"); // 'grid' | 'list'
  const [search, setSearch] = useState("");
  const [mealFilter, setMealFilter] = useState("All");
  const [styleFilter, setStyleFilter] = useState("all");

  // Recipe Detail interactive states (Puerta)
  const [selectedRecipe, setSelectedRecipe] = useState(null);
  const [detailPax, setDetailPax] = useState(2);
  const [checkedIngredients, setCheckedIngredients] = useState({});
  const [completedSteps, setCompletedSteps] = useState({});

  // Quick Plan FAB Sheet + Modals
  const [planSheetOpen, setPlanSheetOpen] = useState(false);
  const [slotPickerFor, setSlotPickerFor] = useState(null);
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
    return () => {
      unsubMeals?.();
      unsubSaved?.();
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

  // Home Featured Recipes filtered by Home search + chip
  const homeFeaturedRecipes = useMemo(() => {
    const q = homeQuery.trim().toLowerCase();
    return rankedRecipes
      .filter((r) => {
        const hay = `${r.title} ${r.description} ${r.cookingMethod} ${(r.ingredients || [])
          .map((i) => i.name)
          .join(" ")}`.toLowerCase();
        if (q && !hay.includes(q)) return false;
        if (homeChip === "chicken" && !hay.includes("chicken") && !hay.includes("manok")) return false;
        if (
          homeChip === "fish" &&
          !hay.includes("bangus") &&
          !hay.includes("tilapia") &&
          !hay.includes("tinapa") &&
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

  // Recipes Tab filtered list (Alcantara)
  const filteredRecipes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rankedRecipes.filter((r) => {
      if (recipeMode === "matches" && ob && r._score < 45) return false;
      if (mealFilter !== "All" && r.mealType !== mealFilter) return false;
      if (styleFilter === "quick") {
        const total = (Number(r.prepTimeMins) || 0) + (Number(r.cookTimeMins) || 0);
        if (total > 35) return false;
      }
      if (styleFilter === "budget" && (Number(r.estimatedCostPhp) || 0) > 160) return false;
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

  // Daily calorie & budget computations (Puerta Top Summary Cards)
  const plannedSummary = useMemo(() => {
    const entries = Object.values(todayMeals || {}).filter(Boolean);
    const totalKcal = entries.reduce((sum, item) => sum + (Number(item.caloriesPerServing) || 0), 0);
    const totalCost = entries.reduce((sum, item) => sum + (Number(item.estimatedCostPhp) || 0), 0);
    const targetKcal = Math.max(1200, Number(ob?.bmr) || 2000);
    const pctKcal = Math.min(100, Math.round((totalKcal / targetKcal) * 100));
    const remainingKcal = Math.max(0, targetKcal - totalKcal);
    const dailyBudget = 450;
    const spentBudget = Math.round(totalCost / 2);
    const remainingBudget = Math.max(0, dailyBudget - spentBudget);
    const pctBudget = Math.min(100, Math.round((spentBudget / dailyBudget) * 100));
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
  }, [todayMeals, ob]);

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
    } catch (err) {
      setErrorModal(err?.message || "Failed to save meal to today's plan.");
    }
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
    setActiveTab("recipes");
  };

  const bmiDotLeft = getBmiDotPercent(ob?.bmi || 22.4);

  return (
    <SafeAreaView style={s.safe}>
      {/* ================================================================= */}
      {/* TAB 1: HOME DASHBOARD (1:1 FIGMA PUERTA)                          */}
      {/* ================================================================= */}
      {activeTab === "home" && (
        <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
          {/* Top Brand + Greeting Row */}
          <FadeIn style={s.topHeader}>
            <View style={s.brandRow}>
              <Image source={LOGO_ICON} style={s.topLogo} resizeMode="contain" />
              <View>
                <Text style={s.kicker}>MABUHAY, {first.toUpperCase()}</Text>
                <Text style={s.headerTitle}>KusinApp Kitchen</Text>
              </View>
            </View>
            <TouchableOpacity
              style={s.avatarBtn}
              onPress={() => setActiveTab("profile")}
              activeOpacity={0.8}
            >
              <Text style={s.avatarTxt}>{first[0]?.toUpperCase() || "K"}</Text>
            </TouchableOpacity>
          </FadeIn>

          {/* 2-Column Daily Summary Cards: Calories Consumed + Daily Budget (1:1 Figma Puerta) */}
          <FadeIn delay={40} style={s.summaryRow}>
            <View style={[s.summaryCard, s.summaryCardAmber]}>
              <View style={s.calorieRingRow}>
                <View style={s.calorieRing}>
                  <Text style={s.calorieRingPct}>{plannedSummary.pctKcal}%</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.summaryTiny}>CALORIES PLANNED</Text>
                  <Text style={s.summaryBig}>
                    {plannedSummary.totalKcal}
                    <Text style={s.summaryUnit}> / {plannedSummary.targetKcal}</Text>
                  </Text>
                  <Text style={s.summaryAmberSub}>
                    {plannedSummary.remainingKcal} kcal left
                  </Text>
                </View>
              </View>
            </View>

            <View style={[s.summaryCard, s.summaryCardGreen]}>
              <Text style={s.summaryTiny}>TODAY&apos;S FOOD BUDGET</Text>
              <Text style={s.summaryBig}>
                ₱{plannedSummary.remainingBudget}
                <Text style={s.summaryUnit}> left</Text>
              </Text>
              <View style={s.budgetTrack}>
                <View
                  style={[
                    s.budgetFill,
                    { width: `${Math.max(8, plannedSummary.pctBudget)}%` },
                  ]}
                />
              </View>
              <Text style={s.summaryMutedSub}>
                ₱{plannedSummary.spentBudget} of ₱{plannedSummary.dailyBudget} est.
              </Text>
            </View>
          </FadeIn>

          {/* Your BMI Card with 4-Color Scale Bar (1:1 Figma Puerta) */}
          <FadeIn delay={80} style={s.bmiCard}>
            <View style={s.bmiHeader}>
              <Text style={s.bmiTitle}>Your BMI</Text>
              <TouchableOpacity
                onPress={() => (ob ? setUpdatePrefModal(true) : onFinishSetup?.())}
                activeOpacity={0.7}
              >
                <Text style={s.bmiLink}>{ob ? "Update Details ›" : "Set Up BMI ›"}</Text>
              </TouchableOpacity>
            </View>

            <View style={s.bmiBadgeWrap}>
              <View style={s.bmiStatusPill}>
                <Text style={s.bmiStatusTxt}>{ob?.bmiCategory || "Normal"}</Text>
              </View>
            </View>

            {/* 4-Color BMI Scale Bar */}
            <View style={s.bmiTrackWrap}>
              <View style={s.bmiTrack}>
                <View style={[s.bmiSeg, { flex: 18, backgroundColor: "#3B82F6" }]} />
                <View style={[s.bmiSeg, { flex: 33, backgroundColor: "#10B981" }]} />
                <View style={[s.bmiSeg, { flex: 25, backgroundColor: "#F59E0B" }]} />
                <View style={[s.bmiSeg, { flex: 24, backgroundColor: "#EF4444" }]} />
              </View>
              <View style={[s.bmiDot, { left: `${bmiDotLeft}%` }]} />
            </View>

            <View style={s.bmiScaleRow}>
              <Text style={s.bmiScaleMark}>18.5</Text>
              <Text style={s.bmiBigNumber}>{ob?.bmi || "22.4"}</Text>
              <Text style={s.bmiScaleMark}>25.0</Text>
              <Text style={s.bmiScaleMark}>30.0</Text>
            </View>
          </FadeIn>

          {/* What's Cooking in Your Kitchen? Search + Chips (1:1 Figma Puerta) */}
          <FadeIn delay={110} style={{ marginTop: 18 }}>
            <Text style={s.sectionHeading}>What&apos;s Cooking in Your Kitchen?</Text>
            <View style={s.homeSearchWrap}>
              <Icon name="search" size={16} color={colors.inkSubtle} />
              <TextInput
                style={s.homeSearchInput}
                value={homeQuery}
                onChangeText={setHomeQuery}
                placeholder="Search recipes or ingredients..."
                placeholderTextColor={colors.inkSubtle}
              />
              {homeQuery ? (
                <TouchableOpacity onPress={() => setHomeQuery("")}>
                  <Icon name="close" size={14} color={colors.inkSubtle} />
                </TouchableOpacity>
              ) : null}
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={s.chipStrip}
            >
              {HOME_INGREDIENT_CHIPS.map((chip) => {
                const active = homeChip === chip.id;
                return (
                  <TouchableOpacity
                    key={chip.id}
                    onPress={() => setHomeChip(chip.id)}
                    style={[
                      s.ingChip,
                      chip.highlight && !active && s.ingChipHighlight,
                      active && s.ingChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        s.ingChipTxt,
                        chip.highlight && !active && s.ingChipTxtHighlight,
                        active && s.ingChipTxtActive,
                      ]}
                    >
                      {chip.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </FadeIn>

          {/* Featured Filipino Recipes Horizontal Cards with "How To Cook" CTA (1:1 Figma Puerta) */}
          <FadeIn delay={140} style={{ marginTop: 18 }}>
            <View style={s.sectionHeaderRow}>
              <Text style={s.sectionHeading}>Featured Filipino Recipes</Text>
              <TouchableOpacity onPress={() => setActiveTab("recipes")}>
                <Text style={s.viewAllTxt}>View All</Text>
              </TouchableOpacity>
            </View>

            {homeFeaturedRecipes.length === 0 ? (
              <View style={s.emptyMini}>
                <Text style={s.emptyMiniTxt}>No dishes matched &ldquo;{homeQuery}&rdquo;.</Text>
              </View>
            ) : (
              homeFeaturedRecipes.slice(0, 4).map((r) => {
                const mins = (Number(r.prepTimeMins) || 0) + (Number(r.cookTimeMins) || 0);
                const perPax = Math.max(
                  15,
                  Math.round((Number(r.estimatedCostPhp) || 0) / Math.max(1, Number(r.servings) || 2))
                );
                const isHighMatch = ob && r._score >= 50;
                return (
                  <ScalePress
                    key={r.id}
                    style={s.puertaCard}
                    onPress={() => openRecipeDetail(r)}
                  >
                    <View style={s.puertaThumbWrap}>
                      <RecipeCoverMobile recipe={r} height={84} borderRadius={12} />
                      <View style={s.thumbTimeBadge}>
                        <Text style={s.thumbTimeTxt}>{mins}m</Text>
                      </View>
                    </View>

                    <View style={s.puertaCardBody}>
                      <Text style={s.puertaTitle} numberOfLines={1}>
                        {r.title}
                      </Text>
                      <Text style={s.puertaMeta}>
                        {r.caloriesPerServing} kcal  •  ₱{perPax} est.
                      </Text>
                      <View style={s.puertaBottomRow}>
                        <View
                          style={[
                            s.statusChip,
                            isHighMatch ? s.statusChipGreen : s.statusChipAmber,
                          ]}
                        >
                          <Text
                            style={[
                              s.statusChipTxt,
                              isHighMatch ? s.statusChipTxtGreen : s.statusChipTxtAmber,
                            ]}
                            numberOfLines={1}
                          >
                            {isHighMatch
                              ? "✓ Fits your profile"
                              : r.region?.split(" / ")[0] || "Filipino Classic"}
                          </Text>
                        </View>
                        <TouchableOpacity
                          style={s.howToCookBtn}
                          onPress={() => openRecipeDetail(r)}
                          activeOpacity={0.85}
                        >
                          <Text style={s.howToCookTxt}>How To Cook</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </ScalePress>
                );
              })
            )}
          </FadeIn>

          {/* What's to Eat Today? — 5 Pastel Square Tiles (1:1 Figma Puerta) */}
          <FadeIn delay={170} style={{ marginTop: 18 }}>
            <Text style={s.sectionHeading}>What&apos;s to Eat Today?</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={s.tilesRow}
            >
              {EAT_TODAY_TILES.map((tile) => (
                <TouchableOpacity
                  key={tile.id}
                  onPress={() => jumpToStyle(tile.id)}
                  activeOpacity={0.85}
                  style={[
                    s.eatTile,
                    { backgroundColor: tile.bg, borderColor: tile.border },
                  ]}
                >
                  <Icon name={tile.icon} size={20} color={tile.accent} />
                  <Text style={s.eatTileTxt}>{tile.label}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </FadeIn>
        </ScrollView>
      )}

      {/* ================================================================= */}
      {/* TAB 2: RECIPES EXPLORER (1:1 FIGMA ALCANTARA GRID + LIST VIEW)    */}
      {/* ================================================================= */}
      {activeTab === "recipes" && (
        <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
          {/* Top Mode Pills: Matches For You | Explore All (1:1 Figma Alcantara) */}
          <View style={s.modeRow}>
            <TouchableOpacity
              style={[s.modePill, recipeMode === "matches" && s.modePillActive]}
              onPress={() => setRecipeMode("matches")}
            >
              <Text style={[s.modePillTxt, recipeMode === "matches" && s.modePillTxtActive]}>
                Best Matches
              </Text>
              <View
                style={[
                  s.modeCountBadge,
                  recipeMode === "matches" && s.modeCountBadgeActive,
                ]}
              >
                <Text
                  style={[
                    s.modeCountTxt,
                    recipeMode === "matches" && s.modeCountTxtActive,
                  ]}
                >
                  {matchCount}
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[s.modePill, recipeMode === "all" && s.modePillActive]}
              onPress={() => setRecipeMode("all")}
            >
              <Text style={[s.modePillTxt, recipeMode === "all" && s.modePillTxtActive]}>
                Explore All
              </Text>
            </TouchableOpacity>
          </View>

          {/* Search Bar + Orange Square Grid/List View Toggle (1:1 Figma Alcantara) */}
          <View style={s.alcantaraSearchRow}>
            <View style={[s.homeSearchWrap, { flex: 1, marginBottom: 0 }]}>
              <Icon name="search" size={16} color={colors.inkSubtle} />
              <TextInput
                style={s.homeSearchInput}
                value={search}
                onChangeText={setSearch}
                placeholder="Search recipes, ingredients, or ulam..."
                placeholderTextColor={colors.inkSubtle}
              />
              {search ? (
                <TouchableOpacity onPress={() => setSearch("")}>
                  <Icon name="close" size={14} color={colors.inkSubtle} />
                </TouchableOpacity>
              ) : null}
            </View>

            <TouchableOpacity
              style={s.viewToggleBtn}
              onPress={() =>
                setRecipeViewMode((m) => (m === "grid" ? "list" : "grid"))
              }
              activeOpacity={0.85}
            >
              <Icon
                name={recipeViewMode === "grid" ? "list" : "grid"}
                size={18}
                color="#fff"
              />
            </TouchableOpacity>
          </View>

          {/* Filipino Meal Category Pills (Lahat (All) | Almusal | Tanghalian | Hapunan) */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={s.chipStrip}
          >
            {FILIPINO_MEAL_PILLS.map((pill) => {
              const active = mealFilter === pill.id;
              return (
                <TouchableOpacity
                  key={pill.id}
                  onPress={() => {
                    setMealFilter(pill.id);
                    setStyleFilter("all");
                  }}
                  style={[s.ingChip, active && s.ingChipActive]}
                >
                  <Text style={[s.ingChipTxt, active && s.ingChipTxtActive]}>
                    {pill.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {styleFilter !== "all" && (
            <View style={s.activeStyleRow}>
              <Text style={s.activeStyleTxt}>Filtered by style: {styleFilter}</Text>
              <TouchableOpacity onPress={() => setStyleFilter("all")}>
                <Text style={s.clearStyleTxt}>Clear</Text>
              </TouchableOpacity>
            </View>
          )}

          {filteredRecipes.length === 0 ? (
            <View style={s.emptyCard}>
              <Text style={s.emptyTitle}>No dishes matched</Text>
              <Text style={s.emptySub}>
                Try clearing a filter or switching to Explore All.
              </Text>
              <TouchableOpacity
                style={s.emptyResetBtn}
                onPress={() => {
                  setSearch("");
                  setMealFilter("All");
                  setStyleFilter("all");
                  setRecipeMode("all");
                }}
              >
                <Text style={s.emptyResetTxt}>Show All 16 Dishes</Text>
              </TouchableOpacity>
            </View>
          ) : recipeViewMode === "grid" ? (
            /* 2-Column Alcantara Grid View (1:1 Figma) */
            <View style={s.gridWrap}>
              {filteredRecipes.map((r) => {
                const mins = (Number(r.prepTimeMins) || 0) + (Number(r.cookTimeMins) || 0);
                const perPax = Math.max(
                  15,
                  Math.round((Number(r.estimatedCostPhp) || 0) / Math.max(1, Number(r.servings) || 2))
                );
                const isSaved = Boolean(savedRecipesMap?.[r.id]);
                return (
                  <View key={r.id} style={s.gridCard}>
                    <TouchableOpacity
                      activeOpacity={0.9}
                      onPress={() => openRecipeDetail(r)}
                      style={s.gridImgWrap}
                    >
                      <RecipeCoverMobile recipe={r} height={114} borderRadius={14} />
                      <View style={s.gridTimePill}>
                        <Text style={s.gridTimeTxt}>{mins}m</Text>
                      </View>
                      <TouchableOpacity
                        style={s.gridBookmarkBtn}
                        onPress={() => handleToggleSave(r)}
                      >
                        <Icon
                          name={isSaved ? "bookmark-filled" : "bookmark"}
                          size={13}
                          color={isSaved ? colors.primary : colors.ink}
                        />
                      </TouchableOpacity>
                    </TouchableOpacity>

                    <Text style={s.gridTitle} numberOfLines={1}>
                      {r.title}
                    </Text>
                    <Text style={s.gridDesc} numberOfLines={1}>
                      {r.description}
                    </Text>

                    <View style={s.gridMetaRow}>
                      <Text style={s.gridKcal}>{r.caloriesPerServing} kcal</Text>
                      <Text style={s.gridCost}>₱{perPax} est.</Text>
                    </View>

                    <TouchableOpacity
                      style={s.cookNowBtn}
                      onPress={() => openRecipeDetail(r)}
                      activeOpacity={0.85}
                    >
                      <Text style={s.cookNowTxt}>Cook Now</Text>
                    </TouchableOpacity>
                  </View>
                );
              })}
            </View>
          ) : (
            /* Compact Alcantara List View (1:1 Figma) */
            <View style={{ gap: 10 }}>
              {filteredRecipes.map((r) => {
                const mins = (Number(r.prepTimeMins) || 0) + (Number(r.cookTimeMins) || 0);
                return (
                  <ScalePress
                    key={r.id}
                    style={s.listCard}
                    onPress={() => openRecipeDetail(r)}
                  >
                    <View style={{ width: 58, height: 58 }}>
                      <RecipeCoverMobile recipe={r} height={58} borderRadius={12} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={s.listTitle} numberOfLines={1}>
                        {r.title}
                      </Text>
                      <Text style={s.listSub}>Prep: {mins}m · {r.mealType}</Text>
                    </View>
                    <View style={{ alignItems: "flex-end" }}>
                      <Text style={s.listCal}>[{r.caloriesPerServing}cal]</Text>
                      <Text style={s.listIng}>({(r.ingredients || []).length} ing)</Text>
                    </View>
                  </ScalePress>
                );
              })}
            </View>
          )}
        </ScrollView>
      )}

      {/* ================================================================= */}
      {/* TAB 3: SAVED RECIPES (Synced with Web)                            */}
      {/* ================================================================= */}
      {activeTab === "saved" && (
        <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
          <Text style={s.headerTitle}>Saved Recipes</Text>
          <Text style={s.subHeaderTxt}>
            Your bookmarked Filipino dishes synced across Web and Mobile.
          </Text>

          {savedRecipesList.length === 0 ? (
            <View style={s.emptyCard}>
              <Text style={s.emptyTitle}>No saved recipes yet</Text>
              <Text style={s.emptySub}>
                Tap the bookmark icon on any Filipino dish to keep it handy here.
              </Text>
              <TouchableOpacity
                style={s.emptyResetBtn}
                onPress={() => setActiveTab("recipes")}
              >
                <Text style={s.emptyResetTxt}>Browse Recipes</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={{ gap: 12 }}>
              {savedRecipesList.map((r) => {
                const mins = (Number(r.prepTimeMins) || 0) + (Number(r.cookTimeMins) || 0);
                const perPax = Math.max(
                  15,
                  Math.round((Number(r.estimatedCostPhp) || 0) / Math.max(1, Number(r.servings) || 2))
                );
                return (
                  <ScalePress
                    key={r.id}
                    style={s.puertaCard}
                    onPress={() => openRecipeDetail(r)}
                  >
                    <View style={s.puertaThumbWrap}>
                      <RecipeCoverMobile recipe={r} height={84} borderRadius={12} />
                      <View style={s.thumbTimeBadge}>
                        <Text style={s.thumbTimeTxt}>{mins}m</Text>
                      </View>
                    </View>
                    <View style={s.puertaCardBody}>
                      <View style={s.savedTopRow}>
                        <Text style={[s.puertaTitle, { flex: 1 }]} numberOfLines={1}>
                          {r.title}
                        </Text>
                        <TouchableOpacity onPress={() => handleToggleSave(r)}>
                          <Icon name="bookmark-filled" size={16} color={colors.primary} />
                        </TouchableOpacity>
                      </View>
                      <Text style={s.puertaMeta}>
                        {r.caloriesPerServing} kcal  •  ₱{perPax} est.
                      </Text>
                      <View style={s.puertaBottomRow}>
                        <View style={[s.statusChip, s.statusChipAmber]}>
                          <Text style={[s.statusChipTxt, s.statusChipTxtAmber]}>
                            {r.mealType}
                          </Text>
                        </View>
                        <TouchableOpacity
                          style={s.howToCookBtn}
                          onPress={() => openRecipeDetail(r)}
                        >
                          <Text style={s.howToCookTxt}>How To Cook</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </ScalePress>
                );
              })}
            </View>
          )}
        </ScrollView>
      )}

      {/* ================================================================= */}
      {/* TAB 4: PROFILE & PREFERENCES                                      */}
      {/* ================================================================= */}
      {activeTab === "profile" && (
        <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
          <View style={s.profileCard}>
            <View style={s.profileAvatarLg}>
              <Text style={s.profileAvatarLgTxt}>{first[0]?.toUpperCase() || "K"}</Text>
            </View>
            <Text style={s.profileName}>{user?.displayName || profile?.displayName || "KusinApp User"}</Text>
            <Text style={s.profileEmail}>{user?.email || ""}</Text>

            <TouchableOpacity
              style={s.prefBanner}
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
              onPress={() => setLogoutModal(true)}
            >
              <Text style={s.logoutTxt}>Sign Out</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      )}

      {/* ================================================================= */}
      {/* 5-SLOT BOTTOM TAB BAR WITH RAISED AMBER "+" FAB (1:1 FIGMA)       */}
      {/* ================================================================= */}
      <View style={s.bottomBar}>
        <TouchableOpacity
          style={s.tabItem}
          onPress={() => setActiveTab("home")}
          activeOpacity={0.75}
        >
          <Icon
            name="home"
            size={20}
            color={activeTab === "home" ? colors.primary : colors.inkSubtle}
          />
          <Text style={[s.tabLabel, activeTab === "home" && s.tabLabelActive]}>Home</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={s.tabItem}
          onPress={() => setActiveTab("saved")}
          activeOpacity={0.75}
        >
          <Icon
            name={activeTab === "saved" ? "bookmark-filled" : "bookmark"}
            size={18}
            color={activeTab === "saved" ? colors.primary : colors.inkSubtle}
          />
          <Text style={[s.tabLabel, activeTab === "saved" && s.tabLabelActive]}>
            Saved{savedCount > 0 ? ` (${savedCount})` : ""}
          </Text>
        </TouchableOpacity>

        {/* Center Raised Amber "+" FAB (Opens Today's Meal Plan Sheet) */}
        <View style={s.fabSlot}>
          <TouchableOpacity
            style={s.fabBtn}
            onPress={() => setPlanSheetOpen(true)}
            activeOpacity={0.9}
          >
            <Icon name="plus" size={24} color="#fff" />
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={s.tabItem}
          onPress={() => setActiveTab("recipes")}
          activeOpacity={0.75}
        >
          <Icon
            name="book"
            size={19}
            color={activeTab === "recipes" ? colors.primary : colors.inkSubtle}
          />
          <Text style={[s.tabLabel, activeTab === "recipes" && s.tabLabelActive]}>Recipes</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={s.tabItem}
          onPress={() => setActiveTab("profile")}
          activeOpacity={0.75}
        >
          <Icon
            name="user"
            size={19}
            color={activeTab === "profile" ? colors.primary : colors.inkSubtle}
          />
          <Text style={[s.tabLabel, activeTab === "profile" && s.tabLabelActive]}>Profile</Text>
        </TouchableOpacity>
      </View>

      {/* ================================================================= */}
      {/* FULL-SCREEN RECIPE DETAIL MODAL (1:1 FIGMA PUERTA)                */}
      {/* ================================================================= */}
      <Modal
        visible={Boolean(selectedRecipe)}
        animationType="slide"
        onRequestClose={() => setSelectedRecipe(null)}
      >
        <SafeAreaView style={s.detailSafe}>
          {selectedRecipe && (() => {
            const baseServ = Math.max(1, Number(selectedRecipe.servings) || 2);
            const mult = detailPax / baseServ;
            const totalMins =
              (Number(selectedRecipe.prepTimeMins) || 0) +
              (Number(selectedRecipe.cookTimeMins) || 0);
            const perPaxCost = Math.max(
              15,
              Math.round((Number(selectedRecipe.estimatedCostPhp) || 0) / baseServ)
            );
            const isSaved = Boolean(savedRecipesMap?.[selectedRecipe.id]);

            return (
              <View style={{ flex: 1 }}>
                {/* Top Header: ← Recipe Detail + Bookmark (1:1 Figma Puerta) */}
                <View style={s.detailHeader}>
                  <TouchableOpacity
                    style={s.detailBackBtn}
                    onPress={() => setSelectedRecipe(null)}
                  >
                    <Icon name="arrow-left" size={20} color={colors.ink} />
                    <Text style={s.detailHeaderTitle}>Recipe Detail</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={s.detailBookmarkBtn}
                    onPress={() => handleToggleSave(selectedRecipe)}
                  >
                    <Icon
                      name={isSaved ? "bookmark-filled" : "bookmark"}
                      size={19}
                      color={isSaved ? colors.primary : colors.inkMuted}
                    />
                  </TouchableOpacity>
                </View>

                <ScrollView
                  contentContainerStyle={s.detailScroll}
                  showsVerticalScrollIndicator={false}
                >
                  {/* Dish Photo */}
                  <RecipeCoverMobile recipe={selectedRecipe} height={205} borderRadius={18} />
                  {selectedRecipe.imageCredit ? (
                    <Text style={s.creditTxt}>{selectedRecipe.imageCredit}</Text>
                  ) : null}

                  {/* Bold Dish Title + Metadata Row */}
                  <Text style={s.detailTitle}>{selectedRecipe.title}</Text>
                  <Text style={s.detailMetaLine}>
                    {detailPax} pax  •  {totalMins} min  •{" "}
                    <Text style={{ color: colors.green, fontWeight: "700" }}>
                      {SHORT_DIFFICULTY[selectedRecipe.difficulty] || "Quick & Easy"}
                    </Text>
                  </Text>

                  {/* 3 Crisp White Metric Cards (1:1 Figma Puerta) */}
                  <View style={s.detailMetricsRow}>
                    <View style={s.detailMetricCard}>
                      <Text style={s.detailMetricVal}>{selectedRecipe.caloriesPerServing}</Text>
                      <Text style={s.detailMetricLbl}>kcal / pax</Text>
                    </View>
                    <View style={s.detailMetricCard}>
                      <Text style={[s.detailMetricVal, { color: colors.primaryDark }]}>
                        ₱{perPaxCost}
                      </Text>
                      <Text style={s.detailMetricLbl}>est. cost /{"\n"}serving</Text>
                    </View>
                    <View style={s.detailMetricCard}>
                      <Text style={[s.detailMetricVal, { color: colors.green }]}>
                        {totalMins}m
                      </Text>
                      <Text style={s.detailMetricLbl}>prep &amp;{"\n"}cook time</Text>
                    </View>
                  </View>

                  {/* Ingredients Card with Green Checkmarks + Pax Stepper (1:1 Figma Puerta) */}
                  <View style={s.detailCard}>
                    <View style={s.detailCardHead}>
                      <Text style={s.detailCardTitle}>Ingredients</Text>
                      <View style={s.paxStepper}>
                        <TouchableOpacity
                          style={s.paxStepBtn}
                          onPress={() => setDetailPax((p) => Math.max(1, p - 1))}
                        >
                          <Text style={s.paxStepTxt}>−</Text>
                        </TouchableOpacity>
                        <Text style={s.paxValTxt}>{detailPax} pax</Text>
                        <TouchableOpacity
                          style={s.paxStepBtn}
                          onPress={() => setDetailPax((p) => Math.min(20, p + 1))}
                        >
                          <Text style={s.paxStepTxt}>+</Text>
                        </TouchableOpacity>
                      </View>
                    </View>

                    {(selectedRecipe.ingredients || []).map((ing, idx) => {
                      const done = Boolean(checkedIngredients[idx]);
                      return (
                        <TouchableOpacity
                          key={`${ing.name}-${idx}`}
                          style={s.ingRow}
                          onPress={() =>
                            setCheckedIngredients((prev) => ({ ...prev, [idx]: !prev[idx] }))
                          }
                          activeOpacity={0.75}
                        >
                          <View style={[s.ingCheckCircle, done && s.ingCheckCircleDone]}>
                            <Text style={[s.ingCheckMark, done && { color: "#fff" }]}>✓</Text>
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={[s.ingName, done && s.strikeTxt]}>{ing.name}</Text>
                            <Text style={s.ingSub}>Pantry &amp; market item</Text>
                          </View>
                          <Text style={s.ingQty}>
                            {formatScaledQty(ing.quantity, mult)} {ing.unit}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}

                    <View style={s.totalCostRow}>
                      <Text style={s.totalCostLbl}>Estimated total dish cost</Text>
                      <Text style={s.totalCostVal}>
                        ₱{Math.round((Number(selectedRecipe.estimatedCostPhp) || 0) * mult)}.00
                      </Text>
                    </View>
                  </View>

                  {/* Cooking Steps Card */}
                  <View style={s.detailCard}>
                    <View style={s.detailCardHead}>
                      <Text style={s.detailCardTitle}>Steps</Text>
                      <Text style={s.stepsSummaryTxt}>
                        {(selectedRecipe.instructions || []).length} easy steps · {totalMins}m total
                      </Text>
                    </View>

                    {(selectedRecipe.instructions || []).map((step, idx) => {
                      const done = Boolean(completedSteps[idx]);
                      return (
                        <TouchableOpacity
                          key={idx}
                          style={s.stepRow}
                          onPress={() =>
                            setCompletedSteps((prev) => ({ ...prev, [idx]: !prev[idx] }))
                          }
                          activeOpacity={0.8}
                        >
                          <View style={[s.stepCircle, done && s.stepCircleDone]}>
                            <Text style={[s.stepCircleTxt, done && { color: "#fff" }]}>
                              {done ? "✓" : idx + 1}
                            </Text>
                          </View>
                          <Text style={[s.stepTxt, done && s.strikeTxt]}>{step}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </ScrollView>

                {/* Sticky Bottom Amber CTA Bar (1:1 Figma Puerta "Start Cooking") */}
                <View style={s.detailStickyFooter}>
                  <PrimaryButton
                    label="Add to Today's Meal Plan"
                    onPress={() => {
                      const r = selectedRecipe;
                      setSelectedRecipe(null);
                      setSlotPickerFor(r);
                    }}
                  />
                </View>
              </View>
            );
          })()}
        </SafeAreaView>
      </Modal>

      {/* ================================================================= */}
      {/* TODAY'S MEAL PLAN SHEET (Opened by Raised Center Amber "+" FAB)   */}
      {/* ================================================================= */}
      <Modal
        visible={planSheetOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setPlanSheetOpen(false)}
      >
        <View style={s.sheetBackdrop}>
          <View style={s.sheetCard}>
            <View style={s.sheetHeader}>
              <Text style={s.sheetTitle}>Today&apos;s Meal Plan</Text>
              <TouchableOpacity onPress={() => setPlanSheetOpen(false)}>
                <Icon name="close" size={18} color={colors.inkMuted} />
              </TouchableOpacity>
            </View>
            <Text style={s.sheetSub}>
              {plannedSummary.totalKcal} / {plannedSummary.targetKcal} kcal planned today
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
                  <TouchableOpacity
                    style={s.slotActionBtn}
                    onPress={() => {
                      setPlanSheetOpen(false);
                      setActiveTab("recipes");
                    }}
                  >
                    <Text style={s.slotActionTxt}>{planned ? "Change" : "Choose"}</Text>
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>
        </View>
      </Modal>

      {/* Slot Picker Modal when adding a dish to Today's Plan */}
      <Modal
        visible={Boolean(slotPickerFor)}
        transparent
        animationType="fade"
        onRequestClose={() => setSlotPickerFor(null)}
      >
        <View style={s.sheetBackdrop}>
          <View style={s.sheetCard}>
            <View style={s.sheetHeader}>
              <Text style={s.sheetTitle}>Assign to Meal Slot</Text>
              <TouchableOpacity onPress={() => setSlotPickerFor(null)}>
                <Icon name="close" size={18} color={colors.inkMuted} />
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

      <ConfirmationModal
        visible={updatePrefModal}
        title="Update Kusina Preferences"
        message="Update your BMI, household size, allergies, and health conditions?"
        confirmText="Update Setup"
        cancelText="Cancel"
        onCancel={() => setUpdatePrefModal(false)}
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
        onCancel={() => setLogoutModal(false)}
        onConfirm={handleLogoutConfirm}
      />

      <ConfirmationModal
        visible={Boolean(errorModal)}
        title="Something went wrong"
        message={errorModal || ""}
        confirmText="OK"
        cancelText=""
        onCancel={() => setErrorModal(null)}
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
  safe: { flex: 1, backgroundColor: "#FAF7F2" },
  scroll: { paddingHorizontal: 18, paddingTop: 14, paddingBottom: 110 },
  topHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  topLogo: { width: 38, height: 38 },
  kicker: { fontSize: 10, fontWeight: "800", letterSpacing: 1.1, color: colors.primaryDark },
  headerTitle: { fontSize: 20, fontWeight: "800", color: colors.ink },
  subHeaderTxt: { fontSize: 12.5, color: colors.inkMuted, marginTop: 4, marginBottom: 16 },
  avatarBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.primarySoft,
    borderWidth: 1.5,
    borderColor: colors.primaryGlow,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarTxt: { fontSize: 15, fontWeight: "800", color: colors.primaryDark },

  // Puerta Top 2-Col Daily Summary Cards
  summaryRow: { flexDirection: "row", gap: 10 },
  summaryCard: {
    flex: 1,
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    ...shadow.card,
  },
  summaryCardAmber: { backgroundColor: "#FFFDF7", borderColor: "#FDE68A" },
  summaryCardGreen: { backgroundColor: "#F7FEF9", borderColor: "#BBF7D0" },
  calorieRingRow: { flexDirection: "row", alignItems: "center", gap: 9 },
  calorieRing: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 4,
    borderColor: colors.primary,
    backgroundColor: "#FFF",
    alignItems: "center",
    justifyContent: "center",
  },
  calorieRingPct: { fontSize: 11, fontWeight: "800", color: colors.ink },
  summaryTiny: { fontSize: 9, fontWeight: "800", letterSpacing: 0.6, color: colors.inkSubtle },
  summaryBig: { fontSize: 14.5, fontWeight: "800", color: colors.ink, marginTop: 2 },
  summaryUnit: { fontSize: 11, fontWeight: "600", color: colors.inkMuted },
  summaryAmberSub: { fontSize: 10, fontWeight: "700", color: colors.primaryDark, marginTop: 2 },
  summaryMutedSub: { fontSize: 10, color: colors.inkMuted, marginTop: 4 },
  budgetTrack: {
    height: 6,
    borderRadius: 4,
    backgroundColor: "#DCFCE7",
    marginTop: 7,
    overflow: "hidden",
  },
  budgetFill: { height: "100%", borderRadius: 4, backgroundColor: colors.green },

  // Puerta BMI Card
  bmiCard: {
    marginTop: 12,
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#EFECE6",
    padding: 14,
    ...shadow.card,
  },
  bmiHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  bmiTitle: { fontSize: 13.5, fontWeight: "800", color: colors.ink },
  bmiLink: { fontSize: 11.5, fontWeight: "700", color: colors.primaryDark },
  bmiBadgeWrap: { alignItems: "center", marginTop: 4, marginBottom: 8 },
  bmiStatusPill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 99,
    backgroundColor: "#ECFDF5",
  },
  bmiStatusTxt: { fontSize: 11, fontWeight: "800", color: colors.green },
  bmiTrackWrap: { position: "relative", justifyContent: "center", height: 14 },
  bmiTrack: { flexDirection: "row", height: 6, borderRadius: 4, overflow: "hidden", gap: 2 },
  bmiSeg: { height: "100%", borderRadius: 3 },
  bmiDot: {
    position: "absolute",
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: "#FFFFFF",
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
  bmiScaleMark: { fontSize: 10.5, fontWeight: "600", color: colors.inkSubtle },
  bmiBigNumber: { fontSize: 20, fontWeight: "800", color: colors.green },

  // Search + Chips
  sectionHeading: { fontSize: 16, fontWeight: "800", color: colors.ink, marginBottom: 10 },
  sectionHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  viewAllTxt: { fontSize: 12.5, fontWeight: "700", color: colors.primaryDark },
  homeSearchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    height: 44,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    paddingHorizontal: 13,
    marginBottom: 10,
  },
  homeSearchInput: { flex: 1, fontSize: 13.5, color: colors.ink },
  chipStrip: { gap: 8, paddingVertical: 2 },
  ingChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  ingChipHighlight: { backgroundColor: "#FFFBF2", borderColor: colors.primary },
  ingChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  ingChipTxt: { fontSize: 12, fontWeight: "700", color: colors.inkMuted },
  ingChipTxtHighlight: { color: colors.primaryDark },
  ingChipTxtActive: { color: "#FFFFFF" },

  // Puerta Featured Card
  puertaCard: {
    flexDirection: "row",
    gap: 12,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#EFECE6",
    padding: 10,
    marginBottom: 10,
    ...shadow.card,
  },
  puertaThumbWrap: { width: 88, height: 84, position: "relative" },
  thumbTimeBadge: {
    position: "absolute",
    bottom: 5,
    right: 5,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: "rgba(16,24,40,0.78)",
  },
  thumbTimeTxt: { fontSize: 9.5, fontWeight: "800", color: "#FFFFFF" },
  puertaCardBody: { flex: 1, justifyContent: "space-between" },
  puertaTitle: { fontSize: 14, fontWeight: "800", color: colors.ink },
  puertaMeta: { fontSize: 11.5, color: colors.inkMuted, marginTop: 2 },
  puertaBottomRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
    marginTop: 8,
  },
  statusChip: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, flexShrink: 1 },
  statusChipGreen: { backgroundColor: "#ECFDF5" },
  statusChipAmber: { backgroundColor: "#FFF7ED" },
  statusChipTxt: { fontSize: 10, fontWeight: "700" },
  statusChipTxtGreen: { color: "#059669" },
  statusChipTxtAmber: { color: "#B45309" },
  howToCookBtn: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 9,
    backgroundColor: colors.primary,
  },
  howToCookTxt: { fontSize: 11, fontWeight: "800", color: "#FFFFFF" },

  // What's to Eat Today? Pastel Square Tiles
  tilesRow: { gap: 10, paddingVertical: 4 },
  eatTile: {
    width: 78,
    height: 82,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
    gap: 6,
  },
  eatTileTxt: { fontSize: 10.5, fontWeight: "700", color: colors.ink, textAlign: "center" },

  // Alcantara Recipes Tab
  modeRow: { flexDirection: "row", gap: 10, marginBottom: 12 },
  modePill: {
    flex: 1,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  modePillActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  modePillTxt: { fontSize: 12.5, fontWeight: "800", color: colors.inkMuted },
  modePillTxtActive: { color: "#FFFFFF" },
  modeCountBadge: {
    paddingHorizontal: 7,
    paddingVertical: 1,
    borderRadius: 99,
    backgroundColor: "#FEF3C7",
  },
  modeCountBadgeActive: { backgroundColor: "rgba(255,255,255,0.25)" },
  modeCountTxt: { fontSize: 10.5, fontWeight: "800", color: colors.primaryDark },
  modeCountTxtActive: { color: "#FFFFFF" },
  alcantaraSearchRow: { flexDirection: "row", gap: 8, alignItems: "center", marginBottom: 10 },
  viewToggleBtn: {
    width: 44,
    height: 44,
    borderRadius: 13,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    ...shadow.button,
  },
  activeStyleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 8,
    marginBottom: 4,
  },
  activeStyleTxt: { fontSize: 11.5, fontWeight: "700", color: colors.primaryDark },
  clearStyleTxt: { fontSize: 11.5, fontWeight: "800", color: colors.inkMuted },
  gridWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginTop: 12,
  },
  gridCard: {
    width: "48.2%",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#EFECE6",
    padding: 8,
    marginBottom: 12,
    ...shadow.card,
  },
  gridImgWrap: { position: "relative", marginBottom: 8 },
  gridTimePill: {
    position: "absolute",
    top: 7,
    right: 7,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
    backgroundColor: "rgba(16,24,40,0.75)",
  },
  gridTimeTxt: { fontSize: 10, fontWeight: "800", color: "#FFFFFF" },
  gridBookmarkBtn: {
    position: "absolute",
    top: 7,
    left: 7,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: "rgba(255,255,255,0.94)",
    alignItems: "center",
    justifyContent: "center",
  },
  gridTitle: { fontSize: 13.5, fontWeight: "800", color: colors.ink },
  gridDesc: { fontSize: 11, color: colors.inkMuted, marginTop: 2 },
  gridMetaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 7,
    marginBottom: 8,
  },
  gridKcal: { fontSize: 11, fontWeight: "800", color: "#EA580C" },
  gridCost: { fontSize: 11, fontWeight: "700", color: colors.inkMuted },
  cookNowBtn: {
    height: 32,
    borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  cookNowTxt: { fontSize: 11.5, fontWeight: "800", color: "#FFFFFF" },

  // Compact Alcantara List View
  listCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#EFECE6",
    padding: 10,
    marginTop: 6,
  },
  listTitle: { fontSize: 14, fontWeight: "800", color: colors.ink },
  listSub: { fontSize: 11.5, color: colors.inkMuted, marginTop: 2 },
  listCal: { fontSize: 12, fontWeight: "800", color: colors.ink },
  listIng: { fontSize: 11, color: colors.inkMuted, marginTop: 2 },

  savedTopRow: { flexDirection: "row", alignItems: "center", gap: 6 },

  // Empty States
  emptyMini: { padding: 16, borderRadius: 14, backgroundColor: "#FFF", alignItems: "center" },
  emptyMiniTxt: { fontSize: 12.5, color: colors.inkMuted },
  emptyCard: {
    marginTop: 20,
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#EFECE6",
    padding: 24,
    alignItems: "center",
  },
  emptyTitle: { fontSize: 16, fontWeight: "800", color: colors.ink },
  emptySub: { fontSize: 12.5, color: colors.inkMuted, textAlign: "center", marginTop: 4 },
  emptyResetBtn: {
    marginTop: 14,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 99,
    backgroundColor: colors.primary,
  },
  emptyResetTxt: { fontSize: 12.5, fontWeight: "800", color: "#FFFFFF" },

  // Profile Tab
  profileCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#EFECE6",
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
  profileEmail: { fontSize: 12.5, color: colors.inkMuted, marginTop: 2 },
  prefBanner: {
    width: "100%",
    marginTop: 16,
    padding: 14,
    borderRadius: 14,
    backgroundColor: "#FFFBF2",
    borderWidth: 1,
    borderColor: "#FDE68A",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  prefBannerTitle: { fontSize: 13.5, fontWeight: "800", color: colors.ink },
  prefBannerSub: { fontSize: 11.5, color: colors.inkMuted, marginTop: 2 },
  profileRows: { width: "100%", marginTop: 14 },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F0EA",
    gap: 12,
  },
  infoLabel: { fontSize: 12.5, color: colors.inkMuted },
  infoVal: { fontSize: 12.5, fontWeight: "700", color: colors.ink, textAlign: "right", flexShrink: 1 },
  logoutBtn: {
    width: "100%",
    marginTop: 18,
    height: 44,
    borderRadius: 99,
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
    alignItems: "center",
    justifyContent: "center",
  },
  logoutTxt: { fontSize: 13.5, fontWeight: "800", color: colors.red },

  // 5-Slot Bottom Navigation with Raised Center Amber "+" FAB
  bottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 70,
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: "#EFECE6",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    paddingBottom: 6,
  },
  tabItem: { flex: 1, alignItems: "center", justifyContent: "center", gap: 3 },
  tabLabel: { fontSize: 10.5, fontWeight: "700", color: colors.inkSubtle },
  tabLabelActive: { color: colors.primary },
  fabSlot: { flex: 1, alignItems: "center", justifyContent: "center" },
  fabBtn: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    marginTop: -26,
    borderWidth: 4,
    borderColor: "#FAF7F2",
    ...shadow.button,
  },

  // Puerta Full-Screen Recipe Detail Modal
  detailSafe: { flex: 1, backgroundColor: "#F8F9FA" },
  detailHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#EFECE6",
  },
  detailBackBtn: { flexDirection: "row", alignItems: "center", gap: 10 },
  detailHeaderTitle: { fontSize: 16, fontWeight: "800", color: colors.ink },
  detailBookmarkBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#FAF7F2",
    alignItems: "center",
    justifyContent: "center",
  },
  detailScroll: { padding: 16, paddingBottom: 100 },
  creditTxt: { fontSize: 10.5, color: colors.inkSubtle, marginTop: 6 },
  detailTitle: { fontSize: 23, fontWeight: "800", color: colors.ink, marginTop: 12 },
  detailMetaLine: { fontSize: 12.5, color: colors.inkMuted, marginTop: 4 },
  detailMetricsRow: { flexDirection: "row", gap: 10, marginTop: 14 },
  detailMetricCard: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#EFECE6",
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: "center",
  },
  detailMetricVal: { fontSize: 18, fontWeight: "800", color: colors.ink },
  detailMetricLbl: {
    fontSize: 10.5,
    color: colors.inkMuted,
    textAlign: "center",
    marginTop: 3,
    lineHeight: 14,
  },
  detailCard: {
    marginTop: 14,
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#EFECE6",
    padding: 16,
  },
  detailCardHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  detailCardTitle: { fontSize: 16, fontWeight: "800", color: colors.ink },
  paxStepper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 99,
    backgroundColor: "#FAF7F2",
    borderWidth: 1,
    borderColor: "#EFECE6",
  },
  paxStepBtn: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  paxStepTxt: { fontSize: 14, fontWeight: "800", color: colors.ink },
  paxValTxt: { fontSize: 12, fontWeight: "800", color: colors.ink },
  ingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  ingCheckCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "#ECFDF5",
    borderWidth: 1.5,
    borderColor: colors.green,
    alignItems: "center",
    justifyContent: "center",
  },
  ingCheckCircleDone: { backgroundColor: colors.green },
  ingCheckMark: { fontSize: 11, fontWeight: "800", color: colors.green },
  ingName: { fontSize: 13.5, fontWeight: "700", color: colors.ink },
  ingSub: { fontSize: 11, color: colors.inkSubtle, marginTop: 1 },
  ingQty: { fontSize: 13, fontWeight: "800", color: colors.primaryDark },
  strikeTxt: { textDecorationLine: "line-through", color: colors.inkSubtle },
  totalCostRow: {
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: "#FAF7F2",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  totalCostLbl: { fontSize: 12.5, fontWeight: "700", color: colors.inkMuted },
  totalCostVal: { fontSize: 15, fontWeight: "800", color: colors.ink },
  stepsSummaryTxt: { fontSize: 11.5, color: colors.inkMuted },
  stepRow: { flexDirection: "row", gap: 10, marginBottom: 12, alignItems: "flex-start" },
  stepCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  stepCircleDone: { backgroundColor: colors.green },
  stepCircleTxt: { fontSize: 11.5, fontWeight: "800", color: colors.primaryDark },
  stepTxt: { flex: 1, fontSize: 13, color: colors.inkMuted, lineHeight: 19 },
  detailStickyFooter: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: "#EFECE6",
  },

  // Bottom Sheets
  sheetBackdrop: {
    flex: 1,
    backgroundColor: "rgba(16,24,40,0.45)",
    justifyContent: "flex-end",
  },
  sheetCard: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 28,
  },
  sheetHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  sheetTitle: { fontSize: 18, fontWeight: "800", color: colors.ink },
  sheetSub: { fontSize: 12.5, color: colors.inkMuted, marginBottom: 14 },
  slotRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F0EA",
    gap: 10,
  },
  slotLabel: { fontSize: 11, fontWeight: "800", color: colors.primaryDark, textTransform: "uppercase" },
  slotDish: { fontSize: 13.5, fontWeight: "700", color: colors.ink, marginTop: 2 },
  slotActionBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: colors.primarySoft,
  },
  slotActionTxt: { fontSize: 11.5, fontWeight: "800", color: colors.primaryDark },
  slotPickOption: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: "#FAF7F2",
    borderWidth: 1,
    borderColor: "#EFECE6",
  },
  slotPickOptionTxt: { fontSize: 14, fontWeight: "700", color: colors.ink },
});
