import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useMemo } from "react";
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";

import { Typography } from "@/constants/theme";
import { useThemeMode } from "@/context/ThemeContext";

type Palette = {
  primary: string;
  secondary: string;
  border: string;
  brandOrange: string;
};

type Props = {
  variant: "newsletter" | "local";
  colors: Palette;
};

/**
 * Bloc engagement éditorial type média (Actu.fr style).
 */
export default function HomePromoCard({ variant, colors }: Props) {
  const router = useRouter();
  const { width: winW } = useWindowDimensions();
  const { isDark } = useThemeMode();
  const isNewsletter = variant === "newsletter";

  const blockWidth = Math.min(winW - 24, 560);

  const theme = useMemo(() => {
    if (isNewsletter) {
      return {
        bg: isDark ? "#3a2c11" : "#fff4cf",
        accent: colors.brandOrange,
        border: isDark ? "rgba(255,180,80,0.36)" : "rgba(255,122,0,0.22)",
        badgeText: "Restez à jour",
        heading: "Recevez l'essentiel de l'actualité en temps réel",
        benefits: [
          "Alertes urgentes et infos importantes",
          "Fil personnalisé selon vos préférences",
          "Notifications utiles, sans surcharge",
        ],
      };
    }
    return {
      bg: isDark ? "#11243b" : "#e9f4ff",
      accent: "#1e6fd9",
      border: isDark ? "rgba(110,178,255,0.32)" : "rgba(30,111,217,0.2)",
      badgeText: "Infos locales",
      heading: "Personnalisez votre actu locale et vos médias",
      benefits: [
        "Contenus de vos zones et thématiques clés",
        "Sources du groupe en accès direct",
        "Navigation plus rapide vers l'info utile",
      ],
    };
  }, [isDark, isNewsletter, colors.brandOrange]);

  const cta = isNewsletter ? "Je m'abonne aux alertes" : "Personnaliser mon actu";

  const onPress = () => {
    if (isNewsletter) {
      router.push("/auth/notifications");
      return;
    }
    router.push("/group-media");
  };

  return (
    <View
      style={[
        styles.wrap,
        {
          width: blockWidth,
          backgroundColor: theme.bg,
          borderColor: theme.border,
        },
      ]}
    >
      <View style={[styles.badge, { backgroundColor: theme.accent }]}>
        <Ionicons name={isNewsletter ? "notifications-outline" : "globe-outline"} size={14} color="#fff" />
        <Text style={styles.badgeText}>{theme.badgeText}</Text>
      </View>

      <Text style={[styles.title, { color: colors.primary }]}>{theme.heading}</Text>

      <View style={[styles.rule, { backgroundColor: theme.accent, opacity: isDark ? 0.5 : 0.35 }]} />

      <View style={styles.benefitsWrap}>
        {theme.benefits.map((item) => (
          <View key={item} style={styles.benefitRow}>
            <Ionicons
              name={isNewsletter ? "checkmark-circle" : "ellipse"}
              size={isNewsletter ? 16 : 9}
              color={theme.accent}
            />
            <Text style={[styles.benefitText, { color: colors.primary }]}>{item}</Text>
          </View>
        ))}
      </View>

      <Pressable
        style={({ pressed }) => [
          styles.btn,
          { backgroundColor: theme.accent, opacity: pressed ? 0.9 : 1 },
        ]}
        onPress={onPress}
      >
        <Text style={styles.btnText}>{cta}</Text>
        <Ionicons name="chevron-forward" size={18} color="#fff" />
      </Pressable>

      <Text style={[styles.footerHint, { color: colors.secondary }]}>
        {isNewsletter
          ? "Modifiable à tout moment dans votre compte."
          : "Accédez rapidement aux contenus qui vous intéressent."}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignSelf: "center",
    marginVertical: 16,
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 14,
  },
  badge: {
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginBottom: 12,
  },
  badgeText: {
    color: "#fff",
    fontFamily: Typography.accent,
    fontSize: 12,
    letterSpacing: 0.25,
    textTransform: "uppercase",
  },
  title: {
    fontFamily: Typography.titleMain,
    fontSize: 25,
    lineHeight: 31,
    textAlign: "center",
  },
  rule: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 12,
    borderRadius: 1,
  },
  benefitsWrap: {
    marginBottom: 12,
    gap: 8,
  },
  benefitRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  benefitText: {
    flex: 1,
    fontFamily: Typography.textExcerpt,
    fontSize: 14,
    lineHeight: 20,
  },
  btn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderRadius: 999,
  },
  btnText: {
    fontFamily: Typography.accent,
    fontSize: 15,
    color: "#fff",
  },
  footerHint: {
    marginTop: 10,
    textAlign: "center",
    fontFamily: Typography.textExcerpt,
    fontSize: 12,
  },
});
