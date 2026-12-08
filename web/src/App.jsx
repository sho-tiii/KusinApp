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
  const [navSection, setNavSection] = useState("home"); // 'home' | 'catalog' | 'saved' | 'about' | 'profile'
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [currentUser, setCurrentUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [isLoadingProfile, setIsLoadingProfile] = useState(() => Boolean(auth));

  // Onboarding flow states: 'setupIntro' -> 'onboarding' -> 'allSet' -> 'home'
  const [flowStep, setFlowStep] = useState(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [mobileAppModalOpen, setMobileAppModalOpen] = useState(false);

  // Auth Modal state (Guest Log In / Sign Up / Save-Recipe Prompt)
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

  // Floating feedback banner (matches KusinApp toast feedback pattern)
  const [toastMessage, setToastMessage] = useState("");

  const showToast = useCallback((msg) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return undefined;
    const t = setTimeout(() => setToastMessage(""), 3200);
    return () => clearTimeout(t);
  }, [toastMessage]);

  // Subscribe to published recipes once for WebHome, RecipeCatalog, and SavedRecipes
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

  // Subscribe to signed-in user's saved recipes & custom collections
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
            .then(() => showToast(`Saved "${recipeToSave.title}" to your Kusina!`))
            .catch(() => {});
        }
        setIsLoadingProfile(true);
        try {
          const p = await getUserProfile(user.uid);
          setUserProfile(p);
          const isAdminRole = p?.role === "admin" || p?.role === "super_admin";
          setFlowStep((prev) => {
            if (prev === "onboarding" || prev === "allSet") {
              return prev;
            }
            if (isAdminRole) {
              return "home";
            }
            if (!p?.onboardingCompleted && !p?.onboardingSkipped) {
              return "setupIntro";
            }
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
    setAuthModal({ isOpen: true, initialTab, contextMessage });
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
          ? `Saved "${recipe.title}" to your Kusina!`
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
          ? "All Favorites"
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
    showToast("Collection deleted. Saved recipes moved to All Favorites.");
  };

  const handleExploreCatalog = (preset = null) => {
    setCatalogPreset(preset ? { ...preset, _ts: Date.now() } : { _ts: Date.now() });
    setNavSection("catalog");
    setMobileMenuOpen(false);
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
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
  // VIEW 1: ADMIN & SUPER ADMIN PORTAL (US-14, US-16, US-19, US-22, US-26, US-27)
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

  const navigateSection = (section) => {
    setNavSection(section);
    setMobileMenuOpen(false);
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const navLinks = [
    ["home", "Home"],
    ["catalog", "Recipe Catalog"],
    ["saved", "Saved Recipes"],
    ["about", "About Us"],
  ];

  // =========================================================================
  // VIEW 2: UNIFIED KUSINAPP WEB & COMPANION RECIPE PORTAL
  // =========================================================================
  return (
    <div className="flex-1 flex flex-col min-h-screen bg-[#FAF8F4]">
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-100 shadow-[0_2px_12px_rgba(16,24,40,0.03)]">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-8 h-20 flex items-center justify-between gap-3">
          {/* Left: KusinApp Horizontal Logo */}
          <button
            type="button"
            onClick={() => navigateSection("home")}
            className="border-0 bg-transparent p-0 flex items-center cursor-pointer"
          >
            <img
              src="/assets/kusinapp-logo-horizontal.png"
              alt="KusinApp"
              className="h-11 sm:h-14 w-auto object-contain block"
            />
          </button>

          {/* Center: Desktop Navigation Links (Consistent Title Case) */}
          <nav
            className="hidden md:flex items-center gap-8"
            aria-label="Primary Navigation"
          >
            {navLinks.map(([id, label]) => {
              const active = navSection === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => navigateSection(id)}
                  className={`border-0 bg-transparent p-0 text-[0.94rem] transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                    active
                      ? "font-extrabold text-amber-700"
                      : "font-semibold text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <span>{label}</span>
                  {id === "saved" && currentUser && savedCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10.5px] font-extrabold">
                      {savedCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right: Log In / User Pill + Unified Amber-Orange Get Mobile App Pill */}
          <div className="flex items-center gap-3 sm:gap-4">
            {!currentUser ? (
              <button
                type="button"
                onClick={() => openAuthModal("login")}
                className="h-10 px-4 rounded-full border border-slate-200 hover:border-amber-400 bg-white text-sm font-bold text-slate-700 hover:text-slate-900 transition-all cursor-pointer"
              >
                Log In
              </button>
            ) : (
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => navigateSection("profile")}
                  className={`border rounded-full pl-1.5 pr-3 py-1 flex items-center gap-2 transition-all cursor-pointer ${
                    navSection === "profile"
                      ? "bg-amber-50 border-amber-300"
                      : "bg-slate-50 border-slate-200 hover:border-amber-300"
                  }`}
                >
                  <span
                    className="grid place-items-center w-8 h-8 rounded-full bg-amber-100 text-amber-800 font-extrabold text-xs border border-amber-200"
                    aria-hidden="true"
                  >
                    {initials || "K"}
                  </span>
                  <span className="hidden sm:inline text-xs font-extrabold text-slate-900">
                    {first}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={confirmLogout}
                  className="hidden sm:inline border-0 bg-transparent p-0 text-xs font-bold text-slate-500 hover:text-red-600 transition-colors cursor-pointer"
                >
                  Sign Out
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobileAppModalOpen(true)}
              className="hidden sm:inline-flex h-11 px-5 rounded-full bg-amber-500 hover:bg-amber-600 text-white text-xs sm:text-sm font-extrabold items-center justify-center gap-2 shadow-[0_6px_16px_-4px_rgba(245,158,11,0.45)] transition-all cursor-pointer"
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="5" y="2" width="14" height="20" rx="2" ry="2" />
                <line x1="12" y1="18" x2="12.01" y2="18" />
              </svg>
              <span>Get Mobile App</span>
            </button>

            {/* Mobile Hamburger Button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
              className="md:hidden w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 grid place-items-center cursor-pointer"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
              >
                {mobileMenuOpen ? (
                  <>
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </>
                ) : (
                  <>
                    <line x1="3" y1="6" x2="21" y2="6" />
                    <line x1="3" y1="12" x2="21" y2="12" />
                    <line x1="3" y1="18" x2="21" y2="18" />
                  </>
                )}
              </svg>
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-100 bg-white px-4 py-3 flex flex-col gap-1.5 shadow-md">
            {navLinks.map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => navigateSection(id)}
                className={`w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-bold cursor-pointer flex items-center justify-between ${
                  navSection === id
                    ? "bg-amber-50 text-amber-800"
                    : "text-slate-700 hover:bg-slate-50"
                }`}
              >
                <span>{label}</span>
                {id === "saved" && currentUser && savedCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-xs font-extrabold">
                    {savedCount}
                  </span>
                )}
              </button>
            ))}
            {currentUser && (
              <button
                type="button"
                onClick={() => navigateSection("profile")}
                className={`w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-bold cursor-pointer ${
                  navSection === "profile"
                    ? "bg-amber-50 text-amber-800"
                    : "text-slate-700 hover:bg-slate-50"
                }`}
              >
                My Profile
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setMobileAppModalOpen(true);
              }}
              className="w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-bold text-amber-700 hover:bg-amber-50 cursor-pointer"
            >
              Get Mobile App
            </button>
            {currentUser && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  confirmLogout();
                }}
                className="w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-bold text-red-600 hover:bg-red-50 cursor-pointer"
              >
                Sign Out
              </button>
            )}
          </div>
        )}
      </header>

      {/* Quick Floating Feedback Banner */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-[9995] max-w-sm px-4 py-3 rounded-2xl bg-slate-900 text-white text-xs font-bold shadow-xl border border-slate-700 flex items-center gap-2.5 animate-scale-in"
        >
          <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      <main className="flex-1 flex flex-col justify-start items-center px-3 sm:px-6 py-6 sm:py-9">
        {/* Admin Return Shortcut Banner if signed in as Admin/Super Admin */}
        {currentUser && isAdminOrSuper && (
          <div className="w-full max-w-[1180px] mb-5 p-4 rounded-2xl bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-400">
                {userProfile?.role === "super_admin" ? "Super Admin Session" : "Admin Session"}
              </div>
              <div className="text-xs text-slate-200 mt-0.5">
                You are previewing the KusinApp Companion Web view.
              </div>
            </div>
            <button
              type="button"
              onClick={() => switchPortal("admin")}
              className="h-9 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold cursor-pointer"
            >
              Open Admin Portal →
            </button>
          </div>
        )}

        {/* =============================================================== */}
        {/* PROGRESSIVE ONBOARDING FLOW (For Newly Registered Users)        */}
        {/* =============================================================== */}
        {navSection === "home" && inOnboardingFlow && flowStep === "setupIntro" && (
          <div className="w-full max-w-[460px] bg-white border border-slate-200 rounded-3xl shadow-card p-6 sm:p-8 my-auto">
            <div className="flex justify-center mb-2">
              <img
                src="/assets/setup-kusina.png"
                alt="Set up your kusina"
                className="w-48 h-48 object-contain"
              />
            </div>

            <h1 className="text-2xl font-extrabold text-slate-900 text-center leading-snug">
              Let&apos;s set up your kusina,
              <br />
              {first}
            </h1>

            <div className="flex flex-col gap-2.5 my-5">
              {SETUP_ITEMS.map(([icon, title, desc]) => (
                <div
                  key={title}
                  className="flex items-center gap-3.5 p-3 rounded-2xl bg-slate-50 border border-slate-200/80"
                >
                  <div className="w-10 h-10 rounded-xl bg-white border border-slate-100 grid place-items-center shrink-0 text-slate-900">
                    {icon === "table" && (
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M3 10h18" />
                        <path d="M5 10v9" />
                        <path d="M19 10v9" />
                        <path d="M8 6h8" />
                        <path d="M12 6v4" />
                      </svg>
                    )}
                    {icon === "heart" && (
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
                      </svg>
                    )}
                    {icon === "taste" && (
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2" />
                        <path d="M7 2v20" />
                        <path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" />
                      </svg>
                    )}
                  </div>
                  <div>
                    <div className="text-sm font-bold text-slate-900">{title}</div>
                    <div className="text-xs text-slate-500 mt-0.5">{desc}</div>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setFlowStep("onboarding")}
              className="w-full h-14 py-3.5 bg-amber-500 hover:bg-amber-600 rounded-full text-base font-extrabold text-white shadow-[0_8px_20px_-4px_rgba(245,158,11,0.45)] transition-all cursor-pointer"
              style={{ minHeight: "54px" }}
            >
              START
            </button>
            <button
              type="button"
              onClick={handleSkipSetupLater}
              className="w-full mt-3 py-2 border-0 bg-transparent text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              I&apos;ll do this later
            </button>
          </div>
        )}

        {navSection === "home" && inOnboardingFlow && flowStep === "onboarding" && (
          <div className="w-full max-w-[540px] bg-white border border-slate-200 rounded-3xl shadow-card p-6 sm:p-8 my-auto">
            <Onboarding
              user={currentUser}
              initialData={{
                ...ob,
                gender: ob?.gender || userProfile?.gender || "",
              }}
              onComplete={async () => {
                await refreshProfile();
                setFlowStep("allSet");
              }}
              onCancel={() =>
                setFlowStep(
                  userProfile?.onboardingCompleted || userProfile?.onboardingSkipped
                    ? "home"
                    : "setupIntro"
                )
              }
            />
          </div>
        )}

        {navSection === "home" && inOnboardingFlow && flowStep === "allSet" && (
          <div className="w-full max-w-[460px] bg-white border border-slate-200 rounded-3xl shadow-card p-8 sm:p-10 text-center my-auto">
            <div className="relative w-36 h-36 mx-auto mb-6 flex items-center justify-center">
              <span className="absolute -top-1 left-4 w-2.5 h-2.5 rounded-full bg-red-500" />
              <span className="absolute top-1 right-3 w-3 h-3 rounded-full bg-amber-500" />
              <span className="absolute bottom-3 left-2 w-2.5 h-2.5 rounded-full bg-lime-500" />
              <span className="absolute bottom-2 right-5 w-2 h-2 rounded-full bg-orange-400" />
              <div className="w-28 h-28 rounded-full bg-amber-500 text-white text-5xl font-extrabold grid place-items-center shadow-md">
                ✓
              </div>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              You&apos;re All Set!
            </h1>
            <p className="text-sm text-slate-500 leading-relaxed mt-3 max-w-[320px] mx-auto">
              Your dietary preferences, cooking style, allergies, health conditions, and household details have been saved. Let&apos;s explore Filipino recipes tailored for you.
            </p>

            <button
              type="button"
              onClick={() => setFlowStep("home")}
              className="w-full h-14 py-3.5 mt-8 bg-amber-500 hover:bg-amber-600 rounded-full text-base font-extrabold text-white shadow-[0_8px_20px_-4px_rgba(245,158,11,0.45)] inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
              style={{ minHeight: "54px" }}
            >
              Go to Homepage →
            </button>
          </div>
        )}

        {/* =============================================================== */}
        {/* NAV SECTION: HOME LANDING & DISCOVERY (Guest & Logged-In)       */}
        {/* =============================================================== */}
        {navSection === "home" && !inOnboardingFlow && (
          <WebHome
            currentUser={currentUser}
            userProfile={userProfile}
            recipes={activeRecipes}
            loadingRecipes={loadingRecipes}
            savedRecipesMap={savedRecipesMap}
            collections={collections}
            onExploreCatalog={handleExploreCatalog}
            onOpenAuth={openAuthModal}
            onToggleSave={handleToggleSave}
            onAssignCollection={handleAssignCollection}
            onOpenProfile={() => navigateSection("profile")}
            onStartSetup={() => setFlowStep("setupIntro")}
            onOpenMobileModal={() => setMobileAppModalOpen(true)}
          />
        )}

        {/* =============================================================== */}
        {/* NAV SECTION: RECIPE CATALOG (US-04 Search-Focused Recipe DB)    */}
        {/* =============================================================== */}
        {navSection === "catalog" && (
          <RecipeCatalog
            key={catalogPreset?._ts || "default"}
            currentUser={currentUser}
            userProfile={userProfile}
            recipes={activeRecipes}
            loadingRecipes={loadingRecipes}
            usingStarterFallback={usingStarterFallback}
            dbError={recipesDbError}
            initialPreset={catalogPreset}
            savedRecipesMap={savedRecipesMap}
            collections={collections}
            onToggleSave={handleToggleSave}
            onAssignCollection={handleAssignCollection}
            onReturnHome={() => navigateSection("home")}
            onOpenAuth={openAuthModal}
          />
        )}

        {/* =============================================================== */}
        {/* NAV SECTION: SAVED RECIPES & COLLECTIONS                        */}
        {/* =============================================================== */}
        {navSection === "saved" && (
          <SavedRecipes
            currentUser={currentUser}
            recipes={activeRecipes}
            savedRecipesMap={savedRecipesMap}
            collections={collections}
            onOpenAuth={openAuthModal}
            onExploreCatalog={() => handleExploreCatalog({})}
            onToggleSave={handleToggleSave}
            onAssignCollection={handleAssignCollection}
            onCreateCollection={handleCreateCollection}
            onDeleteCollection={handleDeleteCollection}
          />
        )}

        {/* =============================================================== */}
        {/* NAV SECTION: ABOUT US                                           */}
        {/* =============================================================== */}
        {navSection === "about" && (
          <div className="w-full max-w-[860px] bg-white border border-slate-200 rounded-3xl shadow-card p-6 sm:p-10 my-auto">
            <div className="text-center max-w-[640px] mx-auto">
              <img
                src="/assets/welcome-family.png"
                alt="KusinApp Family Kitchen"
                className="w-48 h-48 object-contain mx-auto mb-4"
              />
              <div className="text-xs font-extrabold tracking-widest uppercase text-amber-700 mb-1.5">
                About KusinApp
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                Your Personal Digital Sous-Chef for the Filipino Kitchen
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed mt-3">
                KusinApp combines traditional Filipino home cooking with smart nutrition, budget awareness, and pantry management. Whether you are cooking solo or providing for an entire household, KusinApp computes your BMI and daily BMR while filtering authentic regional recipes around allergies, cooking preferences, and health conditions like hypertension, diabetes, high cholesterol, gout, and acid reflux.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 mt-7 text-left">
                {[
                  [
                    "Regional Filipino Recipes",
                    "Curated dishes across Luzon, Visayas, and Mindanao with transparent calorie and budget estimates.",
                  ],
                  [
                    "Health & Allergy Aware",
                    "Tailored filtering for dietary preferences, vegetable texture, spice levels, and 5 medical conditions.",
                  ],
                  [
                    "Cross-Platform Sync",
                    "Your profile, saved recipes, and meal preferences stay synced in real time across Web and Mobile.",
                  ],
                ].map(([heading, body]) => (
                  <div
                    key={heading}
                    className="p-4 rounded-2xl bg-[#FAF8F4] border border-slate-200/80"
                  >
                    <div className="text-sm font-extrabold text-slate-900">{heading}</div>
                    <p className="text-xs text-slate-600 leading-relaxed mt-1">{body}</p>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 mt-7">
                <button
                  type="button"
                  onClick={() => handleExploreCatalog({})}
                  className="h-11 px-6 rounded-full bg-amber-500 hover:bg-amber-600 text-white text-sm font-extrabold transition-all cursor-pointer"
                >
                  Explore Recipe Catalog →
                </button>
                <button
                  type="button"
                  onClick={() => navigateSection("home")}
                  className="h-11 px-6 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-extrabold transition-all cursor-pointer"
                >
                  Return to Home
                </button>
              </div>
            </div>
          </div>
        )}

        {/* =============================================================== */}
        {/* NAV SECTION: ACCOUNT & PROFILE                                  */}
        {/* =============================================================== */}
        {navSection === "profile" && currentUser && (
          <div className="w-full max-w-[580px] pb-8">
            <div className="flex items-center justify-between gap-3 mb-5">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-full bg-amber-100 border border-amber-200 grid place-items-center text-lg font-extrabold text-amber-800 shrink-0">
                  {first[0]?.toUpperCase() || "K"}
                </div>
                <div>
                  <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                    Mabuhay, {first}!
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-500">
                    Your digital sous-chef profile and preferences.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigateSection("home")}
                className="h-10 px-4 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-extrabold shrink-0 cursor-pointer"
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
                className="w-full flex items-center gap-3.5 p-4 mb-4 rounded-2xl bg-amber-50/90 hover:bg-amber-100/70 border border-amber-200 text-left transition-all cursor-pointer"
              >
                <div className="w-11 h-11 rounded-xl bg-amber-200/80 text-amber-800 grid place-items-center shrink-0">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <line x1="4" y1="21" x2="4" y2="14" />
                    <line x1="4" y1="10" x2="4" y2="3" />
                    <line x1="12" y1="21" x2="12" y2="12" />
                    <line x1="12" y1="8" x2="12" y2="3" />
                    <line x1="20" y1="21" x2="20" y2="16" />
                    <line x1="20" y1="12" x2="20" y2="3" />
                    <line x1="1" y1="14" x2="7" y2="14" />
                    <line x1="9" y1="8" x2="15" y2="8" />
                    <line x1="17" y1="16" x2="23" y2="16" />
                  </svg>
                </div>
                <div className="flex-1">
                  <div className="text-sm font-extrabold text-slate-900">
                    {userProfile?.onboardingCompleted
                      ? "Update Your Kusina Preferences"
                      : "Finish Setting Up Your Kusina"}
                  </div>
                  <div className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                    Customize household size, cooking style, dietary restrictions, comorbidities, and health goals.
                  </div>
                </div>
                <span className="text-xl font-bold text-amber-700">›</span>
              </button>
            )}

            <div className="bg-white border border-slate-200 rounded-3xl shadow-card p-6 sm:p-7">
              <div className="w-16 h-16 rounded-full bg-amber-100 border-2 border-amber-200 grid place-items-center text-2xl font-extrabold text-amber-800 mx-auto mb-2.5">
                {first[0]?.toUpperCase() || "K"}
              </div>
              <h2 className="text-lg font-extrabold text-slate-900 text-center mb-4">
                KusinApp Profile
              </h2>

              <div className="divide-y divide-slate-200 text-sm">
                <div className="flex justify-between py-3 gap-4">
                  <span className="text-slate-500">Display Name</span>
                  <span className="font-bold text-slate-900 text-right">{displayName}</span>
                </div>
                <div className="flex justify-between py-3 gap-4">
                  <span className="text-slate-500">Email</span>
                  <span className="font-bold text-slate-900 text-right">{currentUser.email}</span>
                </div>
                <div className="flex justify-between py-3 gap-4">
                  <span className="text-slate-500">Saved Recipes</span>
                  <span className="font-bold text-amber-700 text-right">
                    {savedCount} {savedCount === 1 ? "dish" : "dishes"}
                  </span>
                </div>
                {ob && (
                  <>
                    <div className="flex justify-between py-3 gap-4">
                      <span className="text-slate-500">Profile Persona</span>
                      <span className="font-bold text-slate-900 text-right">
                        {PERSONA_LABELS[ob.userPersona] || "—"}
                      </span>
                    </div>
                    <div className="flex justify-between py-3 gap-4">
                      <span className="text-slate-500">Household</span>
                      <span className="font-bold text-slate-900 text-right">
                        {ob.householdSize} {ob.householdSize > 1 ? "people" : "person"}
                      </span>
                    </div>
                    <div className="flex justify-between py-3 gap-4">
                      <span className="text-slate-500">Cooking Style</span>
                      <span className="font-bold text-slate-900 text-right">
                        {SKILL_LABELS[ob.cookingSkill] || capitalize(ob.cookingSkill)} ·{" "}
                        {ob.vegTexture || "Balanced"} Veg · {ob.spiceLevel || "Mild"}
                      </span>
                    </div>
                    {Array.isArray(ob.preferredMethods) && ob.preferredMethods.length > 0 && (
                      <div className="flex justify-between py-3 gap-4">
                        <span className="text-slate-500">Favorite Methods</span>
                        <span className="font-bold text-slate-900 text-right">
                          {ob.preferredMethods.join(", ")}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between py-3 gap-4">
                      <span className="text-slate-500">Age &amp; Biological Sex</span>
                      <span className="font-bold text-slate-900 text-right">
                        {ob.age} yrs · {ob.gender === "other" ? "Neutral" : capitalize(ob.gender)}
                      </span>
                    </div>
                    <div className="flex justify-between py-3 gap-4">
                      <span className="text-slate-500">Height &amp; Weight</span>
                      <span className="font-bold text-slate-900 text-right">
                        {ob.heightCm} cm · {ob.weightKg} kg
                      </span>
                    </div>
                    <div className="flex justify-between py-3 gap-4">
                      <span className="text-slate-500">BMI</span>
                      <span className="font-bold text-slate-900 text-right">
                        {ob.bmi} ({ob.bmiCategory})
                      </span>
                    </div>
                    <div className="flex justify-between py-3 gap-4">
                      <span className="text-slate-500">Daily BMR</span>
                      <span className="font-bold text-slate-900 text-right">~{ob.bmr} kcal</span>
                    </div>
                    <div className="flex justify-between py-3 gap-4">
                      <span className="text-slate-500">Weight Goal</span>
                      <span className="font-bold text-slate-900 text-right">
                        {GOAL_LABELS[ob.weightGoal] || capitalize(ob.weightGoal)}
                      </span>
                    </div>
                    <div className="flex justify-between py-3 gap-4">
                      <span className="text-slate-500">Allergies &amp; Diet</span>
                      <span className="font-bold text-slate-900 text-right">
                        {Array.isArray(ob.dietaryRestrictions) && ob.dietaryRestrictions.length
                          ? ob.dietaryRestrictions.join(", ")
                          : "None"}
                      </span>
                    </div>
                    <div className="flex justify-between py-3 gap-4">
                      <span className="text-slate-500">Health Conditions</span>
                      <span className="font-bold text-slate-900 text-right">
                        {(ob.comorbidities || ["none"])
                          .map((c) => CONDITION_LABELS[c] || c)
                          .join(", ")}
                      </span>
                    </div>
                  </>
                )}
                <div className="flex justify-between py-3 gap-4">
                  <span className="text-slate-500">Realtime Sync</span>
                  <span className="font-bold text-emerald-600 text-right">
                    Connected (asia-southeast1)
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={confirmLogout}
                className="w-full h-12 mt-5 rounded-full bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 font-bold text-sm transition-all cursor-pointer"
              >
                Sign Out
              </button>
            </div>
          </div>
        )}
      </main>

      <footer className="text-center text-xs text-slate-400 py-5 px-4 border-t border-slate-200 bg-white flex flex-col sm:flex-row items-center justify-center gap-3">
        <span>© 2026 KusinApp · Lasang Pinoy sa Bawat Luto.</span>
        <span className="hidden sm:inline text-slate-300">·</span>
        <button
          type="button"
          onClick={() => switchPortal("admin")}
          className="border-0 bg-transparent p-0 text-xs font-semibold text-slate-400 hover:text-amber-700 cursor-pointer"
        >
          Admin Portal
        </button>
      </footer>

      {/* Auth Modal (Guest Sign In / Sign Up / Save Recipe Prompt) */}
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
            setUserProfile((prev) => ({
              ...(prev || {}),
              gender: selectedGender,
            }));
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
        message="Experience KusinApp on iOS and Android via Expo Go! Run `npx expo start` inside the `/mobile` directory and scan the QR code with your iPhone Camera or Android Expo Go app. Your account, saved recipes, health metrics, allergies, and cooking style sync automatically in real time."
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