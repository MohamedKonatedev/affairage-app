import { BlurView } from "expo-blur";
import { Tabs } from "expo-router";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import React from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { IconSymbol } from "@/components/ui/icon-symbol";
import { useThemeMode } from "@/context/ThemeContext";

/** Même police que `Typography.accent` — littéral pour éviter `undefined` au chargement du module. */
const FF_TAB_LABEL = "RobotoCondensed_500Medium";

const TAB_BAR_RADIUS = 30;

function GlassTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useThemeMode();
  const tabBarBottom = Math.max(0, insets.bottom - 12);

  return (
    <View pointerEvents="box-none" style={[styles.host, { bottom: tabBarBottom }]}>
      <BlurView
        intensity={isDark ? 40 : 48}
        tint={isDark ? "dark" : "light"}
        style={[
          styles.shell,
          { borderRadius: TAB_BAR_RADIUS },
          Platform.OS === "android" && isDark
            ? { backgroundColor: "rgba(8, 12, 16, 0.92)" }
            : !isDark
              ? { backgroundColor: "rgba(255,255,255,0.5)" }
              : { backgroundColor: "rgba(12, 16, 22, 0.55)" },
        ]}
      >
        <View
          style={[
            styles.border,
            { borderColor: isDark ? "rgba(255,255,255,0.12)" : colors.border, borderRadius: TAB_BAR_RADIUS },
          ]}
        />
        <View style={styles.row}>
          {state.routes.map((route, index) => {
            const { options } = descriptors[route.key];
            const focused = state.index === index;
            const label = (options.tabBarLabel ?? options.title ?? route.name) as string;
            const iconColor = focused ? colors.tabIconSelected : colors.tabIconDefault;
            const onPress = () => {
              const event = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
              if (!focused && !event.defaultPrevented) navigation.navigate(route.name);
            };
            return (
              <Pressable key={route.key} onPress={onPress} style={styles.item}>
                <IconSymbol
                  size={focused ? 25 : 24}
                  name={
                    route.name === "index"
                      ? "house.fill"
                      : route.name === "direct"
                        ? "play.tv.fill"
                        : route.name === "encontinu"
                          ? "clock.fill"
                          : route.name === "section"
                            ? "bookmark.fill"
                            : "line.3.horizontal"
                  }
                  color={iconColor}
                />
                <Text
                  style={[
                    styles.label,
                    { color: iconColor, fontWeight: focused ? "700" : "500" },
                  ]}
                  numberOfLines={1}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </BlurView>
    </View>
  );
}

export default function TabLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <GlassTabBar {...props} />}>
      <Tabs.Screen name="index" options={{ title: "À la une", tabBarLabel: "À la une" }} />
      <Tabs.Screen name="direct" options={{ title: "Direct TV", tabBarLabel: "Direct TV" }} />
      <Tabs.Screen name="encontinu" options={{ title: "En continu", tabBarLabel: "En continu" }} />
      <Tabs.Screen name="section" options={{ title: "Favoris", tabBarLabel: "Favoris" }} />
      <Tabs.Screen name="menu" options={{ title: "Menu", tabBarLabel: "Menu" }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  host: {
    position: "absolute",
    left: 10,
    right: 10,
  },
  shell: {
    overflow: "hidden",
    minHeight: 64,
    justifyContent: "center",
  },
  border: {
    ...StyleSheet.absoluteFillObject,
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 2,
  },
  item: {
    flex: 1,
    minHeight: 58,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 4,
  },
  label: {
    fontFamily: FF_TAB_LABEL,
    fontSize: 10,
    marginTop: 1,
  },
});
