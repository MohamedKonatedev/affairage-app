import { getCookiePrefs, type CookiePrefs } from "./onboarding-flow";

export type { CookiePrefs };

/**
 * Lecture centralisée des choix cookies (stockage + défauts via getCookiePrefs).
 */
export async function loadCookiePrefs(): Promise<CookiePrefs> {
  return getCookiePrefs();
}

/** Mesure d’audience : POST analytics/view depuis l’app. */
export function allowTrackArticleViews(prefs: CookiePrefs): boolean {
  return prefs.analytics === true;
}

/** Sync historique de lecture côté serveur (compte connecté). */
export function allowServerReadingHistory(prefs: CookiePrefs): boolean {
  return prefs.personalization === true;
}
