import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import logoCookies from "../assets/images/logo-affairage3.png";
import { Colors } from "../constants/theme";
import { useThemeMode } from "../context/ThemeContext";
import {
  getCookiePrefs,
  rejectNonEssentialCookies,
  setCookiePrefs,
} from "../lib/onboarding-flow";

export default function CookiesSettingsScreen() {
  const router = useRouter();
  const { isDark, colors } = useThemeMode();
  const [analytics, setAnalytics] = useState(true);
  const [personalization, setPersonalization] = useState(true);
  const [ads, setAds] = useState(false);
  const [socialEmbeds, setSocialEmbeds] = useState(false);
  const [performance, setPerformance] = useState(false);

  const ui = useMemo(
    () => ({
      rootBg: colors.background,
      title: colors.primary,
      subtitle: colors.secondary,
      cardBg: colors.card,
      cardBorder: colors.border,
      rowTitle: colors.primary,
      rowDesc: colors.secondary,
      rowSep: colors.border,
      secondaryBg: colors.card,
      secondaryBorder: colors.border,
      secondaryLabel: colors.primary,
      primaryBg: "#0f7a4e",
      switchTrackOff: colors.border,
      switchTrackOn: Colors.light.brandOrange,
      iconAccent: isDark ? colors.brandGreen : "#0f7a4e",
      pillBg: isDark ? "rgba(74,222,128,0.18)" : "rgba(15,122,78,0.12)",
      pillText: isDark ? colors.brandGreen : "#0d4f32",
    }),
    [colors, isDark]
  );

  useEffect(() => {
    let mounted = true;
    void (async () => {
      const prefs = await getCookiePrefs();
      if (!mounted) return;
      setAnalytics(prefs.analytics);
      setPersonalization(prefs.personalization);
      setAds(prefs.ads);
      setSocialEmbeds(prefs.socialEmbeds);
      setPerformance(prefs.performance);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const onContinueWithoutAccepting = async () => {
    await rejectNonEssentialCookies();
    router.replace("/welcome?slide=intro");
  };

  const onSaveAndContinue = async () => {
    await setCookiePrefs({
      analytics,
      personalization,
      ads,
      socialEmbeds,
      performance,
    });
    router.replace("/welcome?slide=intro");
  };

  return (
    <SafeAreaView
      style={[styles.root, { backgroundColor: ui.rootBg }]}
      edges={["top", "left", "right", "bottom"]}
    >
      <View style={styles.flexCol}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Image source={logoCookies} style={styles.logo} contentFit="contain" />
          <View style={styles.header}>
            <Text style={[styles.title, { color: ui.title }]}>Paramètres cookies</Text>
            <Text style={[styles.subtitle, { color: ui.subtitle }]}>
              Contrôlez les catégories de traceurs utilisés par l’application. Les cookies strictement
              nécessaires restent actifs pour la sécurité et la navigation.
            </Text>
          </View>

          <View
            style={[
              styles.card,
              { backgroundColor: ui.cardBg, borderColor: ui.cardBorder },
            ]}
          >
            <EssentialRow ui={ui} />
            <Divider color={ui.rowSep} />
            <ToggleRow
              icon="bar-chart-outline"
              title="Mesure d’audience"
              desc="Aide à améliorer les contenus et comprendre l’utilisation de l’application."
              value={analytics}
              onValueChange={setAnalytics}
              ui={ui}
              isDark={isDark}
            />
            <Divider color={ui.rowSep} />
            <ToggleRow
              icon="sparkles-outline"
              title="Personnalisation des contenus"
              desc="Permet de recommander des articles adaptés à vos centres d’intérêt."
              value={personalization}
              onValueChange={setPersonalization}
              ui={ui}
              isDark={isDark}
            />
            <Divider color={ui.rowSep} />
            <ToggleRow
              icon="megaphone-outline"
              title="Publicité personnalisée"
              desc="Affiche des annonces adaptées selon votre navigation."
              value={ads}
              onValueChange={setAds}
              ui={ui}
              isDark={isDark}
            />
            <Divider color={ui.rowSep} />
            <ToggleRow
              icon="share-social-outline"
              title="Réseaux sociaux & contenus externes"
              desc="Permet l’affichage de contenus issus de plateformes externes (vidéos, partages, etc.)."
              value={socialEmbeds}
              onValueChange={setSocialEmbeds}
              ui={ui}
              isDark={isDark}
            />
            <Divider color={ui.rowSep} />
            <ToggleRow
              icon="speedometer-outline"
              title="Performance & optimisation"
              desc="Permet d’améliorer la rapidité et la stabilité de l’application."
              value={performance}
              onValueChange={setPerformance}
              ui={ui}
              isDark={isDark}
              isLast
            />
          </View>
        </ScrollView>

        <View style={[styles.actions, { borderTopColor: ui.rowSep }]}>
          <Pressable
            style={[
              styles.secondary,
              { backgroundColor: ui.secondaryBg, borderColor: ui.secondaryBorder },
            ]}
            onPress={onContinueWithoutAccepting}
          >
            <Text style={[styles.secondaryLabel, { color: ui.secondaryLabel }]}>
              Continuer sans accepter
            </Text>
          </Pressable>
          <Pressable style={[styles.primary, { backgroundColor: ui.primaryBg }]} onPress={onSaveAndContinue}>
            <Text style={styles.primaryLabel}>Enregistrer et continuer</Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

function Divider({ color }: { color: string }) {
  return <View style={[styles.divider, { backgroundColor: color }]} />;
}

function EssentialRow({ ui }: { ui: { iconAccent: string; rowTitle: string; rowDesc: string; pillBg: string; pillText: string } }) {
  return (
    <View style={styles.row}>
      <Ionicons name="shield-checkmark-outline" size={24} color={ui.iconAccent} style={styles.rowIcon} />
      <View style={styles.rowText}>
        <Text style={[styles.rowTitle, { color: ui.rowTitle }]}>Cookies essentiels</Text>
        <Text style={[styles.rowDesc, { color: ui.rowDesc }]}>
          Nécessaires au fonctionnement de l’application (sécurité, navigation).
        </Text>
      </View>
      <View style={[styles.alwaysOnPill, { backgroundColor: ui.pillBg }]}>
        <Text style={[styles.alwaysOnText, { color: ui.pillText }]}>Toujours actif</Text>
      </View>
    </View>
  );
}

function ToggleRow({
  icon,
  title,
  desc,
  value,
  onValueChange,
  ui,
  isDark,
  isLast,
}: {
  icon: React.ComponentProps<typeof Ionicons>["name"];
  title: string;
  desc: string;
  value: boolean;
  onValueChange: (v: boolean) => void;
  ui: {
    rowTitle: string;
    rowDesc: string;
    switchTrackOff: string;
    switchTrackOn: string;
    iconAccent: string;
  };
  isDark: boolean;
  isLast?: boolean;
}) {
  return (
    <View style={[styles.row, isLast && styles.rowLast]}>
      <Ionicons name={icon} size={24} color={ui.iconAccent} style={styles.rowIcon} />
      <View style={styles.rowText}>
        <Text style={[styles.rowTitle, { color: ui.rowTitle }]}>{title}</Text>
        <Text style={[styles.rowDesc, { color: ui.rowDesc }]}>{desc}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: ui.switchTrackOff, true: ui.switchTrackOn }}
        thumbColor={isDark ? "#f0f0f0" : "#fff"}
        ios_backgroundColor={ui.switchTrackOff}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flexCol: { flex: 1 },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 20, paddingBottom: 20 },
  logo: {
    width: "100%",
    maxWidth: 280,
    height: 72,
    alignSelf: "center",
    marginTop: 6,
    marginBottom: 16,
  },
  header: { marginBottom: 18 },
  title: { fontSize: 28, fontWeight: "800", marginBottom: 10, letterSpacing: -0.3 },
  subtitle: { fontSize: 15, lineHeight: 22 },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 4,
    paddingVertical: 4,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: 12,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 16,
    paddingHorizontal: 12,
  },
  rowLast: { paddingBottom: 18 },
  rowIcon: { width: 32, marginRight: 12 },
  rowText: { flex: 1, paddingRight: 10 },
  rowTitle: { fontSize: 17, fontWeight: "700", marginBottom: 4 },
  rowDesc: { fontSize: 14, lineHeight: 20 },
  alwaysOnPill: {
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    maxWidth: "32%",
  },
  alwaysOnText: { fontSize: 12, fontWeight: "800", textAlign: "center" },
  actions: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 8,
    gap: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  primary: {
    height: 54,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryLabel: { color: "#fff", fontSize: 17, fontWeight: "700" },
  secondary: {
    height: 54,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  secondaryLabel: { fontSize: 16, fontWeight: "600" },
});
