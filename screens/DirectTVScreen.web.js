import * as WebBrowser from "expo-web-browser";
import React, { useCallback, useMemo } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

import ScreenShell from "../components/ScreenShell";
import { BASE_URL } from "../constants/affairage";
import { useLocale } from "../context/LocaleContext";
import { useThemeMode } from "../context/ThemeContext";
import { Typography } from "../constants/theme";

export default function DirectTVScreenWeb() {
  const { t } = useLocale();
  const { colors } = useThemeMode();
  const styles = useMemo(() => createWebStyles(colors), [colors]);

  const openSite = useCallback(() => {
    void WebBrowser.openBrowserAsync(BASE_URL);
  }, []);

  return (
    <ScreenShell>
      <View style={styles.webMsg}>
        <Text style={styles.webMsgText}>{t("directWebOnly")}</Text>
        <TouchableOpacity onPress={openSite} style={styles.linkBtn}>
          <Text style={styles.linkBtnText}>{t("openSite")}</Text>
        </TouchableOpacity>
      </View>
    </ScreenShell>
  );
}

function createWebStyles(colors) {
  return StyleSheet.create({
    webMsg: {
      flex: 1,
      padding: 24,
      justifyContent: "center",
      backgroundColor: colors.background,
    },
    webMsgText: {
      color: colors.text,
      fontFamily: Typography.textExcerpt,
      textAlign: "center",
      marginBottom: 20,
    },
    linkBtn: {
      alignSelf: "center",
      paddingHorizontal: 20,
      paddingVertical: 12,
      backgroundColor: colors.brandOrange,
      borderRadius: 12,
    },
    linkBtnText: {
      fontFamily: Typography.titleMain,
      color: "#fff",
      fontWeight: "700",
    },
  });
}
