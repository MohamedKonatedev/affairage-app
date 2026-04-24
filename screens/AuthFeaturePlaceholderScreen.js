import { useRouter } from "expo-router";
import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";

import ScreenShell from "../components/ScreenShell";
import AuthOrangeHeader from "../components/header/AuthOrangeHeader";
import { Typography } from "../constants/theme";
import { useThemeMode } from "../context/ThemeContext";

export default function AuthFeaturePlaceholderScreen({ title, description }) {
  const router = useRouter();
  const { colors } = useThemeMode();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <ScreenShell hideHeader>
      <AuthOrangeHeader title={title} onBack={() => router.back()} />
      <View style={styles.root}>
        <View style={styles.card}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.description}>
            {description ?? "Cette section sera disponible dans la prochaine mise à jour premium."}
          </Text>
        </View>
      </View>
    </ScreenShell>
  );
}

function createStyles(colors) {
  return StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: colors.background,
      padding: 16,
    },
    card: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
      backgroundColor: colors.card,
      padding: 16,
    },
    title: {
      fontFamily: Typography.titleMain,
      fontSize: 18,
      color: colors.primary,
      marginBottom: 8,
    },
    description: {
      fontFamily: Typography.textExcerpt,
      fontSize: 14,
      color: colors.secondary,
      lineHeight: 20,
    },
  });
}

