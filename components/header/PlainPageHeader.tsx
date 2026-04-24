import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useThemeMode } from "@/context/ThemeContext";

/** Aligné sur `constants/typography.ts` (littéraux ici = évite crash si import cycle Metro). */
const FF_CATEGORY = "Montserrat_900Black";
const FF_EXCERPT = "Manrope_400Regular";

type Props = {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  /** Bouton / icône à droite (ex. Direct TV). */
  rightSlot?: React.ReactNode;
  /** Écrans stack sans `GlobalHeader` (ex. Les plus lus) : décale sous la barre de statut. */
  includeTopInset?: boolean;
};

/**
 * En-tête de page aligné sur « En continu » : fond = fond d’app, titres cohérents.
 */
export default function PlainPageHeader({
  title,
  subtitle,
  onBack,
  rightSlot,
  includeTopInset = false,
}: Props) {
  const { colors } = useThemeMode();
  const insets = useSafeAreaInsets();
  const paddingTop = includeTopInset ? Math.max(10, insets.top + 6) : 12;
  return (
    <View style={[styles.wrap, { paddingTop, backgroundColor: colors.background }]}>
      <View style={styles.row}>
        {onBack ? (
          <Pressable onPress={onBack} hitSlop={12} style={styles.backBtn} accessibilityRole="button">
            <Ionicons name="arrow-back" size={22} color={colors.primary} />
          </Pressable>
        ) : null}
        <View style={[styles.titleCol, !onBack && styles.titleColFull]}>
          <Text style={[styles.title, { color: colors.primary }]} numberOfLines={2}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={[styles.subtitle, { color: colors.secondary }]} numberOfLines={3}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {rightSlot ? <View style={styles.right}>{rightSlot}</View> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: 20,
    paddingBottom: 6,
    marginBottom: 16,
  },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  backBtn: {
    paddingTop: 2,
  },
  titleCol: {
    flex: 1,
    minWidth: 0,
  },
  titleColFull: {
    marginLeft: 0,
  },
  title: {
    fontFamily: FF_CATEGORY,
    fontSize: 22,
    lineHeight: 28,
  },
  subtitle: {
    marginTop: 10,
    fontFamily: FF_EXCERPT,
    fontSize: 14,
    lineHeight: 20,
  },
  right: {
    paddingTop: 2,
  },
});
