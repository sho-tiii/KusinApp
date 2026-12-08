import React from "react";
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { colors, shadow } from "../../theme";
import { FadeIn, Icon, LOGO_ICON, ScalePress } from "../ui";
import RecipeCoverMobile from "../RecipeCoverMobile";

const HOME_INGREDIENT_CHIPS = [
  { id: "all", label: "All" },
  { id: "chicken", label: "Chicken" },
  { id: "fish", label: "Fish" },
  { id: "gulay", label: "Gulay" },
];

const EAT_TODAY_TILES = [
  {
    id: "quick",
    label: "Quick & Easy",
    sub: "≤ 35 mins",
    icon: "clock-outline",
    bg: "#FFF7ED",
    border: "#FED7AA",
    accent: "#C2410C",
  },
  {
    id: "budget",
    label: "Budget-Friendly",
    sub: "≤ ₱65 / pax",
    icon: "piggy-bank-outline",
    bg: "#F0FDF4",
    border: "#BBF7D0",
    accent: "#15803D",
  },
  {
    id: "comfort",
    label: "Lutong Bahay",
    sub: "Everyday ulam",
    icon: "home",
    bg: "#FEFCE8",
    border: "#FDE68A",
    accent: "#B45309",
  },
  {
    id: "healthy",
    label: "Healthy Choices",
    sub: "Lighter bowls",
    icon: "carrot",
    bg: "#ECFDF5",
    border: "#A7F3D0",
    accent: "#15803D",
  },
];

/**
 * Distilled Mobile Home Tab:
 * - Compact merged Daily Plan + Budget strip (BMI moved to Profile tab).
 * - 4 clean ingredient chips + separate Match My Profile toggle.
 * - Photo-clean featured cards with zero repetitive amber "How To Cook" pills.
 * - 2x2 mood grid (4 options) matching Web Home.
 */
