import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { Typography } from "../../constants/theme";
import { UI_LAYOUT } from "../../constants/ui-layout";
import { useThemeMode } from "../../context/ThemeContext";

type Props = {
  title: string;
  onBack?: () => void;
  /** `plain` : pas de bandeau « carte », fond = fond d’écran (favoris, catégories, etc.). */
  variant?: "card" | "plain";
};

export default function ScreenTitleBar({ title, onBack, variant = "card" }: Props) {
  const { colors } = useThemeMode();
  const canGoBack = typeof onBack === "function";
  const plain = variant === "plain";
  return (
    <View
      style={[
        styles.root,
        plain
          ? {
              backgroundColor: colors.background,
              borderBottomColor: "transparent",
              borderBottomWidth: 0,
            }
          : { backgroundColor: colors.card, borderBottomColor: colors.border },
      ]}
    >
      {canGoBack ? (
        <TouchableOpacity onPress={onBack} style={styles.iconWrap}>
          <Ionicons name="arrow-back" size={22} color={colors.primary} />
        </TouchableOpacity>
      ) : (
        <View style={styles.iconWrap} />
      )}
      <Text style={[styles.title, { color: colors.primary }]} numberOfLines={1}>
        {title?.trim() ? title : ""}
      </Text>
      <View style={styles.iconWrap} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    height: UI_LAYOUT.sectionTitleBarHeight,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
  },
  iconWrap: {
    width: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontFamily: Typography.titleCategory,
    fontSize: 18,
    flex: 1,
    textAlign: "center",
  },
});

