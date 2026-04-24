import { useRouter, useFocusEffect } from "expo-router";
import React, { useCallback, useMemo } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import AuthOrangeHeader from "../components/header/AuthOrangeHeader";
import ScreenShell from "../components/ScreenShell";
import { Typography } from "../constants/theme";
import { useAuth } from "../context/AuthContext";
import { usePushPreferences } from "../context/PushPreferencesContext";
import { useThemeMode } from "../context/ThemeContext";
import { useNotificationPermission } from "../hooks/useNotificationPermission";
import { openAppNotificationSettings } from "../lib/open-app-notification-settings";

export default function AuthNotificationsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, accessToken } = useAuth();
  const { colors } = useThemeMode();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { prefs, updatePreferences, refresh, saving, masterOn, setMasterOn, pushInfo } =
    usePushPreferences();
  const { granted: osNotificationsOn, refresh: refreshOsPerm } = useNotificationPermission();

  useFocusEffect(
    useCallback(() => {
      void refresh();
      void refreshOsPerm();
    }, [refresh, refreshOsPerm])
  );

  const patch = async (partial) => {
    if (!user || !accessToken || !prefs) return;
    await updatePreferences({ ...prefs, ...partial });
  };

  const openSystemSettings = () => {
    void openAppNotificationSettings();
    void refreshOsPerm();
  };

  if (!user || !accessToken) {
    return (
      <ScreenShell hideHeader>
        <AuthOrangeHeader title="Notifications" onBack={() => router.back()} />
        <View style={[styles.empty, { paddingBottom: 24 + insets.bottom }]}>
          <Text style={styles.muted}>Connecte-toi pour gérer les notifications push.</Text>
        </View>
      </ScreenShell>
    );
  }

  if (!prefs) {
    return (
      <ScreenShell hideHeader>
        <AuthOrangeHeader title="Notifications" onBack={() => router.back()} />
        <View style={styles.load}>
          <ActivityIndicator color={colors.brandOrange} />
        </View>
      </ScreenShell>
    );
  }

  const p = prefs;

  return (
    <ScreenShell hideHeader>
      <AuthOrangeHeader title="Notifications" onBack={() => router.back()} />
      <ScrollView
        style={styles.root}
        contentContainerStyle={{ paddingBottom: 32 + insets.bottom }}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.sectionHeading}>Notifications push</Text>
        <View
          style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
        >
          <View style={styles.activateRow}>
            <Text style={[styles.activateTitle, { color: colors.primary, flex: 1, marginRight: 12 }]}>
              Recevoir des alertes
            </Text>
            <Switch
              value={masterOn}
              onValueChange={(v) => void setMasterOn(v)}
              disabled={saving}
              trackColor={{ false: colors.border, true: colors.brandOrange }}
              thumbColor="#fff"
              ios_backgroundColor={colors.border}
            />
          </View>
        </View>
        {pushInfo ? (
          <Text style={[styles.muted, { marginHorizontal: 18, marginTop: 8 }]}>{pushInfo}</Text>
        ) : null}
        {masterOn && !osNotificationsOn ? (
          <View style={[styles.osHint, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.muted, { marginBottom: 10 }]}>
              Le système de cet appareil bloque les notifications. Autorisez-les pour recevoir des
              alertes.
            </Text>
            <TouchableOpacity
              onPress={openSystemSettings}
              style={[styles.osBtn, { backgroundColor: colors.brandOrange }]}
              activeOpacity={0.88}
            >
              <Text style={styles.osBtnText}>Ouvrir les réglages du téléphone</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        <Text style={[styles.sectionHeading, styles.sectionHeadingSpaced]}>Voir notifications</Text>
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={[styles.prefRow, { borderBottomColor: colors.border }]}>
            <Text style={styles.bullet}>{"\u2022"}</Text>
            <Text style={[styles.prefLabel, { color: colors.primary, flex: 1 }]}>Toutes</Text>
            <Switch
              value={!!p.push_all_articles}
              onValueChange={(v) => void patch({ push_all_articles: v })}
              disabled={saving || !masterOn}
              trackColor={{ false: colors.border, true: colors.brandOrange }}
              thumbColor="#fff"
              ios_backgroundColor={colors.border}
            />
          </View>
          <View style={[styles.prefRow, { borderBottomColor: colors.border }]}>
            <Text style={styles.bullet}>{"\u2022"}</Text>
            <Text style={[styles.prefLabel, { color: colors.primary, flex: 1 }]}>Urgentes</Text>
            <Switch
              value={!!p.breaking_news}
              onValueChange={(v) => void patch({ breaking_news: v })}
              disabled={saving || !masterOn}
              trackColor={{ false: colors.border, true: colors.brandOrange }}
              thumbColor="#fff"
              ios_backgroundColor={colors.border}
            />
          </View>
          <View style={styles.prefRow}>
            <Text style={styles.bullet}>{"\u2022"}</Text>
            <Text style={[styles.prefLabel, { color: colors.primary, flex: 1 }]}>Côte d’Ivoire</Text>
            <Switch
              value={!!p.push_cote_ivoire}
              onValueChange={(v) => void patch({ push_cote_ivoire: v })}
              disabled={saving || !masterOn}
              trackColor={{ false: colors.border, true: colors.brandOrange }}
              thumbColor="#fff"
              ios_backgroundColor={colors.border}
            />
          </View>
        </View>

        {saving ? (
          <Text style={[styles.muted, { textAlign: "center", marginTop: 8 }]}>Enregistrement…</Text>
        ) : null}
      </ScrollView>
    </ScreenShell>
  );
}

function createStyles(colors) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.background },
    sectionHeading: {
      fontFamily: Typography.titleMain,
      fontSize: 15,
      color: colors.primary,
      marginHorizontal: 18,
      marginTop: 12,
      marginBottom: 8,
    },
    sectionHeadingSpaced: {
      marginTop: 22,
    },
    card: {
      marginHorizontal: 16,
      borderRadius: 14,
      borderWidth: StyleSheet.hairlineWidth,
      marginBottom: 4,
      overflow: "hidden",
    },
    activateRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 14,
      paddingHorizontal: 14,
    },
    activateTitle: { fontFamily: Typography.titleMain, fontSize: 16 },
    prefRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 12,
      paddingHorizontal: 12,
      borderBottomWidth: StyleSheet.hairlineWidth,
    },
    bullet: {
      fontSize: 18,
      color: colors.secondary,
      width: 22,
      marginRight: 4,
      lineHeight: 22,
    },
    prefLabel: { fontFamily: Typography.titleMain, fontSize: 16 },
    muted: { color: colors.secondary, fontFamily: Typography.textExcerpt, fontSize: 15 },
    empty: { flex: 1, justifyContent: "center", paddingHorizontal: 24 },
    load: { flex: 1, justifyContent: "center", padding: 24 },
    osHint: {
      marginHorizontal: 16,
      marginTop: 12,
      padding: 14,
      borderRadius: 12,
      borderWidth: StyleSheet.hairlineWidth,
    },
    osBtn: {
      alignSelf: "flex-start",
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderRadius: 10,
    },
    osBtnText: {
      fontFamily: Typography.titleMain,
      fontSize: 15,
      color: "#fff",
      fontWeight: "600",
    },
  });
}