export default function MobileHomeTab({
  first,
  ob,
  plannedSummary,
  homeQuery,
  setHomeQuery,
  homeChip,
  setHomeChip,
  homeFeaturedRecipes,
  onOpenProfile,
  onOpenMealPlan,
  onViewAllRecipes,
  onOpenRecipeDetail,
  onJumpToStyle,
  onEditBudget,
}) {
  const isProfileFilter = homeChip === "profile";

  return (
    <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
      {/* Top Brand + Greeting Row */}
      <FadeIn style={s.topHeader}>
        <View style={s.brandRow}>
          <Image source={LOGO_ICON} style={s.topLogo} resizeMode="contain" />
          <View>
            <Text style={s.kicker}>Mabuhay, {first}</Text>
            <Text style={s.headerTitle}>KusinApp Kitchen</Text>
          </View>
        </View>
        <TouchableOpacity
          style={s.avatarBtn}
          onPress={onOpenProfile}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel="Open profile and health details"
        >
          <Text style={s.avatarTxt}>{first[0]?.toUpperCase() || "K"}</Text>
        </TouchableOpacity>
      </FadeIn>

      {/* Compact Merged Today's Plan + Budget Strip */}
      <FadeIn delay={25} style={s.todayStrip}>
        <TouchableOpacity
          style={s.todayHalf}
          activeOpacity={0.8}
          onPress={onOpenMealPlan}
          accessibilityRole="button"
          accessibilityLabel={`Today's meal plan: ${plannedSummary.totalKcal} of ${plannedSummary.targetKcal} calories planned. Tap to open meal plan.`}
        >
          <View style={s.todayTopRow}>
            <Text style={s.todayLabel}>Today&apos;s Plan</Text>
            <Text style={s.todayActionAmber}>Meal Plan ›</Text>
          </View>
          <Text style={s.todayVal}>
            {plannedSummary.totalKcal}
            <Text style={s.todayUnit}> / {plannedSummary.targetKcal} kcal</Text>
          </Text>
          <View style={s.progressTrackAmber}>
            <View
              style={[
                s.progressFillAmber,
                {
                  width: `${Math.max(
                    plannedSummary.totalKcal > 0 ? 6 : 0,
                    plannedSummary.pctKcal
                  )}%`,
                },
              ]}
            />
          </View>
          <Text style={s.todaySub}>{plannedSummary.count} of 4 meals planned</Text>
        </TouchableOpacity>

        <View style={s.todayDivider} />

        <TouchableOpacity
          style={s.todayHalf}
          activeOpacity={0.8}
          onPress={onEditBudget}
          accessibilityRole="button"
          accessibilityLabel={`Daily food budget: ${plannedSummary.remainingBudget} pesos left out of ${plannedSummary.dailyBudget}. Tap to edit budget.`}
        >
          <View style={s.todayTopRow}>
            <Text style={s.todayLabel}>Daily Budget</Text>
            <Text style={s.todayActionGreen}>Edit</Text>
          </View>
          <Text style={s.todayVal}>
            ₱{plannedSummary.remainingBudget}
            <Text style={s.todayUnit}> left</Text>
          </Text>
          <View style={s.progressTrackGreen}>
            <View
              style={[
                s.progressFillGreen,
                {
                  width: `${Math.max(
                    plannedSummary.spentBudget > 0 ? 6 : 0,
                    plannedSummary.pctBudget
                  )}%`,
                },
              ]}
            />
          </View>
          <Text style={s.todaySub}>
            ₱{plannedSummary.spentBudget} of ₱{plannedSummary.dailyBudget} / pax
          </Text>
        </TouchableOpacity>
      </FadeIn>

      {/* What's Cooking in Your Kitchen? Search + 4 Core Chips + Separate Profile Toggle */}
      <FadeIn delay={60} style={{ marginTop: 18 }}>
        <Text style={s.sectionHeading}>What&apos;s Cooking in Your Kitchen?</Text>
        <View style={s.homeSearchWrap}>
          <Icon name="search" size={16} color={colors.inkMuted} />
          <TextInput
            style={s.homeSearchInput}
            value={homeQuery}
            onChangeText={setHomeQuery}
            placeholder="Search Adobo, Bangus, Sinigang..."
            placeholderTextColor="#57534E"
            accessibilityLabel="Search recipes or ingredients"
          />
          {homeQuery ? (
            <TouchableOpacity
              onPress={() => setHomeQuery("")}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
            >
              <Icon name="close" size={16} color={colors.inkMuted} />
            </TouchableOpacity>
          ) : null}
        </View>

        <View style={s.chipsRow}>
          {HOME_INGREDIENT_CHIPS.map((chip) => {
            const active = homeChip === chip.id;
            return (
              <TouchableOpacity
                key={chip.id}
                onPress={() => setHomeChip(chip.id)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[s.ingChip, active && s.ingChipActive]}
              >
                <Text style={[s.ingChipTxt, active && s.ingChipTxtActive]}>{chip.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {ob ? (
          <TouchableOpacity
            onPress={() => setHomeChip(isProfileFilter ? "all" : "profile")}
            accessibilityRole="switch"
            accessibilityState={{ checked: isProfileFilter }}
            style={[s.profileTogglePill, isProfileFilter && s.profileTogglePillActive]}
          >
            <Icon
              name={isProfileFilter ? "check-circle" : "sliders"}
              size={15}
              color={isProfileFilter ? colors.green : colors.primaryDark}
            />
            <Text style={[s.profileToggleTxt, isProfileFilter && s.profileToggleTxtActive]}>
              {isProfileFilter
                ? "Showing dishes matched to your health profile"
                : "Filter by my health & taste profile"}
            </Text>
          </TouchableOpacity>
        ) : null}
      </FadeIn>

      {/* Featured Filipino Recipes */}
      <FadeIn delay={95} style={{ marginTop: 20 }}>
        <View style={s.sectionHeaderRow}>
          <Text style={s.sectionHeading}>Featured Filipino Recipes</Text>
          <TouchableOpacity
            onPress={onViewAllRecipes}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityRole="button"
            accessibilityLabel="View all recipes"
          >
            <Text style={s.viewAllTxt}>View All →</Text>
          </TouchableOpacity>
        </View>

        {homeFeaturedRecipes.length === 0 ? (
          <View style={s.emptyMini}>
            <Text style={s.emptyMiniTxt}>
              No dishes matched {homeQuery ? `"${homeQuery}"` : "this filter"}.
            </Text>
          </View>
        ) : (
          homeFeaturedRecipes.slice(0, 4).map((r) => {
            const mins = (Number(r.prepTimeMins) || 0) + (Number(r.cookTimeMins) || 0);
            const perPax = Math.max(
              15,
              Math.round((Number(r.estimatedCostPhp) || 0) / Math.max(1, Number(r.servings) || 2))
            );
            const isHighMatch = ob && r._score >= 50;
            const shortRegion = r.region?.split(" / ")[0] || "Filipino Classic";

            return (
              <ScalePress
                key={r.id}
                style={s.recipeCard}
                onPress={() => onOpenRecipeDetail(r)}
                accessibilityRole="button"
                accessibilityLabel={`${r.title}, ${mins} minutes, ${r.caloriesPerServing} calories, estimated ${perPax} pesos per serving`}
              >
                <View style={s.recipeThumbWrap}>
                  <RecipeCoverMobile recipe={r} height={82} borderRadius={12} />
                </View>

                <View style={s.recipeCardBody}>
                  <Text style={s.recipeTitle} numberOfLines={1}>
                    {r.title}
                  </Text>
                  <Text style={s.recipeMeta}>
                    {mins} mins · {r.caloriesPerServing} kcal ·{" "}
                    <Text style={s.recipePrice}>₱{perPax}/pax</Text>
                  </Text>
                  <Text
                    style={[
                      s.recipeFootnote,
                      isHighMatch && { color: colors.green, fontWeight: "700" },
                    ]}
                    numberOfLines={1}
                  >
                    {isHighMatch ? "✓ Fits your profile" : shortRegion}
                  </Text>
                </View>

                <Icon name="chevron-right" size={18} color={colors.inkMuted} />
              </ScalePress>
            );
          })
        )}
      </FadeIn>

      {/* What's to Eat Today? — 2x2 Grid (4 Moods) */}
      <FadeIn delay={130} style={{ marginTop: 20 }}>
        <Text style={s.sectionHeading}>What&apos;s to Eat Today?</Text>
        <View style={s.moodGrid}>
          {EAT_TODAY_TILES.map((tile) => (
            <TouchableOpacity
              key={tile.id}
              onPress={() => onJumpToStyle(tile.id)}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={`Filter recipes by ${tile.label}, ${tile.sub}`}
              style={[s.moodCard, { backgroundColor: tile.bg, borderColor: tile.border }]}
            >
              <Icon name={tile.icon} size={20} color={tile.accent} />
              <Text style={s.moodTitle}>{tile.label}</Text>
              <Text style={s.moodSub}>{tile.sub}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </FadeIn>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  scroll: { paddingHorizontal: 18, paddingTop: 14, paddingBottom: 108 },
  topHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  topLogo: { width: 38, height: 38 },
  kicker: { fontSize: 12, fontWeight: "700", color: colors.primaryDark },
  headerTitle: { fontSize: 20, fontWeight: "800", color: colors.ink },
  avatarBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primarySoft,
    borderWidth: 1.5,
    borderColor: colors.primaryGlow,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarTxt: { fontSize: 15, fontWeight: "800", color: colors.primaryDark },

  todayStrip: {
    flexDirection: "row",
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 13,
    ...shadow.card,
  },
  todayHalf: { flex: 1 },
  todayDivider: {
    width: 1,
    backgroundColor: colors.border,
    marginHorizontal: 12,
  },
  todayTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  todayLabel: { fontSize: 12, fontWeight: "700", color: colors.inkMuted },
  todayActionAmber: { fontSize: 12, fontWeight: "700", color: colors.primaryDark },
  todayActionGreen: { fontSize: 12, fontWeight: "700", color: colors.green },
  todayVal: { fontSize: 16, fontWeight: "800", color: colors.ink, marginTop: 4 },
  todayUnit: { fontSize: 12, fontWeight: "600", color: colors.inkMuted },
  progressTrackAmber: {
    height: 5,
    borderRadius: 4,
    backgroundColor: colors.primarySoft,
    marginTop: 7,
    overflow: "hidden",
  },
  progressFillAmber: { height: "100%", borderRadius: 4, backgroundColor: colors.primary },
  progressTrackGreen: {
    height: 5,
    borderRadius: 4,
    backgroundColor: colors.greenSoft,
    marginTop: 7,
    overflow: "hidden",
  },
  progressFillGreen: { height: "100%", borderRadius: 4, backgroundColor: colors.green },
  todaySub: { fontSize: 11.5, color: colors.inkMuted, marginTop: 5 },

  sectionHeading: { fontSize: 16.5, fontWeight: "800", color: colors.ink, marginBottom: 10 },
  sectionHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  viewAllTxt: { fontSize: 13, fontWeight: "700", color: colors.primaryDark },
  homeSearchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 46,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 13,
    marginBottom: 10,
  },
  homeSearchInput: { flex: 1, fontSize: 14, color: colors.ink, paddingVertical: 10 },
  chipsRow: { flexDirection: "row", gap: 8 },
  ingChip: {
    flex: 1,
    minHeight: 40,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  ingChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  ingChipTxt: { fontSize: 12.5, fontWeight: "700", color: colors.inkMuted },
  ingChipTxtActive: { color: colors.primaryInk },
  profileTogglePill: {
    marginTop: 10,
    minHeight: 40,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: colors.surfaceTint,
    borderWidth: 1,
    borderColor: colors.primaryGlow,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  profileTogglePillActive: {
    backgroundColor: colors.greenSoft,
    borderColor: "#86EFAC",
  },
  profileToggleTxt: { fontSize: 12.5, fontWeight: "700", color: colors.primaryDark, flex: 1 },
  profileToggleTxtActive: { color: colors.green },

  recipeCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 10,
    marginBottom: 10,
    ...shadow.card,
  },
  recipeThumbWrap: { width: 82, height: 82 },
  recipeCardBody: { flex: 1, justifyContent: "center", gap: 4 },
  recipeTitle: { fontSize: 15, fontWeight: "800", color: colors.ink },
  recipeMeta: { fontSize: 12.5, color: colors.inkMuted },
  recipePrice: { fontWeight: "800", color: colors.primaryDark },
  recipeFootnote: { fontSize: 12, color: colors.inkMuted },

  moodGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 10,
  },
  moodCard: {
    width: "48.4%",
    minHeight: 92,
    borderRadius: 16,
    borderWidth: 1,
    padding: 13,
    justifyContent: "space-between",
  },
  moodTitle: { fontSize: 14, fontWeight: "800", color: colors.ink, marginTop: 8 },
  moodSub: { fontSize: 12, color: colors.inkMuted, marginTop: 2 },

  emptyMini: {
    padding: 18,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
  },
  emptyMiniTxt: { fontSize: 13, color: colors.inkMuted },
});
