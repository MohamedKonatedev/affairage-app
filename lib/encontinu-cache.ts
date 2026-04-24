import { safeGetItem, safeSetItem } from "./safe-async-storage";

const STORAGE_KEY_PREFIX = "affairage_encontinu_v1";
const MAX_STALE_MS = 10 * 60 * 1000;
const MAX_JSON_CHARS = 1_400_000;

type Stored = {
  at: number;
  locale: string;
  page: number;
  hasMore: boolean;
  posts: unknown[];
};

const memory = new Map<string, Stored>();

function storageKey(locale: string) {
  return `${STORAGE_KEY_PREFIX}_${locale}`;
}

function isFresh(parsed: Stored | null, locale: string): parsed is Stored {
  if (!parsed || !Array.isArray(parsed.posts) || typeof parsed.at !== "number") {
    return false;
  }
  if (parsed.locale !== locale) return false;
  if (Date.now() - parsed.at > MAX_STALE_MS) return false;
  return true;
}

/** Affichage synchrone (RAM) : même sémantique de fraîcheur que `readEnContinuCache`. */
export function peekEnContinuCache(locale: string): Stored | null {
  const s = memory.get(locale);
  if (!s) return null;
  if (isFresh(s, locale)) return s;
  memory.delete(locale);
  return null;
}

export function clearEnContinuCacheMemory(): void {
  memory.clear();
}

export async function readEnContinuCache(locale: string): Promise<Stored | null> {
  const mem = peekEnContinuCache(locale);
  if (mem) return mem;

  const raw = await safeGetItem(storageKey(locale));
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Stored;
    if (!isFresh(parsed, locale)) {
      return null;
    }
    memory.set(locale, parsed);
    return parsed;
  } catch {
    return null;
  }
}

export async function writeEnContinuCache(
  locale: string,
  page: number,
  hasMore: boolean,
  posts: unknown[]
): Promise<void> {
  const at = Date.now();
  const stored: Stored = { at, locale, page, hasMore, posts };
  memory.set(locale, stored);

  let json = "";
  try {
    json = JSON.stringify({
      at,
      locale,
      page,
      hasMore,
      posts,
    } satisfies Stored);
  } catch {
    return;
  }
  if (json.length > MAX_JSON_CHARS) return;
  await safeSetItem(storageKey(locale), json);
}
