import { safeGetItem, safeSetItem } from "./safe-async-storage";

const PREFIX = "@affairage/most_read_list_v1";

function key(locale: string) {
  return `${PREFIX}_${locale}`;
}

const memoryByLocale: Partial<Record<string, unknown[]>> = {};

export function peekMostReadListCache(locale: string): unknown[] | null {
  const m = memoryByLocale[locale];
  return Array.isArray(m) && m.length ? m : null;
}

export async function readMostReadListCache(locale: string): Promise<unknown[] | null> {
  const m = peekMostReadListCache(locale);
  if (m) return m;
  const raw = await safeGetItem(key(locale));
  if (!raw) return null;
  try {
    const a = JSON.parse(raw) as unknown;
    if (Array.isArray(a) && a.length) {
      memoryByLocale[locale] = a as unknown[];
      return a;
    }
    return null;
  } catch {
    return null;
  }
}

export async function writeMostReadListCache(locale: string, posts: unknown[]): Promise<void> {
  const slice = posts.slice(0, 15);
  memoryByLocale[locale] = slice;
  try {
    await safeSetItem(key(locale), JSON.stringify(slice));
  } catch {
    /* ignore */
  }
}

export function clearMostReadListCacheMemory(): void {
  for (const k of Object.keys(memoryByLocale)) {
    delete memoryByLocale[k];
  }
}
