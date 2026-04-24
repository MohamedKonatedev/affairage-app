import React from "react";
import { StyleSheet, View } from "react-native";

import { useThemeMode } from "@/context/ThemeContext";
import GlobalHeader from "./GlobalHeader";

type Props = {
  children: React.ReactNode;
  /** Fond derrière le contenu (sous l’en-tête). */
  backgroundColor?: string;
  /** Accueil : pas d’en-tête fixe (bandeau orange dans le ScrollView). */
  hideHeader?: boolean;
  /** Bandeau sticky facultatif entre header et contenu. */
  stickySlot?: React.ReactNode;
};

/**
 * En-tête global + zone de contenu (tous les onglets et la plupart des écrans stack).
 */
export default function ScreenShell({
  children,
  backgroundColor,
  hideHeader = false,
  stickySlot,
}: Props) {
  const { colors } = useThemeMode();
  const bg = backgroundColor ?? colors.background;
  return (
    <View style={[styles.root, { backgroundColor: bg }]}>
      {!hideHeader ? <GlobalHeader /> : null}
      {stickySlot ? <View style={styles.sticky}>{stickySlot}</View> : null}
      <View style={styles.body}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  body: {
    flex: 1,
    minHeight: 0,
  },
  sticky: {
    zIndex: 5,
  },
});
