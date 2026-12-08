import React, { useEffect, useState } from "react";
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
  beginner: "Easy",
  intermediate: "Medium",
  advanced: "Hard",
};

const COMORBIDITY_LABELS = {
  hypertension: "Hypertension",
  diabetes: "Diabetes",
  high_cholesterol: "High Cholesterol",
  hyperuricemia_gout: "Gout",
  gerd_acid_reflux: "Acid Reflux / GERD",
};

const MEAL_SLOTS = [
  { key: "breakfast", label: "Almusal" },
  { key: "lunch", label: "Tanghalian" },
  { key: "dinner", label: "Hapunan" },
  { key: "merienda", label: "Merienda" },
];

function formatScaledQty(qty, multiplier) {
  const num = Number(qty);
  if (Number.isNaN(num) || num === 0) return String(qty ?? "");
  const scaled = num * multiplier;
  return Number.isInteger(scaled) ? String(scaled) : scaled.toFixed(2).replace(/\.?0+$/, "");
}

function getCookingTip(recipe) {
  const method = recipe?.cookingMethod || "";
  if (method.includes("Sabaw")) {
    return "Simmer aromatics first and add leafy greens only in the final 2 minutes so the broth stays bright and crisp.";
  }
  if (method.includes("Stew")) {
    return "Let vinegar and aromatics gently simmer undisturbed before stirring for a smooth, deeply savory sauce.";
  }
  if (method.includes("Inihaw")) {
    return "Pat fish or vegetables completely dry and lightly oil the grill so the skin chars cleanly without sticking.";
  }
  if (method.includes("Kinilaw")) {
    return "Keep fish chilled and toss with calamansi and vinegar just before serving so the texture stays firm and bright.";
  }
  return "Adjust seasoning right before serving with a squeeze of fresh calamansi or cracked pepper instead of extra salt.";
}

/**
 * Full-Screen Recipe Detail Modal with food-safety dietary/comorbidity parity,
 * sticky Ingredients | Steps tabs, Nanay's Tip, and an in-modal Slot Picker sheet
 * that preserves all checked ingredients and steps.
 */
