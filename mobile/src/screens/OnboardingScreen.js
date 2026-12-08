import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Image,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import { colors } from "../theme";
import {
  BackButton,
  ConfirmationModal,
  FadeIn,
  Icon,
  PrimaryButton,
  SAFE_TOP_PAD,
  StepIndicator,
} from "../components/ui";
import { calculateBMI, saveMobileOnboarding } from "../services/authService";
import { COOKING_METHODS, SPICE_LEVELS, VEG_TEXTURES } from "../data/starterRecipes";

const HOUSEHOLDS = [
  {
    id: "just_me",
    title: "Just me",
    desc: "Meals and portions for one",
    image: require("../../assets/cook-just-me.png"),
  },
  {
    id: "for_two",
    title: "For two",
    desc: "Meals and portions for a pair",
    image: require("../../assets/cook-for-two.png"),
  },
  {
    id: "family",
    title: "My family",
    desc: "Meals for the whole household",
    image: require("../../assets/cook-family.png"),
  },
];

const GOALS = [
  { id: "get_inspired", label: "Get inspired", icon: "lightbulb-outline" },
  { id: "learn_to_cook", label: "Learn to cook", icon: "chef-hat" },
  { id: "save_money", label: "Save money", icon: "piggy-bank-outline" },
  { id: "less_waste", label: "Less food waste", icon: "trash-can-outline" },
  { id: "eat_healthy", label: "Eat Healthy", icon: "carrot" },
  { id: "quick_easy", label: "Quick and Easy", icon: "clock-outline" },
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
  { id: "beginner", label: "Beginner", desc: "Simple steps" },
  { id: "intermediate", label: "Home Cook", desc: "Everyday ulam" },
  { id: "advanced", label: "Confident", desc: "Regional dishes" },
];

const VEG_DESC = {
  "Crisp-Tender": "Fresh crunch",
  Balanced: "Tender bite",
  Soft: "Well-cooked",
};

const WEIGHT_GOALS = [
  { id: "maintain", label: "Maintain", icon: "scale-balance" },
  { id: "gain", label: "Gain", icon: "trending-up" },
  { id: "lose", label: "Lose", icon: "fire" },
];

/**
 * 4-Step Kusina Profile Setup (US-03):
 * - Persistent top-right Skip button across all 4 steps.
 * - Plain-language health labels, collapsible Cooking Methods in Step 3,
 *   and inline optional numeric body inputs in Step 4 with live BMI calculation.
 */
