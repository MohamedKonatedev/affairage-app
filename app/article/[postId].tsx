import React from "react";
import { StyleSheet, View } from "react-native";

import { useThemeMode } from "../../context/ThemeContext";
import ArticleScreen from "../../screens/ArticleScreen";

export default function ArticleRoute() {
  const { colors } = useThemeMode();
  return (
    <View style={[styles.root, { backgroundColor: colors.card }]}>
      <ArticleScreen />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});