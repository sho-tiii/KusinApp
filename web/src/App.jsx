import { useState, useEffect, useCallback, useRef } from "react";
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
import Onboarding from "./components/onboarding/Onboarding";
import ConfirmationModal from "./components/common/ConfirmationModal";
import AdminLogin from "./components/admin/AdminLogin";
import AdminPortal from "./components/admin/AdminPortal";
import WebHome from "./components/home/WebHome";
import RecipeCatalog from "./components/recipes/RecipeCatalog";
import RecipeDetailPage from "./components/recipes/RecipeDetailPage";
import SavedRecipes from "./components/recipes/SavedRecipes";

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
  ["table", "Your table", "Who you're cooking for"],
  ["heart", "Your health", "Your goal, allergies, and health conditions"],
  ["taste", "Your taste", "Your cooking skill, vegetable style, and favorite methods"],
];

const capitalize = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : "—");

export default function App() {
  const [portal, setPortal] = useState("user");
  const [navSection, setNavSection] = useState("home"); // 'home' | 'catalog' | 'detail' | 'saved' | 'about' | 'profile'
  const [previousSection, setPreviousSection] = useState("catalog");
  const [selectedRecipe, setSelectedRecipe] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [avatarMenuOpen, setAvatarMenuOpen] = useState(false);

  const [currentUser, setCurrentUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [isLoadingProfile, setIsLoadingProfile] = useState(() => Boolean(auth));

  // Onboarding flow states: 'setupIntro' -> 'onboarding' -> 'allSet' -> 'home'
  const [flowStep, setFlowStep] = useState(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [mobileAppModalOpen, setMobileAppModalOpen] = useState(false);

  // Auth Modal state
  const [authModal, setAuthModal] = useState({
    isOpen: false,
    initialTab: "login",
    contextMessage: "",
  });
  const pendingSaveRecipeRef = useRef(null);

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

  // Sync portal state with URL query parameter (?portal=admin)
  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const syncPortalFromUrl = () => {
      const params = new URLSearchParams(window.location.search);
      setPortal(params.get("portal") === "admin" ? "admin" : "user");
    };
    syncPortalFromUrl();
    window.addEventListener("popstate", syncPortalFromUrl);
    return () => window.removeEventListener("popstate", syncPortalFromUrl);
  }, []);

  const switchPortal = (targetPortal) => {
    setPortal(targetPortal);
    setMobileMenuOpen(false);
    setAvatarMenuOpen(false);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (targetPortal === "admin") {
        url.searchParams.set("portal", "admin");
      } else {
        url.searchParams.delete("portal");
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
        if (pendingSaveRecipeRef.current) {
          const recipeToSave = pendingSaveRecipeRef.current;
          pendingSaveRecipeRef.current = null;
          toggleSavedRecipe(user.uid, recipeToSave, false)
            .then(() => showToast(`Saved "${recipeToSave.title}" to your recipes!`))
            .catch(() => {});
        }
        setIsLoadingProfile(true);
        try {
          const p = await getUserProfile(user.uid);
          setUserProfile(p);
          const isAdminRole = p?.role === "admin" || p?.role === "super_admin";
          setFlowStep((prev) => {
            if (prev === "onboarding" || prev === "allSet") return prev;
            if (isAdminRole) return "home";
            if (!p?.onboardingCompleted && !p?.onboardingSkipped) return "setupIntro";
            return "home";
          });
        } catch (err) {
          console.error("Error fetching user profile:", err);
        }
      } else {
        setUserProfile(null);
        setFlowStep(null);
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

  const navigateSection = (section) => {
    setNavSection(section);
    setMobileMenuOpen(false);
    setAvatarMenuOpen(false);
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleExploreCatalog = (preset = null) => {
    setCatalogPreset((prev) => ({ ...(preset || {}), _ts: (prev?._ts || 0) + 1 }));
    navigateSection("catalog");
  };

  const handleOpenRecipe = (recipe) => {
    if (!recipe) return;
    if (navSection !== "detail") setPreviousSection(navSection);
    setSelectedRecipe(recipe);
    navigateSection("detail");
  };

  const handleToggleSave = async (recipe) => {
    if (!recipe?.id) return;
    if (!currentUser?.uid) {
      pendingSaveRecipeRef.current = recipe;
      openAuthModal(
        "login",
        `Sign in or create a free account to save "${recipe.title}" to your recipe collections.`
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
      setNavSection("home");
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
      title: "Sign Out of KusinApp",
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
      title: "Update Kusina Preferences",
      message:
        "You are about to update your household size, dietary restrictions, cooking style, comorbidities, and health goals. Would you like to proceed?",
      confirmText: "Update Setup",
      cancelText: "Cancel",
      variant: "primary",
      onConfirm: () => {
        setNavSection("home");
        setFlowStep("onboarding");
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
    if (!currentUser || !isAdminOrSuper) {
      return (
        <AdminLogin
          onLoginSuccess={(user, profile) => {
            setCurrentUser(user);
            setUserProfile(profile);
          }}
          onSwitchToUserPortal={() => switchPortal("user")}
        />
      );
    }

    return (
      <AdminPortal
        user={currentUser}
        profile={userProfile}
        onProfileUpdated={refreshProfile}
        onLogout={handleLogout}
        onSwitchToUserPortal={() => switchPortal("user")}
      />
    );
  }

  // Primary 3 centered nav links (1:1 Figma CAMACHO Header)
  const navLinks = [
    ["home", "Home"],
    ["catalog", "Recipe Catalog"],
    ["about", "About Us"],
  ];

  // Photos for Figma 3-image About Us collage (verified Wikimedia Commons from starterRecipes)
  const aboutPhotos = [
    activeRecipes[0],
    activeRecipes[3] || activeRecipes[1],
    activeRecipes[2] || activeRecipes[1],
  ].filter(Boolean);

  // =========================================================================
  // VIEW 2: UNIFIED KUSINAPP WEB (1:1 FIGMA CAMACHO DESIGN)
  // =========================================================================
  return (
    <div className="flex-1 flex flex-col min-h-screen bg-[#FAF7F2]">
      {/* 1:1 Figma Sticky White Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#EFECE6]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-8 h-[68px] flex items-center justify-between gap-4">
          {/* Left: Logo */}
          <button
            type="button"
            onClick={() => navigateSection("home")}
            className="border-0 bg-transparent p-0 flex items-center cursor-pointer shrink-0"
          >
            <img
              src="/assets/kusinapp-logo-horizontal.png"
              alt="KusinApp"
              className="h-9 sm:h-10 w-auto object-contain block"
            />
          </button>

          {/* Center: Clean 3 Text Links (Home | Recipe Catalog | About Us) */}
          <nav className="hidden md:flex items-center gap-8" aria-label="Main navigation">
            {navLinks.map(([id, label]) => {
              const active =
                navSection === id || (id === "catalog" && navSection === "detail");
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => (id === "catalog" ? handleExploreCatalog({}) : navigateSection(id))}
                  className={`border-0 bg-transparent px-1.5 py-1 rounded-md text-[13px] transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F59E0B]/40 ${
                    active
                      ? "font-bold text-[#111827]"
                      : "font-medium text-[#6B7280] hover:text-[#111827]"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </nav>

          {/* Right: Guest (Log In + Amber Get Mobile App) OR Logged-In (Avatar Dropdown + Amber Get Mobile App) */}
          <div className="flex items-center gap-3.5 shrink-0">
            {currentUser ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setAvatarMenuOpen((o) => !o)}
                  aria-expanded={avatarMenuOpen}
                  aria-label="Account menu"
                  className="inline-flex items-center gap-1.5 bg-transparent border-0 p-1 rounded-full hover:bg-[#FAF7F2] transition-colors cursor-pointer"
                >
                  <span className="w-8 h-8 rounded-full bg-[#FEF3C7] border border-[#F59E0B]/40 grid place-items-center text-xs font-extrabold text-[#B45309]">
                    {initials || "K"}
                  </span>
                  <svg
                    width="13"
                    height="13"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#6B7280"
                    strokeWidth="2.2"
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
                    <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-white border border-[#EFECE6] shadow-xl py-2 z-50">
                      <div className="px-4 py-2.5 border-b border-[#F3F0EA]">
                        <div className="text-xs font-extrabold text-[#111827] truncate">
                          {displayName}
                        </div>
                        <div className="text-[11px] text-[#9CA3AF] truncate">
                          {currentUser.email}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigateSection("saved")}
                        className="w-full px-4 py-2 text-left text-xs font-semibold text-[#374151] hover:bg-[#FAF7F2] flex items-center justify-between cursor-pointer border-0 bg-transparent"
                      >
                        <span>Saved Recipes</span>
                        <span className="text-[10.5px] font-bold text-[#D97706]">{savedCount}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => navigateSection("profile")}
                        className="w-full px-4 py-2 text-left text-xs font-semibold text-[#374151] hover:bg-[#FAF7F2] cursor-pointer border-0 bg-transparent"
                      >
                        Account &amp; Profile
                      </button>
                      {!isAdminOrSuper && (
                        <button
                          type="button"
                          onClick={() =>
                            userProfile?.onboardingCompleted
                              ? confirmRetakeOnboarding()
                              : (setAvatarMenuOpen(false), setNavSection("home"), setFlowStep("setupIntro"))
                          }
                          className="w-full px-4 py-2 text-left text-xs font-semibold text-[#374151] hover:bg-[#FAF7F2] cursor-pointer border-0 bg-transparent"
                        >
                          My Preferences
                        </button>
                      )}
                      {isAdminOrSuper && (
                        <button
                          type="button"
                          onClick={() => switchPortal("admin")}
                          className="w-full px-4 py-2 text-left text-xs font-bold text-[#D97706] hover:bg-[#FFFBF2] cursor-pointer border-0 bg-transparent"
                        >
                          Admin Portal →
                        </button>
                      )}
                      <div className="my-1 border-t border-[#F3F0EA]" />
                      <button
                        type="button"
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
                className="hidden sm:inline-flex text-[13px] font-semibold text-[#374151] hover:text-[#111827] bg-transparent border-0 p-0 cursor-pointer transition-colors"
              >
                Log In
              </button>
            )}

            {/* Unified Amber-Orange Get Mobile App CTA */}
            <button
              type="button"
              onClick={() => setMobileAppModalOpen(true)}
              className="h-9 px-4 rounded-full bg-[#F59E0B] hover:bg-[#D97706] text-white font-bold text-xs inline-flex items-center gap-1.5 shadow-[0_4px_12px_rgba(245,158,11,0.3)] transition-all cursor-pointer"
            >
              <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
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
              aria-label="Toggle navigation menu"
              className="md:hidden w-9 h-9 rounded-lg bg-[#FAF7F2] border border-[#EFECE6] text-[#374151] grid place-items-center cursor-pointer"
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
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
          <div className="md:hidden border-t border-[#EFECE6] bg-white px-4 py-3 space-y-1.5">
            {navLinks.map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => (id === "catalog" ? handleExploreCatalog({}) : navigateSection(id))}
                className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-bold cursor-pointer border-0 ${
                  navSection === id
                    ? "bg-[#FEF3C7] text-[#B45309]"
                    : "bg-transparent text-[#374151]"
                }`}
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => navigateSection("saved")}
              className="w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-bold text-[#374151] bg-transparent border-0 cursor-pointer"
            >
              Saved Recipes {currentUser ? `(${savedCount})` : ""}
            </button>
            {!currentUser && (
              <div className="pt-2 border-t border-[#EFECE6] grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => openAuthModal("login")}
                  className="h-9 rounded-full border border-[#E5E7EB] text-xs font-bold text-[#111827] bg-white cursor-pointer"
                >
                  Log In
                </button>
                <button
                  type="button"
                  onClick={() => openAuthModal("register")}
                  className="h-9 rounded-full bg-[#F59E0B] text-xs font-bold text-white border-0 cursor-pointer"
                >
                  Sign Up
                </button>
              </div>
            )}
          </div>
        )}
      </header>

      {/* Floating Feedback Toast */}
      {toastMessage && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[10020] px-5 py-2.5 rounded-full bg-[#111827] text-white text-xs font-bold shadow-xl flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#F59E0B]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* MAIN CONTENT */}
      <main className="flex-1 flex flex-col">
        {/* ONBOARDING FLOW: STEP 1 (SETUP INTRO) */}
        {inOnboardingFlow && flowStep === "setupIntro" && (
          <div className="w-full max-w-[480px] mx-auto px-4 py-12">
            <div className="bg-white border border-[#EFECE6] rounded-[24px] shadow-sm p-7 sm:p-9 text-center">
              <img
                src="/assets/setup-kusina.png"
                alt="Setting up your Kusina"
                className="w-40 h-40 object-contain mx-auto mb-4"
              />
              <h1 className="text-2xl font-extrabold text-[#111827] tracking-tight">
                Let&apos;s set up your Kusina
              </h1>
              <p className="mt-2 text-xs sm:text-sm text-[#6B7280] leading-relaxed">
                A few quick questions so every Filipino meal plan fits your household, health
                goals, allergies, and cooking style.
              </p>

              <div className="flex flex-col gap-2.5 my-6 text-left">
                {SETUP_ITEMS.map(([, title, desc], idx) => (
                  <div
                    key={title}
                    className="flex items-center gap-3 p-3.5 rounded-xl bg-[#FAF7F2] border border-[#EFECE6]"
                  >
                    <div className="w-8 h-8 rounded-full bg-[#FEF3C7] text-[#B45309] grid place-items-center shrink-0 text-xs font-extrabold">
                      {idx + 1}
                    </div>
                    <div>
                      <div className="text-xs font-extrabold text-[#111827]">{title}</div>
                      <div className="text-[11.5px] text-[#6B7280]">{desc}</div>
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setFlowStep("onboarding")}
                className="w-full h-11 rounded-full bg-[#F59E0B] hover:bg-[#D97706] text-white font-bold text-sm shadow-sm cursor-pointer transition-colors"
              >
                Let&apos;s Go →
              </button>
              <button
                type="button"
                onClick={handleSkipSetupLater}
                className="mt-3 text-xs font-semibold text-[#9CA3AF] hover:text-[#4B5563] bg-transparent border-0 cursor-pointer"
              >
                I&apos;ll set this up later
              </button>
            </div>
          </div>
        )}

        {/* ONBOARDING FLOW: STEP 2 */}
        {inOnboardingFlow && flowStep === "onboarding" && (
          <div className="w-full max-w-[680px] mx-auto px-4 py-8">
            <Onboarding
              user={currentUser}
              initialData={userProfile?.onboarding || null}
              initialGender={userProfile?.gender || ""}
              onComplete={async () => {
                await refreshProfile();
                setFlowStep("allSet");
              }}
              onSkip={async () => {
                await refreshProfile();
                setFlowStep("home");
              }}
            />
          </div>
        )}

        {/* ONBOARDING FLOW: STEP 3 (ALL SET) */}
        {inOnboardingFlow && flowStep === "allSet" && (
          <div className="w-full max-w-[460px] mx-auto px-4 py-12">
            <div className="bg-white border border-[#EFECE6] rounded-[24px] shadow-sm p-8 text-center">
              <div className="w-16 h-16 rounded-full bg-[#ECFDF5] border-2 border-[#A7F3D0] grid place-items-center mx-auto mb-4 text-[#10B981]">
                <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </div>
              <h1 className="text-2xl font-extrabold text-[#111827]">
                You&apos;re all set, {first}!
              </h1>
              <p className="mt-2 text-xs sm:text-sm text-[#6B7280] leading-relaxed">
                Your Filipino kitchen profile is saved and synced across Web and Mobile.
              </p>

              {ob && (
                <div className="mt-5 p-4 rounded-xl bg-[#FAF7F2] border border-[#EFECE6] grid grid-cols-3 gap-2">
                  <div>
                    <div className="text-[10px] font-bold uppercase text-[#9CA3AF]">BMI</div>
                    <div className="text-base font-extrabold text-[#111827] mt-0.5">{ob.bmi}</div>
                  </div>
                  <div className="border-x border-[#EFECE6]">
                    <div className="text-[10px] font-bold uppercase text-[#9CA3AF]">Daily BMR</div>
                    <div className="text-base font-extrabold text-[#111827] mt-0.5">{ob.bmr}</div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold uppercase text-[#9CA3AF]">Household</div>
                    <div className="text-base font-extrabold text-[#111827] mt-0.5">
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
                className="w-full h-11 mt-6 rounded-full bg-[#F59E0B] hover:bg-[#D97706] text-white font-bold text-sm shadow-sm cursor-pointer"
              >
                Explore Personalized Recipes →
              </button>
              <button
                type="button"
                onClick={() => {
                  setFlowStep("home");
                  navigateSection("home");
                }}
                className="mt-3 text-xs font-semibold text-[#6B7280] hover:text-[#111827] bg-transparent border-0 cursor-pointer"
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
        {navSection === "catalog" && (
          <RecipeCatalog
            key={catalogPreset?._ts || "default"}
            userProfile={userProfile}
            recipes={activeRecipes}
            loadingRecipes={loadingRecipes}
            usingStarterFallback={usingStarterFallback}
            dbError={recipesDbError}
            initialPreset={catalogPreset}
            onOpenRecipe={handleOpenRecipe}
          />
        )}

        {/* NAV SECTION: FULL-PAGE RECIPE DETAIL (1:1 FIGMA) */}
        {navSection === "detail" && selectedRecipe && (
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
        )}

        {/* NAV SECTION: SAVED RECIPES */}
        {navSection === "saved" && (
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
        )}

        {/* NAV SECTION: ABOUT US (1:1 FIGMA SPLIT COLLAGE LAYOUT) */}
        {navSection === "about" && (
          <section className="max-w-[1120px] mx-auto px-4 sm:px-6 py-14 sm:py-20 w-full">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
              {/* Left Editorial Copy */}
              <div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FEF3DC] text-[10px] font-extrabold tracking-[0.1em] uppercase text-[#B45309]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#F59E0B]" />
                  More Than Just Recipes
                </span>

                <h1 className="mt-4 text-3xl sm:text-[44px] font-extrabold text-[#111827] tracking-[-0.025em] leading-[1.1]">
                  Made for the
                  <br />
                  Everyday Filipino
                  <br />
                  Kitchen.
                </h1>

                <div className="mt-5 text-sm sm:text-[15px] font-bold text-[#111827]">
                  KusinApp started with a familiar question:
                  <div className="text-[#F59E0B] italic mt-0.5">&ldquo;Anong ulam natin?&rdquo;</div>
                </div>

                <p className="mt-4 text-[13.5px] text-[#6B7280] leading-relaxed max-w-[460px]">
                  We&apos;re building a simpler way to discover Filipino recipes, plan meals around
                  your needs, and find dishes that fit your time, budget, and everyday life.
                </p>

                <p className="mt-3 text-[13.5px] text-[#6B7280] leading-relaxed max-w-[460px]">
                  From familiar lutong-bahay favorites to flavors from across the Philippines,
                  KusinApp brings everything together in one place—so deciding what to cook feels
                  a little easier.
                </p>

                <div className="mt-7 pt-5 border-t border-[#EAE5DC] text-[10.5px] font-extrabold tracking-[0.18em] uppercase text-[#B45309]">
                  DISCOVER · PLAN · COOK · SHARE
                </div>
              </div>

              {/* Right: 3-Photo Overlapping Editorial Collage (1:1 Figma, verified Wikimedia photos) */}
              <div className="relative h-[340px] sm:h-[400px] flex items-center justify-center">
                {aboutPhotos[0] && (
                  <div className="w-[270px] sm:w-[320px] h-[250px] sm:h-[290px] rounded-[20px] overflow-hidden border-4 border-white shadow-[0_14px_36px_rgba(17,24,39,0.12)] translate-x-6 -translate-y-4">
                    <img
                      src={aboutPhotos[0].imageUrl}
                      alt={aboutPhotos[0].title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                {aboutPhotos[1] && (
                  <div className="absolute left-2 sm:left-4 top-10 w-[165px] sm:w-[200px] h-[165px] sm:h-[195px] rounded-[18px] overflow-hidden border-4 border-white shadow-[0_12px_28px_rgba(17,24,39,0.15)]">
                    <img
                      src={aboutPhotos[1].imageUrl}
                      alt={aboutPhotos[1].title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                {aboutPhotos[2] && (
                  <div className="absolute right-4 sm:right-6 bottom-2 w-[195px] sm:w-[235px] h-[125px] sm:h-[145px] rounded-[18px] overflow-hidden border-4 border-white shadow-[0_12px_28px_rgba(17,24,39,0.15)]">
                    <img
                      src={aboutPhotos[2].imageUrl}
                      alt={aboutPhotos[2].title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {/* NAV SECTION: ACCOUNT & PROFILE */}
        {navSection === "profile" && currentUser && (
          <div className="w-full max-w-[580px] mx-auto px-4 py-10">
            <div className="flex items-center justify-between gap-3 mb-5">
              <div>
                <h1 className="text-2xl font-extrabold text-[#111827]">Mabuhay, {first}!</h1>
                <p className="text-xs text-[#6B7280]">
                  Your KusinApp account, health metrics, and preferences.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigateSection("home")}
                className="h-9 px-4 rounded-full bg-white border border-[#E5E7EB] text-xs font-bold text-[#374151] cursor-pointer"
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
                className="w-full flex items-center justify-between gap-3 p-4 mb-4 rounded-2xl bg-[#FFFBF2] hover:bg-[#FEF3C7]/60 border border-[#F3E2BE] text-left transition-colors cursor-pointer"
              >
                <div>
                  <div className="text-xs font-extrabold text-[#111827]">
                    {userProfile?.onboardingCompleted
                      ? "Update Your Kusina Preferences"
                      : "Finish Setting Up Your Kusina"}
                  </div>
                  <div className="text-[11.5px] text-[#6B7280] mt-0.5">
                    Household size, cooking style, dietary restrictions, and health conditions.
                  </div>
                </div>
                <span className="text-lg font-bold text-[#D97706]">›</span>
              </button>
            )}

            <div className="bg-white border border-[#EFECE6] rounded-[22px] p-6 shadow-sm">
              <div className="divide-y divide-[#F3F0EA] text-xs sm:text-[13px]">
                <div className="flex justify-between py-3 gap-4">
                  <span className="text-[#6B7280]">Display Name</span>
                  <span className="font-bold text-[#111827]">{displayName}</span>
                </div>
                <div className="flex justify-between py-3 gap-4">
                  <span className="text-[#6B7280]">Email</span>
                  <span className="font-bold text-[#111827]">{currentUser.email}</span>
                </div>
                <div className="flex justify-between py-3 gap-4">
                  <span className="text-[#6B7280]">Saved Recipes</span>
                  <span className="font-bold text-[#D97706]">{savedCount} dishes</span>
                </div>
                {ob && (
                  <>
                    <div className="flex justify-between py-3 gap-4">
                      <span className="text-[#6B7280]">Profile Persona</span>
                      <span className="font-bold text-[#111827]">
                        {PERSONA_LABELS[ob.userPersona] || "—"}
                      </span>
                    </div>
                    <div className="flex justify-between py-3 gap-4">
                      <span className="text-[#6B7280]">Household</span>
                      <span className="font-bold text-[#111827]">{ob.householdSize} pax</span>
                    </div>
                    <div className="flex justify-between py-3 gap-4">
                      <span className="text-[#6B7280]">Cooking Style</span>
                      <span className="font-bold text-[#111827]">
                        {SKILL_LABELS[ob.cookingSkill] || capitalize(ob.cookingSkill)} ·{" "}
                        {ob.spiceLevel || "Mild"}
                      </span>
                    </div>
                    <div className="flex justify-between py-3 gap-4">
                      <span className="text-[#6B7280]">BMI / Daily BMR</span>
                      <span className="font-bold text-[#111827]">
                        {ob.bmi} ({ob.bmiCategory}) · ~{ob.bmr} kcal
                      </span>
                    </div>
                    <div className="flex justify-between py-3 gap-4">
                      <span className="text-[#6B7280]">Weight Goal</span>
                      <span className="font-bold text-[#111827]">
                        {GOAL_LABELS[ob.weightGoal] || capitalize(ob.weightGoal)}
                      </span>
                    </div>
                    <div className="flex justify-between py-3 gap-4">
                      <span className="text-[#6B7280]">Health Conditions</span>
                      <span className="font-bold text-[#111827] text-right">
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

      {/* 1:1 Figma Clean 4-Column Footer */}
      <footer className="bg-white border-t border-[#EFECE6] mt-auto">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-8 pt-10 pb-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1.1fr] gap-8">
          <div>
            <img
              src="/assets/kusinapp-logo-horizontal.png"
              alt="KusinApp"
              className="h-9 w-auto object-contain mb-3"
            />
            <p className="text-xs text-[#6B7280] leading-relaxed max-w-[260px]">
              Smart Filipino meal planning and recipe discovery, made for everyday kitchens.
            </p>
            <p className="text-[11px] text-[#9CA3AF] mt-1">Made for Filipino households.</p>
          </div>

          <div>
            <div className="text-xs font-extrabold text-[#111827] mb-3">Explore</div>
            <ul className="space-y-2 text-xs text-[#6B7280] list-none p-0 m-0">
              <li>
                <button
                  type="button"
                  onClick={() => handleExploreCatalog({})}
                  className="bg-transparent border-0 p-0 text-xs text-[#6B7280] hover:text-[#D97706] cursor-pointer"
                >
                  Browse All Recipes
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateSection("home")}
                  className="bg-transparent border-0 p-0 text-xs text-[#6B7280] hover:text-[#D97706] cursor-pointer"
                >
                  Anong Ulam Today?
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateSection("saved")}
                  className="bg-transparent border-0 p-0 text-xs text-[#6B7280] hover:text-[#D97706] cursor-pointer"
                >
                  Saved Recipes
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleExploreCatalog({})}
                  className="bg-transparent border-0 p-0 text-xs text-[#6B7280] hover:text-[#D97706] cursor-pointer"
                >
                  Flavors Across the Philippines
                </button>
              </li>
            </ul>
          </div>

          <div>
            <div className="text-xs font-extrabold text-[#111827] mb-3">KusinApp</div>
            <ul className="space-y-2 text-xs text-[#6B7280] list-none p-0 m-0">
              <li>
                <button
                  type="button"
                  onClick={() => navigateSection("about")}
                  className="bg-transparent border-0 p-0 text-xs text-[#6B7280] hover:text-[#D97706] cursor-pointer"
                >
                  About Us
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setMobileAppModalOpen(true)}
                  className="bg-transparent border-0 p-0 text-xs text-[#6B7280] hover:text-[#D97706] cursor-pointer"
                >
                  Mobile App
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => switchPortal("admin")}
                  className="bg-transparent border-0 p-0 text-xs text-[#6B7280] hover:text-[#D97706] cursor-pointer"
                >
                  Admin Portal
                </button>
              </li>
            </ul>
          </div>

          <div>
            <div className="text-xs font-extrabold text-[#111827] mb-3">Contact Us</div>
            <div className="space-y-1.5 text-xs text-[#6B7280]">
              <div>+63 918 457 6921</div>
              <div>kusinapphelpdesk@gmail.com</div>
            </div>
          </div>
        </div>

        <div className="border-t border-[#F3F0EA]">
          <div className="max-w-[1160px] mx-auto px-4 sm:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-[#9CA3AF]">
            <span>© 2026 KusinApp. Made for Filipino kitchens.</span>
            <div className="flex items-center gap-3">
              <span>Privacy</span>
              <span>·</span>
              <span>Terms</span>
            </div>
          </div>
        </div>
      </footer>

      {/* Auth Modal */}
      <AuthModal
        isOpen={authModal.isOpen}
        initialTab={authModal.initialTab}
        contextMessage={authModal.contextMessage}
        onClose={() => setAuthModal((p) => ({ ...p, isOpen: false }))}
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
          setNavSection("home");
          setFlowStep("setupIntro");
        }}
      />

      <ConfirmationModal
        isOpen={mobileAppModalOpen}
        onClose={() => setMobileAppModalOpen(false)}
        onConfirm={() => setMobileAppModalOpen(false)}
        title="Get the KusinApp Mobile App"
        message="Experience KusinApp on iOS and Android via Expo Go! Run `npx expo start` inside the `/mobile` directory and scan the QR code with your phone. Your account, saved recipes, and meal preferences sync in real time."
        confirmText="Got it"
        cancelText=""
      />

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