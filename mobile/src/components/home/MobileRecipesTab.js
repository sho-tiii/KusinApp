import React from "react";
import {
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { colors, shadow } from "../../theme";
import { Icon, ScalePress } from "../ui";
import RecipeCoverMobile from "../RecipeCoverMobile";

const FILIPINO_MEAL_PILLS = [
  { id: "All", label: "Lahat (All)" },
  { id: "Breakfast", label: "Almusal" },
  { id: "Lunch", label: "Tanghalian" },
  { id: "Dinner", label: "Hapunan" },
  { id: "Merienda", label: "Merienda" },
];

const SLOT_LABELS = {
  breakfast: "Almusal",
  lunch: "Tanghalian",
  dinner: "Hapunan",
  merienda: "Merienda",
};

/**
 * Virtualized Recipes Explorer Tab (2-col Grid & Compact List via FlatList).
 * - Decouples bookmark buttons from card touchables (no nested TouchableOpacity).
 * - Cleans List View copy ("320 kcal · 8 ingredients") and supports pending meal-slot assignment.
 */
export default function MobileRecipesTab({
  totalDishCount,
  filteredRecipes,
  recipeMode,
  setRecipeMode,
  recipeViewMode,
  setRecipeViewMode,
  search,
  setSearch,
  mealFilter,
  setMealFilter,
  styleFilter,
  setStyleFilter,
  matchCount,
  savedRecipesMap,
  pendingSlotKey,
  onClearPendingSlot,
  onSelectRecipe,
  onToggleSave,
}) {
  const renderHeader = () => (
    <View style={{ marginBottom: 12 }}>
      {pendingSlotKey ? (
        <View style={s.pendingBanner}>
          <Text style={s.pendingTxt}>
            Choosing a dish for <Text style={{ fontWeight: "800" }}>{SLOT_LABELS[pendingSlotKey] || pendingSlotKey}</Text>
          </Text>
          <TouchableOpacity
            onPress={onClearPendingSlot}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel="Cancel choosing meal slot"
          >
            <Text style={s.pendingCancel}>Cancel</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {/* Top Mode Pills: Best Matches | Explore All */}
      <View style={s.modeRow}>
        <TouchableOpacity
          style={[s.modePill, recipeMode === "matches" && s.modePillActive]}
          onPress={() => setRecipeMode("matches")}
          accessibilityRole="tab"
          accessibilityState={{ selected: recipeMode === "matches" }}
        >
          <Text style={[s.modePillTxt, recipeMode === "matches" && s.modePillTxtActive]}>
            Best Matches
          </Text>
          <View style={[s.modeCountBadge, recipeMode === "matches" && s.modeCountBadgeActive]}>
            <Text style={[s.modeCountTxt, recipeMode === "matches" && s.modeCountTxtActive]}>
              {matchCount}
            </Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={[s.modePill, recipeMode === "all" && s.modePillActive]}
          onPress={() => setRecipeMode("all")}
          accessibilityRole="tab"
          accessibilityState={{ selected: recipeMode === "all" }}
        >
          <Text style={[s.modePillTxt, recipeMode === "all" && s.modePillTxtActive]}>
            Explore All
          </Text>
        </TouchableOpacity>
      </View>

      {/* Search Bar + Grid/List Toggle */}
      <View style={s.searchRow}>
        <View style={s.searchWrap}>
          <Icon name="search" size={16} color={colors.inkMuted} />
          <TextInput
            style={s.searchInput}
            value={search}
            onChangeText={setSearch}
            placeholder="Search recipes, ingredients, or ulam..."
            placeholderTextColor="#78716C"
            accessibilityLabel="Search Filipino recipes"
          />
          {search ? (
            <TouchableOpacity
              onPress={() => setSearch("")}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
            >
              <Icon name="close" size={16} color={colors.inkMuted} />
            </TouchableOpacity>
          ) : null}
        </View>

        <TouchableOpacity
          style={s.viewToggleBtn}
          onPress={() => setRecipeViewMode((m) => (m === "grid" ? "list" : "grid"))}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel={
            recipeViewMode === "grid" ? "Switch to list view" : "Switch to grid view"
          }
        >
          <Icon
            name={recipeViewMode === "grid" ? "list" : "grid"}
            size={19}
            color={colors.primaryInk}
          />
        </TouchableOpacity>
      </View>

      {/* Meal Pills */}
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
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={[s.mealChip, active && s.mealChipActive]}
            >
              <Text style={[s.mealChipTxt, active && s.mealChipTxtActive]}>{pill.label}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {styleFilter !== "all" ? (
        <View style={s.activeStyleRow}>
          <Text style={s.activeStyleTxt}>Filtered by style: {styleFilter}</Text>
          <TouchableOpacity
            onPress={() => setStyleFilter("all")}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={s.clearStyleTxt}>Clear</Text>
          </TouchableOpacity>
        </View>
      ) : null}
    </View>
  );

  const renderGridItem = ({ item: r }) => {
    const mins = (Number(r.prepTimeMins) || 0) + (Number(r.cookTimeMins) || 0);
    const perPax = Math.max(
      15,
      Math.round((Number(r.estimatedCostPhp) || 0) / Math.max(1, Number(r.servings) || 2))
    );
    const isSaved = Boolean(savedRecipesMap?.[r.id]);

    return (
      <View style={s.gridCard}>
        {/* Decoupled image & sibling bookmark button (no nested touchables) */}
        <View style={s.gridImgWrap}>
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={() => onSelectRecipe(r)}
            accessibilityRole="button"
            accessibilityLabel={`Open ${r.title}`}
          >
            <RecipeCoverMobile recipe={r} height={114} borderRadius={14} />
            <View style={s.gridTimePill}>
              <Text style={s.gridTimeTxt}>{mins}m</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={s.gridBookmarkBtn}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel={isSaved ? `Remove ${r.title} from saved` : `Save ${r.title}`}
            accessibilityState={{ selected: isSaved }}
            onPress={() => onToggleSave(r)}
          >
            <Icon
              name={isSaved ? "bookmark-filled" : "bookmark"}
              size={15}
              color={isSaved ? colors.primaryDark : colors.ink}
            />
          </TouchableOpacity>
        </View>

        <Text style={s.gridTitle} numberOfLines={1}>
          {r.title}
        </Text>
        <Text style={s.gridDesc} numberOfLines={1}>
          {r.description}
        </Text>

        <View style={s.gridMetaRow}>
          <Text style={s.gridKcal}>{r.caloriesPerServing} kcal</Text>
          <Text style={s.gridCost}>₱{perPax}/pax</Text>
        </View>

        <TouchableOpacity
          style={s.cookNowBtn}
          onPress={() => onSelectRecipe(r)}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel={
            pendingSlotKey ? `Select ${r.title} for ${SLOT_LABELS[pendingSlotKey]}` : `Cook ${r.title}`
          }
        >
          <Text style={s.cookNowTxt}>
            {pendingSlotKey ? `Assign to ${SLOT_LABELS[pendingSlotKey]}` : "Cook Now"}
          </Text>
        </TouchableOpacity>
      </View>
    );
  };

  const renderListItem = ({ item: r }) => {
    const mins = (Number(r.prepTimeMins) || 0) + (Number(r.cookTimeMins) || 0);
    const ingCount = (r.ingredients || []).length;
    return (
      <ScalePress
        style={s.listCard}
        onPress={() => onSelectRecipe(r)}
        accessibilityRole="button"
        accessibilityLabel={`${r.title}, ${mins} minutes, ${r.caloriesPerServing} calories, ${ingCount} ingredients`}
      >
        <View style={{ width: 58, height: 58 }}>
          <RecipeCoverMobile recipe={r} height={58} borderRadius={12} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.listTitle} numberOfLines={1}>
            {r.title}
          </Text>
          <Text style={s.listSub}>
            {mins} mins · {r.mealType}
          </Text>
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <Text style={s.listCal}>{r.caloriesPerServing} kcal</Text>
          <Text style={s.listIng}>{ingCount} ingredients</Text>
        </View>
      </ScalePress>
    );
  };

  const renderEmpty = () => (
    <View style={s.emptyCard}>
      <Text style={s.emptyTitle}>No dishes matched</Text>
      <Text style={s.emptySub}>Try clearing a filter or switching to Explore All.</Text>
      <TouchableOpacity
        style={s.emptyResetBtn}
        accessibilityRole="button"
        onPress={() => {
          setSearch("");
          setMealFilter("All");
          setStyleFilter("all");
          setRecipeMode("all");
        }}
      >
        <Text style={s.emptyResetTxt}>Show All {totalDishCount} Dishes</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <FlatList
      key={recipeViewMode}
      data={filteredRecipes}
      keyExtractor={(r) => r.id}
      numColumns={recipeViewMode === "grid" ? 2 : 1}
      columnWrapperStyle={recipeViewMode === "grid" ? s.gridRow : undefined}
      ListHeaderComponent={renderHeader}
      ListEmptyComponent={renderEmpty}
      renderItem={recipeViewMode === "grid" ? renderGridItem : renderListItem}
      contentContainerStyle={s.listContent}
      showsVerticalScrollIndicator={false}
    />
  );
}

const s = StyleSheet.create({
  listContent: { paddingHorizontal: 18, paddingTop: 14, paddingBottom: 116 },
  pendingBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.surfaceTint,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 12,
  },
  pendingTxt: { fontSize: 12.5, color: colors.ink },
  pendingCancel: { fontSize: 12.5, fontWeight: "700", color: colors.primaryDark },
  modeRow: { flexDirection: "row", gap: 10, marginBottom: 12 },
  modePill: {
    flex: 1,
    minHeight: 42,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  modePillActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  modePillTxt: { fontSize: 13, fontWeight: "700", color: colors.inkMuted },
  modePillTxtActive: { color: colors.primaryInk },
  modeCountBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 99,
    backgroundColor: colors.primarySoft,
  },
  modeCountBadgeActive: { backgroundColor: "rgba(28,25,23,0.12)" },
  modeCountTxt: { fontSize: 11, fontWeight: "800", color: colors.primaryDark },
  modeCountTxtActive: { color: colors.primaryInk },

  searchRow: { flexDirection: "row", gap: 8, alignItems: "center", marginBottom: 10 },
  searchWrap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 46,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 13,
  },
  searchInput: { flex: 1, fontSize: 14, color: colors.ink, paddingVertical: 10 },
  viewToggleBtn: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    ...shadow.button,
  },
  chipStrip: { gap: 8, paddingVertical: 2 },
  mealChip: {
    minHeight: 38,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: "center",
  },
  mealChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  mealChipTxt: { fontSize: 12.5, fontWeight: "700", color: colors.inkMuted },
  mealChipTxtActive: { color: colors.primaryInk },
  activeStyleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 10,
  },
  activeStyleTxt: { fontSize: 12, fontWeight: "700", color: colors.primaryDark },
  clearStyleTxt: { fontSize: 12, fontWeight: "700", color: colors.inkMuted },

  gridRow: { justifyContent: "space-between", marginBottom: 12 },
  gridCard: {
    width: "48.2%",
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 8,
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
    backgroundColor: "rgba(28,25,23,0.8)",
  },
  gridTimeTxt: { fontSize: 10.5, fontWeight: "800", color: "#FFFFFF" },
  gridBookmarkBtn: {
    position: "absolute",
    top: 6,
    left: 6,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.95)",
    alignItems: "center",
    justifyContent: "center",
  },
  gridTitle: { fontSize: 13.5, fontWeight: "800", color: colors.ink },
  gridDesc: { fontSize: 11.5, color: colors.inkMuted, marginTop: 2 },
  gridMetaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 7,
    marginBottom: 8,
  },
  gridKcal: { fontSize: 11.5, fontWeight: "800", color: colors.orange },
  gridCost: { fontSize: 11.5, fontWeight: "700", color: colors.inkMuted },
  cookNowBtn: {
    minHeight: 38,
    borderRadius: 999,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  cookNowTxt: { fontSize: 12, fontWeight: "800", color: colors.primaryInk },

  listCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 11,
    marginBottom: 10,
  },
  listTitle: { fontSize: 14.5, fontWeight: "800", color: colors.ink },
  listSub: { fontSize: 12, color: colors.inkMuted, marginTop: 2 },
  listCal: { fontSize: 12.5, fontWeight: "800", color: colors.ink },
  listIng: { fontSize: 11.5, color: colors.inkMuted, marginTop: 2 },

  emptyCard: {
    marginTop: 20,
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 24,
    alignItems: "center",
  },
  emptyTitle: { fontSize: 16, fontWeight: "800", color: colors.ink },
  emptySub: { fontSize: 13, color: colors.inkMuted, textAlign: "center", marginTop: 4 },
  emptyResetBtn: {
    marginTop: 14,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 999,
    backgroundColor: colors.primary,
  },
  emptyResetTxt: { fontSize: 13, fontWeight: "800", color: colors.primaryInk },
});
