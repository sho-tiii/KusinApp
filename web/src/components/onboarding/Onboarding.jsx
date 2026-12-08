import { useState, useMemo } from "react";
import { calculateBMI, calculateBMR, saveUserOnboarding } from "../../services/authService";
import { COOKING_METHODS, SPICE_LEVELS, VEG_TEXTURES } from "../../data/starterRecipes";
import ConfirmationModal from "../common/ConfirmationModal";
import useModalFocusTrap from "../../hooks/useModalFocusTrap";

const HOUSEHOLDS = [
  {
    id: "just_me",
    title: "Just me",
    desc: "Meals and portions for one",
    image: "/assets/cook-just-me.png",
  },
  {
    id: "for_two",
    title: "For two",
    desc: "Meals and portions for a pair",
    image: "/assets/cook-for-two.png",
  },
  {
    id: "family",
    title: "My family",
    desc: "Meals for the whole household",
    image: "/assets/cook-family.png",
  },
];

const GOALS = [
  { id: "get_inspired", label: "Get inspired", icon: "lightbulb" },
  { id: "learn_to_cook", label: "Learn to cook", icon: "chef" },
  { id: "save_money", label: "Save money", icon: "piggy" },
  { id: "less_waste", label: "Less food waste", icon: "trash" },
  { id: "eat_healthy", label: "Eat healthy", icon: "carrot" },
  { id: "quick_easy", label: "Quick and easy", icon: "clock" },
];

const DIETS = [
  "No Pork",
  "Halal",
  "Peanut-free",
  "Dairy-free",
  "Vegetarian",
  "Seafood-free",
  "Egg-free",
];

const COMORBIDITIES = [
  { id: "none", label: "None" },
  { id: "hypertension", label: "Hypertension (Low Sodium)" },
  { id: "diabetes", label: "Diabetes (Low Sugar)" },
  { id: "high_cholesterol", label: "High Cholesterol (Low Fat)" },
  { id: "hyperuricemia_gout", label: "Gout (Low Purine)" },
  { id: "gerd_acid_reflux", label: "Acid Reflux / GERD" },
];

const COOKING_SKILLS = [
  { id: "beginner", label: "Beginner", desc: "Simple steps & everyday staples" },
  { id: "intermediate", label: "Home Cook", desc: "Comfortable with classic Pinoy ulam" },
  { id: "advanced", label: "Confident", desc: "Loves regional & multi-step dishes" },
];

const VEG_TEXTURE_DESC = {
  "Crisp-Tender": "Lightly cooked with fresh crunch",
  Balanced: "Tender yet holds shape well",
  Soft: "Well-cooked and comforting",
};

const WEIGHT_GOALS = [
  { id: "maintain", label: "Maintain", icon: "scale" },
  { id: "gain", label: "Gain", icon: "trend" },
  { id: "lose", label: "Lose", icon: "flame" },
];

const LIMITS = {
  age: { min: 10, max: 120, step: 1, defaultVal: 25, label: "Age", unit: "yrs", integerOnly: true },
  heightCm: { min: 50, max: 250, step: 1, defaultVal: 165, label: "Height", unit: "cm" },
  weightKg: { min: 20, max: 300, step: 1, defaultVal: 60, label: "Weight", unit: "kg" },
};

