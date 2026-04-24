import { StatusBar } from "expo-status-bar";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Appearance, AppState, type ColorSchemeName } from "react-native";

import { Colors } from "@/constants/theme";
import { safeGetItem, safeSetItem } from "@/lib/safe-async-storage";

const STORAGE_KEY = "@affairage/theme_pref";

export type ThemePreference = "light" | "dark" | "system";

type ThemePalette = (typeof Colors)["light"] | (typeof Colors)["dark"];

type ThemeContextValue = {
  preference: ThemePreference;
  setPreference: (p: ThemePreference) => void;
  resolved: "light" | "dark";
  colors: ThemePalette;
  isDark: boolean;
  hydrated: boolean;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function resolveSystem(scheme: ColorSchemeName): "light" | "dark" {
  return scheme === "dark" ? "dark" : "light";
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [preference, setPreferenceState] =
    useState<ThemePreference>("system");
  const [systemScheme, setSystemScheme] = useState<"light" | "dark">(() =>
    resolveSystem(Appearance.getColorScheme())
  );
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const sub = Appearance.addChangeListener(({ colorScheme }) => {
      setSystemScheme(resolveSystem(colorScheme));
    });
    const appSub = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        setSystemScheme(resolveSystem(Appearance.getColorScheme()));
      }
    });
    return () => {
      sub.remove();
      appSub.remove();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const raw = await safeGetItem(STORAGE_KEY);
        if (cancelled) return;
        if (raw === "light" || raw === "dark" || raw === "system") {
          setPreferenceState(raw);
        }
      } finally {
        if (!cancelled) setHydrated(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const setPreference = useCallback((p: ThemePreference) => {
    setPreferenceState(p);
    void safeSetItem(STORAGE_KEY, p);
  }, []);

  const resolved: "light" | "dark" =
    preference === "system" ? systemScheme : preference;
  const isDark = resolved === "dark";
  const colors = isDark ? Colors.dark : Colors.light;

  const value = useMemo(
    () => ({
      preference,
      setPreference,
      resolved,
      colors,
      isDark,
      hydrated,
    }),
    [preference, setPreference, resolved, colors, isDark, hydrated]
  );

  return (
    <ThemeContext.Provider value={value}>
      <StatusBar style={isDark ? "light" : "dark"} />
      {children}
    </ThemeContext.Provider>
  );
}

const fallback: ThemeContextValue = {
  preference: "system",
  setPreference: () => {},
  resolved: "light",
  colors: Colors.light,
  isDark: false,
  hydrated: true,
};

export function useThemeMode(): ThemeContextValue {
  return useContext(ThemeContext) ?? fallback;
}
