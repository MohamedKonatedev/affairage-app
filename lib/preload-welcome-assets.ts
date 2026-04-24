import { Asset } from "expo-asset";
import { Image } from "expo-image";

// Fond slides sombres ; marque page bienvenue ; cookies.
const WELCOME_BG = require("../assets/images/fond-bienvenue.jpg");
const WELCOME_SPLASH_MARK = require("../assets/splash-affairage.png");
const COOKIES_LOGO = require("../assets/images/logo-affairage3.png");

let welcomeLogoPreload: Promise<void> | null = null;

/**
 * Décodage + précache expo-image des logos utilisés au welcome / cookies.
 */
export function preloadWelcomeBackgroundAssets(): Promise<void> {
  if (!welcomeLogoPreload) {
    welcomeLogoPreload = (async () => {
      for (const mod of [WELCOME_BG, WELCOME_SPLASH_MARK, COOKIES_LOGO]) {
        const asset = Asset.fromModule(mod);
        await asset.downloadAsync();
        const uri = asset.localUri ?? asset.uri;
        if (uri) {
          try {
            await Image.prefetch(uri);
          } catch {
            /* ignore */
          }
        }
      }
    })();
  }
  return welcomeLogoPreload;
}
