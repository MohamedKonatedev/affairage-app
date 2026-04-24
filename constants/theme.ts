/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://reactnativeunistyles.vercel.app), etc.
 */

import { Platform } from "react-native";

export { Typography } from "./typography";

const tintColorLight = "#ff6907";
const tintColorDark = "#fff";

export const Colors = {
  light: {
    brandOrange: "#ff6907",
    brandGreen: "#008f36",

    /** Texte : bleu-noir, pas noir pur. */
    primary: "#111827",
    secondary: "#4b5563",
    text: "#111827",
    background: "#f1f2f4",
    card: "#ffffff",
    border: "#d7d8db",
    tint: tintColorLight,

    /** Tab bar (jour) : inactif lisible sur verre, actif orange clair et net. */
    tabIconDefault: "#1e2937",
    tabIconSelected: "#ff7a1a",
    icon: "#687076",
  },
  dark: {
    brandOrange: "#ff6907",
    brandGreen: "#4ade80",

    /** Texte : blanc cassé, pas blanc pur. */
    primary: "#E8EDF2",
    secondary: "#b6c2d9",
    text: "#E8EDF2",
    background: "#040a0e",
    card: "#0f161c",
    border: "#1e2a32",
    tint: tintColorDark,

    /** Onglets inactifs : assez clairs pour rester bien visibles sur le flou sombre. */
    tabIconDefault: "#c8d4e0",
    tabIconSelected: "#ff6907",
    icon: "#a3b3cc",
  },
} as const;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: "system-ui",
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: "ui-serif",
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: "ui-rounded",
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: "ui-monospace",
  },
  default: {
    sans: "normal",
    serif: "serif",
    rounded: "normal",
    mono: "monospace",
  },
  web: {
    sans: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    serif: "Georgia, 'Times New Roman', serif",
    rounded: "'SF Pro Rounded', 'Hiragino Maru Gothic ProN', Meiryo, 'MS PGothic', sans-serif",
    mono: "SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
  },
});
