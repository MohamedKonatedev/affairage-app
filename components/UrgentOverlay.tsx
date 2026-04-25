import { Ionicons } from "@expo/vector-icons";
import * as Notifications from "expo-notifications";
import { usePathname, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState, type AppStateStatus, Pressable, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Typography } from "../constants/theme";
import { useLocale } from "../context/LocaleContext";
import { pushArticleById } from "../lib/open-article-from-post";
import {
  BANNER_TTL_MS,
  clearUrgentBanner,
  coerceExpoNotificationData,
  formatUrgentBannerHeadline,
  isUrgentBannerMediaSource,
  isUrgentPayloadFresh,
  loadUrgentBanner,
  loadUrgentBannerDismissedSignature,
  type UrgentBannerPayload,
  saveUrgentBanner,
  saveUrgentBannerDismissedSignature,
  urgentBannerSignature,
  urgentBannerTextHasUrgentWord,
} from "../lib/urgent-banner-storage";
import { cleanText } from "../lib/wp-format";

const IOS_TAB_BAR_HEIGHT = 49;
const BANNER_RED = "#b30000";

type ExpoNotifLike = { date?: number } | null | undefined;

function getExpoNotifTimeMs(n: ExpoNotifLike): number {
  if (n && typeof n.date === "number" && n.date > 0) {
    return n.date < 1e12 ? n.date * 1000 : n.date;
  }
  return 0;
}

function requestToUrgentPayload(
  content: { title?: string | null; body?: string | null; data?: unknown } | null | undefined,
  notif?: ExpoNotifLike
): UrgentBannerPayload | null {
  if (!content) return null;
  const titleRaw = String(content.title ?? "");
  const bodyRaw = String(content.body ?? "");
  const subtitleRaw = String((content as { subtitle?: string | null }).subtitle ?? "");
  const data = coerceExpoNotificationData(content.data);
  const fullTitle = cleanText(titleRaw) || titleRaw;
  const fullSubtitle = cleanText(subtitleRaw) || subtitleRaw;
  const excerpt = cleanText(bodyRaw) || bodyRaw;
  const sourceId =
    data?.sourceId != null && String(data.sourceId).trim() !== ""
      ? String(data.sourceId).trim()
      : "affairage";
  const textForUrgentCheck = [fullTitle, fullSubtitle].filter((x) => x.trim()).join(" ");
  if (!urgentBannerTextHasUrgentWord(textForUrgentCheck) || !isUrgentBannerMediaSource(sourceId)) {
    return null;
  }
  const rawId = data?.postId ?? data?.post_id;
  const postId = rawId != null && String(rawId).trim() !== "" ? String(rawId).trim() : undefined;
  const t = getExpoNotifTimeMs(notif);
  const receivedAt = t > 0 ? t : Date.now();
  const typeStr =
    data?.type != null && String(data.type).trim() !== "" ? String(data.type) : undefined;
  let headline = formatUrgentBannerHeadline(fullTitle);
  if (!headline.trim()) {
    headline = "…";
  }
  const p: UrgentBannerPayload = {
    title: fullTitle,
    headline,
    body: excerpt,
    postId,
    sourceId,
    receivedAt,
    pushType: typeStr,
  };
  if (!isUrgentPayloadFresh(p)) {
    return null;
  }
  return p;
}

function pickLatestUrgent(list: (UrgentBannerPayload | null | undefined)[]): UrgentBannerPayload | null {
  let best: UrgentBannerPayload | null = null;
  for (const x of list) {
    if (!x || !isUrgentPayloadFresh(x)) continue;
    if (!best || x.receivedAt > best.receivedAt) best = x;
  }
  return best;
}

function diskPayloadIsUrgent(p: UrgentBannerPayload | null | undefined): boolean {
  if (!p) return false;
  if (!isUrgentPayloadFresh(p)) return false;
  if (!urgentBannerTextHasUrgentWord(String(p.title))) return false;
  if (!isUrgentBannerMediaSource(p.sourceId)) return false;
  return true;
}

