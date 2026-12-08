import { useEffect, useState } from "react";

const METHOD_PALETTES = {
  "Sabaw / Soup": "from-amber-800 via-orange-700 to-amber-600",
  "Gisa / Sauté": "from-emerald-800 via-teal-700 to-amber-700",
  "Stew / Braise": "from-amber-900 via-orange-800 to-amber-700",
  "Inihaw / Grilled": "from-stone-800 via-amber-800 to-orange-700",
  "Steam / Boiled": "from-teal-800 via-emerald-700 to-amber-600",
  "Prito / Pan-Fry": "from-orange-800 via-amber-700 to-yellow-600",
  "Kinilaw / Fresh": "from-teal-800 via-cyan-700 to-amber-600",
};

/**
 * Progressive Filipino Recipe Cover component.
 * Loads verified free Wikimedia Commons / admin-supplied imageUrl, gracefully retries
 * imageFallbackUrl on load error, and renders a warm culinary cover if offline or blank.
 */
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

  const [activeSrc, setActiveSrc] = useState(primarySrc || fallbackSrc || "");
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(!primarySrc && !fallbackSrc);

  const handleImageError = () => {
    if (fallbackSrc && activeSrc !== fallbackSrc) {
      setActiveSrc(fallbackSrc);
      setLoaded(false);
      return;
    }
    setFailed(true);
  };

  // Fallback gracefully if a remote image stalls past 4s after mounting
  useEffect(() => {
    if (loaded || failed || !activeSrc) return undefined;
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
      className={`relative overflow-hidden bg-gradient-to-br ${gradient} ${roundedClass} ${className} select-none`}
    >
      {!loaded && (
        <div
          aria-hidden={!failed}
          className="absolute inset-0 bg-[#1C1917]/55 flex flex-col items-center justify-center p-4 text-center text-white pointer-events-none"
        >
          <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/25 grid place-items-center mb-2">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M3 11h18" />
              <path d="M5 11v2a7 7 0 0 0 14 0v-2" />
              <path d="M8 7c0-1.5 1-2.5 1-4" />
              <path d="M12 7c0-1.5 1-2.5 1-4" />
              <path d="M16 7c0-1.5 1-2.5 1-4" />
              <path d="M9 21h6" />
            </svg>
          </div>
          <span className="text-xs font-semibold text-white">
            {recipe?.region?.split(" / ")[0] || "Filipino Kitchen"}
          </span>
        </div>
      )}

      {!failed && activeSrc && (
        <img
          src={activeSrc}
          alt={recipe?.title || "Filipino recipe"}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : "auto"}
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={() => setLoaded(true)}
          onError={handleImageError}
          className={`relative w-full h-full object-cover transition-[opacity,transform] duration-300 ease-out ${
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
