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

function storageKey(locale: string) {
  return `${STORAGE_KEY_PREFIX}_${locale}`;
}

export async function readEnContinuCache(locale: string): Promise<Stored | null> {
  const raw = await safeGetItem(storageKey(locale));
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Stored;
    if (!parsed || !Array.isArray(parsed.posts) || typeof parsed.at !== "number") {
      return null;
    }
    if (parsed.locale !== locale) return null;
    if (Date.now() - parsed.at > MAX_STALE_MS) return null;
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
  let json = "";
  try {
    json = JSON.stringify({
      at: Date.now(),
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
