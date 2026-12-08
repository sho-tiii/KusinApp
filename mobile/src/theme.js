import { Platform } from "react-native";

export const colors = {
  canvas: "#FAF7F2",
  surface: "#FFFFFF",
  surfaceTint: "#FDF8EE",
  surfacePill: "#F5EFE3",

  primary: "#F59E0B",
  primaryDark: "#B45309",
  primaryInk: "#1C1917",
  primarySoft: "#FEF3C7",
  primaryGlow: "#FDE68A",

  ink: "#1C1917",
  inkMuted: "#57534E",
  inkSubtle: "#57534E",

  border: "#EAE4D8",
  borderStrong: "#D6CEC0",
  field: "#FAF7F2",

  lavender: "#F5EFE3",
  lavenderStrong: "#D6CEC0",

  white: "#FFFFFF",
  green: "#15803D",
  greenSoft: "#DCFCE7",
  greenBar: "#16A34A",
  red: "#DC2626",
  redSoft: "#FEE2E2",
  orange: "#C2410C",
};

export const shadow = {
  card: Platform.select({
    ios: {
      shadowColor: "#1C1917",
      shadowOpacity: 0.08,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 4 },
    },
    default: { elevation: 2 },
  }),
  button: Platform.select({
    ios: {
      shadowColor: "#1C1917",
      shadowOpacity: 0.14,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 4 },
    },
    default: { elevation: 3 },
  }),
};
