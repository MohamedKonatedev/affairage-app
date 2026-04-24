import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Animated,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePathname, useSegments } from "expo-router";

import { getGreetingPart } from "@/lib/launch-greeting";
import { hideAppSplashOnce, setNativeSplashInstant } from "@/lib/app-splash";
import { useEntryRoute } from "./EntryRouteContext";
import { useLocale } from "./LocaleContext";

/** Lavande sobre : calde salutation + date après le splash orange natif. */
const GREETING_BG = "#F5F5FF";
const TEXT_COLOR = "#0f1c4a";
const DATE_COLOR = "#4a5568";
/** Accent discret sur fond lavande. */
const ACCENT = "#2563eb";
const MIN_VISIBLE_MS = 400;
const FADE_OUT_MS = 200;
const STUCK_MS = 10_000;

type Ctx = {
  signalHomeReady: () => void;
};

const GreetingLaunchContext = createContext<Ctx | null>(null);

type Props = { children: React.ReactNode; fontsReady: boolean };

/**
 * Calque Bonjour / Bonsoir + date sur fond lavande sobre, après le splash natif.
 * Se retire une fois l'accueil prêt + polices, avec fondu bref.
 */
export function GreetingLaunchProvider({ children, fontsReady }: Props) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { t, dateLocale } = useLocale();
  const { target: appTarget } = useEntryRoute();
  const segments = useSegments();
  const pathname = usePathname() || "";
  const s0 = segments[0] as string | undefined;
  const isWelcome =
    s0 === "welcome" || pathname === "/welcome" || pathname.startsWith("/welcome");
  const onHomePath =
    s0 === "index" || s0 === "(tabs)" || (!s0 && (pathname === "/" || pathname === ""));
  const showGreeting = appTarget === "tabs" && !isWelcome && onHomePath;

  const [layerOn, setLayerOn] = useState(true);
  const didEnd = useRef(false);
  const opacity = useRef(new Animated.Value(1)).current;
  const startAt = useRef<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const homeOk = useRef(false);
  const fontPoll = useRef<ReturnType<typeof setTimeout> | null>(null);
  const greetingPart = useMemo(() => getGreetingPart(), []);
  const line = useMemo(
    () => t(greetingPart === "morning" ? "launchGreetingMorning" : "launchGreetingEvening"),
    [t, greetingPart]
  );

  const dateLine = useMemo(
    () =>
      new Intl.DateTimeFormat(dateLocale, {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(new Date()),
    [dateLocale]
  );

  useLayoutEffect(() => {
    if (!showGreeting || !layerOn || didEnd.current) return;
    if (startAt.current == null) startAt.current = Date.now();
    void hideAppSplashOnce();
  }, [showGreeting, layerOn]);

  const runFadeOut = useCallback(() => {
    if (didEnd.current) return;
    didEnd.current = true;
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    if (fontPoll.current) {
      clearTimeout(fontPoll.current);
      fontPoll.current = null;
    }
    setNativeSplashInstant();
    void hideAppSplashOnce();
    requestAnimationFrame(() => {
      Animated.timing(opacity, {
        toValue: 0,
        duration: FADE_OUT_MS,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) setLayerOn(false);
      });
    });
  }, [opacity]);

  const tryReveal = useCallback(() => {
    if (didEnd.current || !showGreeting) return;
    if (!homeOk.current || !fontsReady) {
      if (!fontsReady) {
        if (!fontPoll.current) {
          fontPoll.current = setTimeout(() => {
            fontPoll.current = null;
            tryReveal();
          }, 40);
        }
      }
      return;
    }
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    const start = startAt.current ?? Date.now();
    if (startAt.current == null) startAt.current = start;
    const now = Date.now();
    const wait = Math.max(0, start + MIN_VISIBLE_MS - now);
    timer.current = setTimeout(runFadeOut, wait);
  }, [showGreeting, fontsReady, runFadeOut]);

  const signalHomeReady = useCallback(() => {
    homeOk.current = true;
    tryReveal();
  }, [tryReveal]);

  useEffect(() => {
    if (fontsReady) tryReveal();
  }, [fontsReady, tryReveal]);

  useEffect(() => {
    if (!showGreeting || didEnd.current) return;
    const t0 = setTimeout(() => {
      if (showGreeting && !homeOk.current) runFadeOut();
    }, STUCK_MS);
    return () => clearTimeout(t0);
  }, [showGreeting, runFadeOut]);

  useEffect(() => {
    if (didEnd.current) return;
    if (!s0) return;
    if (s0 === "welcome" || s0 === "index" || s0 === "(tabs)") return;
    runFadeOut();
  }, [s0, runFadeOut]);

  const value = useMemo<Ctx>(() => ({ signalHomeReady }), [signalHomeReady]);

  return (
    <GreetingLaunchContext.Provider value={value}>
      {children}
      {showGreeting && layerOn ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.layer,
            { paddingTop: insets.top, minHeight: height, opacity },
          ]}
        >
          <View style={styles.center}>
            <Text style={styles.greeting} accessibilityRole="header">
              {line}
            </Text>
            <Text style={styles.dateLine} accessibilityRole="text">
              {dateLine}
            </Text>
            <ActivityIndicator color={ACCENT} style={styles.spinner} />
          </View>
        </Animated.View>
      ) : null}
    </GreetingLaunchContext.Provider>
  );
}

export function useGreetingLaunch(): Ctx {
  const c = useContext(GreetingLaunchContext);
  if (!c) {
    return { signalHomeReady: () => void 0 };
  }
  return c;
}

const styles = StyleSheet.create({
  layer: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 200000,
    backgroundColor: GREETING_BG,
  },
  center: {
    flex: 1,
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
  },
  greeting: {
    fontSize: 34,
    fontWeight: "700",
    color: TEXT_COLOR,
    textAlign: "center",
    letterSpacing: 0.3,
  },
  dateLine: {
    marginTop: 12,
    fontSize: 17,
    fontWeight: "500",
    color: DATE_COLOR,
    textAlign: "center",
    letterSpacing: 0.2,
    textTransform: "capitalize",
  },
  spinner: { marginTop: 22, transform: [{ scale: 1.15 }] },
});