export default function OnboardingScreen({ user, profile, onExit, onSkip, onDone }) {
  const { width } = useWindowDimensions();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [errorModal, setErrorModal] = useState(null);

  const ob = profile?.onboarding;
  const initialGender = ob?.gender || profile?.gender || "";

  const [data, setData] = useState({
    household: ob?.household || "",
    goals: Array.isArray(ob?.goals) ? ob.goals : [],
    dietaryRestrictions: Array.isArray(ob?.dietaryRestrictions) ? ob.dietaryRestrictions : [],
    comorbidities: Array.isArray(ob?.comorbidities) ? ob.comorbidities : [],
    cookingSkill: ob?.cookingSkill || "",
    vegTexture: ob?.vegTexture || "",
    spiceLevel: ob?.spiceLevel || "",
    preferredMethods: Array.isArray(ob?.preferredMethods) ? ob.preferredMethods : [],
    gender: initialGender,
    age: ob?.age ? String(ob.age) : "",
    heightCm: ob?.heightCm ? String(ob.heightCm) : "",
    weightKg: ob?.weightKg ? String(ob.weightKg) : "",
    weightGoal: ob?.weightGoal || "",
  });

  useEffect(() => {
    const carriedGender = profile?.onboarding?.gender || profile?.gender || "";
    if (carriedGender) {
      setData((d) => (d.gender ? d : { ...d, gender: carriedGender }));
    }
  }, [profile]);

  const set = (patch) => setData((d) => ({ ...d, ...patch }));

  const toggleIn = (key, id) =>
    setData((d) => ({
      ...d,
      [key]: d[key].includes(id)
        ? d[key].filter((x) => x !== id)
        : [...d[key], id],
    }));

  const toggleComorbidity = (id) => {
    setData((d) => {
      if (id === "none") {
        return { ...d, comorbidities: d.comorbidities.includes("none") ? [] : ["none"] };
      }
      const withoutNone = d.comorbidities.filter((x) => x !== "none");
      const next = withoutNone.includes(id)
        ? withoutNone.filter((x) => x !== id)
        : [...withoutNone, id];
      return { ...d, comorbidities: next };
    });
  };

  const slide = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(slide, {
      toValue: step,
      duration: 320,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [step, slide]);

  const back = () => (step === 0 ? onExit() : setStep((s) => s - 1));

  const next = async () => {
    if (step === 0) {
      if (!data.household) {
        setErrorModal({
          title: "Select Your Household",
          message: "Please choose who you are cooking for before continuing.",
        });
        return;
      }
      setStep(1);
      return;
    }

    if (step === 1) {
      setStep(2);
      return;
    }

    if (step === 2) {
      if (!data.cookingSkill || !data.vegTexture || !data.spiceLevel) {
        setErrorModal({
          title: "Complete Your Cooking Style",
          message:
            "Please select your cooking experience, vegetable texture, and spice comfort before continuing.",
        });
        return;
      }
      setStep(3);
      return;
    }

    setSaving(true);
    try {
      await saveMobileOnboarding(user?.uid, data);
      onDone();
    } catch (e) {
      setErrorModal({
        title: "Couldn't Save Profile",
        message: e.message || "Please check your inputs and try again.",
      });
      setSaving(false);
    }
  };

  const footers = [
    "You can update this anytime in Profile",
    "You can customize your preferences anytime in Profile",
    "Used to match recipes to how you like to cook",
    "Body measurements are optional — fill them in for BMI & calorie targets",
  ];

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.topRow}>
        <BackButton onPress={back} />
        <StepIndicator step={step + 1} total={4} />
        <TouchableOpacity
          onPress={onSkip || onExit}
          disabled={saving}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityRole="button"
          accessibilityLabel="Skip setup for now"
          style={styles.skipBtn}
        >
          <Text style={styles.skipTxt}>Skip</Text>
        </TouchableOpacity>
      </View>

      <View style={{ flex: 1, overflow: "hidden" }}>
        <Animated.View
          style={{
            flexDirection: "row",
            width: width * 4,
            flex: 1,
            transform: [
              {
                translateX: slide.interpolate({
                  inputRange: [0, 1, 2, 3],
                  outputRange: [0, -width, -width * 2, -width * 3],
                }),
              },
            ],
          }}
        >
          <View style={{ width }}>
            <HouseholdStep
              value={data.household}
              onChange={(household) => set({ household })}
              active={step === 0}
            />
          </View>
          <View style={{ width }}>
            <GoalsStep
              data={data}
              toggleIn={toggleIn}
              toggleComorbidity={toggleComorbidity}
              active={step === 1}
            />
          </View>
          <View style={{ width }}>
            <CookingStyleStep data={data} set={set} toggleIn={toggleIn} />
          </View>
          <View style={{ width }}>
            <HealthStep data={data} set={set} />
          </View>
        </Animated.View>
      </View>

      <View style={{ paddingHorizontal: 24, paddingBottom: 12 }}>
        <PrimaryButton
          title={step === 3 ? "Finish Setup" : "Continue"}
          onPress={next}
          loading={saving}
        />
        <Text style={styles.footer}>{footers[step]}</Text>
      </View>

      <ConfirmationModal
        visible={!!errorModal}
        title={errorModal?.title || ""}
        message={errorModal?.message || ""}
        confirmText="Got it"
        cancelText=""
        onClose={() => setErrorModal(null)}
        onConfirm={() => setErrorModal(null)}
      />
    </SafeAreaView>
  );
}