export function UrgentOverlay() {
  const insets = useSafeAreaInsets();
  const pathname = usePathname() || "";
  const isArticle = pathname.includes("article");
  const router = useRouter();
  const { locale } = useLocale();
  const [banner, setBanner] = useState<{
    title: string;
    headline: string;
    body: string;
    postId?: string;
    sourceId: string;
    receivedAt: number;
  } | null>(null);
  const bannerRef = useRef(banner);
  bannerRef.current = banner;
  /** `receivedAt` du bandeau affiché : n’affiche pas un urgent plus ancien par-dessus un plus récent (un seul bandeau). */
  const shownReceivedAtRef = useRef<number | null>(null);

  const showPayload = useCallback((p: UrgentBannerPayload) => {
    if (!isUrgentPayloadFresh(p)) return;
    if (shownReceivedAtRef.current != null && p.receivedAt < shownReceivedAtRef.current) {
      return;
    }
    shownReceivedAtRef.current = p.receivedAt;
    setBanner({
      title: p.title,
      headline: p.headline,
      body: p.body,
      postId: p.postId,
      sourceId: p.sourceId,
      receivedAt: p.receivedAt,
    });
    void saveUrgentBanner(p);
  }, []);

  const autoExpire = useCallback(() => {
    const b = bannerRef.current;
    if (!b) return;
    const p: UrgentBannerPayload = {
      title: b.title,
      headline: b.headline,
      body: b.body,
      postId: b.postId,
      sourceId: b.sourceId,
      receivedAt: b.receivedAt,
    };
    void saveUrgentBannerDismissedSignature(urgentBannerSignature(p));
    shownReceivedAtRef.current = null;
    setBanner(null);
    void clearUrgentBanner();
  }, []);

  const hydrate = useCallback(async () => {
    const dismissed = await loadUrgentBannerDismissedSignature();
    const fromLast = await Notifications.getLastNotificationResponseAsync();
    const pLast = requestToUrgentPayload(
      fromLast?.notification?.request?.content,
      fromLast?.notification as ExpoNotifLike
    );
    const presented = await Notifications.getPresentedNotificationsAsync();
    const presentedUrgents: UrgentBannerPayload[] = [];
    for (const n of presented) {
      const p = requestToUrgentPayload(n?.request?.content, n as ExpoNotifLike);
      if (p) presentedUrgents.push(p);
    }
    const rawDisk = await loadUrgentBanner();
    const fromDisk = diskPayloadIsUrgent(rawDisk) ? rawDisk : null;
    const fromPresent = pickLatestUrgent(presentedUrgents);
    const chosen = pickLatestUrgent([pLast, fromPresent, fromDisk]);
    if (!chosen) return;
    if (!isUrgentPayloadFresh(chosen)) return;
    if (dismissed && urgentBannerSignature(chosen) === dismissed) {
      return;
    }
    showPayload(chosen);
  }, [showPayload]);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  useEffect(() => {
    const subA = AppState.addEventListener("change", (next: AppStateStatus) => {
      if (next === "active") {
        void hydrate();
      }
    });
    return () => {
      subA.remove();
    };
  }, [hydrate]);

  useEffect(() => {
    const sub = Notifications.addNotificationReceivedListener((notif) => {
      const p = requestToUrgentPayload(notif?.request?.content, notif as ExpoNotifLike);
      if (!p) return;
      void (async () => {
        const dismissed = await loadUrgentBannerDismissedSignature();
        if (dismissed && urgentBannerSignature(p) === dismissed) return;
        showPayload(p);
      })();
    });
    return () => {
      sub.remove();
    };
  }, [showPayload]);

  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const p = requestToUrgentPayload(
        response?.notification?.request?.content,
        response?.notification as ExpoNotifLike
      );
      if (!p) return;
      void (async () => {
        const dismissed = await loadUrgentBannerDismissedSignature();
        if (dismissed && urgentBannerSignature(p) === dismissed) return;
        showPayload(p);
      })();
    });
    return () => {
      sub.remove();
    };
  }, [showPayload]);

  useEffect(() => {
    if (!banner?.receivedAt) return;
    const left = BANNER_TTL_MS - (Date.now() - banner.receivedAt);
    if (left <= 0) {
      autoExpire();
      return;
    }
    const id = setTimeout(() => {
      autoExpire();
    }, left);
    return () => {
      clearTimeout(id);
    };
  }, [banner?.receivedAt, autoExpire]);

  const bottomStyle = isArticle
    ? 12 + insets.bottom
    : IOS_TAB_BAR_HEIGHT + insets.bottom;

  const styles = useMemo(
    () =>
      StyleSheet.create({
        root: {
          position: "absolute",
          left: 0,
          right: 0,
          bottom: bottomStyle,
          zIndex: 100000,
          backgroundColor: BANNER_RED,
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: "rgba(255,255,255,0.22)",
          shadowColor: "#000",
          shadowOpacity: 0.2,
          shadowRadius: 5,
          shadowOffset: { width: 0, height: -2 },
          elevation: 12,
          paddingBottom: 7,
          paddingHorizontal: 12,
          paddingTop: 7,
        },
        topRow: {
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 5,
        },
        urgentBrandRow: {
          flexDirection: "row",
          alignItems: "center",
        },
        flashIcon: {
          marginRight: 8,
        },
        urgentLabel: {
          color: "#fff",
          fontFamily: Typography.titleCategory,
          fontSize: 14,
          letterSpacing: 1.1,
        },
        bodyBlock: {
          minWidth: 0,
        },
        bodyText: {
          color: "#fff",
          fontFamily: Typography.textExcerpt,
          fontSize: 14,
          lineHeight: 20,
        },
        closeBtn: {
          padding: 4,
        },
      }),
    [bottomStyle]
  );

  if (!banner) return null;

  const dismissBanner = () => {
    if (!banner) return;
    const p: UrgentBannerPayload = {
      title: banner.title,
      headline: banner.headline,
      body: banner.body,
      postId: banner.postId,
      sourceId: banner.sourceId,
      receivedAt: banner.receivedAt,
    };
    void saveUrgentBannerDismissedSignature(urgentBannerSignature(p));
    shownReceivedAtRef.current = null;
    setBanner(null);
    void clearUrgentBanner();
  };

  const onOpen = () => {
    if (!banner?.postId) return;
    const postId = banner.postId;
    const sourceId = banner.sourceId;
    dismissBanner();
    pushArticleById(router, locale, postId, sourceId, {
      title: banner.headline || banner.title,
    });
  };

  return (
    <View style={styles.root} pointerEvents="box-none">
      <View style={styles.topRow}>
        <View style={styles.urgentBrandRow}>
          <Ionicons name="flash" size={24} color="#fff" style={styles.flashIcon} />
          <Text style={styles.urgentLabel}>URGENT</Text>
        </View>
        <Pressable
          style={styles.closeBtn}
          onPress={dismissBanner}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Ionicons name="close" size={22} color="#fff" />
        </Pressable>
      </View>
      <TouchableOpacity
        style={styles.bodyBlock}
        activeOpacity={0.88}
        onPress={onOpen}
        disabled={!banner.postId}
      >
        <Text style={styles.bodyText} numberOfLines={4}>
          {banner.headline}
        </Text>
      </TouchableOpacity>
    </View>
  );
}
