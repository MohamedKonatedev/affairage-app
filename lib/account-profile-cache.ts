import { safeGetItem, safeSetItem } from "./safe-async-storage";

const KEY = "@affairage/account_profile_header_v1";

export type AccountProfileCache = {
  userId: string;
  displayName: string;
  email: string;
  avatarUrl: string;
};

export async function loadAccountProfileCache(): Promise<AccountProfileCache | null> {
  const raw = await safeGetItem(KEY);
  if (!raw) return null;
  try {
    const o = JSON.parse(raw) as AccountProfileCache;
    if (o && typeof o.userId === "string") return o;
    return null;
  } catch {
    return null;
  }
}

export async function saveAccountProfileCache(entry: AccountProfileCache): Promise<void> {
  try {
    await safeSetItem(KEY, JSON.stringify(entry));
  } catch {
    // ignore
  }
}
