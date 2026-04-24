import { BlurView } from "expo-blur";
import { Tabs } from "expo-router";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import React from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { IconSymbol } from "@/components/ui/icon-symbol";
import { Colors, Typography } from "@/constants/theme";
import { useThemeMode } from "@/context/ThemeContext";

function GlassTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useThemeMode();
  const tabBarBottom = Math.max(0, insets.bottom - 14);

  return (
    <View pointerEvents="box-none" style={[styles.host, { bottom: tabBarBottom }]}>
      <BlurView intensity={isDark ? 28 : 42} tint={isDark ? "dark" : "light"} style={styles.shell}>
        <View style={[styles.border, { borderColor: colors.border }]} />
        <View style={styles.row}>
          {state.routes.map((route, index) => {
            const { options } = descriptors[route.key];
            const focused = state.index === index;
            const label = (options.tabBarLabel ?? options.title ?? route.name) as string;
            const iconColor = focused ? colors.brandOrange : colors.tabIconDefault;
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
                <Text style={[styles.label, { color: iconColor }]} numberOfLines={1}>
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
      <Tabs.Screen name="index" options={{ title: "Home" }} />
      <Tabs.Screen name="direct" options={{ title: "Direct" }} />
      <Tabs.Screen name="encontinu" options={{ title: "En continu" }} />
      <Tabs.Screen name="section" options={{ title: "Section" }} />
      <Tabs.Screen name="menu" options={{ title: "Menu" }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  host: {
    position: "absolute",
    left: 12,
    right: 12,
  },
  shell: {
    overflow: "hidden",
    borderRadius: 18,
    height: 62,
    justifyContent: "center",
    backgroundColor: Platform.OS === "ios" ? "rgba(255,255,255,0.46)" : Colors.light.card,
  },
  border: {
    ...StyleSheet.absoluteFillObject,
    borderWidth: 1,
    borderRadius: 18,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 4,
  },
  item: {
    flex: 1,
    height: 54,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  label: {
    fontFamily: Typography.accent,
    fontSize: 11,
  },
});
