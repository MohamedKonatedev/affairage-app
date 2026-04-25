import * as Notifications from "expo-notifications";
import type { Router } from "expo-router";
import { Linking } from "react-native";

import { pushArticleById } from "../../lib/open-article-from-post";
import { readStoredAppLocale } from "../../lib/read-stored-app-locale";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

type RouterLike = {
  push: (...args: any[]) => void;
};

type NotificationPayload = {
  postId?: string | number;
  sourceId?: string;
  url?: string;
  type?: string;
  categoryId?: string | number;
  categoryKey?: string;
  title?: string;
  /** Même champs que le push Expo / `class-affairage-api-push-service` (aperçu article au tap). */
  imageUrl?: string;
};

let responseSub: Notifications.EventSubscription | null = null;
let receivedSub: Notifications.EventSubscription | null = null;
let started = false;
let lastHandledKey = "";
let lastHandledAt = 0;

function normalizePayload(data: unknown): NotificationPayload {
  if (!data || typeof data !== "object") return {};
  const raw = data as Record<string, unknown>;
  const imageUrl =
    (typeof raw.imageUrl === "string" && raw.imageUrl) ||
    (typeof raw.image === "string" && raw.image) ||
    (typeof raw.image_url === "string" && raw.image_url) ||
    (typeof raw.mediaUrl === "string" && raw.mediaUrl) ||
    (typeof raw.media_url === "string" && raw.media_url) ||
    undefined;

  return {
    postId: (raw.postId as string | number | undefined) ?? (raw.post_id as string | number | undefined),
    sourceId: (raw.sourceId as string | undefined) ?? (raw.source_id as string | undefined),
    url: raw.url as string | undefined,
    type: raw.type as string | undefined,
    categoryId:
      (raw.categoryId as string | number | undefined) ??
      (raw.category_id as string | number | undefined),
    categoryKey:
      (raw.categoryKey as string | undefined) ?? (raw.category_key as string | undefined),
    title: raw.title as string | undefined,
    imageUrl,
  };
}

function responseKey(payload: NotificationPayload): string {
  return [
    payload.type ?? "",
    String(payload.postId ?? ""),
    payload.url ?? "",
    String(payload.categoryId ?? ""),
    payload.categoryKey ?? "",
  ].join("|");
}

function shouldSkipAsDuplicate(key: string): boolean {
  const now = Date.now();
  if (key && key === lastHandledKey && now - lastHandledAt < 1500) {
    return true;
  }
  lastHandledKey = key;
  lastHandledAt = now;
  return false;
}

async function routeFromPayload(router: RouterLike, payload: NotificationPayload): Promise<void> {
  const postId = payload.postId != null ? String(payload.postId) : "";
  if (postId) {
    const locale = await readStoredAppLocale();
    const sourceId = payload.sourceId ? String(payload.sourceId) : "affairage";
    pushArticleById(router as Router, locale, postId, sourceId, {
      title: payload.title,
      imageUri: payload.imageUrl,
    });
    return;
  }

  const categoryId = payload.categoryId != null ? String(payload.categoryId) : "";
  if (categoryId) {
    router.push({
      pathname: "/categories",
      params: { numericCategoryId: categoryId, title: payload.title ?? "" },
    });
    return;
  }

  if (payload.categoryKey) {
    router.push({
      pathname: "/categories",
      params: { categoryKey: payload.categoryKey, title: payload.title ?? "" },
    });
    return;
  }

  if (payload.url) {
    await Linking.openURL(payload.url).catch(() => undefined);
  }
}

async function handleResponse(router: RouterLike, response: Notifications.NotificationResponse): Promise<void> {
  const data = response?.notification?.request?.content?.data;
  const payload = normalizePayload(data);
  const key = responseKey(payload);
  if (shouldSkipAsDuplicate(key)) return;
  await routeFromPayload(router, payload);
}

export async function startNotificationNavigation(router: RouterLike): Promise<void> {
  if (started) return;
  started = true;

  receivedSub = Notifications.addNotificationReceivedListener(() => {
    // Reserved for future in-app feed/badge updates.
  });

  responseSub = Notifications.addNotificationResponseReceivedListener((response) => {
    void handleResponse(router, response);
  });

  const initial = await Notifications.getLastNotificationResponseAsync();
  if (initial) {
    await handleResponse(router, initial);
  }
}

export function stopNotificationNavigation(): void {
  responseSub?.remove();
  receivedSub?.remove();
  responseSub = null;
  receivedSub = null;
  started = false;
}

