import type { UserPreferences } from "@/services/domain/user-data";

export function anyPushChannelOn(p: Pick<
  UserPreferences,
  "push_all_articles" | "breaking_news" | "push_cote_ivoire"
>): boolean {
  return !!(p.push_all_articles || p.breaking_news || p.push_cote_ivoire);
}

/** Aligne le maître push_enabled sur les 3 canaux (au moins un actif = notifications activées côté compte). */
export function withSyncedPushEnabled(
  p: UserPreferences
): UserPreferences {
  return { ...p, push_enabled: anyPushChannelOn(p) };
}
