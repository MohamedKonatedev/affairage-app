import {
  CATEGORY_SECTIONS,
  EXTRA_CAROUSEL_SECTIONS,
  PEOPLE_CATEGORY_ID,
} from "../constants/categories";
import { loadAccountProfileCache } from "./account-profile-cache";
import { readEnContinuCache } from "./encontinu-cache";
import { loadHistoryDisplayCache } from "./history-display-cache";
import { readListCache } from "./list-cache";
import { readMostReadListCache } from "./most-read-list-cache";
import { readStoredAppLocale } from "./read-stored-app-locale";

/**
 * Hydratation disque → RAM (historique, listes par rubrique, plus lus).
 * À appeler au lancement froid (`app/index`) avant `Redirect` pour le premier peint d’onglets.
 */
export async function hydrateContentCachesForLocale(locale: string): Promise<void> {
  try {
    const scopes: string[] = [
      ...CATEGORY_SECTIONS.map((s) => `category:${s.id}`),
      ...EXTRA_CAROUSEL_SECTIONS.map((s) => `category:${s.id}`),
      `category:${PEOPLE_CATEGORY_ID}`,
    ];
    await Promise.all([
      loadHistoryDisplayCache(),
      loadAccountProfileCache(),
      readEnContinuCache(locale),
      ...scopes.map((scope) => readListCache(scope, locale)),
      readMostReadListCache(locale),
    ]);
  } catch {
    /* best-effort : les écrans re-fetch si besoin */
  }
}

/** Tâche de fond (locale lue côté stockage) — éviter en doublon avec l’attente au cold start. */
export function startBackgroundContentHydration(): void {
  void (async () => {
    const locale = await readStoredAppLocale();
    await hydrateContentCachesForLocale(locale);
  })();
}
