import { lazy, Suspense, useState, useEffect, useCallback, useRef } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "./config/firebase";
import {
  getUserProfile,
  logoutUser,
  skipUserOnboarding,
} from "./services/authService";
import {
  assignRecipeToCollection,
  createUserCollection,
  deleteUserCollection,
  subscribeRecipes,
  subscribeSavedRecipes,
  subscribeUserCollections,
  toggleSavedRecipe,
} from "./services/recipeService";
import { STARTER_RECIPES } from "./data/starterRecipes";
import AuthModal from "./components/auth/AuthModal";
import ConfirmationModal from "./components/common/ConfirmationModal";
import WebHome from "./components/home/WebHome";
import RecipeCatalog from "./components/recipes/RecipeCatalog";
import RecipeCover from "./components/recipes/RecipeCover";

// Route-level code splitting for secondary and admin bundles
const Onboarding = lazy(() => import("./components/onboarding/Onboarding"));
const AdminLogin = lazy(() => import("./components/admin/AdminLogin"));
const AdminPortal = lazy(() => import("./components/admin/AdminPortal"));
const RecipeDetailPage = lazy(() => import("./components/recipes/RecipeDetailPage"));
const SavedRecipes = lazy(() => import("./components/recipes/SavedRecipes"));

const PERSONA_LABELS = {
  solo_eater: "The Solo Eater",
  household_provider: "The Household Provider",
  health_targeted_eater: "The Health-Targeted Eater",
};

const GOAL_LABELS = {
  maintain: "Maintain Weight",
  lose: "Lose Weight",
  gain: "Gain Weight / Muscle",
};

const SKILL_LABELS = {
  beginner: "Beginner",
  intermediate: "Home Cook",
  advanced: "Confident",
};

const CONDITION_LABELS = {
  none: "None",
  hypertension: "Hypertension",
  diabetes: "Diabetes",
  high_cholesterol: "High Cholesterol",
  hyperuricemia_gout: "Gout",
  gerd_acid_reflux: "Acid Reflux / GERD",
};

const SETUP_ITEMS = [
  ["Your table", "Who you're cooking for and portion sizing"],
  ["Diet & health", "Allergies, dietary needs, and health conditions"],
  ["Cooking style", "Skill level, vegetable texture, spice, and methods"],
  ["Daily targets", "Baseline BMI and calorie estimate for your goals"],
];

const capitalize = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : "—");

