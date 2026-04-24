import { Image } from "expo-image";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import React, { useMemo } from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";

import PlainPageHeader from "../components/header/PlainPageHeader";
import ScreenShell from "../components/ScreenShell";
import { NETWORK_MEDIA_ROWS } from "../constants/network-media";
import { Typography } from "../constants/theme";
import { useThemeMode } from "../context/ThemeContext";

export default function GroupMediaScreen() {
  const router = useRouter();
  const { colors } = useThemeMode();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <ScreenShell>
      <PlainPageHeader title="Médias du groupe" onBack={() => router.back()} />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: 40, paddingHorizontal: 12 }}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.intro, { color: colors.secondary }]}>
          Retrouvez les quatre titres du réseau. Touchez un logo pour ouvrir le site.
        </Text>
        <View style={styles.mediaRowLine}>
          {NETWORK_MEDIA_ROWS.map((item) => (
            <TouchableOpacity
              key={item.key}
              style={styles.mediaCell}
              activeOpacity={0.85}
              onPress={() => void WebBrowser.openBrowserAsync(item.url)}
            >
              <View
                style={[
                  styles.mediaLogoWrap,
                  item.specialWhiteBg ? styles.mediaLogoWrapWhite : null,
                  { borderColor: colors.border },
                ]}
              >
                <Image
                  source={item.logo}
                  style={item.specialWhiteBg ? styles.mediaLogoSport : styles.mediaLogo}
                  contentFit={item.specialWhiteBg ? "contain" : "cover"}
                />
              </View>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </ScreenShell>
  );
}

function createStyles(colors: { border: string }) {
  return StyleSheet.create({
    intro: {
      fontFamily: Typography.textExcerpt,
      fontSize: 14,
      lineHeight: 20,
      marginHorizontal: 8,
      marginBottom: 18,
    },
    mediaRowLine: {
      flexDirection: "row",
      gap: 8,
      marginBottom: 8,
    },
    mediaCell: {
      flex: 1,
    },
    mediaLogoWrap: {
      width: "100%",
      aspectRatio: 1,
      borderRadius: 10,
      overflow: "hidden",
      borderWidth: StyleSheet.hairlineWidth,
    },
    mediaLogoWrapWhite: {
      backgroundColor: "#fff",
    },
    mediaLogo: {
      width: "100%",
      height: "100%",
    },
    mediaLogoSport: {
      width: "90%",
      height: "90%",
      alignSelf: "center",
    },
  });
}
