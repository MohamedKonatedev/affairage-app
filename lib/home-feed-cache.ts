import { safeGetItem, safeSetItem } from "./safe-async-storage";

const STORAGE_KEY_PREFIX = "affairage_home_v1";
/** Données trop anciennes : on évite un cache obsolète pendant plusieurs jours. */
const MAX_STALE_MS = 24 * 60 * 60 * 1000;
const MAX_JSON_CHARS = 1_800_000;

export type HomeFeedCachePayload = {
  featured: unknown;
  continuousPosts: unknown[];
  categorySectionsData: Record<string, unknown>;
  peoplePosts: unknown[];
  extraCarouselsData: Record<string, unknown>;
  /** Sélection rédaction + plus lus (affichage immédiat au retour sur l’accueil). */
  editorDeckPosts?: unknown[];
  mostReadPosts?: unknown[];
};

type Stored = {
  at: number;
  locale: string;
  payload: HomeFeedCachePayload;
};

const emptyHandoff: HomeFeedCachePayload = {
  featured: null,
  continuousPosts: [],
  categorySectionsData: {},
  peoplePosts: [],
  extraCarouselsData: {},
  editorDeckPosts: [],
  mostReadPosts: [],
};

/** Tampon RAM pour le 1er frame (AsyncStorage est asynchrone). */
const onboardingHandoff: Partial<Record<string, HomeFeedCachePayload>> = {};

function mergeWithEmpty(partial: Partial<HomeFeedCachePayload>): HomeFeedCachePayload {
  return { ...emptyHandoff, ...partial };
}

function storageKey(locale: string) {
  return `${STORAGE_KEY_PREFIX}_${locale}`;
}

/**
 * Cache d’accueil pour affichage immédiat (stale-while-revalidate), même périmé jusqu’à MAX_STALE_MS.
 */
export async function readHomeFeedCacheForDisplay(
  locale: string
): Promise<HomeFeedCachePayload | null> {
  const raw = await safeGetItem(storageKey(locale));
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Stored;
    if (!parsed?.payload || typeof parsed.at !== "number") return null;
    if (parsed.locale !== locale) return null;
    if (Date.now() - parsed.at > MAX_STALE_MS) return null;
    return parsed.payload;
  } catch {
    return null;
  }
}

/**
 * Lecture disque sans filtre d’âge : pour hydrater la mémoire au lancement froid,
 * puis `HomeScreen` refetch en tâche de fond.
 */
export async function readHomeFeedCacheAnyAge(
  locale: string
): Promise<HomeFeedCachePayload | null> {
  const raw = await safeGetItem(storageKey(locale));
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Stored;
    if (!parsed?.payload || typeof parsed.at !== "number") return null;
    if (parsed.locale !== locale) return null;
    return parsed.payload;
  } catch {
    return null;
  }
}

const COLD_TRY_LOCALES = ["fr", "en", "pt", "ar", "es"] as const;

/**
 * 1er cache disque trouvé (préférence d’abord) pour lancement à froid.
 * Une lecture sur la locale courante, puis les autres en parallèle (pas 5 aller-retours séquentiels).
 */
export async function readBestHomeCacheForColdStart(
  preferredLocale: string
): Promise<HomeFeedCachePayload | null> {
  const first = await readHomeFeedCacheAnyAge(preferredLocale);
  if (first?.featured) return first;
  const others = COLD_TRY_LOCALES.filter((l) => l !== preferredLocale);
  const rest = await Promise.all(others.map((loc) => readHomeFeedCacheAnyAge(loc)));
  for (const c of rest) {
    if (c?.featured) return c;
  }
  return null;
}

export async function writeHomeFeedCache(
  locale: string,
  payload: HomeFeedCachePayload
): Promise<void> {
  let json: string;
  try {
    json = JSON.stringify({ at: Date.now(), locale, payload } satisfies Stored);
  } catch {
    return;
  }
  if (json.length > MAX_JSON_CHARS) return;
  await safeSetItem(storageKey(locale), json);
  onboardingHandoff[locale] = mergeWithEmpty(payload);
}

/**
 * Remplit le tampon RAM pour le 1er frame (onboarding, ou lecture disque au démarrage).
 * Ne persiste pas : utiliser `publishHomeOnboardingHandoff` pour persister aussi.
 */
export function seedHomeMemoryForFirstPaint(
  locale: string,
  partial: Partial<HomeFeedCachePayload>
) {
  onboardingHandoff[locale] = mergeWithEmpty(partial);
}

/**
 * Publie un snapshot accueil synchronement lisible (même partiel) avant `router.replace` depuis l’onboarding.
 * Persiste aussi le cache disque quand c’est cohérent.
 */
export function publishHomeOnboardingHandoff(
  locale: string,
  partial: Partial<HomeFeedCachePayload>
) {
  const payload = mergeWithEmpty(partial);
  onboardingHandoff[locale] = payload;
  void writeHomeFeedCache(locale, payload);
}

export function peekHomeOnboardingHandoff(locale: string): HomeFeedCachePayload | null {
  const direct = onboardingHandoff[locale];
  if (direct?.featured) return direct;
  for (const k of Object.keys(onboardingHandoff)) {
    const v = onboardingHandoff[k];
    if (v && v.featured) return v;
  }
  return null;
}

/** Après vidage cache contenu : évite un accueil figé sur d’anciennes données RAM. */
export function clearHomeOnboardingHandoffMemory(): void {
  for (const k of Object.keys(onboardingHandoff)) {
    delete onboardingHandoff[k];
  }
}