/* --------------------------- Step 1 --------------------------- */

function HouseholdStep({ value, onChange, active }) {
  return (
    <ScrollView contentContainerStyle={styles.stepScroll} showsVerticalScrollIndicator={false}>
      <Text style={styles.bigTitle}>Who are you cooking for?</Text>
      <Text style={styles.subtitle}>
        Help us customize homestyle recipes and portion sizes for your home.
      </Text>
      {HOUSEHOLDS.map((h, i) => {
        const selected = value === h.id;
        return (
          <FadeIn key={h.id + active} delay={active ? 60 + i * 70 : 0}>
            <TouchableOpacity
              activeOpacity={0.82}
              onPress={() => onChange(h.id)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              style={[
                styles.householdCard,
                selected ? styles.cardActive : styles.cardInactive,
              ]}
            >
              <View style={styles.householdImgBox}>
                <Image source={h.image} style={{ width: 68, height: 68 }} resizeMode="contain" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>{h.title}</Text>
                <Text style={styles.cardDesc}>{h.desc}</Text>
              </View>
            </TouchableOpacity>
          </FadeIn>
        );
      })}
    </ScrollView>
  );
}

/* --------------------------- Step 2 --------------------------- */

function GoalsStep({ data, toggleIn, toggleComorbidity, active }) {
  return (
    <ScrollView contentContainerStyle={styles.stepScroll} showsVerticalScrollIndicator={false}>
      <Text style={styles.screenTitle}>Set your goals &amp; diet</Text>
      <Text style={styles.subtitle}>
        Tailor your Pinoy meal plans to your eating profile, allergies, and health needs.
      </Text>

      <View style={styles.grid}>
        {GOALS.map((g, i) => {
          const sel = data.goals.includes(g.id);
          return (
            <FadeIn key={g.id + active} delay={active ? 50 + i * 40 : 0} style={styles.gridItem}>
              <TouchableOpacity
                activeOpacity={0.82}
                onPress={() => toggleIn("goals", g.id)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: sel }}
                style={[styles.goalCard, sel ? styles.cardActive : styles.cardInactive]}
              >
                <Icon
                  name={g.icon}
                  size={25}
                  color={sel ? colors.primaryDark : colors.inkSubtle}
                />
                <Text style={[styles.goalText, sel && { color: colors.ink, fontWeight: "700" }]}>
                  {g.label}
                </Text>
              </TouchableOpacity>
            </FadeIn>
          );
        })}
      </View>

      <Text style={styles.sectionLabel}>Dietary restrictions &amp; allergies</Text>
      <View style={styles.chips}>
        {DIETS.map((d) => {
          const sel = data.dietaryRestrictions.includes(d);
          return (
            <TouchableOpacity
              key={d}
              activeOpacity={0.82}
              onPress={() => toggleIn("dietaryRestrictions", d)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: sel }}
              style={[styles.chip, sel && styles.chipSel]}
            >
              {sel ? (
                <Icon name="check" size={12} color={colors.primaryDark} style={{ marginRight: 5 }} />
              ) : null}
              <Text style={[styles.chipText, sel && { color: colors.primaryDark, fontWeight: "700" }]}>
                {d}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <Text style={[styles.sectionLabel, { marginTop: 18 }]}>Health &amp; medical needs</Text>
      <View style={styles.chips}>
        {COMORBIDITIES.map((c) => {
          const sel = data.comorbidities.includes(c.id);
          return (
            <TouchableOpacity
              key={c.id}
              activeOpacity={0.82}
              onPress={() => toggleComorbidity(c.id)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: sel }}
              style={[styles.chip, sel && styles.chipSel]}
            >
              {sel ? (
                <Icon name="check" size={12} color={colors.primaryDark} style={{ marginRight: 5 }} />
              ) : null}
              <Text style={[styles.chipText, sel && { color: colors.primaryDark, fontWeight: "700" }]}>
                {c.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </ScrollView>
  );
}

/* --------------------------- Step 3 (US-03 Cooking Style) --------------------------- */

function CookingStyleStep({ data, set, toggleIn }) {
  const [showMethods, setShowMethods] = useState(
    () => Array.isArray(data.preferredMethods) && data.preferredMethods.length > 0
  );

  return (
    <ScrollView contentContainerStyle={styles.stepScroll} showsVerticalScrollIndicator={false}>
      <Text style={styles.screenTitle}>Your cooking style</Text>
      <Text style={styles.subtitle}>
        Tell us how you like your vegetables cooked and your comfort with spice.
      </Text>

      <Text style={styles.sectionLabel}>Cooking experience</Text>
      <View style={styles.gridRow}>
        {COOKING_SKILLS.map((sk) => {
          const sel = data.cookingSkill === sk.id;
          return (
            <TouchableOpacity
              key={sk.id}
              activeOpacity={0.82}
              onPress={() => set({ cookingSkill: sk.id })}
              accessibilityRole="radio"
              accessibilityState={{ selected: sel }}
              style={[
                styles.gridCell,
                styles.styleCard,
                sel ? styles.cardActive : styles.cardInactive,
              ]}
            >
              <Text style={[styles.styleTitle, sel && { color: colors.primaryDark }]}>
                {sk.label}
              </Text>
              <Text style={styles.styleDesc}>{sk.desc}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <Text style={styles.sectionLabel}>Preferred vegetable texture</Text>
      <View style={styles.gridRow}>
        {VEG_TEXTURES.map((tex) => {
          const sel = data.vegTexture === tex;
          return (
            <TouchableOpacity
              key={tex}
              activeOpacity={0.82}
              onPress={() => set({ vegTexture: tex })}
              accessibilityRole="radio"
              accessibilityState={{ selected: sel }}
              style={[
                styles.gridCell,
                styles.styleCard,
                sel ? styles.cardActive : styles.cardInactive,
              ]}
            >
              <Text style={[styles.styleTitle, sel && { color: colors.primaryDark }]}>{tex}</Text>
              <Text style={styles.styleDesc}>{VEG_DESC[tex]}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <Text style={styles.sectionLabel}>Spice tolerance</Text>
      <View style={styles.gridRow}>
        {SPICE_LEVELS.map((sp) => {
          const sel = data.spiceLevel === sp;
          return (
            <TouchableOpacity
              key={sp}
              activeOpacity={0.82}
              onPress={() => set({ spiceLevel: sp })}
              accessibilityRole="radio"
              accessibilityState={{ selected: sel }}
              style={[
                styles.gridCell,
                { paddingVertical: 14 },
                sel ? styles.cardActive : styles.cardInactive,
              ]}
            >
              <Text style={[styles.styleTitle, sel && { color: colors.primaryDark }]}>{sp}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Collapsible Optional Preferred Cooking Methods */}
      <TouchableOpacity
        onPress={() => setShowMethods((v) => !v)}
        accessibilityRole="button"
        accessibilityState={{ expanded: showMethods }}
        style={styles.collapseHeader}
      >
        <Text style={styles.collapseHeaderTxt}>
          Preferred cooking methods (optional)
          {data.preferredMethods.length > 0 ? ` · ${data.preferredMethods.length}` : ""}
        </Text>
        <Text style={styles.collapseArrow}>{showMethods ? "▴" : "▾"}</Text>
      </TouchableOpacity>

      {showMethods ? (
        <View style={[styles.chips, { marginTop: 10 }]}>
          {COOKING_METHODS.map((m) => {
            const sel = data.preferredMethods.includes(m);
            return (
              <TouchableOpacity
                key={m}
                activeOpacity={0.82}
                onPress={() => toggleIn("preferredMethods", m)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: sel }}
                style={[styles.chip, sel && styles.chipSel]}
              >
                {sel ? (
                  <Icon
                    name="check"
                    size={12}
                    color={colors.primaryDark}
                    style={{ marginRight: 5 }}
                  />
                ) : null}
                <Text
                  style={[styles.chipText, sel && { color: colors.primaryDark, fontWeight: "700" }]}
                >
                  {m}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      ) : null}
    </ScrollView>
  );
}

/* --------------------------- Step 4 (Health Goals — Inline Inputs) --------------------------- */

function HealthStep({ data, set }) {
  const { bmi } = useMemo(
    () => calculateBMI(data.heightCm, data.weightKg),
    [data.heightCm, data.weightKg]
  );
  const range = !bmi
    ? { label: "Optional — enter height & weight", fg: colors.inkSubtle }
    : bmi < 18.5
    ? { label: "Underweight", fg: "#1D4ED8" }
    : bmi < 25
    ? { label: "Healthy range", fg: "#15803D" }
    : bmi < 30
    ? { label: "Overweight", fg: colors.orange }
    : { label: "Obese", fg: colors.red };

  return (
    <ScrollView
      contentContainerStyle={styles.stepScroll}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.screenTitle}>Your health goals</Text>
      <Text style={styles.subtitle}>
        Optional — enter your measurements if you want personalized daily calorie and BMI guidance.
      </Text>

      {/* Row 1: Biological Sex */}
      <Text style={styles.sectionLabel}>Biological sex (optional)</Text>
      <View style={styles.gridRow}>
        {[
          ["female", "Female", "gender-female"],
          ["male", "Male", "gender-male"],
          ["other", "Neutral", "sliders"],
        ].map(([id, label, icon]) => {
          const sel = data.gender === id;
          return (
            <TouchableOpacity
              key={id}
              activeOpacity={0.82}
              onPress={() => set({ gender: id })}
              accessibilityRole="radio"
              accessibilityState={{ selected: sel }}
              style={[
                styles.gridCell,
                styles.genderBox,
                sel ? styles.cardActive : styles.cardInactive,
              ]}
            >
              <View style={[styles.iconCircleSm, sel && { backgroundColor: colors.primarySoft }]}>
                <Icon name={icon} size={18} color={sel ? colors.primaryDark : colors.ink} />
              </View>
              <Text style={[styles.cardTitleSm, sel && { color: colors.primaryDark }]}>
                {label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Row 2: Direct Inline Numeric Inputs (No Extra Modals!) */}
      <Text style={styles.sectionLabel}>Body measurements (optional)</Text>
      <View style={styles.gridRow}>
        {[
          { key: "age", label: "Age", unit: "yrs", placeholder: "25", integerOnly: true },
          { key: "heightCm", label: "Height", unit: "cm", placeholder: "165", integerOnly: false },
          { key: "weightKg", label: "Weight", unit: "kg", placeholder: "60", integerOnly: false },
        ].map((field) => {
          const hasVal = Boolean(data[field.key]);
          return (
            <View
              key={field.key}
              style={[
                styles.gridCell,
                styles.metricInputBox,
                hasVal && { borderColor: colors.primary, backgroundColor: "#FFFBEB" },
              ]}
            >
              <Text style={styles.metricLabel}>
                {field.label} ({field.unit})
              </Text>
              <TextInput
                value={data[field.key]}
                onChangeText={(t) =>
                  set({
                    [field.key]: field.integerOnly
                      ? t.replace(/[^0-9]/g, "").slice(0, 3)
                      : t.replace(/[^0-9.]/g, "").slice(0, 5),
                  })
                }
                keyboardType={field.integerOnly ? "number-pad" : "decimal-pad"}
                placeholder={field.placeholder}
                placeholderTextColor="#78716C"
                accessibilityLabel={`${field.label} in ${field.unit}`}
                style={styles.inlineMetricInput}
              />
            </View>
          );
        })}
      </View>

      {/* Row 3: Live BMI Card */}
      <BmiCard bmi={bmi} range={range} />

      {/* Row 4: Weight Goal */}
      <Text style={styles.sectionLabel}>Weight goal</Text>
      <View style={styles.gridRow}>
        {WEIGHT_GOALS.map((g) => {
          const sel = data.weightGoal === g.id;
          return (
            <TouchableOpacity
              key={g.id}
              activeOpacity={0.82}
              onPress={() => set({ weightGoal: g.id })}
              accessibilityRole="radio"
              accessibilityState={{ selected: sel }}
              style={[
                styles.gridCell,
                styles.goalBox,
                sel ? styles.cardActive : styles.cardInactive,
              ]}
            >
              <View style={[styles.iconCircleSm, sel && { backgroundColor: colors.primarySoft }]}>
                <Icon name={g.icon} size={16} color={sel ? colors.primaryDark : colors.ink} />
              </View>
              <Text style={[styles.cardTitleSm, sel && { color: colors.primaryDark }]}>
                {g.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </ScrollView>
  );
}

const BMI_MIN = 14;
const BMI_MAX = 40;

function BmiCard({ bmi, range }) {
  const [w, setW] = useState(0);
  const pos = useRef(new Animated.Value(0)).current;
  const pct = bmi ? Math.min(1, Math.max(0, (bmi - BMI_MIN) / (BMI_MAX - BMI_MIN))) : 0;
  useEffect(() => {
    Animated.spring(pos, {
      toValue: pct * w,
      friction: 7,
      tension: 60,
      useNativeDriver: true,
    }).start();
  }, [pct, w, pos]);

  const segs = [
    [18.5 - BMI_MIN, "#E0E7FF", "Under"],
    [25 - 18.5, "#65A30D", "Healthy"],
    [30 - 25, colors.primary, "Over"],
    [BMI_MAX - 30, colors.red, "Obese"],
  ];

  return (
    <View style={styles.bmiCard}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <View>
          <Text style={styles.bmiLabel}>Your BMI</Text>
          <Text style={styles.bmiValue}>{bmi || "—"}</Text>
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <Text style={[styles.bmiStatusText, { color: range.fg }]}>● {range.label}</Text>
        </View>
      </View>

      <View style={{ marginTop: 14 }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        {bmi > 0 ? (
          <Animated.View
            style={[styles.marker, { transform: [{ translateX: Animated.subtract(pos, 6) }] }]}
          >
            <Icon name="chevron-down" size={14} color={colors.ink} />
          </Animated.View>
        ) : null}
        <View style={styles.bar}>
          {segs.map(([flex, color], i) => (
            <View key={i} style={{ flex, backgroundColor: color, marginRight: i < 3 ? 2 : 0 }} />
          ))}
        </View>
        <View style={{ flexDirection: "row", marginTop: 6 }}>
          {segs.map(([flex, , label]) => (
            <Text
              key={label}
              style={[
                styles.segLabel,
                { flex },
                label === "Healthy" &&
                  range.label === "Healthy range" && { color: "#15803D", fontWeight: "700" },
              ]}
            >
              {label}
            </Text>
          ))}
        </View>
      </View>
      <Text style={styles.disclaimer}>A general guide, not a medical diagnosis.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff", paddingTop: SAFE_TOP_PAD },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    marginTop: 6,
    marginBottom: 8,
  },
  skipBtn: {
    minWidth: 44,
    minHeight: 44,
    alignItems: "flex-end",
    justifyContent: "center",
  },
  skipTxt: { fontSize: 13.5, fontWeight: "700", color: colors.inkMuted },
  stepScroll: { paddingHorizontal: 24, paddingBottom: 24 },
  screenTitle: { fontSize: 24, fontWeight: "800", color: colors.ink, marginBottom: 4 },
  bigTitle: { fontSize: 25, fontWeight: "800", color: colors.ink, textAlign: "center", marginTop: 6 },
  subtitle: { fontSize: 13.5, color: colors.inkMuted, lineHeight: 20, marginTop: 6, marginBottom: 16 },
  cardActive: { borderColor: colors.primary, backgroundColor: "#FFFBEB", borderWidth: 1.6 },
  cardInactive: { borderColor: colors.border, backgroundColor: "#fff", borderWidth: 1.2 },
  householdCard: { flexDirection: "row", alignItems: "center", padding: 14, marginBottom: 12, borderRadius: 16 },
  householdImgBox: {
    width: 76,
    height: 76,
    borderRadius: 12,
    backgroundColor: "#F4F6FB",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },
  cardTitle: { fontSize: 18, fontWeight: "800", color: colors.ink },
  cardDesc: { fontSize: 13, color: colors.inkMuted, marginTop: 3, lineHeight: 18 },
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" },
  gridItem: { width: "48%", marginBottom: 10 },
  goalCard: { height: 92, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  goalText: { marginTop: 8, fontSize: 13.5, fontWeight: "600", color: colors.inkMuted },
  sectionLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.ink,
    marginTop: 8,
    marginBottom: 10,
  },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 40,
    borderWidth: 1.2,
    borderColor: colors.border,
    borderRadius: 14,
    paddingHorizontal: 13,
    paddingVertical: 8,
    backgroundColor: "#fff",
  },
  chipSel: { borderColor: colors.primary, backgroundColor: "#FFFBEB" },
  chipText: { fontSize: 13, color: colors.ink, fontWeight: "600" },
  gridRow: { flexDirection: "row", gap: 10, marginBottom: 12, width: "100%" },
  gridCell: { flex: 1, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  styleCard: { paddingVertical: 12, paddingHorizontal: 8, minHeight: 74 },
  styleTitle: { fontSize: 12.5, fontWeight: "800", color: colors.ink, textAlign: "center" },
  styleDesc: { fontSize: 11.5, color: colors.inkMuted, textAlign: "center", marginTop: 3 },
  collapseHeader: {
    marginTop: 6,
    minHeight: 46,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  collapseHeaderTxt: { fontSize: 13, fontWeight: "700", color: colors.ink },
  collapseArrow: { fontSize: 13, fontWeight: "700", color: colors.inkMuted },

  genderBox: { paddingVertical: 12, minHeight: 84 },
  metricInputBox: {
    borderWidth: 1.2,
    borderColor: colors.border,
    backgroundColor: "#fff",
    paddingVertical: 10,
    paddingHorizontal: 8,
    minHeight: 76,
  },
  inlineMetricInput: {
    width: "100%",
    textAlign: "center",
    fontSize: 20,
    fontWeight: "800",
    color: colors.ink,
    marginTop: 4,
    paddingVertical: 2,
  },
  goalBox: { paddingVertical: 12, minHeight: 84 },
  iconCircleSm: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.lavender,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  cardTitleSm: { fontSize: 13, fontWeight: "700", color: colors.ink, textAlign: "center" },
  metricLabel: { fontSize: 11.5, color: colors.inkMuted, fontWeight: "600" },
  bmiCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1.2,
    borderColor: colors.border,
  },
  bmiLabel: { fontSize: 13, color: colors.inkMuted },
  bmiValue: { fontSize: 22, fontWeight: "800", color: colors.ink },
  bmiStatusText: { fontWeight: "700", fontSize: 12.5 },
  marker: { position: "absolute", top: -14, left: 0 },
  bar: { flexDirection: "row", height: 7, borderRadius: 4, overflow: "hidden" },
  segLabel: { fontSize: 11.5, color: colors.inkMuted, textAlign: "center" },
  disclaimer: { textAlign: "center", color: colors.inkMuted, fontSize: 11.5, marginTop: 10 },
  footer: { textAlign: "center", color: colors.inkSubtle, fontSize: 12, marginTop: 8 },
});
