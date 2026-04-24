import { useRouter, useFocusEffect } from "expo-router";
import React, { useCallback, useMemo } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import AuthOrangeHeader from "../components/header/AuthOrangeHeader";
import ScreenShell from "../components/ScreenShell";
import { MENU_CATEGORY_I18N_KEY, MENU_ITEMS } from "../constants/categories";
import { Typography } from "../constants/theme";
import { useAuth } from "../context/AuthContext";
import { useLocale } from "../context/LocaleContext";
import { usePushPreferences } from "../context/PushPreferencesContext";
import { useThemeMode } from "../context/ThemeContext";

const COUNTRY_OPTIONS = [
  { code: "CI", fr: "Côte d’Ivoire" },
  { code: "BF", fr: "Burkina Faso" },
  { code: "SN", fr: "Sénégal" },
  { code: "ML", fr: "Mali" },
  { code: "FR", fr: "France" },
  { code: "US", fr: "États-Unis" },
  { code: "OTHER", fr: "Autre / Monde" },
];

function toggleInList(list, code) {
  const s = new Set(list);
  if (s.has(code)) s.delete(code);
  else s.add(code);
  return Array.from(s);
}

function toggleCategoryKeys(keys, key) {
  const s = new Set(keys);
  if (s.has(key)) s.delete(key);
  else s.add(key);
  return Array.from(s);
}

