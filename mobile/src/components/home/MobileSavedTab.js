import React, { useMemo, useState } from "react";
import {
  FlatList,
  Modal,
  Platform,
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

/**
 * Virtualized Saved Recipes Tab with two-way Web/Mobile Collection creation & assignment.
 */
export default function MobileSavedTab({
  savedRecipesList,
  savedRecipesMap,
  collections = [],
  onOpenRecipeDetail,
  onToggleSave,
  onBrowseRecipes,
  onCreateCollection,
  onAssignCollection,
}) {
  const [activeCollection, setActiveCollection] = useState("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [newColName, setNewColName] = useState("");
  const [createErr, setCreateErr] = useState("");
  const [creating, setCreating] = useState(false);
  const [assigningRecipe, setAssigningRecipe] = useState(null);

  const filteredSaved = useMemo(() => {
    if (activeCollection === "all") return savedRecipesList;
    return savedRecipesList.filter(
      (r) => (savedRecipesMap?.[r.id]?.collectionId || "favorites") === activeCollection
    );
  }, [savedRecipesList, savedRecipesMap, activeCollection]);

  const handleCreateSubmit = async () => {
    setCreateErr("");
    if (newColName.trim().length < 2) {
      setCreateErr("Enter at least 2 characters.");
      return;
    }
    setCreating(true);
    try {
      const created = await onCreateCollection?.(newColName.trim());
      setNewColName("");
      setCreateOpen(false);
      if (created?.id) setActiveCollection(created.id);
    } catch (err) {
      setCreateErr(err?.message || "Could not create collection.");
    } finally {
      setCreating(false);
    }
  };

  const renderHeader = () => (
    <View style={{ marginBottom: 14 }}>
      <View style={s.titleRow}>
        <View style={{ flex: 1 }}>
          <Text style={s.headerTitle}>Saved Recipes</Text>
          <Text style={s.subHeaderTxt}>
            Your bookmarked Filipino dishes synced across Web and Mobile.
          </Text>
        </View>
      </View>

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

        <TouchableOpacity
          onPress={() => {
            setCreateErr("");
            setNewColName("");
            setCreateOpen(true);
          }}
          accessibilityRole="button"
          accessibilityLabel="Create new recipe collection"
          style={s.newColPill}
        >
          <Text style={s.newColTxt}>+ New</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );

  const renderItem = ({ item: r }) => {
    const mins = (Number(r.prepTimeMins) || 0) + (Number(r.cookTimeMins) || 0);
    const perPax = Math.max(
      15,
      Math.round((Number(r.estimatedCostPhp) || 0) / Math.max(1, Number(r.servings) || 2))
    );
    const assignedColId = savedRecipesMap?.[r.id]?.collectionId || "favorites";
    const assignedColName =
      collections.find((c) => c.id === assignedColId)?.name || "All saved";

    return (
      <View style={s.card}>
        <ScalePress
          style={{ flexDirection: "row", flex: 1, gap: 12 }}
          onPress={() => onOpenRecipeDetail(r)}
          accessibilityRole="button"
          accessibilityLabel={`Open saved recipe ${r.title}`}
        >
          <View style={s.thumbWrap}>
            <RecipeCoverMobile recipe={r} height={82} borderRadius={12} />
          </View>
          <View style={s.cardBody}>
            <Text style={s.title} numberOfLines={1}>
              {r.title}
            </Text>
            <Text style={s.meta}>
              {mins} mins · {r.caloriesPerServing} kcal ·{" "}
              <Text style={s.priceTxt}>₱{perPax}/pax</Text>
            </Text>

            {collections.length > 0 ? (
              <TouchableOpacity
                onPress={() => setAssigningRecipe(r)}
                accessibilityRole="button"
                accessibilityLabel={`Change collection for ${r.title}, currently ${assignedColName}`}
                style={s.colAssignChip}
              >
                <Text style={s.colAssignTxt} numberOfLines={1}>
                  {assignedColName} ▾
                </Text>
              </TouchableOpacity>
            ) : (
              <Text style={s.regionFootnote} numberOfLines={1}>
                {r.region?.split(" / ")[0] || "Filipino Classic"} · {r.mealType}
              </Text>
            )}
          </View>
        </ScalePress>

        <TouchableOpacity
          onPress={() => onToggleSave(r)}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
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
    <>
      <FlatList
        data={filteredSaved}
        keyExtractor={(r) => r.id}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={renderEmpty}
        renderItem={renderItem}
        contentContainerStyle={s.listContent}
        showsVerticalScrollIndicator={false}
      />

      {/* New Collection Modal */}
      <Modal
        visible={createOpen}
        transparent
        animationType="fade"
        onRequestClose={() => !creating && setCreateOpen(false)}
      >
        <View style={s.modalBackdrop}>
          <View style={s.modalCard} accessibilityViewIsModal>
            <View style={s.modalHeader}>
              <Text style={s.modalTitle}>New Collection</Text>
              <TouchableOpacity
                onPress={() => !creating && setCreateOpen(false)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                accessibilityRole="button"
                accessibilityLabel="Close new collection modal"
              >
                <Icon name="close" size={20} color={colors.inkMuted} />
              </TouchableOpacity>
            </View>
            <Text style={s.modalSub}>
              Group saved ulam for weekday budget meals or Sunday family gatherings.
            </Text>
            <TextInput
              style={s.modalInput}
              value={newColName}
              onChangeText={setNewColName}
              placeholder="e.g., Tipid Weekdays, Sunday Handaan"
              placeholderTextColor="#57534E"
              autoFocus
            />
            {createErr ? <Text style={s.modalErr}>{createErr}</Text> : null}
            <View style={s.modalBtnRow}>
              <TouchableOpacity
                style={s.modalCancelBtn}
                disabled={creating}
                onPress={() => setCreateOpen(false)}
              >
                <Text style={s.modalCancelTxt}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.modalSaveBtn, creating && { opacity: 0.6 }]}
                disabled={creating}
                onPress={handleCreateSubmit}
              >
                <Text style={s.modalSaveTxt}>{creating ? "Saving..." : "Create"}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Assign Recipe to Collection Sheet */}
      <Modal
        visible={Boolean(assigningRecipe)}
        transparent
        animationType="fade"
        onRequestClose={() => setAssigningRecipe(null)}
      >
        <View style={s.sheetBackdrop}>
          <View style={s.sheetCard} accessibilityViewIsModal>
            <View style={s.modalHeader}>
              <Text style={s.modalTitle}>Move to Collection</Text>
              <TouchableOpacity
                onPress={() => setAssigningRecipe(null)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                accessibilityRole="button"
                accessibilityLabel="Close collection picker"
              >
                <Icon name="close" size={20} color={colors.inkMuted} />
              </TouchableOpacity>
            </View>
            <Text style={s.modalSub} numberOfLines={1}>
              {assigningRecipe?.title}
            </Text>

            <View style={{ gap: 8 }}>
              <TouchableOpacity
                style={s.assignOption}
                accessibilityRole="button"
                onPress={async () => {
                  await onAssignCollection?.(assigningRecipe, "favorites");
                  setAssigningRecipe(null);
                }}
              >
                <Text style={s.assignOptionTxt}>All saved</Text>
                {(savedRecipesMap?.[assigningRecipe?.id]?.collectionId || "favorites") ===
                "favorites" ? (
                  <Icon name="check" size={16} color={colors.primaryDark} />
                ) : null}
              </TouchableOpacity>

              {collections.map((col) => {
                const selected =
                  (savedRecipesMap?.[assigningRecipe?.id]?.collectionId || "favorites") === col.id;
                return (
                  <TouchableOpacity
                    key={col.id}
                    style={s.assignOption}
                    accessibilityRole="button"
                    onPress={async () => {
                      await onAssignCollection?.(assigningRecipe, col.id);
                      setAssigningRecipe(null);
                    }}
                  >
                    <Text style={s.assignOptionTxt}>{col.name}</Text>
                    {selected ? <Icon name="check" size={16} color={colors.primaryDark} /> : null}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const s = StyleSheet.create({
  listContent: { paddingHorizontal: 18, paddingTop: 14, paddingBottom: 108 },
  titleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  headerTitle: { fontSize: 22, fontWeight: "800", color: colors.ink },
  subHeaderTxt: { fontSize: 13, color: colors.inkMuted, marginTop: 4 },
  colStrip: { gap: 8, paddingTop: 12, paddingBottom: 2 },
  colPill: {
    minHeight: 40,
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
  newColPill: {
    minHeight: 40,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.surfaceTint,
    borderWidth: 1,
    borderColor: colors.primaryGlow,
    justifyContent: "center",
  },
  newColTxt: { fontSize: 12.5, fontWeight: "800", color: colors.primaryDark },

  card: {
    position: "relative",
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 10,
    marginBottom: 12,
    ...shadow.card,
  },
  thumbWrap: { width: 82, height: 82 },
  cardBody: { flex: 1, justifyContent: "center", gap: 5, paddingRight: 36 },
  title: { fontSize: 15, fontWeight: "800", color: colors.ink },
  meta: { fontSize: 12.5, color: colors.inkMuted },
  priceTxt: { fontWeight: "800", color: colors.primaryDark },
  regionFootnote: { fontSize: 12, color: colors.inkMuted },
  colAssignChip: {
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.border,
  },
  colAssignTxt: { fontSize: 12, fontWeight: "700", color: colors.ink },
  unsaveBtn: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 40,
    height: 40,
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

  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(28,25,23,0.48)",
    justifyContent: "center",
    padding: 20,
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: colors.border,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  modalTitle: { fontSize: 18, fontWeight: "800", color: colors.ink },
  modalSub: { fontSize: 13, color: colors.inkMuted, marginBottom: 14 },
  modalInput: {
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    paddingHorizontal: 14,
    fontSize: 14,
    color: colors.ink,
  },
  modalErr: { fontSize: 12, fontWeight: "700", color: colors.red, marginTop: 8 },
  modalBtnRow: { flexDirection: "row", gap: 10, marginTop: 18 },
  modalCancelBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  modalCancelTxt: { fontSize: 13.5, fontWeight: "700", color: colors.ink },
  modalSaveBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 999,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  modalSaveTxt: { fontSize: 13.5, fontWeight: "800", color: colors.primaryInk },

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
  assignOption: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.border,
  },
  assignOptionTxt: { fontSize: 14.5, fontWeight: "700", color: colors.ink },
});
