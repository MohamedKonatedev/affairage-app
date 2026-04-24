import { safeGetItem, safeRemoveItem, safeSetItem } from "./safe-async-storage";

const KEY = "@affairage/account_profile_header_v1";

export type AccountProfileCache = {
  userId: string;
  displayName: string;
  email: string;
  avatarUrl: string;
};

let memory: AccountProfileCache | null = null;

/** 1er rendu (session) : même entrée qu’en disque si déjà chargée. */
export function peekAccountProfileCache(): AccountProfileCache | null {
  return memory;
}

export async function loadAccountProfileCache(): Promise<AccountProfileCache | null> {
  if (memory?.userId) {
    return memory;
  }
  const raw = await safeGetItem(KEY);
  if (!raw) return null;
  try {
    const o = JSON.parse(raw) as AccountProfileCache;
    if (o && typeof o.userId === "string") {
      memory = o;
      return o;
    }
    return null;
  } catch {
    return null;
  }
}

export async function saveAccountProfileCache(entry: AccountProfileCache): Promise<void> {
  memory = entry;
  try {
    await safeSetItem(KEY, JSON.stringify(entry));
  } catch {
    // ignore
  }
}

export function clearAccountProfileCacheMemory(): void {
  memory = null;
}

/** Mémoire + disque (ex. à la déconnexion pour ne pas recharger un ancien userId). */
export async function clearAccountProfileStorage(): Promise<void> {
  memory = null;
  try {
    await safeRemoveItem(KEY);
  } catch {
    // ignore
  }
}
