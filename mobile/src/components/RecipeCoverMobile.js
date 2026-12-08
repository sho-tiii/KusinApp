import React, { useEffect, useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";

const LOCAL_RECIPE_IMAGES = {
  "starter-chicken-tinola": require("../../assets/recipes/starter-chicken-tinola.jpg"),
  "starter-ginisang-monggo": require("../../assets/recipes/starter-ginisang-monggo.jpg"),
  "starter-sinigang-na-bangus": require("../../assets/recipes/starter-sinigang-na-bangus.jpg"),
  "starter-pinakbet-ilocano": require("../../assets/recipes/starter-pinakbet-ilocano.jpg"),
  "starter-tortang-talong": require("../../assets/recipes/starter-tortang-talong.jpg"),
  "starter-chicken-adobo-gata": require("../../assets/recipes/starter-chicken-adobo-gata.jpg"),
  "starter-arroz-caldo": require("../../assets/recipes/starter-arroz-caldo.jpg"),
  "starter-inihaw-na-tilapia": require("../../assets/recipes/starter-inihaw-na-tilapia.jpg"),
  "starter-lumpiang-sariwa": require("../../assets/recipes/starter-lumpiang-sariwa.jpg"),
  "starter-ginisang-sayote-tofu": require("../../assets/recipes/starter-ginisang-sayote-tofu.jpg"),
  "starter-beef-nilaga": require("../../assets/recipes/starter-beef-nilaga.jpg"),
  "starter-bicol-express-light": require("../../assets/recipes/starter-bicol-express-light.jpg"),
  "starter-daing-na-bangus": require("../../assets/recipes/starter-daing-na-bangus.jpg"),
  "starter-laing-sa-gata": require("../../assets/recipes/starter-laing-sa-gata.jpg"),
  "starter-ensaladang-talong": require("../../assets/recipes/starter-ensaladang-talong.jpg"),
  "starter-oatmeal-champorado": require("../../assets/recipes/starter-oatmeal-champorado.jpg"),
  "starter-kinilaw-mindanao": require("../../assets/recipes/starter-kinilaw-mindanao.jpg"),
  "starter-chicken-pastil": require("../../assets/recipes/starter-chicken-pastil.jpg"),
};

const METHOD_BG = {
  "Sabaw / Soup": "#B45309",
  "Gisa / Sauté": "#047857",
  "Stew / Braise": "#9A3412",
  "Inihaw / Grilled": "#44403C",
  "Steam / Boiled": "#0F766E",
  "Prito / Pan-Fry": "#C2410C",
  "Kinilaw / Fresh": "#0E7490",
};

function isRemoteHttpUrl(url) {
  return /^https?:\/\//i.test(String(url || "").trim());
}

export default function RecipeCoverMobile({
  recipe,
  height = 152,
  borderRadius = 16,
  showBadges = false,
  children,
}) {
  const localAsset = recipe?.id ? LOCAL_RECIPE_IMAGES[recipe.id] : null;
  const rawPrimary = String(recipe?.imageUrl || "").trim();
  const isCustomRemote =
    isRemoteHttpUrl(rawPrimary) && !rawPrimary.includes("upload.wikimedia.org");
  const primaryRemote = isRemoteHttpUrl(rawPrimary) ? rawPrimary : "";
  const fallbackRemote = isRemoteHttpUrl(recipe?.imageFallbackUrl)
    ? String(recipe.imageFallbackUrl).trim()
    : "";

  const [uri, setUri] = useState(
    isCustomRemote ? rawPrimary : localAsset ? "" : primaryRemote || fallbackRemote
  );
  const [useLocal, setUseLocal] = useState(!isCustomRemote && Boolean(localAsset));
  const [failed, setFailed] = useState(!localAsset && !primaryRemote && !fallbackRemote);

  useEffect(() => {
    if (isCustomRemote) {
      setUri(rawPrimary);
      setUseLocal(false);
      setFailed(false);
      return;
    }
    if (localAsset) {
      setUri("");
      setUseLocal(true);
      setFailed(false);
      return;
    }
    const next = primaryRemote || fallbackRemote;
    setUri(next);
    setUseLocal(false);
    setFailed(!next);
  }, [isCustomRemote, rawPrimary, localAsset, primaryRemote, fallbackRemote]);

  const handleError = () => {
    if (localAsset && !useLocal) {
      setUseLocal(true);
      setFailed(false);
      return;
    }
    if (fallbackRemote && uri !== fallbackRemote) {
      setUri(fallbackRemote);
      return;
    }
    setFailed(true);
  };

  const bg = METHOD_BG[recipe?.cookingMethod] || "#B45309";
  const imageSource = useLocal && localAsset ? localAsset : !failed && uri ? { uri } : null;

  return (
    <View style={[styles.wrap, { height, borderRadius, backgroundColor: bg }]}>
      {imageSource ? (
        <Image
          source={imageSource}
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

      {showBadges ? <View style={styles.scrim} /> : null}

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
