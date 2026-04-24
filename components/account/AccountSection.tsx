import React from "react";
import { StyleSheet, Text, View } from "react-native";

import { Typography } from "@/constants/theme";

type Props = {
  title: string;
  children: React.ReactNode;
  colors: {
    primary: string;
    secondary: string;
    border: string;
    card: string;
  };
};

export default function AccountSection({ title, children, colors }: Props) {
  const styles = createStyles(colors);
  return (
    <View style={styles.wrapper}>
      <Text style={styles.title}>{title}</Text>
      <View style={styles.card}>{children}</View>
    </View>
  );
}

function createStyles(colors: Props["colors"]) {
  return StyleSheet.create({
    wrapper: {
      marginBottom: 20,
    },
    title: {
      fontFamily: Typography.titleMain,
      fontSize: 12,
      textTransform: "uppercase",
      letterSpacing: 1.1,
      color: colors.secondary,
      marginBottom: 10,
      marginLeft: 2,
    },
    card: {
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.card,
      borderRadius: 16,
      overflow: "hidden",
      shadowColor: "#000",
      shadowOpacity: 0.06,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 5 },
      elevation: 3,
    },
  });
}