function VectorIcon({ name, active }) {
  const stroke = active ? "#B45309" : "#57534E";
  const shared = {
    width: name === "female" || name === "male" || name === "neutral" ? 20 : 22,
    height: name === "female" || name === "male" || name === "neutral" ? 20 : 22,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke,
    strokeWidth: "2",
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": "true",
  };

  switch (name) {
    case "lightbulb":
      return (
        <svg {...shared}>
          <path d="M9 18h6" />
          <path d="M10 22h4" />
          <path d="M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14" />
        </svg>
      );
    case "chef":
      return (
        <svg {...shared}>
          <path d="M6 13.87A4 4 0 0 1 7.41 6a5.11 5.11 0 0 1 1.05-1.54 5 5 0 0 1 7.08 0A5.11 5.11 0 0 1 16.59 6 4 4 0 0 1 18 13.87V21H6Z" />
          <line x1="6" y1="17" x2="18" y2="17" />
        </svg>
      );
    case "piggy":
      return (
        <svg {...shared}>
          <path d="M19 5c-1.5 0-2.8 1.4-3 2-3.5-1.5-11-.3-11 5 0 1.8 0 3 2 4.5V20h4v-2h3v2h4v-4c1-.5 1.7-1 2-2h2v-4h-2c0-1-.5-1.5-1-2V5z" />
          <path d="M2 9v1c0 1.1.9 2 2 2h1" />
          <path d="M16 11h.01" />
        </svg>
      );
    case "trash":
      return (
        <svg {...shared}>
          <path d="M3 6h18" />
          <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
          <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
        </svg>
      );
    case "carrot":
      return (
        <svg {...shared}>
          <path d="M2.27 21.7s9.87-3.5 12.73-6.36a4.5 4.5 0 0 0-6.36-6.37C5.77 11.84 2.27 21.7 2.27 21.7z" />
          <path d="M15.4 6.5 17 5" />
          <path d="m18 8 2-1" />
          <path d="M15 2v3" />
        </svg>
      );
    case "clock":
      return (
        <svg {...shared}>
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 6 12 12 16 14" />
        </svg>
      );
    case "female":
      return (
        <svg {...shared}>
          <circle cx="12" cy="9" r="6" />
          <path d="M12 15v7" />
          <path d="M9 19h6" />
        </svg>
      );
    case "male":
      return (
        <svg {...shared}>
          <circle cx="10" cy="14" r="6" />
          <path d="M20 4l-5.5 5.5" />
          <path d="M15 4h5v5" />
        </svg>
      );
    case "neutral":
      return (
        <svg {...shared}>
          <circle cx="12" cy="12" r="7" />
          <line x1="9" y1="12" x2="15" y2="12" />
        </svg>
      );
    case "scale":
      return (
        <svg {...shared} width={18} height={18}>
          <path d="M12 3v18" />
          <path d="M5 7h14" />
          <path d="M5 7l-3 7h6l-3-7Z" />
          <path d="M19 7l-3 7h6l-3-7Z" />
          <path d="M8 21h8" />
        </svg>
      );
    case "trend":
      return (
        <svg {...shared} width={18} height={18}>
          <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
          <polyline points="16 7 22 7 22 13" />
        </svg>
      );
    case "flame":
      return (
        <svg {...shared} width={18} height={18}>
          <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
        </svg>
      );
    default:
      return null;
  }
}

