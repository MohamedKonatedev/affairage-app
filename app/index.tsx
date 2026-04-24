import { Redirect } from "expo-router";
import React, { useEffect, useLayoutEffect, useState } from "react";
import { View } from "react-native";

import { Colors } from "../constants/theme";
import { useEntryRoute } from "../context/EntryRouteContext";
import { hideAppSplashOnce } from "../lib/app-splash";
import { hydrateContentCachesForLocale } from "../lib/content-hydration";
import { hasCompletedOnboarding } from "../lib/onboarding-flow";
import { preloadWelcomeBackgroundAssets } from "../lib/preload-welcome-assets";
import { readBestHomeCacheForColdStart, seedHomeMemoryForFirstPaint } from "../lib/home-feed-cache";
import { readStoredAppLocale } from "../lib/read-stored-app-locale";

export default function EntryGateScreen() {
  const { setAppTarget } = useEntryRoute();
  const [targetRoute, setTargetRoute] = useState<"/welcome" | "/(tabs)" | null>(null);

  useLayoutEffect(() => {
    if (targetRoute) {
      void hideAppSplashOnce();
    }
  }, [targetRoute]);

  useEffect(() => {
    let mounted = true;

    void (async () => {
      try {
        const completed = await hasCompletedOnboarding();
        if (!mounted) return;

        if (!completed) {
          setAppTarget("welcome");
          setTargetRoute("/welcome");
          void preloadWelcomeBackgroundAssets();
          void (async () => {
            const locale = await readStoredAppLocale();
            if (!mounted) return;
            void hydrateContentCachesForLocale(locale);
          })();
          return;
        }

        setAppTarget("tabs");

        const locale = await readStoredAppLocale();
        const cache = await readBestHomeCacheForColdStart(locale);
        if (cache?.featured) {
          seedHomeMemoryForFirstPaint(locale, cache);
        }
        void preloadWelcomeBackgroundAssets();
        void hydrateContentCachesForLocale(locale);

        if (!mounted) return;
        setTargetRoute("/(tabs)");
      } catch {
        if (!mounted) return;
        setAppTarget("tabs");
        setTargetRoute("/(tabs)");
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  if (!targetRoute) {
    return (
      <View style={{ flex: 1, backgroundColor: Colors.light.brandOrange }} />
    );
  }

  return <Redirect href={targetRoute} />;
}
