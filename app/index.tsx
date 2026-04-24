import { useRouter } from "expo-router";
import React, { useEffect, useRef } from "react";
import { View } from "react-native";

import { Colors } from "../constants/theme";
import { useEntryRoute } from "../context/EntryRouteContext";
import { hideAppSplashOnce } from "../lib/app-splash";
import { hydrateContentCachesForLocale } from "../lib/content-hydration";
import { hasCompletedOnboarding } from "../lib/onboarding-flow";
import { preloadWelcomeBackgroundAssets } from "../lib/preload-welcome-assets";
import { readBestHomeCacheForColdStart, seedHomeMemoryForFirstPaint } from "../lib/home-feed-cache";
import { readStoredAppLocale } from "../lib/read-stored-app-locale";

/**
 * Portail d’ouverture : bienvenue (cookies + slides) la 1ʳᵉ fois, puis onglets.
 * `router.replace` plutôt que `<Redirect href>` : évite les cas où l’écran de bienvenue ne s’affichait pas.
 */
export default function EntryGateScreen() {
  const router = useRouter();
  const { setAppTarget } = useEntryRoute();
  const navigatedRef = useRef(false);

  useEffect(() => {
    let mounted = true;

    const navigateOnce = (path: "/welcome" | "/(tabs)", target: "welcome" | "tabs") => {
      if (navigatedRef.current) return;
      navigatedRef.current = true;
      setAppTarget(target);
      void hideAppSplashOnce();
      router.replace(path);
    };

    void (async () => {
      try {
        const completed = await hasCompletedOnboarding();
        if (!mounted) return;

        if (!completed) {
          void preloadWelcomeBackgroundAssets();
          void (async () => {
            const locale = await readStoredAppLocale();
            if (!mounted) return;
            void hydrateContentCachesForLocale(locale);
          })();
          navigateOnce("/welcome", "welcome");
          return;
        }

        setAppTarget("tabs");
        const locale = await readStoredAppLocale();
        if (!mounted) return;
        const cache = await readBestHomeCacheForColdStart(locale);
        if (cache?.featured) {
          seedHomeMemoryForFirstPaint(locale, cache);
        }
        void preloadWelcomeBackgroundAssets();
        void hydrateContentCachesForLocale(locale);
        if (!mounted) return;
        navigateOnce("/(tabs)", "tabs");
      } catch {
        if (!mounted) return;
        try {
          const done = await hasCompletedOnboarding();
          if (!mounted) return;
          if (done) {
            setAppTarget("tabs");
            const loc = await readStoredAppLocale();
            const c = await readBestHomeCacheForColdStart(loc);
            if (c?.featured) seedHomeMemoryForFirstPaint(loc, c);
            void preloadWelcomeBackgroundAssets();
            void hydrateContentCachesForLocale(loc);
            navigateOnce("/(tabs)", "tabs");
            return;
          }
        } catch {
          /* rebasculer accueil si état illisible */
        }
        void preloadWelcomeBackgroundAssets();
        void (async () => {
          const loc = await readStoredAppLocale();
          if (!mounted) return;
          void hydrateContentCachesForLocale(loc);
        })();
        navigateOnce("/welcome", "welcome");
      }
    })();

    return () => {
      mounted = false;
    };
  }, [router, setAppTarget]);

  return <View style={{ flex: 1, backgroundColor: Colors.light.brandOrange }} />;
}
