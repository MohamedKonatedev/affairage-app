import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import Constants from "expo-constants";
import * as WebBrowser from "expo-web-browser";
import React, { useMemo } from "react";
import {
  Alert,
  Linking,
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
import { BASE_URL } from "../constants/affairage";
import { Typography } from "../constants/theme";
import { useAuth } from "../context/AuthContext";
import { useLocale } from "../context/LocaleContext";
import { useThemeMode } from "../context/ThemeContext";
import { clearOnboardingForWelcomeReplay } from "../lib/onboarding-flow";
import { safeGetItem } from "../lib/safe-async-storage";
import {
  getServerPreferences,
  putServerPreferences,
} from "../services/domain/user-data";
import {
  GUEST_PUSH_PREF_KEY,
  getPushPermissionStatus,
  registerGuestPushDevice,
  registerPushDevice,
  syncPushDeviceWithPreferences,
  unregisterGuestPushDevice,
  unregisterPushDevice,
} from "../services/domain/push";

const LINKS = [
  {
    key: "legal",
    label: "Mentions légales",
    url: `${BASE_URL}/`,
  },
  {
    key: "privacy",
    label: "Confidentialité",
    url: `${BASE_URL}/`,
  },
  {
    key: "contact",
    label: "Nous contacter",
    url: `${BASE_URL}/`,
  },
];

export default function SettingsScreen() {
  const router = useRouter();
  const { user, accessToken } = useAuth();
  const { t } = useLocale();
  const { colors } = useThemeMode();
  const styles = useMemo(() => createSettingsStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const [prefs, setPrefs] = React.useState(null);
  const [saving, setSaving] = React.useState(false);
  const [pushInfo, setPushInfo] = React.useState("");
  const [guestPushOn, setGuestPushOn] = React.useState(false);
  const [guestPushReady, setGuestPushReady] = React.useState(false);
  const version =
    Constants.expoConfig?.version ?? Constants.nativeAppVersion ?? "1.0.0";

  React.useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (!user || !accessToken) return;
      try {
        const data = await getServerPreferences(accessToken);
        if (!cancelled) {
          if (data == null) setPrefs(null);
          else setPrefs(data);
        }
      } catch {
        if (!cancelled) setPrefs(null);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [user?.id, accessToken]);

  React.useEffect(() => {
    if (user) {
      setGuestPushReady(true);
      return;
    }
    let cancelled = false;
    void (async () => {
      const v = await safeGetItem(GUEST_PUSH_PREF_KEY);
      if (!cancelled) {
        setGuestPushOn(v === "1");
        setGuestPushReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  React.useEffect(() => {
    if (!user || !accessToken || !prefs?.push_enabled) return;
    void syncPushDeviceWithPreferences(accessToken, { requestPermission: false });
  }, [user?.id, accessToken, prefs?.push_enabled]);

  const patchPrefs = async (next) => {
    if (!accessToken || !user || !prefs) return;
    setSaving(true);
    setPrefs(next);
    try {
      const saved = await putServerPreferences(accessToken, next);
      if (saved != null) {
        setPrefs(saved);
      }
    } finally {
      setSaving(false);
    }
  };

  const onTogglePushEnabled = async (nextValue) => {
    if (!accessToken || !user || !prefs) return;
    setPushInfo("");
    if (!nextValue) {
      await patchPrefs({ ...prefs, push_enabled: false });
      try {
        await unregisterPushDevice(accessToken);
      } catch {
        /* keep UX stable */
      }
      try {
        await unregisterGuestPushDevice();
      } catch {
        /* même jeton : retirer aussi l’enregistrement invité */
      }
      return;
    }

    const statusBefore = await getPushPermissionStatus();
    // Ne pas utiliser syncPushDeviceWithPreferences ici : le serveur a encore
    // push_enabled=false tant qu'on n'a pas patchPrefs, ce qui bloquait la réactivation.
    let reg;
    try {
      reg = await registerPushDevice(accessToken, {
        requestPermission: true,
      });
    } catch {
      setPushInfo("Erreur réseau ou serveur lors de l’enregistrement de l’appareil.");
      return;
    }
    if (!reg.ok) {
      if (reg.reason === "unauthorized") {
        return;
      }
      if (statusBefore === "denied" || reg.reason === "permission_denied") {
        setPushInfo("Notifications desactivees: autorisation refusee sur cet appareil.");
      } else if (reg.reason === "token_unavailable") {
        setPushInfo(
          "Jeton push indisponible (projet Expo / build). Reconstruire l’app ou vérifier la connexion."
        );
      } else if (reg.reason === "not_device") {
        setPushInfo("Les notifications push ne sont pas disponibles sur simulateur.");
      } else {
        setPushInfo("Impossible d’activer les notifications pour le moment.");
      }
      return;
    }
    await patchPrefs({ ...prefs, push_enabled: true, breaking_news: true });
  };

  const onGuestPushToggle = async (nextValue) => {
    setPushInfo("");
    if (!nextValue) {
      try {
        await unregisterGuestPushDevice();
      } catch {
        /* ignore */
      }
      setGuestPushOn(false);
      return;
    }
    const statusBefore = await getPushPermissionStatus();
    let reg;
    try {
      reg = await registerGuestPushDevice({ requestPermission: true });
    } catch {
      setPushInfo("Erreur réseau lors de l’activation des notifications.");
      return;
    }
    if (!reg.ok) {
      if (statusBefore === "denied" || reg.reason === "permission_denied") {
        setPushInfo("Notifications désactivées : autorisation refusée sur cet appareil.");
      } else if (reg.reason === "token_unavailable") {
        setPushInfo(
          "Jeton indisponible (build Expo). Reconstruire l’app ou vérifier la connexion."
        );
      } else if (reg.reason === "not_device") {
        setPushInfo("Les notifications ne sont pas disponibles sur simulateur.");
      } else {
        setPushInfo("Impossible d’activer les notifications pour le moment.");
      }
      return;
    }
    setGuestPushOn(true);
  };

  return (
    <ScreenShell hideHeader>
      <AuthOrangeHeader title="Paramètres" onBack={() => router.back()} />
      <ScrollView
        style={styles.screen}
        contentContainerStyle={{
          paddingTop: 12,
          paddingBottom: insets.bottom + 32,
          paddingHorizontal: 20,
        }}
      >

      <Text style={styles.section}>Application</Text>
      <View style={styles.card}>
        <Text style={styles.cardLabel}>Version</Text>
        <Text style={styles.cardValue}>{version}</Text>
      </View>
      <View style={styles.cardColumn}>
        <TouchableOpacity
          style={styles.linkRow}
          onPress={() =>
            Alert.alert(
              "Bienvenue et cookies",
              "Revoyez l’écran d’accueil (politique cookies, présentation) comme à la première ouverture.",
              [
                { text: "Annuler", style: "cancel" },
                {
                  text: "Continuer",
                  onPress: () => {
                    void (async () => {
                      await clearOnboardingForWelcomeReplay();
                      router.replace("/welcome");
                    })();
                  },
                },
              ]
            )
          }
          activeOpacity={0.85}
        >
          <Text style={styles.linkLabel}>Bienvenue et politique cookies</Text>
          <Ionicons name="chevron-forward" size={20} color={colors.secondary} />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.linkRow}
          onPress={() => router.push("/cookies-settings")}
          activeOpacity={0.85}
        >
          <Text style={styles.linkLabel}>Paramètres détaillés des cookies</Text>
          <Ionicons name="chevron-forward" size={20} color={colors.secondary} />
        </TouchableOpacity>
      </View>

      <Text style={styles.section}>AFFAIRAGE.CI</Text>
      <View style={styles.cardColumn}>
        {LINKS.map((item) => (
          <TouchableOpacity
            key={item.key}
            style={styles.linkRow}
            onPress={() => void WebBrowser.openBrowserAsync(item.url)}
            activeOpacity={0.85}
          >
            <Text style={styles.linkLabel}>{item.label}</Text>
            <Ionicons
              name="open-outline"
              size={20}
              color={colors.secondary}
            />
          </TouchableOpacity>
        ))}
        <TouchableOpacity
          style={styles.linkRow}
          onPress={() =>
            Linking.openURL(
              `mailto:contact@affairage.ci?subject=Application%20mobile`
            )
          }
        >
          <Text style={styles.linkLabel}>Écrire à la rédaction</Text>
          <Ionicons
            name="mail-outline"
            size={20}
            color={colors.secondary}
          />
        </TouchableOpacity>
      </View>

      <Text style={styles.section}>Compte & notifications</Text>
      {!user ? (
        <View style={styles.cardColumn}>
          {guestPushReady ? (
            <View style={styles.switchRow}>
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={styles.linkLabel}>Notifications push</Text>
                <Text style={[styles.cardValue, { marginTop: 4, fontSize: 13 }]}>
                  Sans compte : alertes nouveaux articles (Affairage, Europe Actu, Sport +).
                </Text>
              </View>
              <Switch
                value={guestPushOn}
                onValueChange={(v) => void onGuestPushToggle(v)}
              />
            </View>
          ) : (
            <View style={styles.card}>
              <Text style={styles.cardLabel}>Chargement…</Text>
            </View>
          )}
          {pushInfo && !user ? <Text style={styles.pushInfo}>{pushInfo}</Text> : null}
          <TouchableOpacity style={styles.linkRow} onPress={() => router.push("/auth/login")}>
            <Text style={styles.linkLabel}>Se connecter pour gérer compte et préférences</Text>
            <Ionicons name="chevron-forward" size={20} color={colors.secondary} />
          </TouchableOpacity>
        </View>
      ) : prefs ? (
        <View style={styles.cardColumn}>
          <View style={styles.switchRow}>
            <Text style={styles.linkLabel}>Notifications push</Text>
            <Switch
              value={!!prefs.push_enabled}
              onValueChange={(v) => void onTogglePushEnabled(v)}
              disabled={saving}
            />
          </View>
          <View style={styles.switchRow}>
            <Text style={styles.linkLabel}>Breaking news</Text>
            <Switch
              value={!!prefs.breaking_news}
              onValueChange={(v) => void patchPrefs({ ...prefs, breaking_news: v })}
              disabled={saving}
            />
          </View>
          <View style={styles.switchRow}>
            <Text style={styles.linkLabel}>Newsletter éditoriale</Text>
            <Switch
              value={!!prefs.newsletter_editorial}
              onValueChange={(v) =>
                void patchPrefs({ ...prefs, newsletter_editorial: v })
              }
              disabled={saving}
            />
          </View>
          <View style={styles.switchRow}>
            <Text style={styles.linkLabel}>Newsletter marketing</Text>
            <Switch
              value={!!prefs.newsletter_marketing}
              onValueChange={(v) =>
                void patchPrefs({ ...prefs, newsletter_marketing: v })
              }
              disabled={saving}
            />
          </View>
          <View style={styles.selectBlock}>
            <Text style={styles.smallLabel}>Fréquence des alertes</Text>
            <View style={styles.choiceRow}>
              {["realtime", "hourly", "daily"].map((f) => (
                <TouchableOpacity
                  key={f}
                  style={[
                    styles.choiceBtn,
                    prefs.alert_frequency === f && styles.choiceBtnActive,
                  ]}
                  onPress={() => void patchPrefs({ ...prefs, alert_frequency: f })}
                >
                  <Text
                    style={[
                      styles.choiceBtnText,
                      prefs.alert_frequency === f && styles.choiceBtnTextActive,
                    ]}
                  >
                    {f === "realtime" ? "Temps réel" : f === "hourly" ? "Horaire" : "Quotidien"}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
          {pushInfo ? <Text style={styles.pushInfo}>{pushInfo}</Text> : null}
        </View>
      ) : (
        <View style={styles.card}>
          <Text style={styles.cardLabel}>Chargement des préférences…</Text>
        </View>
      )}

      <Text style={styles.footer}>
        © {new Date().getFullYear()} AFFAIRAGE.CI — Tous droits réservés.
      </Text>
      </ScrollView>
    </ScreenShell>
  );
}

function createSettingsStyles(colors) {
  return StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  section: {
    marginTop: 8,
    marginBottom: 10,
    fontFamily: Typography.accent,
    fontSize: 13,
    color: colors.secondary,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  card: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    marginBottom: 8,
  },
  cardLabel: {
    fontFamily: Typography.textExcerpt,
    fontSize: 15,
    color: colors.primary,
  },
  cardValue: {
    fontFamily: Typography.titleMain,
    fontSize: 15,
    color: colors.secondary,
  },
  cardColumn: {
    borderRadius: 12,
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    overflow: "hidden",
  },
  linkRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  selectBlock: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  smallLabel: {
    fontFamily: Typography.textExcerpt,
    fontSize: 12,
    color: colors.secondary,
    marginBottom: 8,
  },
  choiceRow: {
    flexDirection: "row",
    gap: 8,
  },
  choiceBtn: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  choiceBtnActive: {
    borderColor: colors.brandOrange,
    backgroundColor: "rgba(255,105,7,0.12)",
  },
  choiceBtnText: {
    fontFamily: Typography.textExcerpt,
    color: colors.primary,
    fontSize: 12,
  },
  choiceBtnTextActive: {
    color: colors.brandOrange,
  },
  linkLabel: {
    fontFamily: Typography.titleMain,
    fontSize: 16,
    color: colors.primary,
  },
  pushInfo: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontFamily: Typography.textExcerpt,
    fontSize: 12,
    color: colors.secondary,
  },
  footer: {
    marginTop: 28,
    textAlign: "center",
    fontFamily: Typography.textExcerpt,
    fontSize: 12,
    color: colors.secondary,
    lineHeight: 18,
  },
  });
}
