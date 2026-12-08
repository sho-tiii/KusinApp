import React, { useMemo, useState } from "react";
import { FlatList, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { colors, shadow } from "../../theme";
import { Icon, ScalePress } from "../ui";
import RecipeCoverMobile from "../RecipeCoverMobile";

/**
 * Virtualized Saved Recipes Tab with real-time Web/Mobile Collection filter pills.
 */
export default function MobileSavedTab({
  savedRecipesList,
  savedRecipesMap,
  collections = [],
  onOpenRecipeDetail,
  onToggleSave,
  onBrowseRecipes,
}) {
  const [activeCollection, setActiveCollection] = useState("all");

  const filteredSaved = useMemo(() => {
    if (activeCollection === "all") return savedRecipesList;
    return savedRecipesList.filter(
      (r) => (savedRecipesMap?.[r.id]?.collectionId || "favorites") === activeCollection
    );
  }, [savedRecipesList, savedRecipesMap, activeCollection]);

  const renderHeader = () => (
    <View style={{ marginBottom: 14 }}>
      <Text style={s.headerTitle}>Saved Recipes</Text>
      <Text style={s.subHeaderTxt}>
        Your bookmarked Filipino dishes synced across Web and Mobile.
      </Text>

      {collections.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={s.colStrip}
        >
          <TouchableOpacity
            onPress={() => setActiveCollection("all")}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeCollection === "all" }}
            style={[s.colPill, activeCollection === "all" && s.colPillActive]}
          >
            <Text style={[s.colTxt, activeCollection === "all" && s.colTxtActive]}>
              All saved ({savedRecipesList.length})
            </Text>
          </TouchableOpacity>

          {collections.map((col) => {
            const active = activeCollection === col.id;
            const count = savedRecipesList.filter(
              (r) => (savedRecipesMap?.[r.id]?.collectionId || "favorites") === col.id
            ).length;
            return (
              <TouchableOpacity
                key={col.id}
                onPress={() => setActiveCollection(col.id)}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                style={[s.colPill, active && s.colPillActive]}
              >
                <Text style={[s.colTxt, active && s.colTxtActive]}>
                  {col.name} ({count})
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      ) : null}
    </View>
  );

  const renderItem = ({ item: r }) => {
    const mins = (Number(r.prepTimeMins) || 0) + (Number(r.cookTimeMins) || 0);
    const perPax = Math.max(
      15,
      Math.round((Number(r.estimatedCostPhp) || 0) / Math.max(1, Number(r.servings) || 2))
    );
    return (
      <View style={s.card}>
        <ScalePress
          style={{ flexDirection: "row", flex: 1, gap: 12 }}
          onPress={() => onOpenRecipeDetail(r)}
          accessibilityRole="button"
          accessibilityLabel={`Open saved recipe ${r.title}`}
        >
          <View style={s.thumbWrap}>
            <RecipeCoverMobile recipe={r} height={84} borderRadius={12} />
            <View style={s.thumbTimeBadge}>
              <Text style={s.thumbTimeTxt}>{mins}m</Text>
            </View>
          </View>
          <View style={s.cardBody}>
            <View style={s.topRow}>
              <Text style={s.title} numberOfLines={1}>
                {r.title}
              </Text>
            </View>
            <Text style={s.meta}>
              {r.caloriesPerServing} kcal · ₱{perPax}/pax
            </Text>
            <View style={s.bottomRow}>
              <View style={s.mealBadge}>
                <Text style={s.mealBadgeTxt}>{r.mealType}</Text>
              </View>
              <View style={s.howToCookBtn}>
                <Text style={s.howToCookTxt}>How To Cook</Text>
              </View>
            </View>
          </View>
        </ScalePress>

        <TouchableOpacity
          onPress={() => onToggleSave(r)}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityRole="button"
          accessibilityLabel={`Remove ${r.title} from saved recipes`}
          style={s.unsaveBtn}
        >
          <Icon name="bookmark-filled" size={18} color={colors.primaryDark} />
        </TouchableOpacity>
      </View>
    );
  };

  const renderEmpty = () => (
    <View style={s.emptyCard}>
      <Text style={s.emptyTitle}>
        {savedRecipesList.length === 0 ? "No saved recipes yet" : "No recipes in this collection"}
      </Text>
      <Text style={s.emptySub}>
        Tap the bookmark icon on any Filipino dish to keep it handy here.
      </Text>
      <TouchableOpacity
        style={s.emptyBtn}
        accessibilityRole="button"
        onPress={onBrowseRecipes}
      >
        <Text style={s.emptyBtnTxt}>Browse Recipes</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <FlatList
      data={filteredSaved}
      keyExtractor={(r) => r.id}
      ListHeaderComponent={renderHeader}
      ListEmptyComponent={renderEmpty}
      renderItem={renderItem}
      contentContainerStyle={s.listContent}
      showsVerticalScrollIndicator={false}
    />
  );
}

const s = StyleSheet.create({
  listContent: { paddingHorizontal: 18, paddingTop: 14, paddingBottom: 116 },
  headerTitle: { fontSize: 22, fontWeight: "800", color: colors.ink },
  subHeaderTxt: { fontSize: 13, color: colors.inkMuted, marginTop: 4 },
  colStrip: { gap: 8, paddingTop: 12, paddingBottom: 2 },
  colPill: {
    minHeight: 38,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: "center",
  },
  colPillActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  colTxt: { fontSize: 12.5, fontWeight: "700", color: colors.inkMuted },
  colTxtActive: { color: colors.primaryInk },

  card: {
    position: "relative",
    flexDirection: "row",
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 10,
    marginBottom: 12,
    ...shadow.card,
  },
  thumbWrap: { width: 88, height: 84, position: "relative" },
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
  cardBody: { flex: 1, justifyContent: "space-between", paddingRight: 28 },
  topRow: { flexDirection: "row", alignItems: "center" },
  title: { fontSize: 14.5, fontWeight: "800", color: colors.ink },
  meta: { fontSize: 12, color: colors.inkMuted, marginTop: 2 },
  bottomRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
    marginTop: 8,
  },
  mealBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: colors.surfaceTint,
  },
  mealBadgeTxt: { fontSize: 11, fontWeight: "700", color: colors.primaryDark },
  howToCookBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.primary,
  },
  howToCookTxt: { fontSize: 11.5, fontWeight: "800", color: colors.primaryInk },
  unsaveBtn: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },

  emptyCard: {
    marginTop: 18,
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 24,
    alignItems: "center",
  },
  emptyTitle: { fontSize: 16, fontWeight: "800", color: colors.ink },
  emptySub: { fontSize: 13, color: colors.inkMuted, textAlign: "center", marginTop: 4 },
  emptyBtn: {
    marginTop: 14,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 999,
    backgroundColor: colors.primary,
  },
  emptyBtnTxt: { fontSize: 13, fontWeight: "800", color: colors.primaryInk },
});
