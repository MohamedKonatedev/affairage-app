import AsyncStorage from "@react-native-async-storage/async-storage";
import { Image } from "expo-image";
import { DeviceEventEmitter } from "react-native";

import { clearAccountProfileCacheMemory } from "./account-profile-cache";
import { clearArticlePreviewNavigationCache } from "./article-navigation-preview";
import { hydrateContentCachesForLocale } from "./content-hydration";
import { clearEnContinuCacheMemory } from "./encontinu-cache";
import { clearHomeOnboardingHandoffMemory } from "./home-feed-cache";
import { clearHistoryDisplayCacheMemory } from "./history-display-cache";
import { clearListCacheMemory } from "./list-cache";
import { clearMostReadListCacheMemory } from "./most-read-list-cache";
import { readStoredAppLocale } from "./read-stored-app-locale";
import { safeRemoveItem } from "./safe-async-storage";
import { clearAllLocalHistory } from "../services/domain/local-user-cache";

/** Émis après `clearContentCache` / `clearAllCache` pour recharger listes & accueil sans redémarrage. */
export const AFFAIRAGE_CONTENT_CACHE_CLEARED = "affairage:content-cache-cleared";

const FIXED_CONTENT_KEYS: string[] = [
  "@affairage/history_display_v1",
  "@affairage/account_profile_header_v1",
  "affairage_local_history_v1",
  "@affairage/last_urgent_banner",
  "@affairage/urgent_banner_dismissed_sig",
  "@affairage/editor_selection_v1",
];

const PROTECTED_PREFIXES = [
  "@affairage/favorite",
  "@affairage/auth_",
  "@affairage/push_",
  "@affairage/guest_",
] as const;

const PROTECTED_EXACT = new Set([
  "@affairage/theme_pref",
  "@affairage/app_locale",
  "@affairage/article_text_scale_v1",
  "@affairage/push_token_cache",
  "@affairage/onboarding_done_v1",
  "@affairage/cookie_prefs_v1",
]);

/** Clés de caches éditoriaux / listes (mesure + suppression). */
export function isContentCacheStorageKey(key: string): boolean {
  if (PROTECTED_EXACT.has(key)) return false;
  for (const p of PROTECTED_PREFIXES) {
    if (key.startsWith(p)) return false;
  }
  if (
    key.startsWith("affairage_list_cache_v1") ||
    key.startsWith("affairage_home_v1_") ||
    key.startsWith("affairage_encontinu_v1_") ||
    key.startsWith("@affairage/most_read_list_v1") ||
    key.startsWith("affairage_local_avatar_v1:")
  ) {
    return true;
  }
  return FIXED_CONTENT_KEYS.includes(key);
}

function utf8ByteLength(value: string): number {
  try {
    return new TextEncoder().encode(value).length;
  } catch {
    return value.length;
  }
}

export type CacheUsageSnapshot = {
  /** Taille estimée des entrées AsyncStorage de contenu (listes, accueil, etc.). */
  contentBytes: number;
  /**
   * Taille du cache disque images expo-image : non exposée par l’API → null.
   * L’UI doit afficher « — » plutôt qu’une valeur inventée.
   */
  imagesBytes: number | null;
};

export async function getCacheUsage(): Promise<CacheUsageSnapshot> {
  let contentBytes = 0;
  try {
    const keys = await AsyncStorage.getAllKeys();
    const targets = keys.filter((k) => isContentCacheStorageKey(k));
    if (targets.length) {
      const chunks = await Promise.all(
        targets.map(async (key) => {
          try {
            const value = await AsyncStorage.getItem(key);
            return typeof value === "string" && value.length ? utf8ByteLength(value) : 0;
          } catch {
            return 0;
          }
        })
      );
      contentBytes = chunks.reduce((a, b) => a + b, 0);
    }
  } catch {
    /* ignore */
  }
  return { contentBytes, imagesBytes: null };
}

export function formatMegabytesLabel(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0.0 MB";
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1)} MB`;
}

function clearVolatileContentCaches(): void {
  clearListCacheMemory();
  clearArticlePreviewNavigationCache();
  clearMostReadListCacheMemory();
  clearHomeOnboardingHandoffMemory();
  clearHistoryDisplayCacheMemory();
  clearEnContinuCacheMemory();
  clearAccountProfileCacheMemory();
}

async function removeContentStorageEntries(): Promise<void> {
  let keys: string[] = [];
  try {
    const k = await AsyncStorage.getAllKeys();
    keys = Array.isArray(k) ? [...k] : [];
  } catch {
    return;
  }
  const toRemove = keys.filter((key) => isContentCacheStorageKey(key));
  for (const k of FIXED_CONTENT_KEYS) {
    if (!toRemove.includes(k)) toRemove.push(k);
  }
  for (const k of [...new Set(toRemove)]) {
    await safeRemoveItem(k);
  }
}

async function afterContentCachesClearedOnDevice(): Promise<void> {
  try {
    const locale = await readStoredAppLocale();
    await hydrateContentCachesForLocale(locale);
  } catch {
    /* best-effort */
  }
  DeviceEventEmitter.emit(AFFAIRAGE_CONTENT_CACHE_CLEARED);
}

/** Disque + mémoire expo-image (miniatures, héros, etc.). Ne modifie pas AsyncStorage contenu. */
export async function clearImageCache(): Promise<void> {
  try {
    await Image.clearMemoryCache();
  } catch {
    /* ignore */
  }
  try {
    await Image.clearDiskCache();
  } catch {
    /* ignore */
  }
}

async function clearContentPersistenceAndMemory(): Promise<void> {
  clearVolatileContentCaches();
  await removeContentStorageEntries();
  await clearAllLocalHistory();
}

/** Caches listes / accueil / en continu / plus lus / aperçus / historique local d’affichage, sans images ni session. */
export async function clearContentCache(): Promise<void> {
  await clearContentPersistenceAndMemory();
  await afterContentCachesClearedOnDevice();
}

/** Contenu + images, puis réhydratation & signal (évite de repeupler le cache image avant le vidage). */
export async function clearAllCache(): Promise<void> {
  await clearContentPersistenceAndMemory();
  await clearImageCache();
  await afterContentCachesClearedOnDevice();
}
