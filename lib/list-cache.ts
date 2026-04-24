import { safeGetItem, safeSetItem } from "./safe-async-storage";

const STORAGE_PREFIX = "affairage_list_cache_v1";
const MAX_STALE_MS = 10 * 60 * 1000;
const MAX_JSON_CHARS = 1_500_000;

type Stored = {
  at: number;
  locale: string;
  payload: unknown;
};

function storageKey(scope: string, locale: string) {
  return `${STORAGE_PREFIX}:${scope}:${locale}`;
}

function memoryKey(scope: string, locale: string) {
  return `${scope}::${locale}`;
}

const memory = new Map<string, Stored>();

/** Vide le cache en mémoire (ex. après « vider le cache » dans le menu). */
export function clearListCacheMemory() {
  memory.clear();
}

function isFresh(entry: Stored | undefined, locale: string): entry is Stored {
  if (!entry || typeof entry.at !== "number") return false;
  if (entry.locale !== locale) return false;
  if (Date.now() - entry.at > MAX_STALE_MS) return false;
  return true;
}

/** Lecture synchrone (RAM) pour affichage instantané (ex. rubriques). */
export function peekListCacheMemory<T>(scope: string, locale: string): T | null {
  const k = memoryKey(scope, locale);
  const entry = memory.get(k);
  if (!isFresh(entry, locale)) {
    memory.delete(k);
    return null;
  }
  return (entry.payload as T) ?? null;
}

function writeListCacheMemory(scope: string, locale: string, payload: unknown, at = Date.now()) {
  memory.set(memoryKey(scope, locale), { at, locale, payload });
}

export async function readListCache<T>(
  scope: string,
  locale: string
): Promise<T | null> {
  const mem = peekListCacheMemory<T>(scope, locale);
  if (mem) return mem;

  const raw = await safeGetItem(storageKey(scope, locale));
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Stored;
    if (!parsed || typeof parsed.at !== "number") return null;
    if (parsed.locale !== locale) return null;
    if (Date.now() - parsed.at > MAX_STALE_MS) return null;
    writeListCacheMemory(scope, locale, parsed.payload, parsed.at);
    return (parsed.payload as T) ?? null;
  } catch {
    return null;
  }
}

export async function writeListCache(
  scope: string,
  locale: string,
  payload: unknown
): Promise<void> {
  const at = Date.now();
  writeListCacheMemory(scope, locale, payload, at);
  let json = "";
  try {
    json = JSON.stringify({
      at,
      locale,
      payload,
    } satisfies Stored);
  } catch {
    return;
  }
  if (json.length > MAX_JSON_CHARS) return;
  await safeSetItem(storageKey(scope, locale), json);
}
