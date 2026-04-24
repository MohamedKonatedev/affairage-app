import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";

import { Typography } from "@/constants/theme";
import { useThemeMode } from "@/context/ThemeContext";

type Props = {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  subtitle?: string;
  onPress?: () => void;
  destructive?: boolean;
  loading?: boolean;
  showChevron?: boolean;
  colors: {
    primary: string;
    secondary: string;
    border: string;
    danger?: string;
  };
};

export default function AccountItem({
  label,
  subtitle,
  icon,
  onPress,
  destructive = false,
  loading = false,
  showChevron = true,
  colors,
}: Props) {
  const { isDark } = useThemeMode();
  const styles = createStyles(colors, destructive, isDark);
  const labelTint = destructive
    ? isDark
      ? colors.primary
      : colors.danger ?? "#b71c1c"
    : colors.primary;
  const scale = React.useRef(new Animated.Value(1)).current;
  const opacity = React.useRef(new Animated.Value(1)).current;

  const onPressIn = () => {
    Animated.parallel([
      Animated.timing(scale, {
        toValue: 0.985,
        duration: 110,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 0.86,
        duration: 110,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const onPressOut = () => {
    Animated.parallel([
      Animated.spring(scale, {
        toValue: 1,
        speed: 22,
        bounciness: 3,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 130,
        useNativeDriver: true,
      }),
    ]).start();
  };

  return (
    <Animated.View style={{ transform: [{ scale }], opacity }}>
      <Pressable
        style={[styles.row, !onPress || loading ? styles.rowDisabled : null]}
        onPress={onPress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        disabled={!onPress || loading}
      >
        <View style={styles.left}>
          <View style={styles.iconWrap}>
            <Ionicons name={icon} size={19} color={labelTint} />
          </View>
          <View style={styles.copy}>
            <Text style={styles.label}>{loading ? "Chargement..." : label}</Text>
            {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          </View>
        </View>
        {showChevron ? <Ionicons name="chevron-forward" size={16} color={colors.secondary} /> : null}
      </Pressable>
    </Animated.View>
  );
}

function createStyles(colors: Props["colors"], destructive: boolean, isDark: boolean) {
  const destructiveColor = isDark ? colors.primary : colors.danger ?? "#b71c1c";
  return StyleSheet.create({
    row: {
      minHeight: 66,
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    rowDisabled: {
      opacity: 0.6,
    },
    left: {
      flexDirection: "row",
      alignItems: "center",
      flex: 1,
    },
    iconWrap: {
      height: 34,
      width: 34,
      borderRadius: 17,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(255,255,255,0.04)",
      borderWidth: 1,
      borderColor: colors.border,
    },
    copy: {
      marginLeft: 12,
      flex: 1,
    },
    label: {
      fontFamily: Typography.titleMain,
      fontSize: 16,
      color: destructive ? destructiveColor : colors.primary,
    },
    subtitle: {
      marginTop: 3,
      fontFamily: Typography.textExcerpt,
      fontSize: 13,
      color: colors.secondary,
    },
    destructive: {
      color: destructiveColor,
    },
  });
}

