import React, { Suspense, lazy } from "react";
import { ActivityIndicator, Platform, StyleSheet, View } from "react-native";

import { useThemeMode } from "../context/ThemeContext";

const NativeDirect = lazy(() => import("./DirectTVScreen.native"));

export default function DirectTVScreen() {
  const { colors } = useThemeMode();

  if (Platform.OS === "web") {
    const Web = require("./DirectTVScreen.web").default;
    return <Web />;
  }

  return (
    <Suspense
      fallback={
        <View
          style={[
            StyleSheet.absoluteFillObject,
            {
              justifyContent: "center",
              alignItems: "center",
              backgroundColor: colors.background,
            },
          ]}
        >
          <ActivityIndicator size="large" color={colors.brandOrange} />
        </View>
      }
    >
      <NativeDirect />
    </Suspense>
  );
}
