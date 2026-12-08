import React from "react";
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
import { colors } from "../../theme";
import { Icon, PrimaryButton, SAFE_TOP_PAD } from "../ui";
import RecipeCoverMobile from "../RecipeCoverMobile";

const SHORT_DIFFICULTY = {
  beginner: "Quick & Easy",
  intermediate: "Home Cook",
  advanced: "Chef Style",
};

function formatScaledQty(qty, multiplier) {
  const num = Number(qty);
  if (Number.isNaN(num) || num === 0) return String(qty ?? "");
  const scaled = num * multiplier;
  return Number.isInteger(scaled) ? String(scaled) : scaled.toFixed(2).replace(/\.?0+$/, "");
}

/**
 * Full-Screen Recipe Detail Modal.
 * - Fixes P0 blank PrimaryButton bug (`title="Add to Today's Meal Plan"`).
 * - Uses >= 44pt effective touch targets on pax stepper & bookmark buttons.
 */
export default function MobileRecipeDetailModal({
  recipe,
  detailPax,
  setDetailPax,
  checkedIngredients,
  setCheckedIngredients,
  completedSteps,
  setCompletedSteps,
  isSaved,
  onClose,
  onToggleSave,
  onAddToPlan,
}) {
  if (!recipe) return null;

  const baseServ = Math.max(1, Number(recipe.servings) || 2);
  const mult = detailPax / baseServ;
  const totalMins = (Number(recipe.prepTimeMins) || 0) + (Number(recipe.cookTimeMins) || 0);
  const perPaxCost = Math.max(
    15,
    Math.round((Number(recipe.estimatedCostPhp) || 0) / baseServ)
  );

  return (
    <Modal visible={Boolean(recipe)} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={s.safe}>
        <View style={{ flex: 1 }}>
          {/* Top Header */}
          <View style={s.header}>
            <TouchableOpacity
              style={s.backBtn}
              onPress={onClose}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityRole="button"
              accessibilityLabel="Close recipe detail"
            >
              <Icon name="arrow-left" size={20} color={colors.ink} />
              <Text style={s.headerTitle}>Recipe Detail</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={s.bookmarkBtn}
              onPress={() => onToggleSave(recipe)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel={isSaved ? "Remove recipe from saved" : "Save recipe"}
              accessibilityState={{ selected: isSaved }}
            >
              <Icon
                name={isSaved ? "bookmark-filled" : "bookmark"}
                size={20}
                color={isSaved ? colors.primaryDark : colors.inkMuted}
              />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
            <RecipeCoverMobile recipe={recipe} height={210} borderRadius={18} showBadges />
            {recipe.imageCredit ? <Text style={s.creditTxt}>{recipe.imageCredit}</Text> : null}

            <Text style={s.title}>{recipe.title}</Text>
            <Text style={s.metaLine}>
              {detailPax} pax · {totalMins} mins ·{" "}
              <Text style={{ color: colors.green, fontWeight: "700" }}>
                {SHORT_DIFFICULTY[recipe.difficulty] || "Quick & Easy"}
              </Text>
            </Text>

            {/* 3 Metric Cards */}
            <View style={s.metricsRow}>
              <View style={s.metricCard}>
                <Text style={s.metricVal}>{recipe.caloriesPerServing}</Text>
                <Text style={s.metricLbl}>kcal / pax</Text>
              </View>
              <View style={s.metricCard}>
                <Text style={[s.metricVal, { color: colors.primaryDark }]}>₱{perPaxCost}</Text>
                <Text style={s.metricLbl}>est. / serving</Text>
              </View>
              <View style={s.metricCard}>
                <Text style={[s.metricVal, { color: colors.green }]}>{totalMins}m</Text>
                <Text style={s.metricLbl}>prep &amp; cook</Text>
              </View>
            </View>

            {/* Ingredients Card */}
            <View style={s.card}>
              <View style={s.cardHead}>
                <Text style={s.cardTitle}>Ingredients</Text>
                <View style={s.paxStepper}>
                  <TouchableOpacity
                    style={s.paxStepBtn}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 6 }}
                    accessibilityRole="button"
                    accessibilityLabel="Decrease servings"
                    onPress={() => setDetailPax((p) => Math.max(1, p - 1))}
                  >
                    <Text style={s.paxStepTxt}>−</Text>
                  </TouchableOpacity>
                  <Text style={s.paxValTxt}>{detailPax} pax</Text>
                  <TouchableOpacity
                    style={s.paxStepBtn}
                    hitSlop={{ top: 10, bottom: 10, left: 6, right: 10 }}
                    accessibilityRole="button"
                    accessibilityLabel="Increase servings"
                    onPress={() => setDetailPax((p) => Math.min(20, p + 1))}
                  >
                    <Text style={s.paxStepTxt}>+</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {(recipe.ingredients || []).map((ing, idx) => {
                const done = Boolean(checkedIngredients[idx]);
                return (
                  <TouchableOpacity
                    key={`${ing.name}-${idx}`}
                    style={s.ingRow}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: done }}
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
                <Text style={s.totalCostLbl}>Estimated total ({detailPax} pax)</Text>
                <Text style={s.totalCostVal}>
                  ₱{Math.round((Number(recipe.estimatedCostPhp) || 0) * mult)}.00
                </Text>
              </View>
            </View>

            {/* Cooking Steps Card */}
            <View style={s.card}>
              <View style={s.cardHead}>
                <Text style={s.cardTitle}>Steps</Text>
                <Text style={s.stepsSummaryTxt}>
                  {(recipe.instructions || []).length} steps · {totalMins}m total
                </Text>
              </View>

              {(recipe.instructions || []).map((step, idx) => {
                const done = Boolean(completedSteps[idx]);
                return (
                  <TouchableOpacity
                    key={idx}
                    style={s.stepRow}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: done }}
                    onPress={() => setCompletedSteps((prev) => ({ ...prev, [idx]: !prev[idx] }))}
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

          {/* Sticky Bottom CTA — P0 Fixed: uses `title=` */}
          <View style={s.stickyFooter}>
            <PrimaryButton
              title="Add to Today's Meal Plan"
              onPress={() => onAddToPlan(recipe)}
            />
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.canvas, paddingTop: SAFE_TOP_PAD },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backBtn: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 40 },
  headerTitle: { fontSize: 16, fontWeight: "800", color: colors.ink },
  bookmarkBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  scroll: { padding: 16, paddingBottom: 100 },
  creditTxt: { fontSize: 11, color: colors.inkMuted, marginTop: 6 },
  title: { fontSize: 23, fontWeight: "800", color: colors.ink, marginTop: 12 },
  metaLine: { fontSize: 13, color: colors.inkMuted, marginTop: 4 },
  metricsRow: { flexDirection: "row", gap: 10, marginTop: 14 },
  metricCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: "center",
  },
  metricVal: { fontSize: 18, fontWeight: "800", color: colors.ink },
  metricLbl: { fontSize: 11, color: colors.inkMuted, textAlign: "center", marginTop: 3 },
  card: {
    marginTop: 14,
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
  },
  cardHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  cardTitle: { fontSize: 16, fontWeight: "800", color: colors.ink },
  paxStepper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: 99,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.border,
  },
  paxStepBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  paxStepTxt: { fontSize: 16, fontWeight: "800", color: colors.ink },
  paxValTxt: { fontSize: 12.5, fontWeight: "800", color: colors.ink, minWidth: 44, textAlign: "center" },
  ingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  ingCheckCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.greenSoft,
    borderWidth: 1.5,
    borderColor: colors.green,
    alignItems: "center",
    justifyContent: "center",
  },
  ingCheckCircleDone: { backgroundColor: colors.green },
  ingCheckMark: { fontSize: 11.5, fontWeight: "800", color: colors.green },
  ingName: { fontSize: 14, fontWeight: "700", color: colors.ink },
  ingSub: { fontSize: 11.5, color: colors.inkMuted, marginTop: 1 },
  ingQty: { fontSize: 13, fontWeight: "800", color: colors.primaryDark },
  strikeTxt: { textDecorationLine: "line-through", color: colors.inkMuted },
  totalCostRow: {
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: colors.canvas,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  totalCostLbl: { fontSize: 13, fontWeight: "700", color: colors.inkMuted },
  totalCostVal: { fontSize: 15, fontWeight: "800", color: colors.ink },
  stepsSummaryTxt: { fontSize: 12, color: colors.inkMuted },
  stepRow: { flexDirection: "row", gap: 10, marginBottom: 12, alignItems: "flex-start" },
  stepCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  stepCircleDone: { backgroundColor: colors.green },
  stepCircleTxt: { fontSize: 12, fontWeight: "800", color: colors.primaryDark },
  stepTxt: { flex: 1, fontSize: 13.5, color: colors.ink, lineHeight: 20 },
  stickyFooter: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: Platform.OS === "ios" ? 20 : 14,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
});
