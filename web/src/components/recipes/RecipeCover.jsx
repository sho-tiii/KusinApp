import { useEffect, useRef, useState } from "react";

const METHOD_PALETTES = {
  "Sabaw / Soup": "from-amber-800 via-orange-700 to-amber-600",
  "Gisa / Sauté": "from-emerald-800 via-teal-700 to-amber-700",
  "Stew / Braise": "from-amber-900 via-orange-800 to-amber-700",
  "Inihaw / Grilled": "from-stone-800 via-amber-800 to-orange-700",
  "Steam / Boiled": "from-teal-800 via-emerald-700 to-amber-600",
  "Prito / Pan-Fry": "from-orange-800 via-amber-700 to-yellow-600",
  "Kinilaw / Fresh": "from-teal-800 via-cyan-700 to-amber-600",
};

export default function RecipeCover(props) {
  const srcKey = `${props.recipe?.imageUrl || ""}|${props.recipe?.imageFallbackUrl || ""}`;
  return <RecipeCoverInner key={srcKey} {...props} />;
}

function RecipeCoverInner({
  recipe,
  className = "h-44",
  roundedClass = "rounded-xl",
  showBadges = false,
  scrim = "subtle",
  imgClassName = "",
  priority = false,
  children,
}) {
  const primarySrc = recipe?.imageUrl || "";
  const fallbackSrc = recipe?.imageFallbackUrl || "";
  const initialSrc = primarySrc || fallbackSrc || "";
  const isLocalAsset = initialSrc.startsWith("/");

  const imgRef = useRef(null);
  const [activeSrc, setActiveSrc] = useState(initialSrc);
  const [loaded, setLoaded] = useState(isLocalAsset);
  const [failed, setFailed] = useState(!initialSrc);

  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setLoaded(true);
    }
  }, [activeSrc]);

  const handleImageError = () => {
    if (fallbackSrc && activeSrc !== fallbackSrc) {
      setActiveSrc(fallbackSrc);
      setLoaded(false);
      return;
    }
    setFailed(true);
  };

  useEffect(() => {
    if (loaded || failed || !activeSrc || activeSrc.startsWith("/")) return undefined;
    const timer = window.setTimeout(() => {
      if (fallbackSrc && activeSrc !== fallbackSrc) {
        setActiveSrc(fallbackSrc);
      }
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [loaded, failed, activeSrc, fallbackSrc]);

  const gradient =
    METHOD_PALETTES[recipe?.cookingMethod] || "from-amber-800 via-orange-700 to-amber-600";

  return (
    <div
      className={`relative overflow-hidden ${
        failed ? `bg-gradient-to-br ${gradient}` : "bg-[#F5EFE3]"
      } ${roundedClass} ${className} select-none`}
    >
      {failed && (
        <div className="absolute inset-0 bg-[#1C1917]/45 flex flex-col items-center justify-center p-4 text-center text-white pointer-events-none">
          <span className="text-xs font-semibold text-white">
            {recipe?.title || "Filipino Dish"}
          </span>
        </div>
      )}

      {!failed && activeSrc && (
        <img
          ref={imgRef}
          src={activeSrc}
          alt={recipe?.title || "Filipino recipe"}
          loading={priority || activeSrc.startsWith("/") ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : "auto"}
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={() => setLoaded(true)}
          onError={handleImageError}
          className={`relative w-full h-full object-cover transition-[opacity,transform] duration-200 ease-out ${
            loaded ? "opacity-100 scale-100" : "opacity-0 scale-[1.01]"
          } ${imgClassName}`}
        />
      )}

      {scrim === "subtle" && (
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-black/10 pointer-events-none" />
      )}
      {scrim === "strong" && (
        <div className="absolute inset-0 bg-gradient-to-t from-[#1C1917]/90 via-[#1C1917]/40 to-black/20 pointer-events-none" />
      )}
      {scrim === "mood" && (
        <div className="absolute inset-0 bg-gradient-to-t from-[#1C1917]/85 via-[#1C1917]/25 to-transparent pointer-events-none" />
      )}

      {showBadges && (
        <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5 pointer-events-none">
          {recipe?.region && (
            <span className="px-2.5 py-0.5 rounded-full bg-white/95 text-xs font-semibold text-[#1C1917] shadow-sm">
              {recipe.region.split(" / ")[0]} Heritage
            </span>
          )}
        </div>
      )}

      {children}
    </div>
  );
}
