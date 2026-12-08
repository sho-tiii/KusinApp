import { useState } from "react";

const METHOD_PALETTES = {
  "Sabaw / Soup": "from-amber-700 via-orange-600 to-amber-500",
  "Gisa / Sauté": "from-emerald-700 via-teal-600 to-amber-600",
  "Stew / Braise": "from-amber-900 via-orange-800 to-amber-600",
  "Inihaw / Grilled": "from-stone-800 via-amber-800 to-orange-600",
  "Steam / Boiled": "from-teal-800 via-emerald-700 to-amber-500",
  "Prito / Pan-Fry": "from-orange-700 via-amber-600 to-yellow-500",
};

/**
 * Progressive Filipino Recipe Cover component.
 * Loads primary free Wikimedia Commons / admin-supplied imageUrl, gracefully retries
 * imageFallbackUrl on load error, and renders a warm culinary cover if offline or blank.
 */
export default function RecipeCover(props) {
  const srcKey = `${props.recipe?.imageUrl || ""}|${props.recipe?.imageFallbackUrl || ""}`;
  return <RecipeCoverInner key={srcKey} {...props} />;
}

function RecipeCoverInner({
  recipe,
  className = "h-44",
  roundedClass = "rounded-2xl",
  showBadges = true,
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

  const gradient =
    METHOD_PALETTES[recipe?.cookingMethod] || "from-amber-800 via-orange-700 to-amber-500";

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br ${gradient} ${roundedClass} ${className} select-none`}
    >
      {/* Subtle warm editorial pattern behind image/fallback */}
      <div
        className="absolute inset-0 opacity-20 pointer-events-none"
        style={{
          backgroundImage:
            "radial-gradient(circle at 20% 25%, rgba(255,255,255,0.45) 0%, transparent 55%), radial-gradient(circle at 85% 80%, rgba(16,24,40,0.4) 0%, transparent 60%)",
        }}
      />

      {!failed && activeSrc ? (
        <img
          src={activeSrc}
          alt={recipe?.title || "Filipino recipe"}
          loading="lazy"
          referrerPolicy="no-referrer"
          onLoad={() => setLoaded(true)}
          onError={handleImageError}
          className={`w-full h-full object-cover transition-all duration-500 ${
            loaded ? "opacity-100 scale-100" : "opacity-0 scale-[1.03]"
          }`}
        />
      ) : (
        <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center text-white/95">
          <div className="w-12 h-12 rounded-2xl bg-white/15 backdrop-blur-sm border border-white/25 grid place-items-center mb-2">
            <svg
              width="24"
              height="24"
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
          <span className="text-[11px] font-extrabold uppercase tracking-widest text-amber-100">
            {recipe?.region || "Filipino Kitchen"}
          </span>
        </div>
      )}

      {/* Subtle readability gradient scrim at top & bottom */}
      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/65 via-slate-950/10 to-slate-950/25 pointer-events-none" />

      {showBadges && (
        <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5 pointer-events-none">
          {recipe?.mealType && (
            <span className="px-2.5 py-1 rounded-full bg-white/95 backdrop-blur-sm text-[11px] font-extrabold text-amber-900 shadow-sm">
              {recipe.mealType}
            </span>
          )}
          {recipe?.region && (
            <span className="px-2.5 py-1 rounded-full bg-slate-900/75 backdrop-blur-sm text-[10.5px] font-bold text-white shadow-sm">
              {recipe.region.split(" / ")[0]}
            </span>
          )}
        </div>
      )}

      {children}
    </div>
  );
}
