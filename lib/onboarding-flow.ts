import { safeGetItem, safeRemoveItem, safeSetItem } from "./safe-async-storage";

const ONBOARDING_DONE_KEY = "@affairage/onboarding_done_v1";
const COOKIE_PREFS_KEY = "@affairage/cookie_prefs_v1";

export type CookiePrefs = {
  analytics: boolean;
  personalization: boolean;
  ads: boolean;
  /** Contenus embarqués / réseaux sociaux (UI paramètres). */
  socialEmbeds: boolean;
  /** Performance & optimisation (UI paramètres). */
  performance: boolean;
};

const DEFAULT_COOKIE_PREFS: CookiePrefs = {
  analytics: false,
  personalization: false,
  ads: false,
  socialEmbeds: false,
  performance: false,
};

export async function hasCompletedOnboarding(): Promise<boolean> {
  const value = await safeGetItem(ONBOARDING_DONE_KEY);
  return value === "1";
}

export async function markOnboardingCompleted(): Promise<void> {
  await safeSetItem(ONBOARDING_DONE_KEY, "1");
}

/** Efface l’indicateur « parcours complété » : prochaine ouverture = écran bienvenue (cookies, slides). */
export async function clearOnboardingForWelcomeReplay(): Promise<void> {
  await safeRemoveItem(ONBOARDING_DONE_KEY);
}

export async function getCookiePrefs(): Promise<CookiePrefs> {
  const raw = await safeGetItem(COOKIE_PREFS_KEY);
  if (!raw) return DEFAULT_COOKIE_PREFS;
  try {
    const parsed = JSON.parse(raw) as Partial<CookiePrefs>;
    return {
      analytics: Boolean(parsed.analytics),
      personalization: Boolean(parsed.personalization),
      ads: Boolean(parsed.ads),
      socialEmbeds: Boolean(parsed.socialEmbeds),
      performance: Boolean(parsed.performance),
    };
  } catch {
    return DEFAULT_COOKIE_PREFS;
  }
}

export async function setCookiePrefs(prefs: CookiePrefs): Promise<void> {
  await safeSetItem(COOKIE_PREFS_KEY, JSON.stringify(prefs));
}

export async function acceptAllCookies(): Promise<void> {
  await setCookiePrefs({
    analytics: true,
    personalization: true,
    ads: true,
    socialEmbeds: true,
    performance: true,
  });
}

export async function rejectNonEssentialCookies(): Promise<void> {
  await setCookiePrefs(DEFAULT_COOKIE_PREFS);
}

