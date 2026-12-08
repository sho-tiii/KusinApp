import React, { useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  Modal,
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, shadow } from "../theme";

export const LOGO_ICON = require("../../assets/logo-stacked.png");
const GOOGLE_G = require("../../assets/google-g.png");

/** Safe top padding helper for Android status bar translucency / notches */
export const SAFE_TOP_PAD = Platform.OS === "android" ? StatusBar.currentHeight || 24 : 0;

/** Shared native reduced-motion hook honoring OS accessibility settings */
export function useReducedMotion() {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((val) => {
        if (mounted) setReduced(Boolean(val));
      })
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", (val) => {
      if (mounted) setReduced(Boolean(val));
    });
    return () => {
      mounted = false;
      sub?.remove?.();
    };
  }, []);

  return reduced;
}

const IONICON_MAP = {
  "arrow-right": "arrow-forward",
  "arrow-left": "arrow-back",
  "chevron-left": "chevron-back",
  "chevron-right": "chevron-forward",
  "chevron-down": "chevron-down",
  check: "checkmark",
  "check-circle": "checkmark-circle",
  minus: "remove",
  plus: "add",
  close: "close",
  x: "close",
  delete: "backspace-outline",
  eye: "eye-outline",
  "eye-off": "eye-off-outline",
  user: "person-outline",
  mail: "mail-outline",
  "at-sign": "at-outline",
  "gender-female": "female",
  "gender-male": "male",
  sliders: "options-outline",
  search: "search-outline",
  home: "home-outline",
  book: "book-outline",
  bookmark: "bookmark-outline",
  "bookmark-filled": "bookmark",
  grid: "grid-outline",
  list: "list-outline",
  "clock-outline": "time-outline",
  "piggy-bank-outline": "cash-outline",
  carrot: "leaf-outline",
  fire: "flame-outline",
  "lightbulb-outline": "bulb-outline",
  "chef-hat": "restaurant-outline",
  "trash-can-outline": "trash-outline",
  "scale-balance": "scale-outline",
  "trending-up": "trending-up-outline",
  table: "people-outline",
  heart: "heart-outline",
  taste: "restaurant-outline",
  pause: "pause",
  play: "play",
  trash: "trash-outline",
};

/**
 * Crisp native vector icons backed by @expo/vector-icons (Ionicons).
 * Marked non-accessible by default so decorative icons don't clutter TalkBack/VoiceOver.
 */
export function Icon({ name, size = 18, color = colors.ink, style }) {
  const mapped = IONICON_MAP[name] || "ellipse-outline";
  return (
    <Ionicons
      name={mapped}
      size={size}
      color={color}
      style={style}
      accessible={false}
      importantForAccessibility="no"
    />
  );
}