export default function MobileRecipeDetailModal({
  recipe,
  detailPax,
  setDetailPax,
  checkedIngredients,
  setCheckedIngredients,
  completedSteps,
  setCompletedSteps,
  todayMeals = {},
  isSaved,
  onClose,
  onToggleSave,
  onAssignMealSlot,
}) {
  const [activeTab, setActiveTab] = useState("ingredients");
  const [slotSheetOpen, setSlotSheetOpen] = useState(false);

  useEffect(() => {
    setActiveTab("ingredients");
    setSlotSheetOpen(false);
  }, [recipe?.id]);

  if (!recipe) return null;

  const baseServ = Math.max(1, Number(recipe.servings) || 2);
  const mult = detailPax / baseServ;
  const totalMins = (Number(recipe.prepTimeMins) || 0) + (Number(recipe.cookTimeMins) || 0);
  const perPaxCost = Math.max(
    15,
    Math.round((Number(recipe.estimatedCostPhp) || 0) / baseServ)
  );
  const shortRegion = recipe.region?.split(" / ")[0] || "Luzon";
  const ingredients = recipe.ingredients || [];
  const instructions = recipe.instructions || [];
  const dietaryTags = Array.isArray(recipe.dietaryTags) ? recipe.dietaryTags : [];
  const comorbidityFriendly = Array.isArray(recipe.comorbidityFriendly)
    ? recipe.comorbidityFriendly
    : [];
  const tipText = getCookingTip(recipe);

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
            {/* Clean Unobstructed Cover Photo */}
            <RecipeCoverMobile recipe={recipe} height={210} borderRadius={18} />
            {recipe.imageCredit ? <Text style={s.creditTxt}>{recipe.imageCredit}</Text> : null}

            <Text style={s.title}>{recipe.title}</Text>
            <Text style={s.metaLine}>
              {shortRegion} · {recipe.mealType || "Lunch"} · {SHORT_DIFFICULTY[recipe.difficulty] || "Easy"}
            </Text>

            {recipe.description ? <Text style={s.descTxt}>{recipe.description}</Text> : null}

            {/* 3 Clean Facts in Single Hairline Strip */}
            <View style={s.factsStrip}>
              <View style={s.factCell}>
                <Text style={[s.factVal, { color: colors.primaryDark }]}>₱{perPaxCost}</Text>
                <Text style={s.factLbl}>est. / pax</Text>
              </View>
              <View style={s.factDivider} />
              <View style={s.factCell}>
                <Text style={s.factVal}>{totalMins}m</Text>
                <Text style={s.factLbl}>prep &amp; cook</Text>
              </View>
              <View style={s.factDivider} />
              <View style={s.factCell}>
                <Text style={s.factVal}>{recipe.caloriesPerServing}</Text>
                <Text style={s.factLbl}>kcal / pax</Text>
              </View>
            </View>

            {/* Food Safety: Dietary & Health Condition Compatibility Tags */}
            {dietaryTags.length > 0 || comorbidityFriendly.length > 0 ? (
              <View style={s.safetySection}>
                <Text style={s.safetyLabel}>Dietary &amp; Health Notes</Text>
                <View style={s.tagRow}>
                  {dietaryTags.map((tag) => (
                    <View key={tag} style={s.dietPill}>
                      <Text style={s.dietPillTxt}>{tag}</Text>
                    </View>
                  ))}
                  {comorbidityFriendly.map((cid) => (
                    <View key={cid} style={s.healthPill}>
                      <Text style={s.healthPillTxt}>
                        ✓ {COMORBIDITY_LABELS[cid] || cid}-friendly
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            {/* 2-Tab Switch: Ingredients | Steps */}
            <View style={s.tabSwitch} accessibilityRole="tablist">
              <TouchableOpacity
                style={[s.tabBtn, activeTab === "ingredients" && s.tabBtnActive]}
                onPress={() => setActiveTab("ingredients")}
                accessibilityRole="tab"
                accessibilityState={{ selected: activeTab === "ingredients" }}
              >
                <Text style={[s.tabBtnTxt, activeTab === "ingredients" && s.tabBtnTxtActive]}>
                  Ingredients ({ingredients.length})
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.tabBtn, activeTab === "steps" && s.tabBtnActive]}
                onPress={() => setActiveTab("steps")}
                accessibilityRole="tab"
                accessibilityState={{ selected: activeTab === "steps" }}
              >
                <Text style={[s.tabBtnTxt, activeTab === "steps" && s.tabBtnTxtActive]}>
                  Steps ({instructions.length})
                </Text>
              </TouchableOpacity>
            </View>

            {activeTab === "ingredients" ? (
              <View style={s.card}>
                <View style={s.cardHead}>
                  <Text style={s.cardTitle}>Ingredients</Text>
                  <View style={s.paxStepper}>
                    <TouchableOpacity
                      style={s.paxStepBtn}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 4 }}
                      accessibilityRole="button"
                      accessibilityLabel="Decrease servings"
                      onPress={() => setDetailPax((p) => Math.max(1, p - 1))}
                    >
                      <Text style={s.paxStepTxt}>−</Text>
                    </TouchableOpacity>
                    <Text style={s.paxValTxt}>{detailPax} pax</Text>
                    <TouchableOpacity
                      style={s.paxStepBtn}
                      hitSlop={{ top: 8, bottom: 8, left: 4, right: 8 }}
                      accessibilityRole="button"
                      accessibilityLabel="Increase servings"
                      onPress={() => setDetailPax((p) => Math.min(20, p + 1))}
                    >
                      <Text style={s.paxStepTxt}>+</Text>
                    </TouchableOpacity>
                  </View>
                </View>

                {ingredients.map((ing, idx) => {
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
                      <Text style={[s.ingName, done && s.strikeTxt]}>{ing.name}</Text>
                      <Text style={s.ingQty}>
                        {formatScaledQty(ing.quantity, mult)} {ing.unit}
                      </Text>
                    </TouchableOpacity>
                  );
                })}

                <View style={s.totalCostRow}>
                  <Text style={s.totalCostLbl}>Estimated total ({detailPax} pax)</Text>
                  <Text style={s.totalCostVal}>
                    ₱{Math.round(perPaxCost * detailPax)}.00
                  </Text>
                </View>
              </View>
            ) : (
              <>
                <View style={s.card}>
                  <View style={s.cardHead}>
                    <Text style={s.cardTitle}>Step-by-Step</Text>
                    <Text style={s.stepsSummaryTxt}>
                      {Object.values(completedSteps).filter(Boolean).length}/{instructions.length}{" "}
                      done
                    </Text>
                  </View>

                  {instructions.map((step, idx) => {
                    const done = Boolean(completedSteps[idx]);
                    return (
                      <TouchableOpacity
                        key={idx}
                        style={s.stepRow}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: done }}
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

                <View style={s.tipCard}>
                  <Text style={s.tipTitle}>Nanay&apos;s Cooking Tip</Text>
                  <Text style={s.tipTxt}>{tipText}</Text>
                </View>
              </>
            )}
          </ScrollView>

          {/* Sticky Bottom CTA */}
          <View style={s.stickyFooter}>
            <PrimaryButton
              title="Add to Today's Meal Plan"
              onPress={() => setSlotSheetOpen(true)}
            />
          </View>

          {/* In-Modal Slot Picker Overlay (Keeps Detail Modal & Cooking Progress Intact) */}
          {slotSheetOpen ? (
            <View style={s.overlayBackdrop}>
              <TouchableOpacity
                style={StyleSheet.absoluteFill}
                activeOpacity={1}
                onPress={() => setSlotSheetOpen(false)}
                accessibilityRole="button"
                accessibilityLabel="Close meal slot picker"
              />
              <View style={s.overlaySheet} accessibilityViewIsModal>
                <View style={s.overlayHeader}>
                  <Text style={s.overlayTitle}>Assign to Today&apos;s Meal Plan</Text>
                  <TouchableOpacity
                    onPress={() => setSlotSheetOpen(false)}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    accessibilityRole="button"
                    accessibilityLabel="Close slot picker"
                  >
                    <Icon name="close" size={20} color={colors.inkMuted} />
                  </TouchableOpacity>
                </View>
                <Text style={s.overlaySub} numberOfLines={2}>
                  Choose when to cook &ldquo;{recipe.title}&rdquo; today:
                </Text>
                <View style={{ gap: 8 }}>
                  {MEAL_SLOTS.map((slot) => {
                    const current = todayMeals?.[slot.key];
                    return (
                      <TouchableOpacity
                        key={slot.key}
                        style={s.slotPickOption}
                        accessibilityRole="button"
                        onPress={async () => {
                          await onAssignMealSlot?.(slot.key, recipe);
                          setSlotSheetOpen(false);
                        }}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={s.slotPickOptionTxt}>{slot.label}</Text>
                          {current ? (
                            <Text style={s.slotCurrentSub} numberOfLines={1}>
                              Currently: {current.title}
                            </Text>
                          ) : null}
                        </View>
                        <Icon name="chevron-right" size={16} color={colors.primaryDark} />
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            </View>
          ) : null}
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
  backBtn: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44 },
  headerTitle: { fontSize: 16, fontWeight: "800", color: colors.ink },
  bookmarkBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  scroll: { padding: 16, paddingBottom: 100 },
  creditTxt: { fontSize: 11.5, color: colors.inkMuted, marginTop: 6 },
  title: { fontSize: 23, fontWeight: "800", color: colors.ink, marginTop: 12 },
  metaLine: { fontSize: 13, fontWeight: "600", color: colors.inkMuted, marginTop: 4 },
  descTxt: { fontSize: 13.5, color: colors.inkMuted, lineHeight: 20, marginTop: 8 },

  factsStrip: {
    marginTop: 14,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 12,
  },
  factCell: { flex: 1, alignItems: "center" },
  factDivider: { width: 1, height: 28, backgroundColor: colors.border },
  factVal: { fontSize: 16, fontWeight: "800", color: colors.ink },
  factLbl: { fontSize: 11.5, color: colors.inkMuted, marginTop: 2 },

  safetySection: { marginTop: 14 },
  safetyLabel: { fontSize: 12, fontWeight: "700", color: colors.inkMuted, marginBottom: 6 },
  tagRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  dietPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: colors.surfaceTint,
    borderWidth: 1,
    borderColor: colors.primaryGlow,
  },
  dietPillTxt: { fontSize: 12, fontWeight: "700", color: colors.primaryDark },
  healthPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: colors.greenSoft,
    borderWidth: 1,
    borderColor: "#BBF7D0",
  },
  healthPillTxt: { fontSize: 12, fontWeight: "700", color: colors.green },

  tabSwitch: {
    marginTop: 16,
    flexDirection: "row",
    padding: 4,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  tabBtnActive: { backgroundColor: colors.primary },
  tabBtnTxt: { fontSize: 13, fontWeight: "700", color: colors.inkMuted },
  tabBtnTxtActive: { color: colors.primaryInk },

  card: {
    marginTop: 12,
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
    gap: 6,
    padding: 4,
    borderRadius: 99,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.border,
  },
  paxStepBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  paxStepTxt: { fontSize: 18, fontWeight: "800", color: colors.ink },
  paxValTxt: { fontSize: 12.5, fontWeight: "800", color: colors.ink, minWidth: 46, textAlign: "center" },
  ingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 46,
    paddingVertical: 10,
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
  ingCheckMark: { fontSize: 12, fontWeight: "800", color: colors.green },
  ingName: { flex: 1, fontSize: 14, fontWeight: "600", color: colors.ink },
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
  stepsSummaryTxt: { fontSize: 12, fontWeight: "700", color: colors.inkMuted },
  stepRow: {
    flexDirection: "row",
    gap: 10,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    alignItems: "flex-start",
  },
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
  stepTxt: { flex: 1, fontSize: 14, color: colors.ink, lineHeight: 21 },

  tipCard: {
    marginTop: 12,
    borderRadius: 16,
    backgroundColor: colors.surfaceTint,
    borderWidth: 1,
    borderColor: colors.primaryGlow,
    padding: 15,
  },
  tipTitle: { fontSize: 13.5, fontWeight: "800", color: colors.ink, marginBottom: 4 },
  tipTxt: { fontSize: 13, color: colors.inkMuted, lineHeight: 19 },

  stickyFooter: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: Platform.OS === "ios" ? 20 : 14,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },

  overlayBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(28,25,23,0.48)",
    justifyContent: "flex-end",
  },
  overlaySheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: Platform.OS === "ios" ? 34 : 26,
  },
  overlayHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  overlayTitle: { fontSize: 17, fontWeight: "800", color: colors.ink },
  overlaySub: { fontSize: 13, color: colors.inkMuted, marginBottom: 14 },
  slotPickOption: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 10,
    minHeight: 50,
    borderRadius: 12,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.border,
  },
  slotPickOptionTxt: { fontSize: 14.5, fontWeight: "700", color: colors.ink },
  slotCurrentSub: { fontSize: 12, color: colors.inkMuted, marginTop: 2 },
});
