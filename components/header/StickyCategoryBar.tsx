import React from "react";
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { Typography } from "../../constants/theme";
import { UI_LAYOUT } from "../../constants/ui-layout";
import { useThemeMode } from "../../context/ThemeContext";

type CategoryTab = {
  key: string;
  label: string;
};

type Props = {
  tabs: CategoryTab[];
  onPress: (tab: CategoryTab) => void;
  /** Au toucher (avant relâchement) : préchargement réseau pour ouverture instantanée. */
  onTabPressIn?: (tab: CategoryTab) => void;
};

export default function StickyCategoryBar({ tabs, onPress, onTabPressIn }: Props) {
  const { colors } = useThemeMode();
  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <FlatList
        horizontal
        data={tabs}
        keyExtractor={(item) => item.key}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.content}
        renderItem={({ item }) => (
          <TouchableOpacity
            onPressIn={() => onTabPressIn?.(item)}
            onPress={() => onPress(item)}
            style={[styles.tabButton, { borderColor: colors.brandOrange }]}
            hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
          >
            <Text style={[styles.tabText, { color: colors.primary }]}>{item.label.toUpperCase()}</Text>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    minHeight: UI_LAYOUT.stickyCategoryBarMinHeight,
    justifyContent: "center",
    paddingVertical: 10,
  },
  content: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignItems: "center",
  },
  tabButton: {
    marginHorizontal: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: "transparent",
    borderWidth: StyleSheet.hairlineWidth,
  },
  tabText: {
    fontFamily: Typography.titleMain,
    fontSize: 12,
    textTransform: "uppercase",
    letterSpacing: 0.35,
  },
});

