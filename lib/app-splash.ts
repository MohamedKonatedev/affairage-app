import * as SplashScreen from "expo-splash-screen";

let hidden = false;

/**
 * Désactive le masquage natif avec fondu (iOS) ; à appeler une fois au démarrage si on veut
 * la transition de fondu sur hideAsync. Sinon, masquage direct.
 */
export function setNativeSplashFadeOutOptions(durationMs = 500): void {
  try {
    SplashScreen.setOptions({ fade: true, duration: durationMs });
  } catch {
    /* Android ou version sans setOptions */
  }
}

/**
 * Masquage natif immédiat (sans animation). Utile avant un fondu React plein écran.
 */
export function setNativeSplashInstant(): void {
  try {
    SplashScreen.setOptions({ fade: false });
  } catch {
    /* ignore */
  }
}

/**
 * Masque le splash natif une seule fois.
 */
export async function hideAppSplashOnce(): Promise<void> {
  if (hidden) return;
  hidden = true;
  try {
    await SplashScreen.hideAsync();
  } catch {
    /* ignore */
  }
}

export function resetAppSplashForTestsOnly(): void {
  hidden = false;
}