export default function Onboarding({
  user,
  initialData,
  initialGender = "",
  onComplete,
  onCancel,
  onSkip,
}) {
  const exitHandler = onCancel || onSkip;
  const [step, setStep] = useState(1);

  // Step 1
  const [household, setHousehold] = useState(initialData?.household || "");
  // Step 2
  const [goals, setGoals] = useState(Array.isArray(initialData?.goals) ? initialData.goals : []);
  const [dietaryRestrictions, setDietaryRestrictions] = useState(
    Array.isArray(initialData?.dietaryRestrictions) ? initialData.dietaryRestrictions : []
  );
  const [comorbidities, setComorbidities] = useState(
    Array.isArray(initialData?.comorbidities) ? initialData.comorbidities : []
  );
  // Step 3 (US-03 Detailed Cooking Preferences)
  const [cookingSkill, setCookingSkill] = useState(initialData?.cookingSkill || "");
  const [vegTexture, setVegTexture] = useState(initialData?.vegTexture || "");
  const [spiceLevel, setSpiceLevel] = useState(initialData?.spiceLevel || "");
  const [preferredMethods, setPreferredMethods] = useState(
    Array.isArray(initialData?.preferredMethods) ? initialData.preferredMethods : []
  );
  // Step 4 (Health Goals) — honor initialGender passed from registration
  const [gender, setGender] = useState(initialData?.gender || initialGender || "");
  const [age, setAge] = useState(initialData?.age ? String(initialData.age) : "");
  const [heightCm, setHeightCm] = useState(
    initialData?.heightCm ? String(initialData.heightCm) : ""
  );
  const [weightKg, setWeightKg] = useState(
    initialData?.weightKg ? String(initialData.weightKg) : ""
  );
  const [weightGoal, setWeightGoal] = useState(initialData?.weightGoal || "");

  // Metric editor modal state
  const [editingField, setEditingField] = useState(null);
  const [editorText, setEditorText] = useState("");
  const [errorModal, setErrorModal] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const metricModalRef = useModalFocusTrap({
    isOpen: Boolean(editingField),
    onClose: () => setEditingField(null),
  });

  const { bmi } = useMemo(() => calculateBMI(heightCm, weightKg), [heightCm, weightKg]);
  const estimatedBMR = useMemo(
    () => (gender ? calculateBMR(weightKg, heightCm, age, gender) : 0),
    [weightKg, heightCm, age, gender]
  );

  const range = !bmi
    ? { label: "Enter height & weight", color: "#57534E" }
    : bmi < 18.5
    ? { label: "Underweight", color: "#1D4ED8" }
    : bmi < 25
    ? { label: "Healthy range", color: "#15803D" }
    : bmi < 30
    ? { label: "Overweight", color: "#B45309" }
    : { label: "Obese", color: "#DC2626" };

  const toggleItem = (setList, id) => {
    setList((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleComorbidity = (id) => {
    if (id === "none") {
      setComorbidities((prev) => (prev.includes("none") ? [] : ["none"]));
      return;
    }
    setComorbidities((prev) => {
      const withoutNone = prev.filter((c) => c !== "none");
      return withoutNone.includes(id)
        ? withoutNone.filter((c) => c !== id)
        : [...withoutNone, id];
    });
  };

  const openMetricEditor = (field) => {
    const lim = LIMITS[field];
    const currentVal = field === "age" ? age : field === "heightCm" ? heightCm : weightKg;
    setEditorText(currentVal ? String(currentVal) : String(lim.defaultVal));
    setEditingField(field);
  };

  const saveMetricEditor = () => {
    if (!editingField) return;
    const lim = LIMITS[editingField];
    const parsed = lim.integerOnly ? parseInt(editorText, 10) : parseFloat(editorText);
    const num = Number.isNaN(parsed) ? 0 : parsed;
    if (num < lim.min || num > lim.max) return;
    if (editingField === "age") setAge(String(num));
    if (editingField === "heightCm") setHeightCm(String(num));
    if (editingField === "weightKg") setWeightKg(String(num));
    setEditingField(null);
  };

  const handleBack = () => {
    if (step === 1) {
      if (typeof exitHandler === "function") exitHandler();
    } else {
      setStep((s) => s - 1);
    }
  };

  const handleContinue = async () => {
    if (step === 1) {
      if (!household) {
        setErrorModal({
          title: "Select Your Household",
          message: "Please choose who you are cooking for before continuing.",
        });
        return;
      }
      setStep(2);
      return;
    }

    if (step === 2) {
      setStep(3);
      return;
    }

    if (step === 3) {
      if (!cookingSkill || !vegTexture || !spiceLevel) {
        setErrorModal({
          title: "Complete Your Cooking Style",
          message:
            "Please select your cooking skill level, vegetable texture preference, and spice tolerance so we can personalize your recipes.",
        });
        return;
      }
      setStep(4);
      return;
    }

    if (!gender) {
      setErrorModal({
        title: "Biological Sex Required",
        message: "Please select an option so we can estimate your daily calorie baseline.",
      });
      return;
    }
    if (!age || !heightCm || !weightKg) {
      setErrorModal({
        title: "Body Metrics Required",
        message: "Please click Age, Height, and Weight to enter your body measurements.",
      });
      return;
    }
    if (!weightGoal) {
      setErrorModal({
        title: "Select a Weight Goal",
        message: "Please choose whether you want to Maintain, Gain, or Lose weight.",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await saveUserOnboarding(user.uid, {
        household,
        goals,
        dietaryRestrictions,
        comorbidities,
        cookingSkill,
        vegTexture,
        spiceLevel,
        preferredMethods,
        gender,
        age,
        heightCm,
        weightKg,
        weightGoal,
      });
      if (typeof onComplete === "function") onComplete(result);
    } catch (err) {
      setErrorModal({
        title: "Couldn't Save Profile",
        message: err.message || "Failed to save onboarding. Please try again.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const BMI_MIN = 14;
  const BMI_MAX = 40;
  const bmiPct = bmi
    ? Math.min(100, Math.max(0, ((bmi - BMI_MIN) / (BMI_MAX - BMI_MIN)) * 100))
    : 0;

  const activeLim = editingField ? LIMITS[editingField] : null;
  const editorNum = activeLim?.integerOnly ? parseInt(editorText, 10) || 0 : parseFloat(editorText) || 0;
  const editorValid = activeLim
    ? editorNum >= activeLim.min && editorNum <= activeLim.max
    : false;

  return (
    <div className="w-full">
      {/* Top Bar */}
      <div className="flex items-center justify-between mb-6">
        <button
          type="button"
          onClick={handleBack}
          className="w-10 h-10 rounded-full bg-[#FAF7F2] border border-[#EAE4D8] hover:bg-[#F5EFE3] text-[#1C1917] grid place-items-center transition-colors cursor-pointer"
          aria-label={step === 1 ? "Exit setup" : "Go to previous step"}
        >
          <span className="text-lg font-bold leading-none" aria-hidden="true">‹</span>
        </button>

        <div className="flex flex-col items-end">
          <span className="text-xs font-semibold text-[#57534E] tabular-nums">
            Step {step} of 4
          </span>
          <div className="flex items-center gap-1.5 mt-1.5" aria-hidden="true">
            {[1, 2, 3, 4].map((i) => (
              <span
                key={i}
                className={`h-1.5 rounded-full transition-[width,background-color] duration-200 ${
                  i <= step ? "w-6 bg-[#F59E0B]" : "w-3 bg-[#EAE4D8]"
                }`}
              />
            ))}
          </div>
        </div>
      </div>

      {/* STEP 1: WHO ARE YOU COOKING FOR? */}
      {step === 1 && (
        <div className="motion-panel">
          <h1 className="text-2xl font-display font-bold text-[#1C1917] text-center tracking-tight">
            Who are you cooking for?
          </h1>
          <p className="mt-1.5 mb-6 text-sm text-[#57534E] text-center leading-relaxed">
            Help us customize homestyle recipes and portion sizes for your home.
          </p>

          <div className="flex flex-col gap-3">
            {HOUSEHOLDS.map((h) => {
              const sel = household === h.id;
              return (
                <button
                  key={h.id}
                  type="button"
                  aria-pressed={sel}
                  onClick={() => setHousehold(h.id)}
                  className={`w-full flex items-center gap-4 p-3.5 rounded-2xl border text-left transition-[border-color,background-color] cursor-pointer ${
                    sel
                      ? "border-[#F59E0B] bg-[#FDF8EE] ring-1 ring-[#F59E0B]"
                      : "border-[#EAE4D8] bg-white hover:border-[#D6CEC0]"
                  }`}
                >
                  <div className="w-20 h-20 rounded-xl bg-[#FAF7F2] border border-[#EAE4D8] grid place-items-center shrink-0 overflow-hidden">
                    <img
                      src={h.image}
                      alt=""
                      className="w-16 h-16 object-contain"
                    />
                  </div>
                  <div className="flex-1">
                    <div className="text-lg font-display font-bold text-[#1C1917]">{h.title}</div>
                    <div className="text-xs text-[#57534E] mt-0.5 leading-relaxed">{h.desc}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* STEP 2: GOALS, ALLERGIES & COMORBIDITIES */}
      {step === 2 && (
        <div className="motion-panel">
          <h1 className="text-2xl font-display font-bold text-[#1C1917] tracking-tight">
            Set your goals &amp; diet
          </h1>
          <p className="mt-1.5 mb-5 text-sm text-[#57534E] leading-relaxed">
            Tailor your Filipino meal plans to your eating profile, allergies, and health needs.
          </p>

          <div className="grid grid-cols-2 gap-2.5 mb-5">
            {GOALS.map((g) => {
              const sel = goals.includes(g.id);
              return (
                <button
                  key={g.id}
                  type="button"
                  aria-pressed={sel}
                  onClick={() => toggleItem(setGoals, g.id)}
                  className={`min-h-[92px] py-3 rounded-xl border flex flex-col items-center justify-center gap-2 transition-[border-color,background-color] cursor-pointer ${
                    sel
                      ? "border-[#F59E0B] bg-[#FDF8EE] ring-1 ring-[#F59E0B]"
                      : "border-[#EAE4D8] bg-white hover:border-[#D6CEC0]"
                  }`}
                >
                  <VectorIcon name={g.icon} active={sel} />
                  <span
                    className={`text-[13px] ${
                      sel ? "font-bold text-[#1C1917]" : "font-semibold text-[#57534E]"
                    }`}
                  >
                    {g.label}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="text-xs font-bold text-[#1C1917] mb-2">
            Dietary restrictions &amp; allergies
          </div>
          <div className="flex flex-wrap gap-2 mb-5">
            {DIETS.map((d) => {
              const sel = dietaryRestrictions.includes(d);
              return (
                <button
                  key={d}
                  type="button"
                  aria-pressed={sel}
                  onClick={() => toggleItem(setDietaryRestrictions, d)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                    sel
                      ? "border-[#F59E0B] bg-[#FDF8EE] text-[#92400E] font-bold"
                      : "border-[#EAE4D8] bg-white text-[#1C1917] hover:border-[#D6CEC0]"
                  }`}
                >
                  {sel && <span aria-hidden="true" className="text-[#B45309] font-extrabold">✓</span>}
                  <span>{d}</span>
                </button>
              );
            })}
          </div>

          <div className="text-xs font-bold text-[#1C1917] mb-2">
            Health conditions (comorbidities)
          </div>
          <div className="flex flex-wrap gap-2">
            {COMORBIDITIES.map((c) => {
              const sel = comorbidities.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={sel}
                  onClick={() => toggleComorbidity(c.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                    sel
                      ? "border-[#F59E0B] bg-[#FDF8EE] text-[#92400E] font-bold"
                      : "border-[#EAE4D8] bg-white text-[#1C1917] hover:border-[#D6CEC0]"
                  }`}
                >
                  {sel && <span aria-hidden="true" className="text-[#B45309] font-extrabold">✓</span>}
                  <span>{c.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* STEP 3: YOUR COOKING STYLE */}
      {step === 3 && (
        <div className="motion-panel">
          <h1 className="text-2xl font-display font-bold text-[#1C1917] tracking-tight">
            Your cooking style
          </h1>
          <p className="mt-1.5 mb-5 text-sm text-[#57534E] leading-relaxed">
            Tell us how you like your vegetables cooked, spice comfort, and favorite methods.
          </p>

          <div className="text-xs font-bold text-[#1C1917] mb-2">
            Cooking experience
          </div>
          <div className="grid grid-cols-3 gap-2 mb-5">
            {COOKING_SKILLS.map((sk) => {
              const sel = cookingSkill === sk.id;
              return (
                <button
                  key={sk.id}
                  type="button"
                  aria-pressed={sel}
                  onClick={() => setCookingSkill(sk.id)}
                  className={`p-3 rounded-xl border text-left transition-[border-color,background-color] cursor-pointer ${
                    sel
                      ? "border-[#F59E0B] bg-[#FDF8EE] ring-1 ring-[#F59E0B]"
                      : "border-[#EAE4D8] bg-white hover:border-[#D6CEC0]"
                  }`}
                >
                  <div className={`text-xs font-bold ${sel ? "text-[#92400E]" : "text-[#1C1917]"}`}>
                    {sk.label}
                  </div>
                  <div className="text-[11px] text-[#57534E] mt-0.5 leading-snug">{sk.desc}</div>
                </button>
              );
            })}
          </div>

          <div className="text-xs font-bold text-[#1C1917] mb-2">
            Vegetable tenderness
          </div>
          <div className="grid grid-cols-3 gap-2 mb-5">
            {VEG_TEXTURES.map((tex) => {
              const sel = vegTexture === tex;
              return (
                <button
                  key={tex}
                  type="button"
                  aria-pressed={sel}
                  onClick={() => setVegTexture(tex)}
                  className={`p-3 rounded-xl border text-left transition-[border-color,background-color] cursor-pointer ${
                    sel
                      ? "border-[#F59E0B] bg-[#FDF8EE] ring-1 ring-[#F59E0B]"
                      : "border-[#EAE4D8] bg-white hover:border-[#D6CEC0]"
                  }`}
                >
                  <div className={`text-xs font-bold ${sel ? "text-[#92400E]" : "text-[#1C1917]"}`}>
                    {tex}
                  </div>
                  <div className="text-[11px] text-[#57534E] mt-0.5 leading-snug">
                    {VEG_TEXTURE_DESC[tex]}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="text-xs font-bold text-[#1C1917] mb-2">
            Spice tolerance
          </div>
          <div className="grid grid-cols-3 gap-2 mb-5">
            {SPICE_LEVELS.map((sp) => {
              const sel = spiceLevel === sp;
              return (
                <button
                  key={sp}
                  type="button"
                  aria-pressed={sel}
                  onClick={() => setSpiceLevel(sp)}
                  className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                    sel
                      ? "border-[#F59E0B] bg-[#FDF8EE] text-[#92400E] ring-1 ring-[#F59E0B]"
                      : "border-[#EAE4D8] bg-white text-[#1C1917] hover:border-[#D6CEC0]"
                  }`}
                >
                  {sp}
                </button>
              );
            })}
          </div>

          <div className="text-xs font-bold text-[#1C1917] mb-2">
            Preferred cooking methods <span className="font-normal text-[#57534E]">(optional)</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {COOKING_METHODS.map((m) => {
              const sel = preferredMethods.includes(m);
              return (
                <button
                  key={m}
                  type="button"
                  aria-pressed={sel}
                  onClick={() => toggleItem(setPreferredMethods, m)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                    sel
                      ? "border-[#F59E0B] bg-[#FDF8EE] text-[#92400E] font-bold"
                      : "border-[#EAE4D8] bg-white text-[#1C1917] hover:border-[#D6CEC0]"
                  }`}
                >
                  {sel && <span aria-hidden="true" className="text-[#B45309] font-extrabold">✓</span>}
                  <span>{m}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* STEP 4: HEALTH GOALS & BMI/BMR */}
      {step === 4 && (
        <div className="motion-panel">
          <h1 className="text-2xl font-display font-bold text-[#1C1917] tracking-tight">
            Set your health goals
          </h1>
          <p className="mt-1.5 mb-5 text-sm text-[#57534E] leading-relaxed">
            We&apos;ll estimate your daily calorie baseline. You can change this anytime.
          </p>

          <div className="grid grid-cols-3 gap-2.5 mb-3">
            {[
              ["female", "Female", "female"],
              ["male", "Male", "male"],
              ["other", "Neutral", "neutral"],
            ].map(([id, label, icon]) => {
              const sel = gender === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={sel}
                  onClick={() => setGender(id)}
                  className={`min-h-[92px] py-3 rounded-xl border flex flex-col items-center justify-center transition-[border-color,background-color] cursor-pointer ${
                    sel
                      ? "border-[#F59E0B] bg-[#FDF8EE] ring-1 ring-[#F59E0B]"
                      : "border-[#EAE4D8] bg-white hover:border-[#D6CEC0]"
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-full grid place-items-center mb-1.5 ${
                      sel ? "bg-[#FEF3C7]" : "bg-[#FAF7F2]"
                    }`}
                  >
                    <VectorIcon name={icon} active={sel} />
                  </div>
                  <span className={`text-xs font-bold ${sel ? "text-[#92400E]" : "text-[#1C1917]"}`}>
                    {label}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-3 gap-2.5 mb-3">
            {[
              ["age", "Age", "yrs", age],
              ["heightCm", "Height", "cm", heightCm],
              ["weightKg", "Weight", "kg", weightKg],
            ].map(([key, label, unit, val]) => {
              const hasVal = Boolean(val);
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => openMetricEditor(key)}
                  className={`min-h-[76px] py-3 rounded-xl border flex flex-col items-center justify-center transition-[border-color,background-color] cursor-pointer ${
                    hasVal
                      ? "border-[#F59E0B] bg-[#FDF8EE]"
                      : "border-[#EAE4D8] bg-white hover:border-[#D6CEC0]"
                  }`}
                >
                  <span className="text-xs font-semibold text-[#57534E]">
                    {label}
                  </span>
                  <span
                    className={`text-xl font-bold mt-1 tabular-nums ${
                      hasVal ? "text-[#1C1917]" : "text-[#78716C]"
                    }`}
                  >
                    {hasVal ? val : "—"}{" "}
                    <span className="text-xs font-medium text-[#57534E]">{unit}</span>
                  </span>
                </button>
              );
            })}
          </div>

          <div className="p-4 rounded-xl border border-[#EAE4D8] bg-white mb-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs text-[#57534E] font-medium tabular-nums">
                  Your BMI {estimatedBMR > 0 ? `· ~${estimatedBMR} kcal/day` : ""}
                </div>
                <div className="text-2xl font-display font-bold text-[#1C1917] mt-0.5 tabular-nums">
                  {bmi || "—"}
                </div>
              </div>
              <div className="text-right">
                <span className="text-xs font-bold" style={{ color: range.color }}>
                  ● {range.label}
                </span>
              </div>
            </div>

            <div className="relative mt-4">
              {bmi > 0 && (
                <div
                  className="absolute -top-3.5 text-xs font-bold text-[#1C1917] transition-[left] duration-300"
                  style={{ left: `calc(${bmiPct}% - 5px)` }}
                  aria-hidden="true"
                >
                  ▾
                </div>
              )}
              <div className="flex h-2 rounded-full overflow-hidden gap-0.5">
                <div style={{ flex: 4.5 }} className="bg-blue-200" />
                <div style={{ flex: 6.5 }} className="bg-emerald-600" />
                <div style={{ flex: 5 }} className="bg-[#F59E0B]" />
                <div style={{ flex: 10 }} className="bg-red-600" />
              </div>
              <div className="flex text-[11px] text-[#57534E] text-center mt-1.5">
                <span style={{ flex: 4.5 }}>Under</span>
                <span
                  style={{ flex: 6.5 }}
                  className={range.label === "Healthy range" ? "text-emerald-700 font-bold" : ""}
                >
                  Healthy
                </span>
                <span style={{ flex: 5 }}>Over</span>
                <span style={{ flex: 10 }}>Obese</span>
              </div>
            </div>

            <div className="text-center italic text-xs text-[#57534E] mt-2.5">
              A general guide, not a medical diagnosis.
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {WEIGHT_GOALS.map((g) => {
              const sel = weightGoal === g.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  aria-pressed={sel}
                  onClick={() => setWeightGoal(g.id)}
                  className={`min-h-[96px] py-3.5 rounded-xl border flex flex-col items-center justify-center transition-[border-color,background-color] cursor-pointer ${
                    sel
                      ? "border-[#F59E0B] bg-[#FDF8EE] ring-1 ring-[#F59E0B]"
                      : "border-[#EAE4D8] bg-white hover:border-[#D6CEC0]"
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-full grid place-items-center mb-2 ${
                      sel ? "bg-[#FEF3C7]" : "bg-[#FAF7F2]"
                    }`}
                  >
                    <VectorIcon name={g.icon} active={sel} />
                  </div>
                  <span className={`text-sm font-bold ${sel ? "text-[#92400E]" : "text-[#1C1917]"}`}>
                    {g.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Primary Continue Button & Skip */}
      <div className="mt-6">
        <button
          type="button"
          onClick={handleContinue}
          disabled={isSubmitting}
          className="w-full h-12 py-3 px-6 btn-amber rounded-full text-sm font-bold shadow-sm inline-flex items-center justify-center gap-2 disabled:opacity-55 cursor-pointer"
        >
          {isSubmitting ? "Saving..." : step === 4 ? "Finish Setup →" : "Continue →"}
        </button>

        <div className="flex items-center justify-between gap-2 mt-3">
          <span className="text-xs text-[#57534E]">
            Editable anytime in Profile settings
          </span>
          {typeof exitHandler === "function" && (
            <button
              type="button"
              onClick={exitHandler}
              className="text-xs font-bold text-[#B45309] hover:underline bg-transparent border-0 p-0 cursor-pointer"
            >
              Skip for now
            </button>
          )}
        </div>
      </div>

      {/* Custom Stepper Modal for Age / Height / Weight */}
      {editingField && activeLim && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C1917]/45 backdrop-blur-sm animate-fade-in"
          onClick={() => setEditingField(null)}
          role="presentation"
        >
          <form
            ref={metricModalRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label={`Set ${activeLim.label}`}
            className="w-full max-w-[380px] bg-white border border-[#EAE4D8] rounded-[20px] shadow-modal p-6 motion-modal outline-none"
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              if (editorValid) saveMetricEditor();
            }}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-display font-bold text-[#1C1917] m-0">
                Set {activeLim.label}
              </h3>
              <button
                type="button"
                onClick={() => setEditingField(null)}
                aria-label="Close metric editor"
                className="w-9 h-9 rounded-full bg-[#FAF7F2] border border-[#EAE4D8] hover:bg-[#F5EFE3] text-[#57534E] grid place-items-center cursor-pointer"
              >
                ×
              </button>
            </div>

            <div className="flex items-center justify-center gap-3 my-4">
              <button
                type="button"
                aria-label={`Decrease ${activeLim.label}`}
                onClick={() =>
                  setEditorText(
                    String(
                      Math.max(
                        activeLim.min,
                        Math.min(activeLim.max, (editorNum || activeLim.defaultVal) - activeLim.step)
                      )
                    )
                  )
                }
                className="w-12 h-12 rounded-xl bg-[#FAF7F2] border border-[#EAE4D8] hover:bg-[#F5EFE3] text-[#1C1917] text-xl font-bold grid place-items-center cursor-pointer"
              >
                −
              </button>
              <input
                type="number"
                aria-label={`${activeLim.label} in ${activeLim.unit}`}
                step={activeLim.integerOnly ? "1" : "any"}
                value={editorText}
                onChange={(e) => setEditorText(e.target.value)}
                className="w-28 h-14 py-2 rounded-xl border-2 border-[#F59E0B] text-center text-2xl font-bold text-[#1C1917] tabular-nums outline-none"
                autoFocus
              />
              <span className="text-sm font-semibold text-[#57534E]">{activeLim.unit}</span>
              <button
                type="button"
                aria-label={`Increase ${activeLim.label}`}
                onClick={() =>
                  setEditorText(
                    String(
                      Math.min(
                        activeLim.max,
                        Math.max(activeLim.min, (editorNum || activeLim.defaultVal) + activeLim.step)
                      )
                    )
                  )
                }
                className="w-12 h-12 rounded-xl bg-[#FAF7F2] border border-[#EAE4D8] hover:bg-[#F5EFE3] text-[#1C1917] text-xl font-bold grid place-items-center cursor-pointer"
              >
                +
              </button>
            </div>

            {!editorValid && (
              <div className="text-xs text-red-700 text-center font-medium mb-3">
                Enter a value between {activeLim.min} and {activeLim.max} {activeLim.unit}.
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5 mt-5">
              <button
                type="button"
                onClick={() => setEditingField(null)}
                className="h-11 rounded-full border border-[#D6CEC0] bg-white hover:bg-[#FAF7F2] text-sm font-bold text-[#1C1917] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!editorValid}
                className="h-11 rounded-full btn-amber text-sm font-bold disabled:opacity-50 cursor-pointer"
              >
                Save
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmationModal
        isOpen={Boolean(errorModal)}
        onClose={() => setErrorModal(null)}
        onConfirm={() => setErrorModal(null)}
        title={errorModal?.title || "Notice"}
        message={errorModal?.message}
        confirmText="Okay"
        cancelText=""
      />
    </div>
  );
}
