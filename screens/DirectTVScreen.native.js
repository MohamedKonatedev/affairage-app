import { Ionicons } from "@expo/vector-icons";
import * as WebBrowser from "expo-web-browser";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useIsFocused } from "@react-navigation/native";
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";

import PlainPageHeader from "../components/header/PlainPageHeader";
import ScreenShell from "../components/ScreenShell";
import {
  BASE_URL,
  LIVE_STREAM_HLS_URL,
  LIVE_STREAM_PLAYER_PAGE_URL,
  SOCIAL_LINKS,
} from "../constants/affairage";
import { useLocale } from "../context/LocaleContext";
import { useThemeMode } from "../context/ThemeContext";
import { Typography } from "../constants/theme";

/** Marge sous le bloc social pour rester au-dessus de la barre d’onglets. */
const TAB_BAR_CLEARANCE = 88;

/**
 * Lecteur HTML5 intégré : contrôles type navigateur (plein écran, piste audio, sous-titres si le M3U8 en propose).
 * `expo-av` + useNativeControls = barre système minimaliste (souvent sans volume in-app ni CC).
 */
function buildLiveInlinePlayerHtml(hlsUrl) {
  const srcJson = JSON.stringify(hlsUrl);
  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,viewport-fit=cover"/>
  <style>
    html, body { margin: 0; height: 100%; background: #000; }
    #wrap { position: fixed; inset: 0; display: flex; align-items: center; justify-content: center; }
    video { width: 100%; height: 100%; object-fit: contain; }
  </style>
</head>
<body>
  <div id="wrap">
    <video id="v" controls playsinline webkit-playsinline></video>
  </div>
  <script src="https://cdn.jsdelivr.net/npm/hls.js@1.5.7"></script>
  <script>
    (function () {
      var src = ${srcJson};
      var v = document.getElementById("v");
      if (!v) return;
      if (v.canPlayType("application/vnd.apple.mpegurl")) {
        v.src = src;
        return;
      }
      if (window.Hls && Hls.isSupported()) {
        var h = new Hls({ enableWorker: false, lowLatencyMode: true });
        h.loadSource(src);
        h.attachMedia(v);
        h.on(Hls.Events.ERROR, function (_, data) {
          if (data && data.fatal) {
            try { v.src = src; } catch (e) {}
          }
        });
        return;
      }
      v.src = src;
    })();
  </script>
</body>
</html>`;
}

export default function DirectTVScreenNative() {
  const isFocused = useIsFocused();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [busy, setBusy] = useState(true);
  const [failed, setFailed] = useState(false);
  const { t } = useLocale();
  const { colors } = useThemeMode();
  const styles = useMemo(() => createDirectTvStyles(colors), [colors]);
  const webRef = useRef(null);

  const useSitePlayer =
    typeof LIVE_STREAM_PLAYER_PAGE_URL === "string" &&
    LIVE_STREAM_PLAYER_PAGE_URL.trim().length > 0;

  const horizontalPad = 16;
  const videoWidth = Math.max(0, width - horizontalPad * 2);
  const videoHeight = Math.round((videoWidth * 9) / 16);

  useEffect(() => {
    if (isFocused) return;
    setBusy(false);
    webRef.current?.injectJavaScript(
      `(function(){try{var v=document.querySelector("video");if(v)v.pause();}catch(e){}})();true;`
    );
  }, [isFocused]);

  useEffect(() => {
    if (!isFocused || failed) return;
    const hideBusyTimer = setTimeout(() => setBusy(false), 8000);
    return () => clearTimeout(hideBusyTimer);
  }, [isFocused, failed]);

  useEffect(() => {
    if (!isFocused || failed) return;
    const playJs = `(function(){try{var v=document.querySelector("video");if(v)v.play&&v.play();}catch(e){}})();true;`;
    const id = setTimeout(() => {
      webRef.current?.injectJavaScript(playJs);
    }, 400);
    return () => clearTimeout(id);
  }, [isFocused, failed]);

  const openSite = useCallback(() => {
    void WebBrowser.openBrowserAsync(BASE_URL);
  }, []);

  const scrollBottom = TAB_BAR_CLEARANCE + insets.bottom + 8;

  const webSource = useMemo(() => {
    if (useSitePlayer) {
      return { uri: LIVE_STREAM_PLAYER_PAGE_URL.trim() };
    }
    return {
      html: buildLiveInlinePlayerHtml(LIVE_STREAM_HLS_URL),
      baseUrl: BASE_URL,
    };
  }, [useSitePlayer]);

  return (
    <ScreenShell backgroundColor={colors.background}>
      <View style={styles.column}>
        <PlainPageHeader
          title={t("liveTitle")}
          rightSlot={
            <TouchableOpacity
              onPress={openSite}
              style={styles.toolbarBtn}
              accessibilityRole="button"
              accessibilityLabel={t("openSite")}
            >
              <Ionicons name="globe-outline" size={24} color={colors.primary} />
            </TouchableOpacity>
          }
        />

        <View style={styles.videoSection}>
          <View
            style={[
              styles.videoFrame,
              { width: videoWidth, height: videoHeight },
            ]}
            collapsable={false}
          >
            {!failed ? (
              <WebView
                ref={webRef}
                style={StyleSheet.absoluteFill}
                source={webSource}
                allowsInlineMediaPlayback
                mediaPlaybackRequiresUserAction={false}
                allowsFullscreenVideo
                javaScriptEnabled
                domStorageEnabled
                setSupportMultipleWindows={false}
                scrollEnabled={false}
                bounces={false}
                originWhitelist={["https://*", "http://*", "about:*"]}
                mixedContentMode="compatibility"
                onLoadStart={() => {
                  setFailed(false);
                  setBusy(true);
                }}
                onLoadEnd={() => setBusy(false)}
                onError={() => {
                  setBusy(false);
                  setFailed(true);
                }}
                {...(Platform.OS === "android"
                  ? { nestedScrollEnabled: false }
                  : {})}
              />
            ) : null}
            {busy && !failed ? (
              <View style={styles.loadingOverlay} pointerEvents="none">
                <ActivityIndicator size="large" color={colors.brandOrange} />
                <Text style={styles.loadingText}>{t("directConnecting")}</Text>
              </View>
            ) : null}
            {failed ? (
              <View style={[styles.errorBox, styles.errorFill]}>
                <Text style={styles.errorText}>{t("directError")}</Text>
                <TouchableOpacity onPress={openSite} style={styles.linkBtn}>
                  <Text style={styles.linkBtnText}>Affairage.ci</Text>
                </TouchableOpacity>
              </View>
            ) : null}
          </View>
        </View>

        <ScrollView
          style={styles.socialScroll}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: scrollBottom }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          bounces
        >
          <View style={styles.socialWrap}>
            <Text style={styles.socialTitle}>Suivez-nous sur Facebook</Text>
            <TouchableOpacity
              style={styles.fbCard}
              activeOpacity={0.88}
              onPress={() => void WebBrowser.openBrowserAsync(SOCIAL_LINKS.facebook)}
            >
              <View style={styles.fbThumb}>
                <Ionicons name="logo-facebook" size={30} color="#1877F2" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.fbPageName}>Affairage.ci</Text>
                <Text style={styles.fbHint} numberOfLines={2}>
                  Actualites en direct, videos et contenus exclusifs.
                </Text>
              </View>
              <Ionicons name="open-outline" size={18} color={colors.secondary} />
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    </ScreenShell>
  );
}

function createDirectTvStyles(colors) {
  return StyleSheet.create({
    column: {
      flex: 1,
      backgroundColor: colors.background,
    },
    socialScroll: {
      flex: 1,
    },
    scrollContent: {
      flexGrow: 1,
    },
    toolbarBtn: {
      padding: 10,
      borderRadius: 12,
      backgroundColor: `${colors.border}40`,
    },
    videoSection: {
      alignItems: "center",
      paddingTop: 16,
      paddingBottom: 14,
    },
    videoFrame: {
      borderRadius: 16,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: "#000",
    },
    loadingOverlay: {
      ...StyleSheet.absoluteFillObject,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: "rgba(0,0,0,0.35)",
    },
    loadingText: {
      marginTop: 12,
      color: colors.primary,
      fontFamily: Typography.textExcerpt,
    },
    errorBox: {
      padding: 20,
      alignItems: "center",
    },
    errorFill: {
      ...StyleSheet.absoluteFillObject,
      justifyContent: "center",
    },
    errorText: {
      color: "#ffccc6",
      textAlign: "center",
      fontFamily: Typography.textExcerpt,
      marginBottom: 12,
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
    socialWrap: {
      paddingHorizontal: 16,
      paddingBottom: 16,
    },
    socialTitle: {
      fontFamily: Typography.titleCategory,
      fontSize: 16,
      color: colors.primary,
      marginBottom: 10,
    },
    fbCard: {
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      backgroundColor: colors.card,
      borderRadius: 14,
      padding: 12,
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    fbThumb: {
      width: 52,
      height: 52,
      borderRadius: 10,
      backgroundColor: `${colors.border}66`,
      alignItems: "center",
      justifyContent: "center",
    },
    fbPageName: {
      fontFamily: Typography.titleMain,
      fontSize: 16,
      color: colors.primary,
      marginBottom: 2,
    },
    fbHint: {
      fontFamily: Typography.textExcerpt,
      fontSize: 13,
      color: colors.secondary,
      lineHeight: 18,
    },
  });
}