/** Entrance animation that respects OS Reduce Motion preference */
export function FadeIn({ delay = 0, from = 14, style, children }) {
  const reduced = useReducedMotion();
  const v = useRef(new Animated.Value(reduced ? 1 : 0)).current;

  useEffect(() => {
    if (reduced) {
      v.setValue(1);
      return undefined;
    }
    const anim = Animated.timing(v, {
      toValue: 1,
      duration: 240,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [delay, reduced, v]);

  return (
    <Animated.View
      style={[
        style,
        {
          opacity: v,
          transform: reduced
            ? []
            : [
                {
                  translateY: v.interpolate({
                    inputRange: [0, 1],
                    outputRange: [from, 0],
                  }),
                },
              ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/** Touch component with responsive opacity & native accessibility passthrough */
export function ScalePress({
  onPress,
  disabled,
  style,
  children,
  activeOpacity = 0.82,
  ...rest
}) {
  return (
    <TouchableOpacity
      activeOpacity={activeOpacity}
      onPress={(e) => {
        if (disabled) return;
        onPress && onPress(e);
      }}
      disabled={disabled}
      style={style}
      {...rest}
    >
      {children}
    </TouchableOpacity>
  );
}

/**
 * Signature KusinApp Primary Amber Button (WCAG AAA 9.6:1 espresso ink on #F59E0B).
 * Accepts both `title` and `label` defensively (fixes P0 blank button bug).
 */
export function PrimaryButton({
  title,
  label,
  onPress,
  loading,
  disabled,
  icon = "arrow-right",
  style,
  accessibilityLabel,
}) {
  const buttonText = title ?? label ?? "Continue";
  return (
    <ScalePress
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || buttonText}
      accessibilityState={{ disabled: Boolean(disabled || loading), busy: Boolean(loading) }}
      style={[styles.primaryBtn, (disabled || loading) && { opacity: 0.6 }, style]}
    >
      {loading ? (
        <ActivityIndicator color={colors.primaryInk} />
      ) : (
        <>
          <Text style={styles.primaryBtnText}>{buttonText}</Text>
          {icon ? (
            <Icon name={icon} size={18} color={colors.primaryInk} style={{ marginLeft: 8 }} />
          ) : null}
        </>
      )}
    </ScalePress>
  );
}

export function GoogleButton({ title = "Continue with Google", onPress, loading }) {
  return (
    <TouchableOpacity
      activeOpacity={0.82}
      onPress={onPress}
      disabled={loading}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: Boolean(loading), busy: Boolean(loading) }}
      style={styles.googleBtn}
    >
      {loading ? (
        <ActivityIndicator color={colors.ink} />
      ) : (
        <>
          <Image
            source={GOOGLE_G}
            style={{ width: 20, height: 20, marginRight: 12 }}
            resizeMode="contain"
          />
          <Text style={styles.googleText}>{title}</Text>
        </>
      )}
    </TouchableOpacity>
  );
}

export function Divider({ label = "or continue with" }) {
  return (
    <View style={styles.dividerRow}>
      <View style={styles.dividerLine} />
      <Text style={styles.dividerText}>{label}</Text>
      <View style={styles.dividerLine} />
    </View>
  );
}

export function BackButton({ onPress, variant = "plain" }) {
  return (
    <ScalePress
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Go back"
      style={variant === "circle" ? styles.backCircle : styles.backPlain}
      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
    >
      <Icon
        name={variant === "circle" ? "arrow-left" : "chevron-left"}
        size={variant === "circle" ? 20 : 24}
        color={colors.ink}
      />
    </ScalePress>
  );
}

export function StepIndicator({ step, total = 3 }) {
  return (
    <View style={{ alignItems: "flex-end" }} accessibilityLabel={`Step ${step} of ${total}`}>
      <Text style={styles.stepLabel}>
        Step {step} of {total}
      </Text>
      <View style={{ flexDirection: "row", marginTop: 6 }}>
        {Array.from({ length: total }).map((_, i) => (
          <View
            key={i}
            style={[
              styles.stepPill,
              {
                width: i < step ? 22 : 12,
                backgroundColor: i < step ? colors.primary : colors.border,
              },
            ]}
          />
        ))}
      </View>
    </View>
  );
}

export function Field({
  label,
  value,
  onChangeText,
  placeholder,
  secure,
  keyboardType,
  autoCapitalize = "none",
  error,
  onSubmitEditing,
  returnKeyType,
  inputRef,
}) {
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);

  return (
    <View style={{ marginBottom: 14 }}>
      {label ? <Text style={styles.fieldLabel}>{label}</Text> : null}
      <View
        style={[
          styles.fieldBox,
          {
            borderColor: error ? colors.red : focused ? colors.primary : colors.border,
            backgroundColor: focused ? colors.white : colors.field,
          },
        ]}
      >
        <TextInput
          ref={inputRef}
          style={styles.fieldInput}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#78716C"
          accessibilityLabel={label || placeholder}
          secureTextEntry={secure && hidden}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoCorrect={false}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onSubmitEditing={onSubmitEditing}
          returnKeyType={returnKeyType}
        />
        {secure ? (
          <TouchableOpacity
            onPress={() => setHidden((h) => !h)}
            accessibilityRole="button"
            accessibilityLabel={hidden ? "Show password" : "Hide password"}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <Icon name={hidden ? "eye" : "eye-off"} size={18} color={colors.inkMuted} />
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}

export function ErrorBanner({ message }) {
  if (!message) return null;
  return (
    <View style={styles.errorBox} accessibilityRole="alert">
      <Text style={styles.errorText}>{message}</Text>
    </View>
  );
}

export function TitleWithLogo({ title }) {
  return (
    <Text style={{ fontSize: 24, fontWeight: "800", color: colors.ink, marginBottom: 6 }}>
      {title}
    </Text>
  );
}

export function WarmGlow({ size = 320, style }) {
  return (
    <View
      pointerEvents="none"
      style={[
        {
          position: "absolute",
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: "#FEF3C7",
          opacity: 0.65,
        },
        style,
      ]}
    />
  );
}

/**
 * Shared ConfirmationModal matching web ConfirmationModal.jsx.
 * Defensively accepts BOTH `onClose` and `onCancel` (fixes P0 modal trap!).
 */
export function ConfirmationModal({
  visible,
  onClose,
  onCancel,
  onConfirm,
  title,
  message,
  confirmText = "Confirm",
  cancelText = "Cancel",
  variant = "primary",
  loading = false,
}) {
  if (!visible) return null;

  const dismiss = onClose || onCancel;

  const confirmBg =
    variant === "danger"
      ? colors.red
      : variant === "warning"
      ? colors.primaryDark
      : colors.primary;

  const confirmFg = variant === "primary" ? colors.primaryInk : colors.white;

  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={() => {
        if (!loading && dismiss) dismiss();
      }}
    >
      <TouchableOpacity
        activeOpacity={1}
        accessibilityRole="button"
        accessibilityLabel="Dismiss dialog"
        onPress={() => {
          if (!loading && dismiss) dismiss();
        }}
        style={styles.modalBackdrop}
      >
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => {}}
          accessibilityViewIsModal
          style={styles.modalDialog}
        >
          <View style={styles.modalHeaderRow}>
            <Text style={styles.modalDialogTitle}>{title}</Text>
            {dismiss ? (
              <TouchableOpacity
                onPress={dismiss}
                disabled={loading}
                accessibilityRole="button"
                accessibilityLabel="Close dialog"
                style={styles.modalCloseBtn}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Icon name="close" size={18} color={colors.inkMuted} />
              </TouchableOpacity>
            ) : null}
          </View>

          {message ? <Text style={styles.modalDialogBody}>{message}</Text> : null}

          <View style={styles.modalActionsRow}>
            {cancelText ? (
              <TouchableOpacity
                activeOpacity={0.82}
                accessibilityRole="button"
                accessibilityLabel={cancelText}
                onPress={dismiss}
                disabled={loading}
                style={styles.modalCancelBtn}
              >
                <Text style={styles.modalCancelText}>{cancelText}</Text>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={confirmText}
              onPress={onConfirm || dismiss}
              disabled={loading}
              style={[
                styles.modalConfirmBtn,
                { backgroundColor: confirmBg },
                !cancelText && { flex: 1 },
              ]}
            >
              {loading ? (
                <ActivityIndicator color={confirmFg} size="small" />
              ) : (
                <Text style={[styles.modalConfirmText, { color: confirmFg }]}>{confirmText}</Text>
              )}
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}

/**
 * Shared SelectModal matching web Select.jsx custom dropdown / sheet.
 */
export function SelectModal({
  visible,
  onClose,
  title = "Select an option",
  options = [],
  value,
  onChange,
}) {
  if (!visible) return null;
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}>
      <TouchableOpacity activeOpacity={1} onPress={onClose} style={styles.modalBackdrop}>
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => {}}
          accessibilityViewIsModal
          style={styles.modalDialog}
        >
          <View style={styles.modalHeaderRow}>
            <Text style={styles.modalDialogTitle}>{title}</Text>
            <TouchableOpacity
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close options"
              style={styles.modalCloseBtn}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Icon name="close" size={18} color={colors.inkMuted} />
            </TouchableOpacity>
          </View>

          <View style={{ marginTop: 8 }}>
            {options.map((opt) => {
              const selected = opt.value === value;
              return (
                <TouchableOpacity
                  key={opt.value}
                  activeOpacity={0.82}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  onPress={() => {
                    onChange && onChange(opt.value);
                    onClose && onClose();
                  }}
                  style={[styles.selectOptionItem, selected && styles.selectOptionItemSelected]}
                >
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[
                        styles.selectOptionLabel,
                        selected && { color: colors.primaryDark, fontWeight: "700" },
                      ]}
                    >
                      {opt.label}
                    </Text>
                    {opt.description ? (
                      <Text style={styles.selectOptionDesc}>{opt.description}</Text>
                    ) : null}
                  </View>
                  {selected ? <Icon name="check" size={16} color={colors.primaryDark} /> : null}
                </TouchableOpacity>
              );
            })}
          </View>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}

export const styles = StyleSheet.create({
  primaryBtn: {
    minHeight: 52,
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 999,
    backgroundColor: colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    ...shadow.button,
  },
  primaryBtnText: { color: colors.primaryInk, fontSize: 16, fontWeight: "700" },
  googleBtn: {
    minHeight: 52,
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: 1.2,
    borderColor: colors.borderStrong,
    backgroundColor: "#fff",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  googleText: { fontSize: 15, fontWeight: "700", color: colors.ink },
  dividerRow: { flexDirection: "row", alignItems: "center", marginVertical: 18 },
  dividerLine: { flex: 1, height: 1, backgroundColor: colors.border },
  dividerText: {
    marginHorizontal: 12,
    fontSize: 12,
    color: colors.inkMuted,
    fontWeight: "600",
  },
  backPlain: { minWidth: 44, minHeight: 44, justifyContent: "center" },
  backCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.surfacePill,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  stepLabel: { fontSize: 12, fontWeight: "700", color: colors.inkMuted },
  stepPill: { height: 5, borderRadius: 3, marginLeft: 5 },
  fieldLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.ink,
    marginBottom: 7,
  },
  fieldBox: {
    minHeight: 50,
    borderRadius: 12,
    borderWidth: 1.2,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
  },
  fieldInput: { flex: 1, fontSize: 15, color: colors.ink, paddingVertical: 12 },
  errorBox: {
    backgroundColor: colors.redSoft,
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  errorText: { color: colors.red, fontSize: 13, fontWeight: "600", textAlign: "center" },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(28, 25, 23, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 22,
  },
  modalDialog: {
    width: "100%",
    maxWidth: 420,
    backgroundColor: "#fff",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 22,
    ...shadow.card,
  },
  modalHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  modalDialogTitle: {
    fontSize: 19,
    fontWeight: "800",
    color: colors.ink,
    flex: 1,
    paddingRight: 8,
  },
  modalCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  modalDialogBody: {
    fontSize: 14.5,
    color: colors.inkMuted,
    lineHeight: 21,
    marginTop: 10,
  },
  modalActionsRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    alignItems: "center",
    gap: 10,
    marginTop: 22,
  },
  modalCancelBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 999,
    borderWidth: 1.2,
    borderColor: colors.borderStrong,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  modalCancelText: {
    fontSize: 14.5,
    fontWeight: "700",
    color: colors.ink,
  },
  modalConfirmBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  modalConfirmText: {
    fontSize: 14.5,
    fontWeight: "700",
  },
  selectOptionItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: 12,
    marginBottom: 4,
    borderWidth: 1,
    borderColor: "transparent",
  },
  selectOptionItemSelected: {
    backgroundColor: colors.surfaceTint,
    borderColor: colors.primary,
  },
  selectOptionLabel: {
    fontSize: 15,
    color: colors.ink,
    fontWeight: "500",
  },
  selectOptionDesc: {
    fontSize: 12,
    color: colors.inkMuted,
    marginTop: 2,
  },
});
