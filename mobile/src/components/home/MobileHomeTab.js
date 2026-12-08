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
  { id: "sabaw", label: "Sabaw" },
  { id: "profile", label: "Match My Profile", highlight: true },
];

const EAT_TODAY_TILES = [
  { id: "quick", label: "Quick &\nEasy", icon: "clock-outline", bg: "#FFF7ED", border: "#FED7AA", accent: "#C2410C" },
  { id: "budget", label: "Budget-\nFriendly", icon: "piggy-bank-outline", bg: "#F0FDF4", border: "#BBF7D0", accent: "#15803D" },
  { id: "comfort", label: "Lutong\nBahay", icon: "home", bg: "#FEFCE8", border: "#FDE68A", accent: "#B45309" },
  { id: "healthy", label: "Healthy\nChoices", icon: "carrot", bg: "#ECFDF5", border: "#A7F3D0", accent: "#15803D" },
  { id: "sabaw", label: "Sabaw\nSpecials", icon: "fire", bg: "#FFF1F2", border: "#FECDD3", accent: "#DC2626" },
];

function getBmiDotPercent(bmiValue) {
  const n = Number(bmiValue);
  if (!n || Number.isNaN(n)) return 0;
  const clamped = Math.max(15, Math.min(35, n));
  return Math.round(((clamped - 15) / 20) * 100);
}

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
  onOpenRecipes,
  onOpenRecipeDetail,
  onJumpToStyle,
  onEditBudget,
  onOpenBmiAction,
}) {
  const hasBmi = Boolean(ob && Number(ob.bmi) > 0);
  const bmiDotLeft = getBmiDotPercent(ob?.bmi);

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
          accessibilityLabel="Open profile and settings"
        >
          <Text style={s.avatarTxt}>{first[0]?.toUpperCase() || "K"}</Text>
        </TouchableOpacity>
      </FadeIn>

      {/* 2-Column Daily Summary Cards: Calories Planned + Today's Food Budget */}
      <FadeIn delay={30} style={s.summaryRow}>
        <View style={[s.summaryCard, s.summaryCardAmber]}>
          <View style={s.summaryHeadRow}>
            <Text style={s.summaryTiny}>Calories planned</Text>
            <Text style={s.summaryPctTxt}>{plannedSummary.pctKcal}%</Text>
          </View>
          <Text style={s.summaryBig}>
            {plannedSummary.totalKcal}
            <Text style={s.summaryUnit}> / {plannedSummary.targetKcal}</Text>
          </Text>
          <View style={s.kcalTrack}>
            <View
              style={[
                s.kcalFill,
                { width: `${Math.max(plannedSummary.totalKcal > 0 ? 6 : 0, plannedSummary.pctKcal)}%` },
              ]}
            />
          </View>
          <Text style={s.summaryAmberSub}>
            {plannedSummary.remainingKcal} kcal remaining
          </Text>
        </View>

        <TouchableOpacity
          activeOpacity={0.85}
          onPress={onEditBudget}
          accessibilityRole="button"
          accessibilityLabel={`Today's food budget, ${plannedSummary.remainingBudget} pesos left. Tap to edit daily budget.`}
          style={[s.summaryCard, s.summaryCardGreen]}
        >
          <View style={s.summaryHeadRow}>
            <Text style={s.summaryTiny}>Daily budget</Text>
            <Text style={s.editBudgetLink}>Edit</Text>
          </View>
          <Text style={s.summaryBig}>
            ₱{plannedSummary.remainingBudget}
            <Text style={s.summaryUnit}> left</Text>
          </Text>
          <View style={s.budgetTrack}>
            <View
              style={[
                s.budgetFill,
                {
                  width: `${Math.max(plannedSummary.spentBudget > 0 ? 6 : 0, plannedSummary.pctBudget)}%`,
                },
              ]}
            />
          </View>
          <Text style={s.summaryMutedSub}>
            ₱{plannedSummary.spentBudget} of ₱{plannedSummary.dailyBudget} / pax
          </Text>
        </TouchableOpacity>
      </FadeIn>

      {/* Truthful BMI Card (Honest empty state when !ob — zero fabricated 22.4 Normal!) */}
      <FadeIn delay={60} style={s.bmiCard}>
        <View style={s.bmiHeader}>
          <Text style={s.bmiTitle}>Your BMI</Text>
          <TouchableOpacity
            onPress={onOpenBmiAction}
            activeOpacity={0.7}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityRole="button"
            accessibilityLabel={hasBmi ? "Update BMI details" : "Set up your BMI profile"}
          >
            <Text style={s.bmiLink}>{hasBmi ? "Update Details ›" : "Set Up Profile ›"}</Text>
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
            <Text style={s.bmiEmptyTitle}>No health metrics saved yet</Text>
            <Text style={s.bmiEmptySub}>
              Complete your quick Kusina profile to calculate your BMI, daily calories, and safe allergy matches.
            </Text>
          </View>
        )}
      </FadeIn>

      {/* What's Cooking in Your Kitchen? Search + Chips */}
      <FadeIn delay={90} style={{ marginTop: 18 }}>
        <Text style={s.sectionHeading}>What&apos;s Cooking in Your Kitchen?</Text>
        <View style={s.homeSearchWrap}>
          <Icon name="search" size={16} color={colors.inkMuted} />
          <TextInput
            style={s.homeSearchInput}
            value={homeQuery}
            onChangeText={setHomeQuery}
            placeholder="Search recipes or ingredients..."
            placeholderTextColor="#78716C"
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
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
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

      {/* Featured Filipino Recipes */}
      <FadeIn delay={120} style={{ marginTop: 18 }}>
        <View style={s.sectionHeaderRow}>
          <Text style={s.sectionHeading}>Featured Filipino Recipes</Text>
          <TouchableOpacity
            onPress={onOpenRecipes}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityRole="button"
            accessibilityLabel="View all recipes"
          >
            <Text style={s.viewAllTxt}>View All</Text>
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
            return (
              <ScalePress
                key={r.id}
                style={s.puertaCard}
                onPress={() => onOpenRecipeDetail(r)}
                accessibilityRole="button"
                accessibilityLabel={`${r.title}, ${r.caloriesPerServing} calories, estimated ${perPax} pesos per serving`}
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
                    {r.caloriesPerServing} kcal · ₱{perPax}/pax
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
                    <View style={s.howToCookBtn}>
                      <Text style={s.howToCookTxt}>How To Cook</Text>
                    </View>
                  </View>
                </View>
              </ScalePress>
            );
          })
        )}
      </FadeIn>

      {/* What's to Eat Today? */}
      <FadeIn delay={150} style={{ marginTop: 18 }}>
        <Text style={s.sectionHeading}>What&apos;s to Eat Today?</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={s.tilesRow}
        >
          {EAT_TODAY_TILES.map((tile) => (
            <TouchableOpacity
              key={tile.id}
              onPress={() => onJumpToStyle(tile.id)}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={`Filter recipes by ${tile.label.replace("\n", " ")}`}
              style={[s.eatTile, { backgroundColor: tile.bg, borderColor: tile.border }]}
            >
              <Icon name={tile.icon} size={20} color={tile.accent} />
              <Text style={s.eatTileTxt}>{tile.label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </FadeIn>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  scroll: { paddingHorizontal: 18, paddingTop: 14, paddingBottom: 116 },
  topHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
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

  summaryRow: { flexDirection: "row", gap: 10 },
  summaryCard: {
    flex: 1,
    borderRadius: 16,
    padding: 13,
    borderWidth: 1,
    ...shadow.card,
  },
  summaryCardAmber: { backgroundColor: colors.surfaceTint, borderColor: colors.primaryGlow },
  summaryCardGreen: { backgroundColor: "#F7FEF9", borderColor: "#BBF7D0" },
  summaryHeadRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  summaryTiny: { fontSize: 11, fontWeight: "700", color: colors.inkMuted },
  summaryPctTxt: { fontSize: 11, fontWeight: "800", color: colors.primaryDark },
  editBudgetLink: { fontSize: 11, fontWeight: "700", color: colors.green },
  summaryBig: { fontSize: 16, fontWeight: "800", color: colors.ink, marginTop: 4 },
  summaryUnit: { fontSize: 11.5, fontWeight: "600", color: colors.inkMuted },
  kcalTrack: {
    height: 6,
    borderRadius: 4,
    backgroundColor: colors.primarySoft,
    marginTop: 8,
    overflow: "hidden",
  },
  kcalFill: { height: "100%", borderRadius: 4, backgroundColor: colors.primary },
  summaryAmberSub: { fontSize: 11, fontWeight: "700", color: colors.primaryDark, marginTop: 6 },
  budgetTrack: {
    height: 6,
    borderRadius: 4,
    backgroundColor: colors.greenSoft,
    marginTop: 8,
    overflow: "hidden",
  },
  budgetFill: { height: "100%", borderRadius: 4, backgroundColor: colors.green },
  summaryMutedSub: { fontSize: 11, color: colors.inkMuted, marginTop: 6 },

  bmiCard: {
    marginTop: 12,
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 15,
    ...shadow.card,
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
  bmiStatusTxt: { fontSize: 11.5, fontWeight: "800", color: colors.green },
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
  bmiScaleMark: { fontSize: 11, fontWeight: "600", color: colors.inkMuted },
  bmiBigNumber: { fontSize: 20, fontWeight: "800", color: colors.green },
  bmiEmptyWrap: { marginTop: 8 },
  bmiEmptyTitle: { fontSize: 13.5, fontWeight: "700", color: colors.ink },
  bmiEmptySub: { fontSize: 12, color: colors.inkMuted, marginTop: 3, lineHeight: 17 },

  sectionHeading: { fontSize: 16.5, fontWeight: "800", color: colors.ink, marginBottom: 10 },
  sectionHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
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
  chipStrip: { gap: 8, paddingVertical: 2 },
  ingChip: {
    minHeight: 38,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: "center",
  },
  ingChipHighlight: { backgroundColor: colors.surfaceTint, borderColor: colors.primary },
  ingChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  ingChipTxt: { fontSize: 12.5, fontWeight: "700", color: colors.inkMuted },
  ingChipTxtHighlight: { color: colors.primaryDark },
  ingChipTxtActive: { color: colors.primaryInk },

  puertaCard: {
    flexDirection: "row",
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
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
    backgroundColor: "rgba(28,25,23,0.82)",
  },
  thumbTimeTxt: { fontSize: 10, fontWeight: "800", color: "#FFFFFF" },
  puertaCardBody: { flex: 1, justifyContent: "space-between" },
  puertaTitle: { fontSize: 14.5, fontWeight: "800", color: colors.ink },
  puertaMeta: { fontSize: 12, color: colors.inkMuted, marginTop: 2 },
  puertaBottomRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
    marginTop: 8,
  },
  statusChip: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, flexShrink: 1 },
  statusChipGreen: { backgroundColor: colors.greenSoft },
  statusChipAmber: { backgroundColor: colors.surfaceTint },
  statusChipTxt: { fontSize: 11, fontWeight: "700" },
  statusChipTxtGreen: { color: colors.green },
  statusChipTxtAmber: { color: colors.primaryDark },
  howToCookBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: colors.primary,
  },
  howToCookTxt: { fontSize: 11.5, fontWeight: "800", color: colors.primaryInk },

  tilesRow: { gap: 10, paddingVertical: 4 },
  eatTile: {
    width: 82,
    minHeight: 84,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
    paddingVertical: 10,
    gap: 6,
  },
  eatTileTxt: { fontSize: 11, fontWeight: "700", color: colors.ink, textAlign: "center" },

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
