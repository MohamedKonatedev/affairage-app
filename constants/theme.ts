/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://reactnativeunistyles.vercel.app), etc.
 */

import { Platform } from "react-native";

const tintColorLight = "#ff6907";
const tintColorDark = "#fff";

export const Colors = {
  light: {
    brandOrange: "#ff6907",
    brandGreen: "#008f36",

    primary: "#000000",
    secondary: "#54595F",
    text: "#171717",
    background: "#f1f2f4",
    card: "#ffffff",
    border: "#d7d8db",
    tint: tintColorLight,

    tabIconDefault: "#54595F",
    tabIconSelected: "#ff6907",
    icon: "#687076",
  },
  dark: {
    brandOrange: "#ff6907",
    brandGreen: "#4ade80",

    primary: "#f5f7ff",
    secondary: "#b6c2d9",
    text: "#e8eef9",
    background: "#040a0e",
    card: "#0f161c",
    border: "#1e2a32",
    tint: tintColorDark,

    tabIconDefault: "#8a9bb0",
    tabIconSelected: "#ff6907",
    icon: "#a3b3cc",
  },
} as const;

export const Typography = {
  titleMain: "RobotoCondensed_700Bold",
  titleCategory: "Montserrat_900Black",
  textBody: "SourceSerifPro_400Regular",
  textExcerpt: "Manrope_400Regular",
  accent: "RobotoCondensed_500Medium",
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