function parseHashRoute(hashStr = "") {
  const clean = hashStr.replace(/^#\/?/, "").trim();
  if (!clean || clean === "home") return { section: "home", recipeId: null };
  if (clean.startsWith("recipe/")) {
    return { section: "detail", recipeId: decodeURIComponent(clean.slice(7)) };
  }
  if (["catalog", "saved", "about", "profile"].includes(clean)) {
    return { section: clean, recipeId: null };
  }
  return { section: "home", recipeId: null };
}

function LazyFallback() {
  return (
    <div className="flex-1 flex items-center justify-center py-20 px-4">
      <div className="flex items-center gap-3 text-sm font-medium text-[#57534E]">
        <span
          className="w-5 h-5 rounded-full border-2 border-[#EAE4D8] border-t-[#B45309] animate-spin"
          aria-hidden="true"
        />
        <span>Loading KusinApp…</span>
      </div>
    </div>
  );
}

export default function App() {
  const [portal, setPortal] = useState(() => {
    if (typeof window === "undefined") return "user";
    const params = new URLSearchParams(window.location.search);
    return params.get("portal") === "admin" ? "admin" : "user";
  });

  const initialRoute =
    typeof window !== "undefined" ? parseHashRoute(window.location.hash) : { section: "home", recipeId: null };

  const [navSection, setNavSection] = useState(initialRoute.section);
  const [previousSection, setPreviousSection] = useState("catalog");
  const [selectedRecipeId, setSelectedRecipeId] = useState(initialRoute.recipeId);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [avatarMenuOpen, setAvatarMenuOpen] = useState(false);

  const [currentUser, setCurrentUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [isLoadingProfile, setIsLoadingProfile] = useState(() => Boolean(auth));

  // Onboarding flow states: 'setupIntro' -> 'onboarding' -> 'allSet' -> 'home'
  const [flowStep, setFlowStep] = useState(null);
  const [showPersonalizeBanner, setShowPersonalizeBanner] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [mobileAppModalOpen, setMobileAppModalOpen] = useState(false);
  const [legalModalTab, setLegalModalTab] = useState(null); // null | 'privacy' | 'terms'

  // Auth Modal state
  const [authModal, setAuthModal] = useState({
    isOpen: false,
    initialTab: "login",
    contextMessage: "",
  });
  const pendingSaveRecipeRef = useRef(null);
  const preserveRecipeOnSignupRef = useRef(false);

  // Shared live recipe catalog, saved bookmarks & custom collections
  const [dbRecipes, setDbRecipes] = useState([]);
  const [loadingRecipes, setLoadingRecipes] = useState(true);
  const [recipesDbError, setRecipesDbError] = useState("");
  const [catalogPreset, setCatalogPreset] = useState(null);
  const [savedRecipesMap, setSavedRecipesMap] = useState({});
  const [collections, setCollections] = useState([]);

  // Floating toast feedback
  const [toastMessage, setToastMessage] = useState("");

  const showToast = useCallback((msg) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return undefined;
    const t = setTimeout(() => setToastMessage(""), 3200);
    return () => clearTimeout(t);
  }, [toastMessage]);

  // Close avatar menu on Escape
  useEffect(() => {
    if (!avatarMenuOpen) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") setAvatarMenuOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [avatarMenuOpen]);

  // Subscribe to published recipes once for Home, Catalog, Detail, and Saved
  useEffect(() => {
    const unsub = subscribeRecipes(
      (list) => {
        setDbRecipes(list);
        setLoadingRecipes(false);
        setRecipesDbError("");
      },
      {
        includeDrafts: false,
        onError: (err) => {
          setRecipesDbError(err?.message || "Showing offline starter catalog.");
          setLoadingRecipes(false);
        },
      }
    );
    return () => unsub();
  }, []);

  const usingStarterFallback = !loadingRecipes && dbRecipes.length === 0;
  const activeRecipes = usingStarterFallback ? STARTER_RECIPES : dbRecipes;

  const selectedRecipe = selectedRecipeId
    ? activeRecipes.find((r) => r.id === selectedRecipeId) ||
      STARTER_RECIPES.find((r) => r.id === selectedRecipeId) ||
      null
    : null;

  // Subscribe to signed-in user's saved recipes & collections
  useEffect(() => {
    if (!currentUser?.uid) return undefined;
    const unsubSaved = subscribeSavedRecipes(currentUser.uid, setSavedRecipesMap);
    const unsubCols = subscribeUserCollections(currentUser.uid, setCollections);
    return () => {
      unsubSaved?.();
      unsubCols?.();
    };
  }, [currentUser?.uid]);

  // Sync portal (?portal=admin) and hash routes (#catalog, #recipe/:id, #about, etc.)
  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const syncFromUrl = () => {
      const params = new URLSearchParams(window.location.search);
      setPortal(params.get("portal") === "admin" ? "admin" : "user");
      const parsed = parseHashRoute(window.location.hash);
      setNavSection(parsed.section);
      setSelectedRecipeId(parsed.recipeId);
    };
    window.addEventListener("popstate", syncFromUrl);
    window.addEventListener("hashchange", syncFromUrl);
    return () => {
      window.removeEventListener("popstate", syncFromUrl);
      window.removeEventListener("hashchange", syncFromUrl);
    };
  }, []);

  const pushHash = useCallback((hashValue) => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    url.hash = hashValue;
    window.history.pushState({}, "", url.toString());
  }, []);

  const switchPortal = (targetPortal) => {
    setPortal(targetPortal);
    setMobileMenuOpen(false);
    setAvatarMenuOpen(false);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (targetPortal === "admin") {
        url.searchParams.set("portal", "admin");
        url.hash = "";
      } else {
        url.searchParams.delete("portal");
        url.hash = "#home";
      }
      window.history.pushState({}, "", url.toString());
    }
  };

  const [modalConfig, setModalConfig] = useState({
    isOpen: false,
    title: "",
    message: "",
    confirmText: "Confirm",
    cancelText: "Cancel",
    variant: "danger",
    onConfirm: () => {},
  });

  useEffect(() => {
    if (!auth) return undefined;
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user || null);
      if (user) {
        const hadPendingSave = Boolean(pendingSaveRecipeRef.current);
        if (pendingSaveRecipeRef.current) {
          const recipeToSave = pendingSaveRecipeRef.current;
          pendingSaveRecipeRef.current = null;
          preserveRecipeOnSignupRef.current = true;
          toggleSavedRecipe(user.uid, recipeToSave, false)
            .then(() => showToast(`Saved "${recipeToSave.title}" to your recipes!`))
            .catch(() => {});
        }
        setIsLoadingProfile(true);
        try {
          const p = await getUserProfile(user.uid);
          setUserProfile(p);
          const isAdminRole = p?.role === "admin" || p?.role === "super_admin";
          const needsOnboarding = !isAdminRole && !p?.onboardingCompleted && !p?.onboardingSkipped;

          if (hadPendingSave || preserveRecipeOnSignupRef.current) {
            preserveRecipeOnSignupRef.current = false;
            setFlowStep("home");
            if (needsOnboarding) {
              setShowPersonalizeBanner(true);
            }
          } else {
            setFlowStep((prev) => {
              if (prev === "onboarding" || prev === "allSet") return prev;
              if (isAdminRole) return "home";
              if (needsOnboarding) return "setupIntro";
              return "home";
            });
          }
        } catch (err) {
          console.error("Error fetching user profile:", err);
        }
      } else {
        setUserProfile(null);
        setFlowStep(null);
        setShowPersonalizeBanner(false);
        setSavedRecipesMap({});
        setCollections([]);
      }
      setIsLoadingProfile(false);
    });
    return () => unsubscribe();
  }, [showToast]);

  const refreshProfile = async () => {
    if (currentUser) {
      setUserProfile(await getUserProfile(currentUser.uid));
    }
  };

  const openAuthModal = (initialTab = "login", contextMessage = "") => {
    setMobileMenuOpen(false);
    setAvatarMenuOpen(false);
    setAuthModal({ isOpen: true, initialTab, contextMessage });
  };

  const navigateSection = useCallback(
    (section, options = {}) => {
      if (flowStep === "setupIntro" || flowStep === "onboarding" || flowStep === "allSet") {
        setFlowStep("home");
      }
      setNavSection(section);
      if (section !== "detail") {
        setSelectedRecipeId(null);
        pushHash(`#${section}`);
      }
      setMobileMenuOpen(false);
      setAvatarMenuOpen(false);
      if (typeof window !== "undefined") {
        if (options.scrollToId) {
          window.setTimeout(() => {
            const el = document.getElementById(options.scrollToId);
            if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
          }, 90);
        } else {
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
      }
    },
    [flowStep, pushHash]
  );

  const handleExploreCatalog = (preset = null) => {
    setCatalogPreset((prev) => ({ ...(preset || {}), _ts: (prev?._ts || 0) + 1 }));
    navigateSection("catalog");
  };

  const handleOpenRecipe = (recipe) => {
    if (!recipe?.id) return;
    if (navSection !== "detail") setPreviousSection(navSection);
    if (flowStep === "setupIntro" || flowStep === "onboarding" || flowStep === "allSet") {
      setFlowStep("home");
    }
    setSelectedRecipeId(recipe.id);
    setNavSection("detail");
    setMobileMenuOpen(false);
    setAvatarMenuOpen(false);
    pushHash(`#recipe/${encodeURIComponent(recipe.id)}`);
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleToggleSave = async (recipe) => {
    if (!recipe?.id) return;
    if (!currentUser?.uid) {
      pendingSaveRecipeRef.current = recipe;
      preserveRecipeOnSignupRef.current = true;
      openAuthModal(
        "login",
        `Sign in or create a free account to save "${recipe.title}" — you'll stay right here on this recipe.`
      );
      return;
    }
    const currentlySaved = Boolean(savedRecipesMap[recipe.id]);
    try {
      const nowSaved = await toggleSavedRecipe(currentUser.uid, recipe, currentlySaved);
      showToast(
        nowSaved
          ? `Saved "${recipe.title}" to your recipes!`
          : `Removed "${recipe.title}" from Saved Recipes.`
      );
    } catch (err) {
      showToast(err.message || "Could not update saved recipe.");
    }
  };

  const handleAssignCollection = async (recipe, collectionId) => {
    if (!currentUser?.uid || !recipe?.id) return;
    try {
      await assignRecipeToCollection(currentUser.uid, recipe, collectionId);
      const colName =
        collectionId === "favorites"
          ? "All saved"
          : collections.find((c) => c.id === collectionId)?.name || "Collection";
      showToast(`Moved "${recipe.title}" to ${colName}.`);
    } catch (err) {
      showToast(err.message || "Could not update collection.");
    }
  };

  const handleCreateCollection = async (name, desc) => {
    if (!currentUser?.uid) return null;
    const created = await createUserCollection(currentUser.uid, name, desc);
    showToast(`Created collection "${created.name}".`);
    return created;
  };

  const handleDeleteCollection = async (collectionId) => {
    if (!currentUser?.uid) return;
    await deleteUserCollection(currentUser.uid, collectionId, savedRecipesMap);
    showToast("Collection deleted. Saved recipes moved to All saved.");
  };

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logoutUser();
      setCurrentUser(null);
      setUserProfile(null);
      setFlowStep(null);
      setShowPersonalizeBanner(false);
      navigateSection("home");
    } catch (err) {
      console.error("Error logging out:", err);
    } finally {
      setIsLoggingOut(false);
      setModalConfig((prev) => ({ ...prev, isOpen: false }));
    }
  };

  const confirmLogout = () => {
    setAvatarMenuOpen(false);
    setModalConfig({
      isOpen: true,
      title: "Sign out of KusinApp",
      message: "Are you sure you want to log out? Your active session will be ended securely.",
      confirmText: "Log Out",
      cancelText: "Cancel",
      variant: "danger",
      onConfirm: handleLogout,
    });
  };

  const confirmRetakeOnboarding = () => {
    setAvatarMenuOpen(false);
    setModalConfig({
      isOpen: true,
      title: "Update Kusina preferences",
      message:
        "You can adjust your household size, dietary restrictions, cooking style, health conditions, and daily targets.",
      confirmText: "Update Setup",
      cancelText: "Cancel",
      variant: "primary",
      onConfirm: () => {
        setNavSection("home");
        setFlowStep("onboarding");
        setShowPersonalizeBanner(false);
        setModalConfig((prev) => ({ ...prev, isOpen: false }));
      },
    });
  };

  const handleSkipSetupLater = async () => {
    try {
      await skipUserOnboarding(currentUser?.uid);
    } catch {
      // non-blocking
    }
    await refreshProfile();
    setFlowStep("home");
    setShowPersonalizeBanner(false);
  };

  const displayName =
    currentUser?.displayName || userProfile?.displayName || currentUser?.email || "";
  const first = (displayName || "Chef").split(" ")[0];
  const initials = displayName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");

  const isAdminOrSuper =
    userProfile?.role === "admin" || userProfile?.role === "super_admin";
  const ob = userProfile?.onboarding;
  const savedCount = Object.keys(savedRecipesMap || {}).length;
  const inOnboardingFlow =
    Boolean(currentUser) &&
    !isLoadingProfile &&
    (flowStep === "setupIntro" || flowStep === "onboarding" || flowStep === "allSet");

  // =========================================================================
  // VIEW 1: ADMIN & SUPER ADMIN PORTAL
  // =========================================================================
  if (portal === "admin") {
    return (
      <Suspense fallback={<LazyFallback />}>
        {!currentUser || !isAdminOrSuper ? (
          <AdminLogin
            onLoginSuccess={(user, profile) => {
              setCurrentUser(user);
              setUserProfile(profile);
            }}
            onSwitchToUserPortal={() => switchPortal("user")}
          />
        ) : (
          <AdminPortal
            user={currentUser}
            profile={userProfile}
            onProfileUpdated={refreshProfile}
            onLogout={handleLogout}
            onSwitchToUserPortal={() => switchPortal("user")}
          />
        )}
      </Suspense>
    );
  }

  // Primary nav links (Saved Recipes surfaces directly in desktop nav when signed in)
  const navLinks = currentUser
    ? [
        ["home", "Home"],
        ["catalog", "Recipe Catalog"],
        ["saved", "Saved Recipes"],
        ["about", "About Us"],
      ]
    : [
        ["home", "Home"],
        ["catalog", "Recipe Catalog"],
        ["about", "About Us"],
      ];

  const aboutPhotos = [
    activeRecipes[0],
    activeRecipes[3] || activeRecipes[1],
    activeRecipes[2] || activeRecipes[1],
  ].filter(Boolean);

  // =========================================================================
  // VIEW 2: UNIFIED KUSINAPP WEB
  // =========================================================================
  return (
    <div className="flex-1 flex flex-col min-h-screen bg-[#FAF7F2] text-[#1C1917]">
      {/* Skip Link for Keyboard Users */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[10050] focus:px-4 focus:py-2 focus:rounded-full focus:bg-[#1C1917] focus:text-white focus:text-xs focus:font-bold"
      >
        Skip to main content
      </a>

      {/* Sticky Warm-White Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#EAE4D8]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-8 h-[68px] flex items-center justify-between gap-4">
          {/* Left: Logo */}
          <button
            type="button"
            onClick={() => navigateSection("home")}
            aria-label="KusinApp Home"
            className="border-0 bg-transparent p-0 flex items-center cursor-pointer shrink-0 rounded-lg"
          >
            <img
              src="/assets/kusinapp-logo-horizontal.png"
              alt="KusinApp"
              className="h-9 sm:h-10 w-auto object-contain block"
            />
          </button>

          {/* Center Navigation */}
          <nav className="hidden md:flex items-center gap-7" aria-label="Main navigation">
            {navLinks.map(([id, label]) => {
              const active =
                !inOnboardingFlow &&
                (navSection === id || (id === "catalog" && navSection === "detail"));
              return (
                <button
                  key={id}
                  type="button"
                  aria-current={active ? "page" : undefined}
                  onClick={() => (id === "catalog" ? handleExploreCatalog({}) : navigateSection(id))}
                  className={`border-0 bg-transparent px-1.5 py-1 rounded-md text-[13.5px] transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                    active
                      ? "font-bold text-[#1C1917]"
                      : "font-medium text-[#57534E] hover:text-[#1C1917]"
                  }`}
                >
                  <span>{label}</span>
                  {id === "saved" && savedCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E] text-[10.5px] font-bold tabular-nums">
                      {savedCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right: Auth / Account + Get Mobile App */}
          <div className="flex items-center gap-3 shrink-0">
            {currentUser ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setAvatarMenuOpen((o) => !o)}
                  aria-expanded={avatarMenuOpen}
                  aria-haspopup="menu"
                  aria-label="Account menu"
                  className="inline-flex items-center gap-1.5 bg-transparent border-0 p-1 rounded-full hover:bg-[#FAF7F2] transition-colors cursor-pointer"
                >
                  <span className="w-8 h-8 rounded-full bg-[#FEF3C7] border border-[#F59E0B]/50 grid place-items-center text-xs font-extrabold text-[#92400E]">
                    {initials || "K"}
                  </span>
                  <svg
                    width="13"
                    height="13"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#57534E"
                    strokeWidth="2.2"
                    aria-hidden="true"
                  >
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </button>

                {avatarMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setAvatarMenuOpen(false)}
                      role="presentation"
                    />
                    <div
                      role="menu"
                      className="absolute right-0 mt-2 w-56 rounded-2xl bg-white border border-[#EAE4D8] shadow-pop py-2 z-50 motion-panel"
                    >
                      <div className="px-4 py-2.5 border-b border-[#EAE4D8]">
                        <div className="text-xs font-bold text-[#1C1917] truncate">
                          {displayName}
                        </div>
                        <div className="text-[11px] text-[#57534E] truncate">
                          {currentUser.email}
                        </div>
                      </div>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => navigateSection("saved")}
                        className="w-full px-4 py-2 text-left text-xs font-semibold text-[#1C1917] hover:bg-[#FAF7F2] flex items-center justify-between cursor-pointer border-0 bg-transparent"
                      >
                        <span>Saved Recipes</span>
                        <span className="text-[11px] font-bold text-[#B45309] tabular-nums">
                          {savedCount}
                        </span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => navigateSection("profile")}
                        className="w-full px-4 py-2 text-left text-xs font-semibold text-[#1C1917] hover:bg-[#FAF7F2] cursor-pointer border-0 bg-transparent"
                      >
                        Account &amp; Profile
                      </button>
                      {!isAdminOrSuper && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() =>
                            userProfile?.onboardingCompleted
                              ? confirmRetakeOnboarding()
                              : (setAvatarMenuOpen(false), setNavSection("home"), setFlowStep("setupIntro"))
                          }
                          className="w-full px-4 py-2 text-left text-xs font-semibold text-[#1C1917] hover:bg-[#FAF7F2] cursor-pointer border-0 bg-transparent"
                        >
                          My Preferences
                        </button>
                      )}
                      {isAdminOrSuper && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => switchPortal("admin")}
                          className="w-full px-4 py-2 text-left text-xs font-bold text-[#B45309] hover:bg-[#FDF8EE] cursor-pointer border-0 bg-transparent"
                        >
                          Admin Portal →
                        </button>
                      )}
                      <div className="my-1 border-t border-[#EAE4D8]" />
                      <button
                        type="button"
                        role="menuitem"
                        onClick={confirmLogout}
                        className="w-full px-4 py-2 text-left text-xs font-semibold text-[#DC2626] hover:bg-red-50 cursor-pointer border-0 bg-transparent"
                      >
                        Log Out
                      </button>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal("login")}
                className="hidden sm:inline-flex text-[13.5px] font-semibold text-[#1C1917] hover:text-[#B45309] bg-transparent border-0 px-2 py-1 cursor-pointer transition-colors"
              >
                Log In
              </button>
            )}

            {/* Signature Amber CTA with WCAG AAA Espresso Ink */}
            <button
              type="button"
              onClick={() => setMobileAppModalOpen(true)}
              className="h-9 px-4 rounded-full btn-amber font-bold text-xs inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                aria-hidden="true"
              >
                <rect x="6" y="2" width="12" height="20" rx="2.5" />
                <line x1="12" y1="18" x2="12.01" y2="18" />
              </svg>
              <span>Get Mobile App</span>
            </button>

            {/* Mobile Hamburger */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-expanded={mobileMenuOpen}
              aria-label="Toggle navigation menu"
              className="md:hidden w-10 h-10 rounded-xl bg-[#FAF7F2] border border-[#EAE4D8] text-[#1C1917] grid place-items-center cursor-pointer"
            >
              <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                aria-hidden="true"
              >
                {mobileMenuOpen ? (
                  <>
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </>
                ) : (
                  <>
                    <line x1="4" y1="7" x2="20" y2="7" />
                    <line x1="4" y1="12" x2="20" y2="12" />
                    <line x1="4" y1="17" x2="20" y2="17" />
                  </>
                )}
              </svg>
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#EAE4D8] bg-white px-4 py-3 space-y-1.5 motion-panel">
            {navLinks.map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-current={navSection === id ? "page" : undefined}
                onClick={() => (id === "catalog" ? handleExploreCatalog({}) : navigateSection(id))}
                className={`w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-bold cursor-pointer border-0 ${
                  navSection === id
                    ? "bg-[#FEF3C7] text-[#92400E]"
                    : "bg-transparent text-[#1C1917]"
                }`}
              >
                {label}
              </button>
            ))}
            {!currentUser && (
              <button
                type="button"
                onClick={() => navigateSection("saved")}
                className="w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-bold text-[#1C1917] bg-transparent border-0 cursor-pointer"
              >
                Saved Recipes
              </button>
            )}
            {!currentUser && (
              <div className="pt-2 border-t border-[#EAE4D8] grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => openAuthModal("login")}
                  className="h-10 rounded-full border border-[#D6CEC0] text-xs font-bold text-[#1C1917] bg-white cursor-pointer"
                >
                  Log In
                </button>
                <button
                  type="button"
                  onClick={() => openAuthModal("register")}
                  className="h-10 rounded-full btn-amber text-xs font-bold border-0 cursor-pointer"
                >
                  Sign Up
                </button>
              </div>
            )}
          </div>
        )}
      </header>

      {/* Non-hijacking Inline Personalization Banner (shown when guest registers via Save Recipe) */}
      {showPersonalizeBanner && currentUser && !inOnboardingFlow && !userProfile?.onboardingCompleted && (
        <div className="bg-[#FDF8EE] border-b border-[#FDE68A]">
          <div className="max-w-[1120px] mx-auto px-4 sm:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs sm:text-[13px] font-medium text-[#1C1917] m-0">
              <strong className="font-bold text-[#92400E]">Recipe saved!</strong> Want recommendations filtered for your allergies, budget, and household size?
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setShowPersonalizeBanner(false);
                  setFlowStep("onboarding");
                }}
                className="h-8 px-3.5 rounded-full btn-amber text-xs font-bold cursor-pointer"
              >
                Personalize Kusina →
              </button>
              <button
                type="button"
                aria-label="Dismiss personalization banner"
                onClick={() => setShowPersonalizeBanner(false)}
                className="w-8 h-8 rounded-full bg-transparent hover:bg-[#FEF3C7] text-[#57534E] grid place-items-center cursor-pointer border-0"
              >
                ×
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Accessible Live Feedback Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 z-[10020] px-5 py-2.5 rounded-full bg-[#1C1917] text-white text-xs font-bold shadow-pop flex items-center gap-2 motion-toast"
        >
          <span className="w-2 h-2 rounded-full bg-[#F59E0B]" aria-hidden="true" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* MAIN CONTENT */}
      <main id="main-content" className="flex-1 flex flex-col">
        {/* ONBOARDING FLOW: STEP 1 (SETUP INTRO) */}
        {inOnboardingFlow && flowStep === "setupIntro" && (
          <div className="w-full max-w-[490px] mx-auto px-4 py-12">
            <div className="bg-white border border-[#EAE4D8] rounded-[20px] shadow-sm p-7 sm:p-9 text-center motion-panel">
              <img
                src="/assets/setup-kusina.png"
                alt="Setting up your Kusina"
                className="w-36 h-36 object-contain mx-auto mb-4"
              />
              <h1 className="text-2xl font-display font-bold text-[#1C1917] tracking-tight">
                Let&apos;s set up your Kusina
              </h1>
              <p className="mt-2 text-sm text-[#57534E] leading-relaxed">
                4 quick steps so every Filipino dish matches your household, allergies, and health goals.
              </p>

              <div className="flex flex-col gap-2.5 my-6 text-left">
                {SETUP_ITEMS.map(([title, desc], idx) => (
                  <div
                    key={title}
                    className="flex items-center gap-3 p-3.5 rounded-xl bg-[#FAF7F2] border border-[#EAE4D8]"
                  >
                    <div className="w-8 h-8 rounded-full bg-[#FEF3C7] text-[#92400E] grid place-items-center shrink-0 text-xs font-bold tabular-nums">
                      {idx + 1}
                    </div>
                    <div>
                      <div className="text-xs font-bold text-[#1C1917]">{title}</div>
                      <div className="text-xs text-[#57534E]">{desc}</div>
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setFlowStep("onboarding")}
                className="w-full h-11 rounded-full btn-amber font-bold text-sm shadow-sm cursor-pointer"
              >
                Start 4-Step Setup →
              </button>
              <button
                type="button"
                onClick={handleSkipSetupLater}
                className="mt-3 text-xs font-semibold text-[#57534E] hover:text-[#1C1917] bg-transparent border-0 cursor-pointer"
              >
                I&apos;ll set this up later
              </button>
            </div>
          </div>
        )}

        {/* ONBOARDING FLOW: STEP 2 (4-STEP WIZARD) */}
        {inOnboardingFlow && flowStep === "onboarding" && (
          <Suspense fallback={<LazyFallback />}>
            <div className="w-full max-w-[680px] mx-auto px-4 py-8">
              <div className="bg-white border border-[#EAE4D8] rounded-[20px] shadow-sm p-6 sm:p-8">
                <Onboarding
                  user={currentUser}
                  initialData={userProfile?.onboarding || null}
                  initialGender={userProfile?.gender || ""}
                  onComplete={async () => {
                    await refreshProfile();
                    setShowPersonalizeBanner(false);
                    setFlowStep("allSet");
                  }}
                  onCancel={handleSkipSetupLater}
                  onSkip={handleSkipSetupLater}
                />
              </div>
            </div>
          </Suspense>
        )}

        {/* ONBOARDING FLOW: STEP 3 (ALL SET) */}
        {inOnboardingFlow && flowStep === "allSet" && (
          <div className="w-full max-w-[460px] mx-auto px-4 py-12">
            <div className="bg-white border border-[#EAE4D8] rounded-[20px] shadow-sm p-8 text-center motion-panel">
              <div className="w-16 h-16 rounded-full bg-emerald-50 border-2 border-emerald-200 grid place-items-center mx-auto mb-4 text-emerald-700">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" aria-hidden="true">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </div>
              <h1 className="text-2xl font-display font-bold text-[#1C1917]">
                You&apos;re all set, {first}!
              </h1>
              <p className="mt-2 text-sm text-[#57534E] leading-relaxed">
                Your Filipino kitchen profile is saved and synced across Web and Mobile.
              </p>

              {ob && (
                <div className="mt-5 p-4 rounded-xl bg-[#FAF7F2] border border-[#EAE4D8] grid grid-cols-3 gap-2">
                  <div>
                    <div className="text-[11px] font-semibold text-[#57534E]">BMI</div>
                    <div className="text-base font-bold text-[#1C1917] mt-0.5 tabular-nums">{ob.bmi}</div>
                  </div>
                  <div className="border-x border-[#EAE4D8]">
                    <div className="text-[11px] font-semibold text-[#57534E]">Daily BMR</div>
                    <div className="text-base font-bold text-[#1C1917] mt-0.5 tabular-nums">{ob.bmr}</div>
                  </div>
                  <div>
                    <div className="text-[11px] font-semibold text-[#57534E]">Household</div>
                    <div className="text-base font-bold text-[#1C1917] mt-0.5 tabular-nums">
                      {ob.householdSize} pax
                    </div>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setFlowStep("home");
                  handleExploreCatalog({ matchMyProfile: true });
                }}
                className="w-full h-11 mt-6 rounded-full btn-amber font-bold text-sm shadow-sm cursor-pointer"
              >
                Explore Personalized Recipes →
              </button>
              <button
                type="button"
                onClick={() => {
                  setFlowStep("home");
                  navigateSection("home");
                }}
                className="mt-3 text-xs font-semibold text-[#57534E] hover:text-[#1C1917] bg-transparent border-0 cursor-pointer"
              >
                Go to Home
              </button>
            </div>
          </div>
        )}

        {/* NAV SECTION: HOME */}
        {navSection === "home" && !inOnboardingFlow && (
          <WebHome
            recipes={activeRecipes}
            onExploreCatalog={handleExploreCatalog}
            onOpenRecipe={handleOpenRecipe}
            onOpenMobileModal={() => setMobileAppModalOpen(true)}
          />
        )}

        {/* NAV SECTION: RECIPE CATALOG */}
        {navSection === "catalog" && !inOnboardingFlow && (
          <RecipeCatalog
            key={catalogPreset?._ts || "default"}
            userProfile={userProfile}
            recipes={activeRecipes}
            loadingRecipes={loadingRecipes}
            usingStarterFallback={usingStarterFallback}
            dbError={recipesDbError}
            initialPreset={catalogPreset}
            savedRecipesMap={savedRecipesMap}
            onToggleSave={handleToggleSave}
            onOpenRecipe={handleOpenRecipe}
          />
        )}

        {/* NAV SECTION: FULL-PAGE RECIPE DETAIL */}
        {navSection === "detail" && !inOnboardingFlow && selectedRecipe && (
          <Suspense fallback={<LazyFallback />}>
            <RecipeDetailPage
              recipe={selectedRecipe}
              allRecipes={activeRecipes}
              onBack={() => navigateSection(previousSection || "catalog")}
              onSelectRecipe={handleOpenRecipe}
              isSaved={Boolean(savedRecipesMap[selectedRecipe.id])}
              savedCollectionId={savedRecipesMap[selectedRecipe.id]?.collectionId || "favorites"}
              collections={collections}
              onToggleSave={handleToggleSave}
              onAssignCollection={handleAssignCollection}
            />
          </Suspense>
        )}

        {/* Fallback if #recipe/<unknown-id> is opened directly */}
        {navSection === "detail" && !inOnboardingFlow && !selectedRecipe && !loadingRecipes && (
          <div className="max-w-[520px] mx-auto px-4 py-20 text-center">
            <h1 className="text-2xl font-display font-bold text-[#1C1917]">Recipe not found</h1>
            <p className="mt-2 text-sm text-[#57534E]">
              This recipe may have been unpublished or moved. Explore our full Filipino catalog instead.
            </p>
            <button
              type="button"
              onClick={() => handleExploreCatalog({})}
              className="mt-5 h-10 px-6 rounded-full btn-amber text-xs font-bold cursor-pointer"
            >
              Browse Recipe Catalog →
            </button>
          </div>
        )}

        {/* NAV SECTION: SAVED RECIPES */}
        {navSection === "saved" && !inOnboardingFlow && (
          <Suspense fallback={<LazyFallback />}>
            <SavedRecipes
              currentUser={currentUser}
              recipes={activeRecipes}
              savedRecipesMap={savedRecipesMap}
              collections={collections}
              onOpenAuth={openAuthModal}
              onExploreCatalog={() => handleExploreCatalog({})}
              onOpenRecipe={handleOpenRecipe}
              onToggleSave={handleToggleSave}
              onAssignCollection={handleAssignCollection}
              onCreateCollection={handleCreateCollection}
              onDeleteCollection={handleDeleteCollection}
            />
          </Suspense>
        )}

        {/* NAV SECTION: ABOUT US */}
        {navSection === "about" && !inOnboardingFlow && (
          <section className="max-w-[1120px] mx-auto px-4 sm:px-8 py-14 sm:py-20 w-full">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
              {/* Left Editorial Copy */}
              <div>
                <h1 className="text-3xl sm:text-[46px] font-display font-bold text-[#1C1917] tracking-[-0.025em] leading-[1.08]">
                  Made for the
                  <br />
                  Everyday Filipino
                  <br />
                  Kitchen.
                </h1>

                <div className="mt-5 text-sm sm:text-[15px] font-bold text-[#1C1917]">
                  KusinApp started with a familiar question:
                  <div className="text-[#B45309] italic mt-0.5">&ldquo;Anong ulam natin?&rdquo;</div>
                </div>

                <p className="mt-4 text-sm text-[#57534E] leading-relaxed max-w-[460px]">
                  We&apos;re building a simpler way to discover Filipino recipes, plan meals around
                  your household&apos;s allergies and health needs, and cook dishes that fit your
                  time and everyday budget.
                </p>

                <p className="mt-3 text-sm text-[#57534E] leading-relaxed max-w-[460px]">
                  From familiar lutong-bahay favorites to flavors across Luzon, Visayas, and
                  Mindanao, KusinApp brings everything together in one calm kitchen companion.
                </p>

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => handleExploreCatalog({})}
                    className="h-11 px-6 rounded-full btn-amber text-sm font-bold shadow-sm inline-flex items-center gap-2 cursor-pointer"
                  >
                    <span>Explore Filipino Recipes</span>
                    <span aria-hidden="true">→</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobileAppModalOpen(true)}
                    className="h-11 px-5 rounded-full bg-white border border-[#D6CEC0] hover:border-[#1C1917] text-sm font-bold text-[#1C1917] press-scale cursor-pointer"
                  >
                    Mobile Companion
                  </button>
                </div>

                <div className="mt-7 pt-5 border-t border-[#EAE4D8] text-xs font-semibold text-[#57534E]">
                  Discover · Plan · Cook · Share — built for Filipino households
                </div>
              </div>

              {/* Right: 3-Photo Overlapping Editorial Collage using resilient RecipeCover */}
              <div className="relative h-[340px] sm:h-[400px] flex items-center justify-center">
                {aboutPhotos[0] && (
                  <div className="w-[265px] sm:w-[320px] h-[245px] sm:h-[290px] rounded-[20px] overflow-hidden border-4 border-white shadow-card translate-x-6 -translate-y-4">
                    <RecipeCover
                      recipe={aboutPhotos[0]}
                      className="w-full h-full"
                      roundedClass="rounded-none"
                      scrim="none"
                      priority
                    />
                  </div>
                )}
                {aboutPhotos[1] && (
                  <div className="absolute left-2 sm:left-4 top-10 w-[160px] sm:w-[200px] h-[160px] sm:h-[195px] rounded-[18px] overflow-hidden border-4 border-white shadow-pop">
                    <RecipeCover
                      recipe={aboutPhotos[1]}
                      className="w-full h-full"
                      roundedClass="rounded-none"
                      scrim="none"
                    />
                  </div>
                )}
                {aboutPhotos[2] && (
                  <div className="absolute right-4 sm:right-6 bottom-2 w-[190px] sm:w-[235px] h-[125px] sm:h-[145px] rounded-[18px] overflow-hidden border-4 border-white shadow-pop">
                    <RecipeCover
                      recipe={aboutPhotos[2]}
                      className="w-full h-full"
                      roundedClass="rounded-none"
                      scrim="none"
                    />
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {/* NAV SECTION: ACCOUNT & PROFILE */}
        {navSection === "profile" && !inOnboardingFlow && currentUser && (
          <div className="w-full max-w-[580px] mx-auto px-4 py-10">
            <div className="flex items-center justify-between gap-3 mb-5">
              <div>
                <h1 className="text-2xl font-display font-bold text-[#1C1917]">Mabuhay, {first}!</h1>
                <p className="text-xs text-[#57534E]">
                  Your KusinApp account, health metrics, and preferences.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigateSection("home")}
                className="h-9 px-4 rounded-full bg-white border border-[#D6CEC0] hover:border-[#1C1917] text-xs font-bold text-[#1C1917] cursor-pointer"
              >
                ← Home
              </button>
            </div>

            {!isAdminOrSuper && (
              <button
                type="button"
                onClick={() =>
                  userProfile?.onboardingCompleted
                    ? confirmRetakeOnboarding()
                    : (setNavSection("home"), setFlowStep("setupIntro"))
                }
                className="w-full flex items-center justify-between gap-3 p-4 mb-4 rounded-2xl bg-[#FDF8EE] hover:bg-[#FEF3C7]/70 border border-[#FDE68A] text-left transition-colors cursor-pointer"
              >
                <div>
                  <div className="text-xs font-bold text-[#1C1917]">
                    {userProfile?.onboardingCompleted
                      ? "Update Your Kusina Preferences"
                      : "Finish Setting Up Your Kusina"}
                  </div>
                  <div className="text-xs text-[#57534E] mt-0.5">
                    Household size, cooking style, dietary restrictions, and health conditions.
                  </div>
                </div>
                <span className="text-lg font-bold text-[#B45309]" aria-hidden="true">›</span>
              </button>
            )}

            <div className="bg-white border border-[#EAE4D8] rounded-[20px] p-6 shadow-sm">
              <div className="divide-y divide-[#EAE4D8] text-xs sm:text-[13px]">
                <div className="flex justify-between py-3 gap-4">
                  <span className="text-[#57534E]">Display Name</span>
                  <span className="font-bold text-[#1C1917]">{displayName}</span>
                </div>
                <div className="flex justify-between py-3 gap-4">
                  <span className="text-[#57534E]">Email</span>
                  <span className="font-bold text-[#1C1917]">{currentUser.email}</span>
                </div>
                <div className="flex justify-between py-3 gap-4">
                  <span className="text-[#57534E]">Saved Recipes</span>
                  <span className="font-bold text-[#B45309] tabular-nums">{savedCount} dishes</span>
                </div>
                {ob && (
                  <>
                    <div className="flex justify-between py-3 gap-4">
                      <span className="text-[#57534E]">Profile Persona</span>
                      <span className="font-bold text-[#1C1917]">
                        {PERSONA_LABELS[ob.userPersona] || "—"}
                      </span>
                    </div>
                    <div className="flex justify-between py-3 gap-4">
                      <span className="text-[#57534E]">Household</span>
                      <span className="font-bold text-[#1C1917] tabular-nums">
                        {ob.householdSize} pax
                      </span>
                    </div>
                    <div className="flex justify-between py-3 gap-4">
                      <span className="text-[#57534E]">Cooking Style</span>
                      <span className="font-bold text-[#1C1917]">
                        {SKILL_LABELS[ob.cookingSkill] || capitalize(ob.cookingSkill)} ·{" "}
                        {ob.spiceLevel || "Mild"}
                      </span>
                    </div>
                    <div className="flex justify-between py-3 gap-4">
                      <span className="text-[#57534E]">BMI / Daily BMR</span>
                      <span className="font-bold text-[#1C1917] tabular-nums">
                        {ob.bmi} ({ob.bmiCategory}) · ~{ob.bmr} kcal
                      </span>
                    </div>
                    <div className="flex justify-between py-3 gap-4">
                      <span className="text-[#57534E]">Weight Goal</span>
                      <span className="font-bold text-[#1C1917]">
                        {GOAL_LABELS[ob.weightGoal] || capitalize(ob.weightGoal)}
                      </span>
                    </div>
                    <div className="flex justify-between py-3 gap-4">
                      <span className="text-[#57534E]">Health Conditions</span>
                      <span className="font-bold text-[#1C1917] text-right">
                        {(ob.comorbidities || ["none"])
                          .map((c) => CONDITION_LABELS[c] || c)
                          .join(", ")}
                      </span>
                    </div>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={confirmLogout}
                className="w-full h-10 mt-5 rounded-full bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 font-bold text-xs cursor-pointer transition-colors"
              >
                Sign Out
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Clean 4-Column Footer */}
      <footer className="bg-white border-t border-[#EAE4D8] mt-auto">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-8 pt-10 pb-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1.1fr] gap-8">
          <div>
            <img
              src="/assets/kusinapp-logo-horizontal.png"
              alt="KusinApp"
              className="h-9 w-auto object-contain mb-3"
            />
            <p className="text-xs text-[#57534E] leading-relaxed max-w-[260px]">
              Smart Filipino meal planning and recipe discovery, made for everyday kitchens.
            </p>
            <p className="text-xs text-[#57534E] mt-1">Made for Filipino households.</p>
          </div>

          <div>
            <div className="text-xs font-bold text-[#1C1917] mb-3">Explore</div>
            <ul className="space-y-2 text-xs text-[#57534E] list-none p-0 m-0">
              <li>
                <button
                  type="button"
                  onClick={() => handleExploreCatalog({})}
                  className="bg-transparent border-0 p-0 text-xs text-[#57534E] hover:text-[#B45309] cursor-pointer"
                >
                  Browse All Recipes
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateSection("home", { scrollToId: "anong-ulam" })}
                  className="bg-transparent border-0 p-0 text-xs text-[#57534E] hover:text-[#B45309] cursor-pointer"
                >
                  Anong Ulam Today?
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateSection("saved")}
                  className="bg-transparent border-0 p-0 text-xs text-[#57534E] hover:text-[#B45309] cursor-pointer"
                >
                  Saved Recipes
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateSection("home", { scrollToId: "regional-explorer" })}
                  className="bg-transparent border-0 p-0 text-xs text-[#57534E] hover:text-[#B45309] cursor-pointer"
                >
                  Flavors Across the Philippines
                </button>
              </li>
            </ul>
          </div>

          <div>
            <div className="text-xs font-bold text-[#1C1917] mb-3">KusinApp</div>
            <ul className="space-y-2 text-xs text-[#57534E] list-none p-0 m-0">
              <li>
                <button
                  type="button"
                  onClick={() => navigateSection("about")}
                  className="bg-transparent border-0 p-0 text-xs text-[#57534E] hover:text-[#B45309] cursor-pointer"
                >
                  About Us
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setMobileAppModalOpen(true)}
                  className="bg-transparent border-0 p-0 text-xs text-[#57534E] hover:text-[#B45309] cursor-pointer"
                >
                  Mobile App
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => switchPortal("admin")}
                  className="bg-transparent border-0 p-0 text-xs text-[#57534E] hover:text-[#B45309] cursor-pointer"
                >
                  Admin Portal
                </button>
              </li>
            </ul>
          </div>

          <div>
            <div className="text-xs font-bold text-[#1C1917] mb-3">Contact Us</div>
            <div className="space-y-1.5 text-xs text-[#57534E]">
              <div>+63 918 457 6921</div>
              <div>kusinapphelpdesk@gmail.com</div>
            </div>
          </div>
        </div>

        <div className="border-t border-[#EAE4D8]">
          <div className="max-w-[1160px] mx-auto px-4 sm:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#57534E]">
            <span>© 2026 KusinApp. Made for Filipino kitchens.</span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setLegalModalTab("privacy")}
                className="bg-transparent border-0 p-0 text-xs text-[#57534E] hover:text-[#B45309] cursor-pointer"
              >
                Privacy
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setLegalModalTab("terms")}
                className="bg-transparent border-0 p-0 text-xs text-[#57534E] hover:text-[#B45309] cursor-pointer"
              >
                Terms
              </button>
            </div>
          </div>
        </div>
      </footer>

      {/* Auth Modal */}
      <AuthModal
        isOpen={authModal.isOpen}
        initialTab={authModal.initialTab}
        contextMessage={authModal.contextMessage}
        onClose={() => {
          pendingSaveRecipeRef.current = null;
          preserveRecipeOnSignupRef.current = false;
          setAuthModal((p) => ({ ...p, isOpen: false }));
        }}
        onLoginSuccess={() => {
          showToast("Welcome back to KusinApp!");
        }}
        onRegisterSuccess={async (user, _registeredEmail, _isGoogle, selectedGender) => {
          if (selectedGender) {
            setUserProfile((prev) => ({ ...(prev || {}), gender: selectedGender }));
          }
          try {
            if (user?.uid) {
              const p = await getUserProfile(user.uid);
              if (p) setUserProfile(p);
            }
          } catch {
            // non-blocking
          }
          // Non-hijacking flow: if signing up while saving a dish, stay on the dish + show gentle banner
          if (preserveRecipeOnSignupRef.current) {
            setFlowStep("home");
            setShowPersonalizeBanner(true);
            return;
          }
          setNavSection("home");
          setFlowStep("setupIntro");
        }}
      />

      {/* Honest Consumer Mobile Companion Preview Modal (Beta) */}
      <ConfirmationModal
        isOpen={mobileAppModalOpen}
        onClose={() => setMobileAppModalOpen(false)}
        onConfirm={() => setMobileAppModalOpen(false)}
        maxWidth="max-w-[500px]"
        title="KusinApp Mobile Companion (Beta)"
        confirmText="Done"
        cancelText=""
      >
        <div className="space-y-4 text-sm text-[#57534E] leading-relaxed">
          <p className="m-0">
            Cook hands-free on iOS and Android with real-time cloud sync between your browser and phone.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#EAE4D8]">
              <div className="font-bold text-[#1C1917]">Daily Meal Plan</div>
              <div className="text-[#57534E] mt-0.5">Breakfast, lunch &amp; dinner synced to your calories.</div>
            </div>
            <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#EAE4D8]">
              <div className="font-bold text-[#1C1917]">Budget Tracker</div>
              <div className="text-[#57534E] mt-0.5">Per-serving market cost estimates in PHP.</div>
            </div>
            <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#EAE4D8]">
              <div className="font-bold text-[#1C1917]">Saved Collections</div>
              <div className="text-[#57534E] mt-0.5">All your web bookmarks ready in the kitchen.</div>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#FDF8EE] border border-[#FDE68A] text-xs text-[#92400E]">
            <strong>Public Beta Status:</strong> iOS App Store and Google Play builds are in academic capstone testing via Expo Go.
          </div>

          <details className="rounded-xl border border-[#EAE4D8] bg-[#FAF7F2] px-3.5 py-2.5 text-xs">
            <summary className="font-bold text-[#1C1917] cursor-pointer select-none">
              Developer &amp; Panelist Preview Instructions (Expo Go)
            </summary>
            <div className="mt-2 pt-2 border-t border-[#EAE4D8] text-[#57534E] space-y-1.5">
              <p className="m-0">
                1. Install the free <strong>Expo Go</strong> app on iOS or Android.
              </p>
              <p className="m-0">
                2. From the project&apos;s <code className="px-1.5 py-0.5 rounded bg-white border border-[#EAE4D8] text-[#1C1917]">/mobile</code> folder, run{" "}
                <code className="px-1.5 py-0.5 rounded bg-white border border-[#EAE4D8] text-[#1C1917]">npx expo start</code> and scan the QR code.
              </p>
            </div>
          </details>
        </div>
      </ConfirmationModal>

      {/* Working Footer Privacy & Terms Modal */}
      <ConfirmationModal
        isOpen={Boolean(legalModalTab)}
        onClose={() => setLegalModalTab(null)}
        onConfirm={() => setLegalModalTab(null)}
        maxWidth="max-w-[520px]"
        title={legalModalTab === "terms" ? "Terms of Use" : "Privacy Policy"}
        confirmText="Close"
        cancelText=""
      >
        <div className="space-y-3 text-xs sm:text-sm text-[#57534E] leading-relaxed">
          {legalModalTab === "terms" ? (
            <>
              <p className="m-0">
                KusinApp provides Filipino recipe discovery, meal planning, and pantry cost estimates for personal, non-commercial household use.
              </p>
              <p className="m-0">
                Calorie estimates, BMI calculations, and dietary tags are provided for everyday meal-planning guidance only and do not replace advice from a licensed physician or registered nutritionist-dietitian.
              </p>
            </>
          ) : (
            <>
              <p className="m-0">
                Your account details, saved recipe collections, and optional health preferences (allergies, comorbidities, household size, BMI/BMR) are stored securely in Firebase Realtime Database strictly to personalize your KusinApp experience across Web and Mobile.
              </p>
              <p className="m-0">
                We do not sell or share your personal health information with third parties. You may update your preferences or sign out at any time from Account &amp; Profile.
              </p>
            </>
          )}
        </div>
      </ConfirmationModal>

      <ConfirmationModal
        isOpen={modalConfig.isOpen}
        onClose={() => setModalConfig((prev) => ({ ...prev, isOpen: false }))}
        onConfirm={modalConfig.onConfirm}
        title={modalConfig.title}
        message={modalConfig.message}
        confirmText={modalConfig.confirmText}
        cancelText={modalConfig.cancelText}
        variant={modalConfig.variant}
        isLoading={isLoggingOut}
      />
    </div>
  );
}