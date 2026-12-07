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
import { logoutMobileUser } from "../services/authService";
import {
  getTodayDateKey,
  saveQuickMealSlot,
  scoreRecipeForUser,
  subscribeMobileRecipes,
  subscribeTodayQuickMeals,
} from "../services/recipeService";
import { MEAL_TYPES, STARTER_RECIPES } from "../data/starterRecipes";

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
  { key: "breakfast", label: "Breakfast" },
  { key: "lunch", label: "Lunch" },
  { key: "dinner", label: "Dinner" },
  { key: "merienda", label: "Merienda" },
];

/**
 * US-04 (Mobile): Casual, personalized daily meal-planning & Filipino recipe explorer
 * with 3-tab navigation: Home (Today's Plan), Recipes (Browse & Filter), and Profile.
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

  const [activeTab, setActiveTab] = useState("home"); // 'home' | 'recipes' | 'profile'
  const [dbRecipes, setDbRecipes] = useState([]);
  const [loadingRecipes, setLoadingRecipes] = useState(true);
  const [todayMeals, setTodayMeals] = useState({});

  // Recipes filter state
  const [search, setSearch] = useState("");
  const [mealFilter, setMealFilter] = useState("All");
  const [matchProfileOnly, setMatchProfileOnly] = useState(false);

  // Modals
  const [selectedRecipe, setSelectedRecipe] = useState(null);
  const [slotPickerFor, setSlotPickerFor] = useState(null); // slotKey when picking from Home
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
    const unsub = subscribeTodayQuickMeals(user.uid, dateKey, setTodayMeals);
    return () => unsub();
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

  const filteredRecipes = useMemo(() => {
    const q = search.trim().toLowerCase();
    const userDiets = Array.isArray(ob?.dietaryRestrictions) ? ob.dietaryRestrictions : [];
    const userConds = (Array.isArray(ob?.comorbidities) ? ob.comorbidities : []).filter(
      (c) => c !== "none"
    );

    return rankedRecipes.filter((r) => {
      if (mealFilter !== "All" && r.mealType !== mealFilter) return false;
      if (q) {
        const hay = [
          r.title,
          r.description,
          r.region,
          r.cookingMethod,
          ...(r.dietaryTags || []),
          ...(r.ingredients || []).map((i) => i.name),
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (matchProfileOnly && ob) {
        const tags = r.dietaryTags || [];
        const conds = r.comorbidityFriendly || [];
        if (userDiets.length > 0 && !userDiets.every((d) => tags.includes(d))) return false;
        if (userConds.length > 0 && !userConds.every((c) => conds.includes(c))) return false;
      }
      return true;
    });
  }, [rankedRecipes, search, mealFilter, matchProfileOnly, ob]);

  const plannedCalories = useMemo(() => {
    return Object.values(todayMeals || {}).reduce(
      (sum, item) => sum + (Number(item?.caloriesPerServing) || 0),
      0
    );
  }, [todayMeals]);

  const handleAssignSlot = async (slotKey, recipe) => {
    try {
      await saveQuickMealSlot(user?.uid, dateKey, slotKey, recipe);
      setSlotPickerFor(null);
      setSelectedRecipe(null);
    } catch (e) {
      setErrorModal(e.message || "Could not save meal selection.");
    }
  };

  const handleConfirmLogout = async () => {
    setLoggingOut(true);
    try {
      await logoutMobileUser();
      setLogoutModal(false);
      onLoggedOut && onLoggedOut();
    } catch (e) {
      setLogoutModal(false);
      setErrorModal(e.message || "Failed to log out.");
    } finally {
      setLoggingOut(false);
    }
  };

  const handlePressPreferences = () => {
    if (profile?.onboardingCompleted) {
      setUpdatePrefModal(true);
    } else if (onFinishSetup) {
      onFinishSetup();
    }
  };

  const comorbiditiesStr =
    Array.isArray(ob?.comorbidities) && ob.comorbidities.length
      ? ob.comorbidities.map((c) => CONDITION_LABELS[c] || c).join(", ")
      : "None";

  const dietaryStr =
    Array.isArray(ob?.dietaryRestrictions) && ob.dietaryRestrictions.length
      ? ob.dietaryRestrictions.join(", ")
      : "None";

  const cookingStyleStr = ob
    ? `${SKILL_LABELS[ob.cookingSkill] || ob.cookingSkill || "Home Cook"} · ${
        ob.vegTexture || "Balanced"
      } Veg · ${ob.spiceLevel || "Mild"}`
    : "—";

  return (
    <SafeAreaView style={styles.container}>
      <View style={{ flex: 1 }}>
        {/* ================= TAB 1: HOME (TODAY'S MEAL PLAN) ================= */}
        {activeTab === "home" && (
          <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
            <FadeIn style={styles.header}>
              <Image source={LOGO_ICON} style={{ width: 48, height: 48 }} resizeMode="contain" />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={styles.hello}>Mabuhay, {first}!</Text>
                <Text style={styles.sub}>What are we cooking in your kusina today?</Text>
              </View>
            </FadeIn>

            {!profile?.onboardingCompleted && (
              <ScalePress onPress={handlePressPreferences} style={styles.setupCard}>
                <View style={styles.setupIcon}>
                  <Icon name="sliders" size={18} color={colors.primaryDark} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.setupTitle}>Finish setting up your kusina</Text>
                  <Text style={styles.setupDesc}>
                    Set household size, cooking style, allergies, and calorie goals.
                  </Text>
                </View>
                <Icon name="chevron-right" size={18} color={colors.primaryDark} />
              </ScalePress>
            )}

            {/* Today's Daily Summary Card */}
            <View style={styles.summaryCard}>
              <View style={styles.summaryRow}>
                <View>
                  <Text style={styles.summaryEyebrow}>TODAY&apos;S PLAN ({dateKey})</Text>
                  <Text style={styles.summaryKcal}>
                    {plannedCalories}
                    <Text style={styles.summaryTarget}>
                      {" "}
                      / {ob?.bmr ? `${ob.bmr} kcal target` : "kcal planned"}
                    </Text>
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => setActiveTab("recipes")}
                  style={styles.browsePill}
                >
                  <Text style={styles.browsePillText}>Browse All →</Text>
                </TouchableOpacity>
              </View>

              {/* Quick Meal Slots */}
              <View style={{ marginTop: 14, gap: 8 }}>
                {MEAL_SLOTS.map((slot) => {
                  const planned = todayMeals?.[slot.key];
                  return (
                    <TouchableOpacity
                      key={slot.key}
                      activeOpacity={0.82}
                      onPress={() => setSlotPickerFor(slot.key)}
                      style={styles.slotRow}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={styles.slotLabel}>{slot.label.toUpperCase()}</Text>
                        <Text
                          style={[styles.slotValue, !planned && { color: colors.inkSubtle }]}
                          numberOfLines={1}
                        >
                          {planned ? planned.title : "Tap to choose a Filipino dish"}
                        </Text>
                      </View>
                      {planned ? (
                        <View style={{ alignItems: "flex-end" }}>
                          <Text style={styles.slotKcal}>{planned.caloriesPerServing} kcal</Text>
                          <TouchableOpacity
                            onPress={() => handleAssignSlot(slot.key, null)}
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          >
                            <Text style={styles.slotClear}>Remove</Text>
                          </TouchableOpacity>
                        </View>
                      ) : (
                        <View style={styles.slotPlus}>
                          <Icon name="plus" size={16} color={colors.primaryDark} />
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Personalized Picks Section */}
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionHeading}>Tailored for Your Kusina</Text>
              <TouchableOpacity onPress={() => setActiveTab("recipes")}>
                <Text style={styles.sectionLink}>See all</Text>
              </TouchableOpacity>
            </View>

            {rankedRecipes.slice(0, 5).map((r) => (
              <TouchableOpacity
                key={r.id || r.title}
                activeOpacity={0.85}
                onPress={() => setSelectedRecipe(r)}
                style={styles.recipeCard}
              >
                <View style={styles.recipeTopRow}>
                  <Text style={styles.recipeMealPill}>{r.mealType}</Text>
                  <Text style={styles.recipeMetaText}>{r.region}</Text>
                </View>
                <Text style={styles.recipeTitle}>{r.title}</Text>
                <Text style={styles.recipeDesc} numberOfLines={2}>
                  {r.description}
                </Text>
                <View style={styles.recipeFooterRow}>
                  <Text style={styles.recipeStat}>{r.caloriesPerServing} kcal</Text>
                  <Text style={styles.recipeStat}>
                    {(Number(r.prepTimeMins) || 0) + (Number(r.cookTimeMins) || 0)} min
                  </Text>
                  <Text style={[styles.recipeStat, { color: colors.green }]}>
                    ₱{r.estimatedCostPhp}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        {/* ================= TAB 2: RECIPES (BROWSE & FILTER) ================= */}
        {activeTab === "recipes" && (
          <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
            <Text style={styles.pageHeading}>Filipino Recipes</Text>
            <Text style={styles.pageSub}>
              Search homestyle ulam by dish, ingredient, or dietary match.
            </Text>

            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search sinigang, malunggay, bangus..."
              placeholderTextColor={colors.inkSubtle}
              style={styles.searchInput}
            />

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ marginBottom: 12 }}
              contentContainerStyle={{ gap: 8 }}
            >
              {["All", ...MEAL_TYPES].map((mt) => {
                const active = mealFilter === mt;
                return (
                  <TouchableOpacity
                    key={mt}
                    onPress={() => setMealFilter(mt)}
                    style={[styles.filterChip, active && styles.filterChipActive]}
                  >
                    <Text style={[styles.filterChipText, active && { color: "#fff" }]}>
                      {mt === "All" ? "All Meals" : mt}
                    </Text>
                  </TouchableOpacity>
                );
              })}
              {ob ? (
                <TouchableOpacity
                  onPress={() => setMatchProfileOnly((v) => !v)}
                  style={[
                    styles.filterChip,
                    matchProfileOnly && { backgroundColor: colors.green, borderColor: colors.green },
                  ]}
                >
                  <Text style={[styles.filterChipText, matchProfileOnly && { color: "#fff" }]}>
                    {matchProfileOnly ? "✓ My Profile" : "Match My Profile"}
                  </Text>
                </TouchableOpacity>
              ) : null}
            </ScrollView>

            {usingFallback && (
              <View style={styles.fallbackBanner}>
                <Text style={styles.fallbackText}>
                  Showing 16 starter Filipino recipes while live Firebase catalog is unseeded.
                </Text>
              </View>
            )}

            {filteredRecipes.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>No recipes matched</Text>
                <Text style={styles.emptySub}>Try another keyword or clear your meal filter.</Text>
              </View>
            ) : (
              filteredRecipes.map((r) => (
                <TouchableOpacity
                  key={r.id || r.title}
                  activeOpacity={0.85}
                  onPress={() => setSelectedRecipe(r)}
                  style={styles.recipeCard}
                >
                  <View style={styles.recipeTopRow}>
                    <Text style={styles.recipeMealPill}>{r.mealType}</Text>
                    <Text style={styles.recipeMetaText}>{r.region}</Text>
                  </View>
                  <Text style={styles.recipeTitle}>{r.title}</Text>
                  <Text style={styles.recipeDesc} numberOfLines={2}>
                    {r.description}
                  </Text>
                  <View style={styles.recipeFooterRow}>
                    <Text style={styles.recipeStat}>{r.caloriesPerServing} kcal</Text>
                    <Text style={styles.recipeStat}>
                      {(Number(r.prepTimeMins) || 0) + (Number(r.cookTimeMins) || 0)} min
                    </Text>
                    <Text style={[styles.recipeStat, { color: colors.green }]}>
                      ₱{r.estimatedCostPhp}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))
            )}
          </ScrollView>
        )}

        {/* ================= TAB 3: PROFILE ================= */}
        {activeTab === "profile" && (
          <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
            <ScalePress onPress={handlePressPreferences} style={styles.setupCard}>
              <View style={styles.setupIcon}>
                <Icon name="sliders" size={20} color={colors.primaryDark} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.setupTitle}>
                  {profile?.onboardingCompleted
                    ? "Update your Kusina Preferences"
                    : "Finish setting up your kusina"}
                </Text>
                <Text style={styles.setupDesc}>
                  Customize household, cooking style, dietary restrictions, and health goals.
                </Text>
              </View>
              <Icon name="chevron-right" size={20} color={colors.primaryDark} />
            </ScalePress>

            <View style={styles.card}>
              <View style={styles.avatarCircle}>
                <Text style={styles.avatarInitial}>{first[0]?.toUpperCase() || "K"}</Text>
              </View>
              <Text style={styles.cardTitle}>KusinApp Profile</Text>
              <Row label="Display Name" value={user?.displayName || profile?.displayName} />
              <Row label="Email" value={user?.email} />
              {ob ? (
                <>
                  <Row
                    label="Household"
                    value={`${ob.householdSize} ${ob.householdSize > 1 ? "people" : "person"}`}
                  />
                  <Row label="Cooking Style" value={cookingStyleStr} />
                  <Row label="BMI" value={`${ob.bmi} (${ob.bmiCategory})`} />
                  <Row label="Daily BMR" value={`${ob.bmr} kcal`} />
                  <Row label="Weight Goal" value={ob.weightGoal} />
                  <Row label="Allergies & Diet" value={dietaryStr} />
                  <Row label="Health Conditions" value={comorbiditiesStr} />
                </>
              ) : null}
              <Row
                label="Realtime Sync"
                value="Connected (asia-southeast1)"
                valueColor={colors.green}
                last
              />

              <ScalePress onPress={() => setLogoutModal(true)} style={styles.logoutBtn}>
                <Text style={styles.logoutText}>Sign Out</Text>
              </ScalePress>
            </View>
          </ScrollView>
        )}
      </View>

      {/* ================= BOTTOM TAB BAR ================= */}
      <View style={styles.tabBar}>
        {[
          { id: "home", label: "Home", icon: "table" },
          { id: "recipes", label: "Recipes", icon: "taste" },
          { id: "profile", label: "Profile", icon: "user" },
        ].map((tab) => {
          const active = activeTab === tab.id;
          return (
            <TouchableOpacity
              key={tab.id}
              activeOpacity={0.8}
              onPress={() => setActiveTab(tab.id)}
              style={styles.tabBtn}
            >
              <Icon
                name={tab.icon}
                size={20}
                color={active ? colors.primaryDark : colors.inkSubtle}
              />
              <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>{tab.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* ================= SLOT PICKER MODAL ================= */}
      <Modal
        transparent
        visible={Boolean(slotPickerFor)}
        animationType="slide"
        onRequestClose={() => setSlotPickerFor(null)}
      >
        <View style={styles.sheetBackdrop}>
          <View style={styles.sheetCard}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>
                Pick {MEAL_SLOTS.find((s) => s.key === slotPickerFor)?.label || "Meal"}
              </Text>
              <TouchableOpacity onPress={() => setSlotPickerFor(null)} style={styles.closeBtn}>
                <Icon name="close" size={18} color={colors.inkMuted} />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
              {rankedRecipes.map((r) => (
                <TouchableOpacity
                  key={r.id || r.title}
                  onPress={() => handleAssignSlot(slotPickerFor, r)}
                  style={styles.pickRow}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.pickTitle}>{r.title}</Text>
                    <Text style={styles.pickSub}>
                      {r.mealType} · {r.caloriesPerServing} kcal · ₱{r.estimatedCostPhp}
                    </Text>
                  </View>
                  <Text style={styles.pickAdd}>+ Add</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ================= RECIPE DETAIL MODAL ================= */}
      <Modal
        transparent
        visible={Boolean(selectedRecipe)}
        animationType="slide"
        onRequestClose={() => setSelectedRecipe(null)}
      >
        <View style={styles.sheetBackdrop}>
          <View style={[styles.sheetCard, { maxHeight: "88%" }]}>
            {selectedRecipe ? (
              <ScrollView showsVerticalScrollIndicator={false}>
                <View style={styles.sheetHeader}>
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={styles.recipeMealPill}>
                      {selectedRecipe.mealType} · {selectedRecipe.region}
                    </Text>
                    <Text style={[styles.sheetTitle, { marginTop: 4 }]}>
                      {selectedRecipe.title}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => setSelectedRecipe(null)}
                    style={styles.closeBtn}
                  >
                    <Icon name="close" size={18} color={colors.inkMuted} />
                  </TouchableOpacity>
                </View>

                <Text style={styles.detailDesc}>{selectedRecipe.description}</Text>

                <View style={styles.detailStats}>
                  <View style={styles.detailStatBox}>
                    <Text style={styles.detailStatLbl}>CALORIES</Text>
                    <Text style={styles.detailStatVal}>
                      {selectedRecipe.caloriesPerServing} kcal
                    </Text>
                  </View>
                  <View style={styles.detailStatBox}>
                    <Text style={styles.detailStatLbl}>EST. COST</Text>
                    <Text style={[styles.detailStatVal, { color: colors.green }]}>
                      ₱{selectedRecipe.estimatedCostPhp}
                    </Text>
                  </View>
                  <View style={styles.detailStatBox}>
                    <Text style={styles.detailStatLbl}>TIME</Text>
                    <Text style={styles.detailStatVal}>
                      {(Number(selectedRecipe.prepTimeMins) || 0) +
                        (Number(selectedRecipe.cookTimeMins) || 0)}
                      m
                    </Text>
                  </View>
                </View>

                <Text style={styles.detailSubhead}>Add to Today&apos;s Meal Plan</Text>
                <View style={styles.slotQuickRow}>
                  {MEAL_SLOTS.map((slot) => (
                    <TouchableOpacity
                      key={slot.key}
                      onPress={() => handleAssignSlot(slot.key, selectedRecipe)}
                      style={styles.slotQuickBtn}
                    >
                      <Text style={styles.slotQuickText}>+ {slot.label}</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <Text style={styles.detailSubhead}>Ingredients</Text>
                {(selectedRecipe.ingredients || []).map((ing, i) => (
                  <View key={i} style={styles.ingRow}>
                    <Text style={styles.ingName}>• {ing.name}</Text>
                    <Text style={styles.ingQty}>
                      {ing.quantity} {ing.unit}
                    </Text>
                  </View>
                ))}

                <Text style={[styles.detailSubhead, { marginTop: 14 }]}>Instructions</Text>
                {(selectedRecipe.instructions || []).map((st, i) => (
                  <View key={i} style={styles.stepRow}>
                    <Text style={styles.stepBadge}>{i + 1}</Text>
                    <Text style={styles.stepBody}>{st}</Text>
                  </View>
                ))}

                <PrimaryButton
                  title="Close Recipe"
                  icon={null}
                  onPress={() => setSelectedRecipe(null)}
                  style={{ marginTop: 18 }}
                />
              </ScrollView>
            ) : null}
          </View>
        </View>
      </Modal>

      <ConfirmationModal
        visible={updatePrefModal}
        onClose={() => setUpdatePrefModal(false)}
        onConfirm={() => {
          setUpdatePrefModal(false);
          if (onUpdatePreferences) {
            onUpdatePreferences();
          } else if (onFinishSetup) {
            onFinishSetup();
          }
        }}
        title="Update Kusina Preferences"
        message="You are about to update your household size, cooking style, allergies, comorbidities, and health goals. Proceed?"
        confirmText="Update Setup"
        cancelText="Cancel"
      />

      <ConfirmationModal
        visible={logoutModal}
        onClose={() => setLogoutModal(false)}
        onConfirm={handleConfirmLogout}
        title="Sign Out of KusinApp"
        message="Are you sure you want to log out? Your active session will be ended securely."
        confirmText="Log Out"
        cancelText="Cancel"
        variant="danger"
        loading={loggingOut}
      />

      <ConfirmationModal
        visible={!!errorModal}
        onClose={() => setErrorModal(null)}
        onConfirm={() => setErrorModal(null)}
        title="Notice"
        message={errorModal || ""}
        confirmText="OK"
        cancelText=""
      />
    </SafeAreaView>
  );
}

function Row({ label, value, last, valueColor }) {
  return (
    <View style={[styles.row, last && { borderBottomWidth: 0 }]}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={[styles.rowValue, valueColor && { color: valueColor }]} numberOfLines={2}>
        {value || "—"}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FAF8F4" },
  scroll: { padding: 20, paddingBottom: 28 },
  header: { flexDirection: "row", alignItems: "center", marginBottom: 16 },
  hello: { fontSize: 21, fontWeight: "800", color: colors.ink },
  sub: { fontSize: 13, color: colors.inkMuted, marginTop: 2 },
  setupCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFBEB",
    borderColor: colors.primaryGlow,
    borderWidth: 1.5,
    borderRadius: 18,
    padding: 14,
    marginBottom: 16,
  },
  setupIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  setupTitle: { fontSize: 14.5, fontWeight: "700", color: colors.ink },
  setupDesc: { fontSize: 12, color: colors.inkMuted, marginTop: 2, lineHeight: 16 },
  summaryCard: {
    backgroundColor: "#fff",
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    marginBottom: 18,
    ...shadow.card,
  },
  summaryRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  summaryEyebrow: { fontSize: 10.5, fontWeight: "800", letterSpacing: 0.9, color: colors.primaryDark },
  summaryKcal: { fontSize: 22, fontWeight: "800", color: colors.ink, marginTop: 2 },
  summaryTarget: { fontSize: 12, fontWeight: "600", color: colors.inkMuted },
  browsePill: {
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  browsePillText: { fontSize: 12, fontWeight: "800", color: colors.primaryDark },
  slotRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#FAF8F4",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  slotLabel: { fontSize: 10, fontWeight: "800", letterSpacing: 0.8, color: colors.inkMuted },
  slotValue: { fontSize: 13.5, fontWeight: "700", color: colors.ink, marginTop: 2 },
  slotKcal: { fontSize: 12, fontWeight: "800", color: colors.primaryDark },
  slotClear: { fontSize: 11, fontWeight: "700", color: colors.red, marginTop: 2 },
  slotPlus: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  sectionHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  sectionHeading: { fontSize: 17, fontWeight: "800", color: colors.ink },
  sectionLink: { fontSize: 13, fontWeight: "700", color: colors.primaryDark },
  pageHeading: { fontSize: 24, fontWeight: "800", color: colors.ink },
  pageSub: { fontSize: 13, color: colors.inkMuted, marginTop: 2, marginBottom: 14 },
  searchInput: {
    height: 46,
    borderRadius: 14,
    borderWidth: 1.2,
    borderColor: colors.border,
    backgroundColor: "#fff",
    paddingHorizontal: 14,
    fontSize: 14,
    color: colors.ink,
    marginBottom: 12,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: "#fff",
  },
  filterChipActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  filterChipText: { fontSize: 12.5, fontWeight: "700", color: colors.inkMuted },
  fallbackBanner: {
    backgroundColor: colors.primarySoft,
    borderRadius: 12,
    padding: 10,
    marginBottom: 12,
  },
  fallbackText: { fontSize: 12, fontWeight: "600", color: "#92400E" },
  recipeCard: {
    backgroundColor: "#fff",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 15,
    marginBottom: 12,
  },
  recipeTopRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 4 },
  recipeMealPill: { fontSize: 11, fontWeight: "800", color: colors.primaryDark },
  recipeMetaText: { fontSize: 11, fontWeight: "600", color: colors.inkSubtle },
  recipeTitle: { fontSize: 16, fontWeight: "800", color: colors.ink },
  recipeDesc: { fontSize: 12.5, color: colors.inkMuted, marginTop: 4, lineHeight: 18 },
  recipeFooterRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
  },
  recipeStat: { fontSize: 12, fontWeight: "700", color: colors.ink },
  emptyCard: {
    backgroundColor: "#fff",
    borderRadius: 18,
    padding: 28,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },
  emptyTitle: { fontSize: 16, fontWeight: "800", color: colors.ink },
  emptySub: { fontSize: 12.5, color: colors.inkMuted, marginTop: 4 },
  card: {
    backgroundColor: "#fff",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
    ...shadow.card,
  },
  avatarCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: colors.primarySoft,
    borderWidth: 2,
    borderColor: colors.primaryGlow,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    marginBottom: 10,
  },
  avatarInitial: { fontSize: 24, fontWeight: "800", color: "#92400E" },
  cardTitle: { fontSize: 18, fontWeight: "800", color: colors.ink, textAlign: "center", marginBottom: 12 },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  rowLabel: { color: colors.inkMuted, fontSize: 13 },
  rowValue: { color: colors.ink, fontWeight: "700", fontSize: 13, maxWidth: "62%", textAlign: "right" },
  logoutBtn: {
    marginTop: 18,
    height: 48,
    borderRadius: 14,
    backgroundColor: colors.redSoft,
    borderWidth: 1,
    borderColor: "#FECACA",
    alignItems: "center",
    justifyContent: "center",
  },
  logoutText: { color: colors.red, fontWeight: "700", fontSize: 15 },
  tabBar: {
    flexDirection: "row",
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingVertical: 8,
    paddingBottom: 10,
  },
  tabBtn: { flex: 1, alignItems: "center", justifyContent: "center", gap: 3 },
  tabLabel: { fontSize: 11, fontWeight: "700", color: colors.inkSubtle },
  tabLabelActive: { color: colors.primaryDark },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: "rgba(16, 24, 40, 0.5)",
    justifyContent: "flex-end",
  },
  sheetCard: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    padding: 20,
    paddingBottom: 28,
  },
  sheetHeader: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 12 },
  sheetTitle: { fontSize: 19, fontWeight: "800", color: colors.ink },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#F8FAFC",
    alignItems: "center",
    justifyContent: "center",
  },
  pickRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  pickTitle: { fontSize: 14.5, fontWeight: "700", color: colors.ink },
  pickSub: { fontSize: 12, color: colors.inkMuted, marginTop: 2 },
  pickAdd: { fontSize: 13, fontWeight: "800", color: colors.primaryDark, marginLeft: 10 },
  detailDesc: { fontSize: 13.5, color: colors.inkMuted, lineHeight: 20, marginBottom: 14 },
  detailStats: { flexDirection: "row", gap: 8, marginBottom: 16 },
  detailStatBox: {
    flex: 1,
    backgroundColor: "#FAF8F4",
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
  },
  detailStatLbl: { fontSize: 10, fontWeight: "800", color: colors.inkSubtle },
  detailStatVal: { fontSize: 14, fontWeight: "800", color: colors.ink, marginTop: 2 },
  detailSubhead: { fontSize: 14, fontWeight: "800", color: colors.ink, marginBottom: 8 },
  slotQuickRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 16 },
  slotQuickBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primaryGlow,
  },
  slotQuickText: { fontSize: 12, fontWeight: "800", color: colors.primaryDark },
  ingRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  ingName: { fontSize: 13, color: colors.ink, flex: 1, paddingRight: 8 },
  ingQty: { fontSize: 12.5, fontWeight: "700", color: colors.primaryDark },
  stepRow: { flexDirection: "row", alignItems: "flex-start", marginBottom: 10 },
  stepBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.primary,
    color: "#fff",
    fontSize: 11.5,
    fontWeight: "800",
    textAlign: "center",
    lineHeight: 22,
    marginRight: 10,
    overflow: "hidden",
  },
  stepBody: { flex: 1, fontSize: 13, color: colors.inkMuted, lineHeight: 19 },
});