export default function AuthNewsletterScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, accessToken } = useAuth();
  const { colors } = useThemeMode();
  const { t } = useLocale();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { prefs, updatePreferences, refresh, saving } = usePushPreferences();

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh])
  );

  const mergeExtras = (extraPartial) => {
    if (!prefs) return prefs;
    const ex = prefs.newsletter_extras || { countries: [], category_keys: [], channel: "email", whatsapp: "" };
    return {
      ...prefs,
      newsletter_extras: { ...ex, ...extraPartial },
    };
  };

  const save = async (next) => {
    if (!user || !accessToken) return;
    await updatePreferences(next);
  };

  if (!user || !accessToken) {
    return (
      <ScreenShell hideHeader>
        <AuthOrangeHeader title="Newsletter" onBack={() => router.back()} />
        <View style={[styles.hintBox, { paddingBottom: 24 + insets.bottom }]}>
          <Text style={styles.muted}>Connecte-toi pour t’inscrire aux newsletters personnalisées.</Text>
        </View>
      </ScreenShell>
    );
  }

  if (!prefs) {
    return (
      <ScreenShell hideHeader>
        <AuthOrangeHeader title="Newsletter" onBack={() => router.back()} />
        <View style={styles.load}>
          <ActivityIndicator color={colors.brandOrange} />
        </View>
      </ScreenShell>
    );
  }

  const ex = prefs.newsletter_extras || { countries: [], category_keys: [], channel: "email", whatsapp: "" };
  const countries = ex.countries || [];
  const categoryKeys = ex.category_keys || [];
  const channel = ex.channel === "whatsapp" ? "whatsapp" : "email";

  return (
    <ScreenShell hideHeader>
      <AuthOrangeHeader title="Newsletter" onBack={() => router.back()} />
      <ScrollView
        style={styles.root}
        contentContainerStyle={{ paddingBottom: 32 + insets.bottom }}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.lead}>
          Coche les pays et rubriques qui t’intéressent, puis indique l’e-mail ou le numéro WhatsApp pour recevoir
          l’envoi. Les choix sont enregistrés sur ton compte.
        </Text>

        <Text style={styles.blockTitle}>Éditions</Text>
        <View style={[styles.card, { borderColor: colors.border, backgroundColor: colors.card }]}>
          <View style={styles.rowSwitch}>
            <Text style={[styles.label, { color: colors.primary }]}>Newsletter éditoriale</Text>
            <Switch
              value={!!prefs.newsletter_editorial}
              onValueChange={(v) => void save({ ...prefs, newsletter_editorial: v })}
              disabled={saving}
              trackColor={{ false: colors.border, true: colors.brandOrange }}
              thumbColor="#fff"
              ios_backgroundColor={colors.border}
            />
          </View>
          <View style={styles.rowSwitch}>
            <Text style={[styles.label, { color: colors.primary }]}>Offres & partenaires (marketing)</Text>
            <Switch
              value={!!prefs.newsletter_marketing}
              onValueChange={(v) => void save({ ...prefs, newsletter_marketing: v })}
              disabled={saving}
              trackColor={{ false: colors.border, true: colors.brandOrange }}
              thumbColor="#fff"
              ios_backgroundColor={colors.border}
            />
          </View>
        </View>

        <Text style={styles.blockTitle}>Par pays</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.pillCarousel}
        >
          {COUNTRY_OPTIONS.map((c) => {
            const on = countries.includes(c.code);
            return (
              <TouchableOpacity
                key={c.code}
                style={[
                  styles.pill,
                  {
                    borderColor: on ? colors.brandOrange : colors.border,
                    borderWidth: on ? 2 : 1,
                    backgroundColor: on ? "rgba(255,105,7,0.2)" : colors.card,
                  },
                ]}
                onPress={() => void save(mergeExtras({ countries: toggleInList(countries, c.code) }))}
                activeOpacity={0.85}
              >
                <Text style={[styles.pillText, { color: on ? colors.brandOrange : colors.primary }]}>
                  {c.fr}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <Text style={styles.blockTitle}>Par rubrique</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.pillCarousel}
        >
          {MENU_ITEMS.map((item) => {
            const on = categoryKeys.includes(item.key);
            return (
              <TouchableOpacity
                key={item.key}
                style={[
                  styles.pill,
                  {
                    borderColor: on ? colors.brandOrange : colors.border,
                    borderWidth: on ? 2 : 1,
                    backgroundColor: on ? "rgba(255,105,7,0.2)" : colors.card,
                  },
                ]}
                onPress={() =>
                  void save(mergeExtras({ category_keys: toggleCategoryKeys(categoryKeys, item.key) }))
                }
                activeOpacity={0.85}
              >
                <Text
                  style={[styles.pillText, { color: on ? colors.brandOrange : colors.primary }]}
                >
                  {t(MENU_CATEGORY_I18N_KEY[item.key] || "catActu")}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <Text style={styles.blockTitle}>Où te joindre</Text>
        <View style={[styles.card, { borderColor: colors.border, backgroundColor: colors.card }]}>
          <View style={styles.rowSwitch}>
            <View style={{ flex: 1, marginRight: 8 }}>
              <Text style={[styles.label, { color: colors.primary }]}>Utiliser WhatsApp plutôt que l’e-mail</Text>
              <Text style={[styles.subl, { color: colors.secondary }]}>Sinon, on utilise l’e-mail de ton compte.</Text>
            </View>
            <Switch
              value={channel === "whatsapp"}
              onValueChange={(v) => void save(mergeExtras({ channel: v ? "whatsapp" : "email" }))}
              disabled={saving}
              trackColor={{ false: colors.border, true: colors.brandOrange }}
              thumbColor="#fff"
            />
          </View>
          {channel === "email" ? (
            <TextInput
              value={user.email || ""}
              keyboardType="email-address"
              autoCapitalize="none"
              style={[styles.input, { color: colors.primary, borderColor: colors.border }]}
              editable={false}
            />
          ) : (
            <TextInput
              value={ex.whatsapp || ""}
              onChangeText={(v) => void save(mergeExtras({ whatsapp: v }))}
              style={[styles.input, { color: colors.primary, borderColor: colors.border }]}
              placeholder="+225 07 …"
              placeholderTextColor={colors.secondary}
              keyboardType="phone-pad"
            />
          )}
        </View>

        <Text style={styles.footNote}>
          En enregistrant, ta sélection est transmise à la rédaction pour t’inscrire aux envois correspondants. Tu
          peux te désinscrire en désactivant les options ci-dessus.
        </Text>
        {saving ? (
          <Text style={[styles.muted, { textAlign: "center" }]}>Enregistrement…</Text>
        ) : null}
      </ScrollView>
    </ScreenShell>
  );
}

function createStyles(colors) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.background },
    lead: {
      fontFamily: Typography.textExcerpt,
      fontSize: 14,
      lineHeight: 20,
      color: colors.secondary,
      paddingHorizontal: 18,
      marginTop: 8,
      marginBottom: 12,
    },
    blockTitle: {
      fontFamily: Typography.titleMain,
      fontSize: 14,
      textTransform: "uppercase",
      letterSpacing: 0.4,
      color: colors.primary,
      marginTop: 16,
      marginBottom: 8,
      marginHorizontal: 16,
    },
    card: {
      marginHorizontal: 16,
      borderRadius: 14,
      borderWidth: StyleSheet.hairlineWidth,
      paddingVertical: 4,
    },
    rowSwitch: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 12,
      paddingHorizontal: 12,
    },
    label: { fontFamily: Typography.titleMain, fontSize: 15, flex: 1, marginRight: 8 },
    subl: { fontSize: 12, marginTop: 4, fontFamily: Typography.textExcerpt },
    pillCarousel: {
      paddingHorizontal: 12,
      paddingBottom: 6,
      gap: 10,
      flexDirection: "row",
      alignItems: "center",
    },
    pill: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, marginRight: 2 },
    pillText: { fontSize: 13, fontFamily: Typography.textExcerpt },
    input: {
      marginHorizontal: 12,
      marginBottom: 10,
      borderWidth: 1,
      borderRadius: 10,
      padding: 10,
      fontSize: 15,
    },
    footNote: { marginHorizontal: 16, marginTop: 16, color: colors.secondary, fontSize: 12, lineHeight: 18 },
    muted: { color: colors.secondary, fontFamily: Typography.textExcerpt },
    hintBox: { flex: 1, justifyContent: "center", padding: 20 },
    load: { flex: 1, justifyContent: "center" },
  });
}
