import { safeGetItem, safeSetItem } from "./safe-async-storage";

const KEY = "@affairage/history_display_v1";

let memory: unknown[] | null = null;

/** Pour un premier affichage synchrone (même contenu qu’au dernier enregistrement). */
export function peekHistoryDisplayCache(): unknown[] | null {
  return memory;
}

export async function loadHistoryDisplayCache(): Promise<unknown[] | null> {
  if (Array.isArray(memory) && memory.length) return memory;
  const raw = await safeGetItem(KEY);
  if (!raw) return null;
  try {
    const a = JSON.parse(raw) as unknown;
    if (Array.isArray(a) && a.length) {
      memory = a;
      return a;
    }
    return null;
  } catch {
    return null;
  }
}

export async function saveHistoryDisplayCache(items: unknown[]): Promise<void> {
  try {
    const slice = items.slice(0, 200);
    memory = slice;
    await safeSetItem(KEY, JSON.stringify(slice));
  } catch {
    // ignore
  }
}

export function clearHistoryDisplayCacheMemory(): void {
  memory = null;
}
