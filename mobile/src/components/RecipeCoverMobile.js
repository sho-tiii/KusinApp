import React, { useEffect, useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";

const METHOD_BG = {
  "Sabaw / Soup": "#B45309",
  "Gisa / Sauté": "#047857",
  "Stew / Braise": "#9A3412",
  "Inihaw / Grilled": "#44403C",
  "Steam / Boiled": "#0F766E",
  "Prito / Pan-Fry": "#C2410C",
  "Kinilaw / Fresh": "#0E7490",
};

/**
 * Progressive mobile recipe cover image with automatic fallback to original URL
 * and warm regional cover when offline or missing an image URL.
 */
export default function RecipeCoverMobile({
  recipe,
  height = 152,
  borderRadius = 16,
  showBadges = false,
  children,
}) {
  const primary = recipe?.imageUrl || "";
  const fallback = recipe?.imageFallbackUrl || "";

  const [uri, setUri] = useState(primary || fallback || "");
  const [failed, setFailed] = useState(!primary && !fallback);

  useEffect(() => {
    const next = primary || fallback || "";
    setUri(next);
    setFailed(!next);
  }, [primary, fallback]);

  const handleError = () => {
    if (fallback && uri !== fallback) {
      setUri(fallback);
      return;
    }
    setFailed(true);
  };

  const bg = METHOD_BG[recipe?.cookingMethod] || "#B45309";

  return (
    <View style={[styles.wrap, { height, borderRadius, backgroundColor: bg }]}>
      {!failed && uri ? (
        <Image
          source={{ uri }}
          style={StyleSheet.absoluteFillObject}
          resizeMode="cover"
          onError={handleError}
        />
      ) : (
        <View style={styles.fallbackCenter}>
          <Text style={styles.fallbackEyebrow}>
            {(recipe?.region || "FILIPINO KITCHEN").toUpperCase()}
          </Text>
          <Text style={styles.fallbackMethod}>{recipe?.cookingMethod || "Homestyle"}</Text>
        </View>
      )}

      <View style={styles.scrim} />

      {showBadges && (
        <View style={styles.badgeRow}>
          {recipe?.mealType ? (
            <View style={styles.mealPill}>
              <Text style={styles.mealPillText}>{recipe.mealType}</Text>
            </View>
          ) : null}
          {recipe?.region ? (
            <View style={styles.regionPill}>
              <Text style={styles.regionPillText}>{recipe.region.split(" / ")[0]}</Text>
            </View>
          ) : null}
        </View>
      )}

      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: "100%",
    overflow: "hidden",
    position: "relative",
    justifyContent: "center",
    alignItems: "center",
  },
  scrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(16, 24, 40, 0.22)",
  },
  fallbackCenter: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  fallbackEyebrow: {
    color: "#FEF3C7",
    fontSize: 10.5,
    fontWeight: "800",
    letterSpacing: 1.2,
  },
  fallbackMethod: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
    marginTop: 4,
  },
  badgeRow: {
    position: "absolute",
    top: 10,
    left: 10,
    flexDirection: "row",
    gap: 6,
  },
  mealPill: {
    backgroundColor: "rgba(255, 255, 255, 0.94)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  mealPillText: {
    fontSize: 10.5,
    fontWeight: "800",
    color: "#92400E",
  },
  regionPill: {
    backgroundColor: "rgba(16, 24, 40, 0.68)",
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  regionPillText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#FFFFFF",
  },
});
