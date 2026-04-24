import { useFonts } from "expo-font";
import { Stack, useRouter } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { useColorScheme } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { AuthProvider } from "../context/AuthContext";
import { FavoritesProvider } from "../context/FavoritesContext";
import { LocaleProvider } from "../context/LocaleContext";
import { PushPreferencesProvider } from "../context/PushPreferencesContext";
import { ReaderTextProvider } from "../context/ReaderTextContext";
import { ThemeProvider } from "../context/ThemeContext";
import { Manrope_400Regular } from "@expo-google-fonts/manrope";
import { Montserrat_900Black } from "@expo-google-fonts/montserrat";
import {
  RobotoCondensed_400Regular,
  RobotoCondensed_500Medium,
  RobotoCondensed_700Bold,
} from "@expo-google-fonts/roboto-condensed";
import { SourceSerifPro_400Regular } from "@expo-google-fonts/source-serif-pro";
import { UrgentOverlay } from "../components/UrgentOverlay";
import { GreetingLaunchProvider } from "../context/GreetingLaunchContext";
import { EntryRouteProvider } from "../context/EntryRouteContext";
import { Colors } from "../constants/theme";
import {
  startNotificationNavigation,
  stopNotificationNavigation,
} from "../services/domain/notifications";
import { hideAppSplashOnce } from "../lib/app-splash";
import { preloadWelcomeBackgroundAssets } from "../lib/preload-welcome-assets";

void SplashScreen.preventAutoHideAsync().catch(() => undefined);

/** Durée max côté JS pour le splash *natif* (le .storyboard est statique, sans réglage « durée »). */
const NATIVE_SPLASH_MAX_MS = 100;

function NotificationBootstrapper() {
  const router = useRouter();

  useEffect(() => {
    void startNotificationNavigation(router);
    return () => {
      stopNotificationNavigation();
    };
  }, [router]);

  return null;
}

const LAUNCH_SPLASH_BG = Colors.light.brandOrange;

export default function RootLayout() {
  const scheme = useColorScheme();
  const appContentBg = scheme === "dark" ? Colors.dark.background : Colors.light.background;

  const [fontsLoaded] = useFonts({
    RobotoCondensed_400Regular,
    RobotoCondensed_500Medium,
    RobotoCondensed_700Bold,
    SourceSerifPro_400Regular,
    Manrope_400Regular,
    Montserrat_900Black,
  });

  /** Même teinte que le splash natif : évite gris (#f1f2f4) ou blanc avant chargement des polices. */
  const shellBg = fontsLoaded ? appContentBg : LAUNCH_SPLASH_BG;

  useEffect(() => {
    if (fontsLoaded) {
      void preloadWelcomeBackgroundAssets();
    }
  }, [fontsLoaded]);

  useEffect(() => {
    const t = setTimeout(() => {
      void hideAppSplashOnce();
    }, NATIVE_SPLASH_MAX_MS);
    return () => clearTimeout(t);
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: shellBg }}>
      <LocaleProvider>
        <EntryRouteProvider>
          <GreetingLaunchProvider fontsReady={!!fontsLoaded}>
            <ThemeProvider>
              <ReaderTextProvider>
                <AuthProvider>
                  <PushPreferencesProvider>
                    <FavoritesProvider>
                      <NotificationBootstrapper />
                      <Stack
                        initialRouteName="index"
                        screenOptions={{
                          headerShown: false,
                          contentStyle: { flex: 1, backgroundColor: shellBg },
                        }}
                      >
                        <Stack.Screen
                          name="index"
                          options={{
                            contentStyle: { flex: 1, backgroundColor: shellBg },
                            animation: "none",
                          }}
                        />
                        <Stack.Screen
                          name="welcome"
                          options={{
                            contentStyle: { flex: 1, backgroundColor: shellBg },
                            animation: "none",
                          }}
                        />
                        <Stack.Screen name="cookies-settings" />
                        <Stack.Screen
                          name="(tabs)"
                          options={{
                            contentStyle: { flex: 1, backgroundColor: shellBg },
                            animation: "none",
                          }}
                        />

                        <Stack.Screen
                          name="article/[postId]"
                          options={{
                            presentation: "fullScreenModal",
                            animation: "slide_from_bottom",
                            gestureEnabled: true,
                            gestureDirection: "vertical",
                            headerShown: false,
                            contentStyle: {
                              flex: 1,
                              margin: 0,
                              padding: 0,
                              backgroundColor: shellBg,
                            },
                          }}
                        />

                        <Stack.Screen
                          name="modal"
                          options={{
                            presentation: "modal",
                            headerShown: true,
                            title: "Informations",
                          }}
                        />

                        <Stack.Screen name="search" />
                        <Stack.Screen name="favorites" />
                        <Stack.Screen name="settings" />
                        <Stack.Screen name="most-read" />
                        <Stack.Screen name="group-media" />
                      </Stack>
                      <UrgentOverlay />
                    </FavoritesProvider>
                  </PushPreferencesProvider>
                </AuthProvider>
              </ReaderTextProvider>
            </ThemeProvider>
          </GreetingLaunchProvider>
        </EntryRouteProvider>
      </LocaleProvider>
    </GestureHandlerRootView>
  );
}
