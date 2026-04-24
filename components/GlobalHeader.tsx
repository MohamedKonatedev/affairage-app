import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useCallback } from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AffairageBrandLogo } from "./AffairageBrandLogo";
import { Colors } from "@/constants/theme";
import { UI_LAYOUT } from "@/constants/ui-layout";
import { useAuth } from "../context/AuthContext";
import { useLocale } from "../context/LocaleContext";
import { usePushPreferences } from "../context/PushPreferencesContext";

/** Hauteur de la barre sous la safe area (logo + actions). */
export const GLOBAL_HEADER_BAR = UI_LAYOUT.globalHeaderBarHeight;

export function getGlobalHeaderTotalHeight(safeTop: number): number {
  return safeTop + GLOBAL_HEADER_BAR;
}

export default function GlobalHeader() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { t } = useLocale();
  const { user } = useAuth();
  const { masterOn, setMasterOn, saving } = usePushPreferences();

  const onNotificationsPress = useCallback(() => {
    if (saving) return;
    void setMasterOn(!masterOn);
  }, [saving, masterOn, setMasterOn]);

  return (
    <View style={styles.wrap} collapsable={false}>
      <View style={[styles.statusBg, { height: insets.top }]} />
      <View style={styles.barFill}>
        <View style={styles.barRow}>
          <View style={styles.sideLeft}>
            <TouchableOpacity
              style={styles.sideBtn}
              onPress={() =>
                user ? router.push("/auth/account") : router.push("/auth/login")
              }
              accessibilityRole="button"
              accessibilityLabel={t("account")}
            >
              <Ionicons name="person-circle-outline" size={28} color="#fff" />
            </TouchableOpacity>
          </View>

          <View style={styles.logoCenter} pointerEvents="none">
            <AffairageBrandLogo style={styles.logo} />
          </View>

          <View style={styles.sideRight}>
            <TouchableOpacity
              style={styles.searchBtn}
              onPress={() => void onNotificationsPress()}
              accessibilityRole="button"
              accessibilityLabel={
                masterOn
                  ? "Désactiver les notifications push dans l’app"
                  : "Activer les notifications push dans l’app"
              }
            >
              <Ionicons
                name={masterOn ? "notifications" : "notifications-outline"}
                size={24}
                color="#fff"
              />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {},
  statusBg: {
    backgroundColor: Colors.light.brandOrange,
  },
  barFill: {
    height: GLOBAL_HEADER_BAR,
    backgroundColor: Colors.light.brandOrange,
  },
  barRow: {
    height: GLOBAL_HEADER_BAR,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
  },
  sideLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    zIndex: 3,
  },
  sideBtn: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  logoCenter: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1,
  },
  logo: {
    width: 164,
    height: 48,
  },
  sideRight: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    zIndex: 3,
  },
  searchBtn: {
    padding: 10,
    marginRight: 4,
  },
});
