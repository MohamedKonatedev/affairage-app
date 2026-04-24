import { Ionicons } from "@expo/vector-icons";
import Constants from "expo-constants";
import { useFocusEffect, useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import ScreenShell from "../components/ScreenShell";
import { openStoreListingForReview } from "../constants/app-store";
import { MENU_ITEMS } from "../constants/categories";
import { NETWORK_MEDIA_ROWS } from "../constants/network-media";
import { SOCIAL_LINKS } from "../constants/affairage";
import { Typography } from "../constants/theme";
import { useAuth } from "../context/AuthContext";
import { useLocale } from "../context/LocaleContext";
import { usePushPreferences } from "../context/PushPreferencesContext";
import { useReaderText } from "../context/ReaderTextContext";
import { useThemeMode } from "../context/ThemeContext";
import {
  clearAllCache,
  clearContentCache,
  clearImageCache,
  formatMegabytesLabel,
  getCacheUsage,
} from "../lib/cache-manager";
import { useNotificationPermission } from "../hooks/useNotificationPermission";
import { prefetchCategoryByKey } from "../lib/prefetch-category";

const CAT_T = {
  actu: "catActu",
  business: "catBusiness",
  "people-showbiz": "catPeople",
  lifestyle: "catLifestyle",
  "videos-interviews": "catVideos",
  "divers-archives": "catArchives",
};

const SOCIAL_ROW = [
  { key: "fb", url: SOCIAL_LINKS.facebook, icon: "logo-facebook" },
  { key: "x", url: SOCIAL_LINKS.x, icon: "logo-twitter" },
  { key: "yt", url: SOCIAL_LINKS.youtube, icon: "logo-youtube" },
  { key: "ig", url: SOCIAL_LINKS.instagram, icon: "logo-instagram" },
];

const ABOUT_LINKS = [
  { key: "who", t: "menuAboutWho", url: "https://www.affairage.ci/qui-sommes-nous/" },
  { key: "charter", t: "menuAboutCharter", url: "https://www.affairage.ci/charte-de-deontologie-affairage-ci/" },
  { key: "contact", t: "menuAboutContact", url: "https://www.affairage.ci/nous-contacter/" },
  { key: "legal", t: "menuAboutLegal", url: "https://www.affairage.ci/mentions-legales/" },
  { key: "privacy", t: "menuAboutPrivacy", url: "https://www.affairage.ci/politique-de-confidentialite/" },
  { key: "cookies", t: "menuAboutCookies", url: "https://www.affairage.ci/cookies/" },
];

const LOCALE_CODES = ["fr", "en", "pt", "ar", "es"];

const LOCALE_LABELS = {
  fr: "FR — Français",
  en: "EN — English",
  pt: "PT — Português",
  ar: "AR — العربية",
  es: "ES — Español",
};

const THEME_KEYS = [
  { value: "light", dict: "themeLight" },
  { value: "dark", dict: "themeDark" },
  { value: "system", dict: "themeSystem" },
];

/** Aligné sur `(tabs)/_layout` : `tabBarShell.height` 62 + `bottom: max(0, insets.bottom-14)` + marge. */
function tabBarContentPaddingBottom(safeBottom) {
  const floatBarOffset = Math.max(0, safeBottom - 14);
  return floatBarOffset + 62 + 20;
}

export default function MenuScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { locale, setLocale, t } = useLocale();
  const { preference, setPreference, colors } = useThemeMode();
  const { user } = useAuth();
  const {
    masterOn,
    setMasterOn,
    saving: pushSaving,
    ready: pushReady,
    pushInfo,
    prefs: pushPrefs,
  } = usePushPreferences();
  const { granted: osPushGranted, refresh: refreshOsPush } = useNotificationPermission();
  const {
    scale: textScale,
    increase: textSizeUp,
    decrease: textSizeDown,
    canIncrease,
    canDecrease,
  } = useReaderText();

  const styles = useMemo(() => createMenuStyles(colors), [colors]);
  const [picker, setPicker] = useState(null);
  const [menuQuery, setMenuQuery] = useState("");
  const [cacheModal, setCacheModal] = useState(false);
  const [cacheUsage, setCacheUsage] = useState(null);
  const [appRating, setAppRating] = useState(0);
  const [rateModal, setRateModal] = useState(false);
  const [rateName, setRateName] = useState("");
  const [rateComment, setRateComment] = useState("");

  const onRatePressSend = () => {
    if (appRating < 1) {
      Alert.alert("Note", "Choisissez d’abord un nombre d’étoiles.");
      return;
    }
    setRateModal(true);
  };

  const onRateSubmit = async () => {
    const n = rateName.trim();
    if (!n) {
      Alert.alert("Avis", "Indiquez votre nom pour valider.");
      return;
    }
    setRateModal(false);
    setRateName("");
    setRateComment("");
    try {
      await openStoreListingForReview();
    } catch {
      /* ignore */
    }
    Alert.alert(
      "Merci",
      `Merci ${n} pour votre note de ${appRating}/5. La fiche de l’app sur la boutique devrait s’ouvrir.`
    );
  };

  useFocusEffect(
    useCallback(() => {
      void refreshOsPush();
    }, [refreshOsPush])
  );

  useEffect(() => {
    if (!cacheModal) return undefined;
    let alive = true;
    setCacheUsage(null);
    void getCacheUsage().then((u) => {
      if (alive) setCacheUsage(u);
    });
    return () => {
      alive = false;
    };
  }, [cacheModal]);

  const version =
    Constants.expoConfig?.version ?? Constants.nativeAppVersion ?? "1.0.0";

  const themeLabel = (key) => {
    const row = THEME_KEYS.find((k) => k.value === key);
    return row ? t(row.dict) : key;
  };

  const notificationsReady = pushReady && (user ? pushPrefs != null : true);

  const runCacheClear = async (kind) => {
    setCacheModal(false);
    try {
      if (kind === "all") await clearAllCache();
      else if (kind === "images") await clearImageCache();
      else if (kind === "content") await clearContentCache();
    } catch {
      /* ignore */
    }
    Alert.alert(t("menuCacheClearedTitle"), t("menuCacheClearedBody"));
  };

  const openCacheOptions = () => {
    setCacheModal(true);
  };

  const menuScrollBottomPad = tabBarContentPaddingBottom(insets.bottom);

  return (
    <ScreenShell>
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.background }}
        contentContainerStyle={{ paddingBottom: menuScrollBottomPad }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.searchBox}>
          <Ionicons name="search" size={20} color={colors.secondary} />
          <TextInput
            style={styles.searchInput}
            value={menuQuery}
            onChangeText={setMenuQuery}
            placeholder={t("menuSearchPlaceholder")}
            placeholderTextColor={colors.secondary}
            returnKeyType="search"
            onSubmitEditing={() => {
              const trimmed = menuQuery.trim();
              router.push({ pathname: "/search", params: trimmed ? { q: trimmed } : {} });
            }}
          />
          <TouchableOpacity
            onPress={() => {
              const trimmed = menuQuery.trim();
              router.push({ pathname: "/search", params: trimmed ? { q: trimmed } : {} });
            }}
            hitSlop={8}
          >
            <Ionicons name="arrow-forward" size={20} color={colors.brandOrange} />
          </TouchableOpacity>
        </View>

        <Text style={[styles.sectionMega, { color: colors.primary, marginTop: 14 }]}>
          {t("menuSectionPreferences")}
        </Text>

        <Text style={[styles.groupLabel, { color: colors.secondary }]}>{t("language")}</Text>
        <TouchableOpacity
          style={[styles.selectTrigger, { borderColor: colors.border, backgroundColor: colors.card }]}
          onPress={() => setPicker("lang")}
          activeOpacity={0.85}
        >
          <Text style={[styles.selectTriggerText, { color: colors.primary }]}>
            {LOCALE_LABELS[locale] ?? locale.toUpperCase()}
          </Text>
          <Ionicons name="chevron-down" size={22} color={colors.secondary} />
        </TouchableOpacity>

        <Text style={[styles.groupLabel, { color: colors.secondary }]}>{t("themeTitle")}</Text>
        <TouchableOpacity
          style={[styles.selectTrigger, { borderColor: colors.border, backgroundColor: colors.card }]}
          onPress={() => setPicker("theme")}
          activeOpacity={0.85}
        >
          <Text style={[styles.selectTriggerText, { color: colors.primary }]}>{themeLabel(preference)}</Text>
          <Ionicons name="chevron-down" size={22} color={colors.secondary} />
        </TouchableOpacity>

        <View style={styles.textSizeBlock}>
          <View style={styles.textSizeRow}>
            <Ionicons name="text" size={22} color={colors.brandOrange} />
            <Text style={[styles.textSizeLabel, { color: colors.primary }]}>{t("menuTextSize")}</Text>
            <View style={styles.textSizeStepper}>
              <TouchableOpacity
                style={[
                  styles.stepperBtn,
                  { borderColor: colors.border, opacity: canDecrease ? 1 : 0.4 },
                ]}
                onPress={textSizeDown}
                disabled={!canDecrease}
                hitSlop={6}
              >
                <Ionicons name="remove" size={22} color={colors.primary} />
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.stepperBtn,
                  { borderColor: colors.border, opacity: canIncrease ? 1 : 0.4 },
                ]}
                onPress={textSizeUp}
                disabled={!canIncrease}
                hitSlop={6}
              >
                <Ionicons name="add" size={22} color={colors.primary} />
              </TouchableOpacity>
            </View>
          </View>
          <Text
            style={[
              styles.previewText,
              { color: colors.secondary, fontSize: 14 * textScale, lineHeight: 20 * textScale },
            ]}
          >
            {t("menuTextSizePreview")}
          </Text>
        </View>

        <View
          style={[
            styles.notifRow,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Ionicons name="notifications-outline" size={22} color={colors.brandOrange} style={{ marginRight: 10 }} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.notifLabel, { color: colors.primary }]}>{t("menuNotifications")}</Text>
            {user && !pushPrefs ? (
              <Text style={[styles.notifSub, { color: colors.secondary }]}>Chargement des préférences…</Text>
            ) : !notificationsReady ? (
              <Text style={[styles.notifSub, { color: colors.secondary }]}>…</Text>
            ) : (
              <Text style={[styles.notifSub, { color: colors.secondary }]}>
                {masterOn
                  ? osPushGranted
                    ? "Alertes activées sur ce compte et sur l’appareil."
                    : "Activé dans l’app : ouvrez les réglages du téléphone si le système bloque encore l’affichage."
                  : "Alertes désactivées (compte et envoi côté serveur)."}
              </Text>
            )}
          </View>
          <Switch
            value={masterOn}
            onValueChange={(v) => {
              void setMasterOn(v);
              void refreshOsPush();
            }}
            disabled={pushSaving}
            trackColor={{ false: colors.border, true: colors.brandOrange }}
            thumbColor="#fff"
            ios_backgroundColor={colors.border}
          />
        </View>
        {pushInfo ? (
          <Text style={[styles.pushHint, { color: colors.secondary }]}>{pushInfo}</Text>
        ) : null}

        <Text style={[styles.sectionMega, { color: colors.primary, marginTop: 32 }]}>
          {t("menuSectionRubrics")}
        </Text>
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {MENU_ITEMS.map((item) => (
            <TouchableOpacity
              key={item.key}
              style={[styles.menuRow, { borderBottomColor: colors.border }]}
              onPressIn={() => prefetchCategoryByKey(locale, item.key)}
              onPress={() =>
                router.push({
                  pathname: "/categories",
                  params: {
                    categoryKey: item.key,
                    title: t(CAT_T[item.key]),
                  },
                })
              }
            >
              <Ionicons name="folder-outline" size={22} color={colors.brandOrange} />
              <Text style={[styles.menuRowLabel, { color: colors.primary }]}>{t(CAT_T[item.key])}</Text>
              <Ionicons name="chevron-forward" size={20} color={colors.border} />
            </TouchableOpacity>
          ))}
        </View>

        <Text style={[styles.sectionMega, { color: colors.primary, marginTop: 28 }]}>
          {t("menuSectionAbout")}
        </Text>
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {ABOUT_LINKS.map((row) => (
            <TouchableOpacity
              key={row.key}
              style={[styles.menuRow, { borderBottomColor: colors.border }]}
              onPress={() => void WebBrowser.openBrowserAsync(row.url)}
            >
              <Ionicons name="document-text-outline" size={20} color={colors.secondary} />
              <Text style={[styles.menuRowLabel, { color: colors.primary }]}>{t(row.t)}</Text>
              <Ionicons name="open-outline" size={18} color={colors.secondary} />
            </TouchableOpacity>
          ))}
        </View>

        <Text style={[styles.socialFollowLabel, { color: colors.primary }]}>{t("menuFollowUsSocial")}</Text>
        <View style={[styles.socialStrip, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {SOCIAL_ROW.map((s) => (
            <TouchableOpacity
              key={s.key}
              style={styles.socialIconBtn}
              onPress={() => void WebBrowser.openBrowserAsync(s.url)}
              activeOpacity={0.8}
            >
              <Ionicons name={s.icon} size={26} color={colors.brandOrange} />
            </TouchableOpacity>
          ))}
        </View>

        <View
          style={[
            styles.ratingBlock,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.ratingTitle, { color: colors.primary }]}>
            Vous aimez l’application AFFAIRAGE ? Dites-nous à quel point
          </Text>
          <View style={styles.starRow}>
            {[1, 2, 3, 4, 5].map((s) => (
              <TouchableOpacity
                key={s}
                onPress={() => setAppRating(s)}
                style={styles.starHit}
                hitSlop={6}
                accessibilityLabel={`${s} étoile${s > 1 ? "s" : ""}`}
              >
                <Ionicons
                  name={s <= appRating ? "star" : "star-outline"}
                  size={32}
                  color={s <= appRating ? colors.brandOrange : colors.border}
                />
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity
            style={[styles.ratingSendBtn, { backgroundColor: colors.brandOrange }]}
            onPress={onRatePressSend}
            activeOpacity={0.9}
          >
            <Text style={styles.ratingSendText}>Envoyer</Text>
          </TouchableOpacity>
        </View>

        <Text style={[styles.sectionMega, { color: colors.primary }]}>{t("menuSectionCache")}</Text>
        <TouchableOpacity
          style={[styles.selectTrigger, { borderColor: colors.border, backgroundColor: colors.card }]}
          onPress={openCacheOptions}
          activeOpacity={0.85}
        >
          <Ionicons name="trash-outline" size={22} color={colors.brandOrange} />
          <Text style={[styles.selectTriggerText, { color: colors.primary, flex: 1 }]}>
            {t("menuCacheWhat")}
          </Text>
          <Ionicons name="chevron-forward" size={20} color={colors.border} />
        </TouchableOpacity>

        <Text style={[styles.sectionMega, { color: colors.primary }]}>{t("menuSectionMedia")}</Text>
        <View style={styles.mediaRowLine}>
          {NETWORK_MEDIA_ROWS.map((item) => (
            <TouchableOpacity
              key={item.key}
              style={styles.mediaCell}
              activeOpacity={0.85}
              onPress={() => void WebBrowser.openBrowserAsync(item.url)}
            >
              <View
                style={[
                  styles.mediaLogoWrap,
                  item.specialWhiteBg ? styles.mediaLogoWrapWhite : null,
                  { borderColor: colors.border },
                ]}
              >
                <Image
                  source={item.logo}
                  style={item.specialWhiteBg ? styles.mediaLogoSport : styles.mediaLogo}
                  resizeMode={item.specialWhiteBg ? "contain" : "cover"}
                />
              </View>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={[styles.sectionMega, { color: colors.primary }]}>{t("menuSectionApp")}</Text>
        <View style={[styles.versionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.versionLabel, { color: colors.secondary }]}>{t("menuAppVersion")}</Text>
          <Text style={[styles.versionValue, { color: colors.primary }]}>{version}</Text>
        </View>
      </ScrollView>

      <Modal visible={picker === "lang"} transparent animationType="fade" onRequestClose={() => setPicker(null)}>
        <View style={styles.modalRoot}>
          <Pressable style={styles.modalDismiss} onPress={() => setPicker(null)} />
          <View style={[styles.modalSheet, { backgroundColor: colors.card, borderColor: colors.border }]}>
            {LOCALE_CODES.map((code) => (
              <TouchableOpacity
                key={code}
                style={[styles.modalRow, { borderBottomColor: colors.border }]}
                onPress={() => {
                  setLocale(code);
                  setPicker(null);
                }}
              >
                <Text style={[styles.modalRowText, { color: colors.primary }]}>{LOCALE_LABELS[code]}</Text>
                {locale === code ? (
                  <Ionicons name="checkmark" size={22} color={colors.brandOrange} />
                ) : (
                  <View style={{ width: 22 }} />
                )}
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </Modal>

      <Modal visible={picker === "theme"} transparent animationType="fade" onRequestClose={() => setPicker(null)}>
        <View style={styles.modalRoot}>
          <Pressable style={styles.modalDismiss} onPress={() => setPicker(null)} />
          <View style={[styles.modalSheet, { backgroundColor: colors.card, borderColor: colors.border }]}>
            {THEME_KEYS.map(({ value, dict }) => (
              <TouchableOpacity
                key={value}
                style={[styles.modalRow, { borderBottomColor: colors.border }]}
                onPress={() => {
                  setPreference(value);
                  setPicker(null);
                }}
              >
                <Text style={[styles.modalRowText, { color: colors.primary }]}>{t(dict)}</Text>
                {preference === value ? (
                  <Ionicons name="checkmark" size={22} color={colors.brandOrange} />
                ) : (
                  <View style={{ width: 22 }} />
                )}
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </Modal>

      <Modal
        visible={rateModal}
        transparent
        animationType="slide"
        onRequestClose={() => setRateModal(false)}
      >
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          keyboardVerticalOffset={Platform.OS === "ios" ? insets.top + 8 : 0}
        >
          <View style={styles.modalRoot}>
            <Pressable style={styles.modalDismiss} onPress={() => setRateModal(false)} />
            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{
                flexGrow: 1,
                justifyContent: "flex-end",
                paddingBottom: insets.bottom + 12,
              }}
            >
              <View
                style={[
                  styles.modalSheet,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    paddingHorizontal: 20,
                    paddingTop: 16,
                    maxHeight: "88%",
                  },
                ]}
              >
                <Text style={[styles.ratingModalTitle, { color: colors.primary }]}>Votre avis</Text>
                <Text style={[styles.ratingModalHint, { color: colors.secondary }]}>
                  Indiquez le nom que vous souhaitez afficher, puis validez pour ouvrir la fiche{" "}
                  {Platform.OS === "ios" ? "App" : "Play"} Store afin d’y publier votre note.
                </Text>
                <TextInput
                  value={rateName}
                  onChangeText={setRateName}
                  placeholder="Votre nom"
                  placeholderTextColor={colors.secondary}
                  style={[
                    styles.ratingInput,
                    { color: colors.primary, borderColor: colors.border, backgroundColor: colors.background },
                  ]}
                />
                <TextInput
                  value={rateComment}
                  onChangeText={setRateComment}
                  placeholder="Votre avis (optionnel)"
                  placeholderTextColor={colors.secondary}
                  multiline
                  numberOfLines={3}
                  style={[
                    styles.ratingInputMultiline,
                    { color: colors.primary, borderColor: colors.border, backgroundColor: colors.background },
                  ]}
                />
                <TouchableOpacity
                  style={[styles.ratingSendBtn, { backgroundColor: colors.brandOrange, marginTop: 8 }]}
                  onPress={() => void onRateSubmit()}
                >
                  <Text style={styles.ratingSendText}>Valider</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.modalRow} onPress={() => setRateModal(false)}>
                  <Text style={[styles.modalRowText, { color: colors.brandOrange }]}>Annuler</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal visible={cacheModal} transparent animationType="fade" onRequestClose={() => setCacheModal(false)}>
        <View style={styles.modalRoot}>
          <Pressable style={styles.modalDismiss} onPress={() => setCacheModal(false)} />
          <View
            style={[
              styles.modalSheet,
              styles.cacheModalSheet,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.cacheModalTitle, { color: colors.primary }]}>{t("menuCacheSheetTitle")}</Text>
            <Text style={[styles.cacheModalMessage, { color: colors.secondary }]}>
              {t("menuCacheSheetMessage")}
            </Text>
            {cacheUsage ? (
              <View style={styles.cacheSizeBlock}>
                <Text style={[styles.cacheModalSizeLine, { color: colors.primary }]}>
                  {t("menuCacheLabelDataContent")} : {formatMegabytesLabel(cacheUsage.contentBytes)}
                </Text>
                <Text style={[styles.cacheModalSizeLine, { color: colors.primary }]}>
                  {t("menuCacheLabelImages")} :{" "}
                  {cacheUsage.imagesBytes != null
                    ? formatMegabytesLabel(cacheUsage.imagesBytes)
                    : t("menuCacheSizeUnknown")}
                </Text>
              </View>
            ) : (
              <View style={styles.cacheUsageLoading}>
                <ActivityIndicator size="small" color={colors.brandOrange} />
              </View>
            )}
            <TouchableOpacity
              style={[styles.modalRow, { borderBottomColor: colors.border }]}
              onPress={() => void runCacheClear("all")}
            >
              <Text style={[styles.modalRowText, { color: colors.primary }]}>{t("menuCacheAll")}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modalRow, { borderBottomColor: colors.border }]}
              onPress={() => void runCacheClear("images")}
            >
              <Text style={[styles.modalRowText, { color: colors.primary }]}>{t("menuCacheImages")}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modalRow, { borderBottomColor: colors.border }]}
              onPress={() => void runCacheClear("content")}
            >
              <Text style={[styles.modalRowText, { color: colors.primary }]}>{t("menuCacheContent")}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.modalRow} onPress={() => setCacheModal(false)}>
              <Text style={[styles.modalRowText, { color: colors.brandOrange }]}>{t("menuCacheCancel")}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScreenShell>
  );
}

function createMenuStyles(colors) {
  return StyleSheet.create({
    sectionMega: {
      marginTop: 28,
      marginBottom: 14,
      marginHorizontal: 20,
      fontFamily: Typography.titleMain,
      fontSize: 15,
      letterSpacing: 0.35,
      textTransform: "uppercase",
      opacity: 0.88,
    },
    groupLabel: {
      marginTop: 4,
      marginBottom: 8,
      marginHorizontal: 20,
      fontFamily: Typography.accent,
      fontSize: 12,
      textTransform: "uppercase",
      letterSpacing: 0.5,
    },
    searchBox: {
      marginTop: 14,
      marginHorizontal: 20,
      marginBottom: 4,
      borderRadius: 12,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      backgroundColor: colors.card,
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 12,
      paddingVertical: 10,
      gap: 8,
    },
    searchInput: {
      flex: 1,
      fontFamily: Typography.textExcerpt,
      color: colors.primary,
      fontSize: 15,
      paddingVertical: 0,
    },
    selectTrigger: {
      marginHorizontal: 20,
      marginBottom: 10,
      paddingHorizontal: 14,
      paddingVertical: 14,
      borderRadius: 12,
      borderWidth: StyleSheet.hairlineWidth,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 10,
    },
    selectTriggerText: {
      fontFamily: Typography.titleMain,
      fontSize: 16,
      marginRight: 8,
    },
    textSizeBlock: {
      marginHorizontal: 20,
      marginBottom: 12,
      padding: 14,
      borderRadius: 12,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      backgroundColor: colors.card,
    },
    textSizeRow: {
      flexDirection: "row",
      alignItems: "center",
    },
    textSizeLabel: {
      fontFamily: Typography.titleMain,
      fontSize: 16,
      flex: 1,
    },
    textSizeStepper: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    stepperBtn: {
      width: 40,
      height: 40,
      borderRadius: 10,
      borderWidth: StyleSheet.hairlineWidth,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.background,
    },
    previewText: {
      marginTop: 12,
      fontFamily: Typography.textExcerpt,
    },
    notifRow: {
      marginHorizontal: 20,
      marginBottom: 6,
      paddingHorizontal: 14,
      paddingVertical: 12,
      borderRadius: 12,
      borderWidth: StyleSheet.hairlineWidth,
      flexDirection: "row",
      alignItems: "center",
    },
    notifLabel: {
      fontFamily: Typography.titleMain,
      fontSize: 16,
    },
    notifSub: {
      fontFamily: Typography.textExcerpt,
      fontSize: 12,
      marginTop: 4,
      lineHeight: 16,
    },
    pushHint: {
      marginHorizontal: 24,
      marginBottom: 6,
      fontSize: 12,
      fontFamily: Typography.textExcerpt,
    },
    modalRoot: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.45)",
      justifyContent: "flex-end",
    },
    modalDismiss: {
      ...StyleSheet.absoluteFillObject,
    },
    modalSheet: {
      borderTopLeftRadius: 16,
      borderTopRightRadius: 16,
      borderTopWidth: StyleSheet.hairlineWidth,
      paddingBottom: 28,
      maxHeight: "55%",
    },
    cacheModalSheet: {
      maxHeight: "62%",
    },
    cacheModalTitle: {
      fontFamily: Typography.titleMain,
      fontSize: 17,
      paddingHorizontal: 20,
      paddingTop: 16,
      paddingBottom: 6,
    },
    cacheModalMessage: {
      fontFamily: Typography.textExcerpt,
      fontSize: 14,
      lineHeight: 20,
      paddingHorizontal: 20,
      paddingBottom: 10,
    },
    cacheSizeBlock: {
      paddingHorizontal: 20,
      paddingBottom: 12,
      gap: 6,
    },
    cacheModalSizeLine: {
      fontFamily: Typography.titleMain,
      fontSize: 15,
    },
    cacheUsageLoading: {
      paddingHorizontal: 20,
      paddingVertical: 14,
      alignItems: "center",
    },
    modalRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 16,
      paddingHorizontal: 20,
      borderBottomWidth: StyleSheet.hairlineWidth,
    },
    modalRowText: {
      fontFamily: Typography.titleMain,
      fontSize: 16,
      flex: 1,
      marginRight: 12,
    },
    card: {
      marginHorizontal: 16,
      borderRadius: 14,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      overflow: "hidden",
    },
    menuRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 14,
      paddingHorizontal: 14,
      gap: 12,
      borderBottomWidth: StyleSheet.hairlineWidth,
    },
    menuRowLabel: {
      flex: 1,
      fontFamily: Typography.titleMain,
      fontSize: 16,
    },
    socialFollowLabel: {
      marginTop: 16,
      marginBottom: 10,
      marginHorizontal: 20,
      fontFamily: Typography.titleMain,
      fontSize: 15,
    },
    socialStrip: {
      marginHorizontal: 16,
      marginBottom: 12,
      paddingVertical: 12,
      paddingHorizontal: 8,
      borderRadius: 16,
      borderWidth: StyleSheet.hairlineWidth,
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    socialIconBtn: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 10,
      marginHorizontal: 2,
      borderRadius: 12,
    },
    ratingBlock: {
      marginHorizontal: 20,
      marginTop: 18,
      marginBottom: 6,
      padding: 16,
      borderRadius: 16,
      borderWidth: StyleSheet.hairlineWidth,
    },
    ratingTitle: {
      fontFamily: Typography.titleMain,
      fontSize: 16,
      lineHeight: 22,
      marginBottom: 12,
      textAlign: "center",
    },
    starRow: {
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
      gap: 4,
      marginBottom: 14,
    },
    starHit: { padding: 2 },
    ratingSendBtn: {
      borderRadius: 12,
      paddingVertical: 12,
      alignItems: "center",
    },
    ratingSendText: {
      color: "#fff",
      fontFamily: Typography.titleMain,
      fontSize: 16,
    },
    ratingModalTitle: {
      fontFamily: Typography.titleMain,
      fontSize: 18,
      marginBottom: 8,
    },
    ratingModalHint: {
      fontSize: 13,
      lineHeight: 19,
      marginBottom: 12,
      fontFamily: Typography.textExcerpt,
    },
    ratingInput: {
      borderWidth: 1,
      borderRadius: 10,
      padding: 12,
      fontSize: 16,
      marginBottom: 10,
    },
    ratingInputMultiline: {
      borderWidth: 1,
      borderRadius: 10,
      padding: 12,
      fontSize: 16,
      minHeight: 80,
      textAlignVertical: "top",
      marginBottom: 12,
    },
    mediaRowLine: {
      flexDirection: "row",
      marginHorizontal: 12,
      gap: 8,
      marginBottom: 8,
    },
    mediaCell: {
      flex: 1,
    },
    mediaLogoWrap: {
      width: "100%",
      aspectRatio: 1,
      borderRadius: 10,
      overflow: "hidden",
      borderWidth: StyleSheet.hairlineWidth,
    },
    mediaLogoWrapWhite: {
      backgroundColor: "#fff",
    },
    mediaLogo: {
      width: "100%",
      height: "100%",
    },
    mediaLogoSport: {
      width: "90%",
      height: "90%",
      alignSelf: "center",
    },
    versionCard: {
      marginHorizontal: 20,
      borderRadius: 12,
      borderWidth: StyleSheet.hairlineWidth,
      paddingVertical: 16,
      paddingHorizontal: 16,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    versionLabel: {
      fontFamily: Typography.textExcerpt,
      fontSize: 15,
    },
    versionValue: {
      fontFamily: Typography.titleMain,
      fontSize: 16,
    },
  });
}
