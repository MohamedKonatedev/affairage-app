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
 * Injected on pages chargées en `uri` (player site) — logs si un élément `video` est présent.
 * Ne remplace pas le player du site, diagnostic uniquement.
 */
const SITE_PLAYER_INSTRUMENTATION_JS = `(function () {
  try {
    var post = function (o) {
      try {
        if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
          window.ReactNativeWebView.postMessage(JSON.stringify(o));
        }
      } catch (e) {}
    };
    var v = document.querySelector("video");
    if (!v) { post({ ev: "injected_no_video", ts: Date.now() }); return; }
    post({ ev: "injected_has_video", ts: Date.now() });
    v.addEventListener("playing", function () { post({ ev: "playing", from: "site_injected", ts: Date.now() }); });
    v.addEventListener("canplay", function () { post({ ev: "canplay", from: "site_injected", ts: Date.now() }); });
    v.addEventListener("waiting", function () { post({ ev: "waiting", from: "site_injected", ts: Date.now() }); });
    v.addEventListener("error", function () {
      var err = (v && v.error) ? { code: v.error.code, message: v.error.message } : {};
      post({ ev: "video_error", from: "site_injected", videoError: err, ts: Date.now() });
    });
  } catch (e) {
    if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
      window.ReactNativeWebView.postMessage(JSON.stringify({ ev: "injected_error", err: String(e) }));
    }
  }
})(); true;`;

/**
 * Lecteur HTML5 intégré : contrôles type navigateur (plein écran, piste audio, sous-titres si le M3U8 en propose).
 * `expo-av` + useNativeControls = barre système minimaliste (souvent sans volume in-app ni CC).
 * Instrumentation : postMessage vers React Native (playing, canplay, waiting, hls.js ERROR, etc.).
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
      var STALL_RECOVER_MS = 3000;
      /** 2 tics soft (3s chacun) avant rechargement source in-page, puis 2 hard avant reset WebView. */
      var N_SOFT_BEFORE_HARD = 3;
      var N_HARD_BEFORE_WEBVIEW = 2;

      function postEv(ev, extra) {
        var o = { ev: ev, ts: Date.now() };
        if (extra && typeof extra === "object") {
          for (var k in extra) { if (Object.prototype.hasOwnProperty.call(extra, k)) o[k] = extra[k]; }
        }
        try {
          if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
            window.ReactNativeWebView.postMessage(JSON.stringify(o));
          }
        } catch (e) {
          try {
            if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
              window.ReactNativeWebView.postMessage(
                JSON.stringify({ ev: "post_to_rn_error", err: String(e) })
              );
            }
          } catch (e2) {}
        }
      }

      var src = ${srcJson};
      postEv("html_boot", { src: src, stage: "after_scripts" });
      var v = document.getElementById("v");
      if (!v) {
        postEv("video_missing", {});
        return;
      }

      var h = null;
      var stallTimer = null;
      var hasGoodProgress = true;
      var lastKnownTime = -1;
      var softRecoveriesSinceProgress = 0;
      var hardInPageCount = 0;

      function clearStallTimer() {
        if (stallTimer) {
          clearTimeout(stallTimer);
          stallTimer = null;
        }
      }

      function markGoodProgress() {
        hasGoodProgress = true;
        softRecoveriesSinceProgress = 0;
        hardInPageCount = 0;
        clearStallTimer();
      }

      function bindHlsErrorHandler(instance) {
        if (!instance) return;
        instance.on(Hls.Events.ERROR, function (_, data) {
          var fatal = !!(data && data.fatal);
          var errMsg = data && data.error && (data.error.message || String(data.error));
          postEv("hls_error", {
            fatal: fatal,
            hlsType: (data && data.type) || "",
            hlsDetails: (data && data.details) || "",
            hlsMessage: errMsg || "",
            willTryNativeSrcFallback: fatal
          });
          if (data && data.fatal) {
            try { instance.destroy(); } catch (e1) {}
            h = null;
            try { v.removeAttribute("src"); v.load(); } catch (e2) {}
            try { v.src = src; } catch (e3) {}
            postEv("hls_fatal_recovery_attempt", { setVideoSrc: true });
          }
        });
      }

      function softStallRecovery() {
        try {
          if (h) {
            try { h.startLoad(); } catch (e) {}
          }
        } catch (e) {}
        try {
          if (v.play) v.play().catch(function () {});
        } catch (e) {}
        postEv("stall_recover_soft", { hls: !!h, softSinceProgress: softRecoveriesSinceProgress });
      }

      function hardReloadSourceInPage() {
        hardInPageCount++;
        postEv("stall_recover_hard", { hardInPage: hardInPageCount });
        try {
          if (h) {
            try { h.destroy(); } catch (e) {}
            h = null;
          }
        } catch (e) {}
        try { v.pause(); } catch (e) {}
        try { v.removeAttribute("src"); v.load(); } catch (e) {}
        if (v.canPlayType("application/vnd.apple.mpegurl")) {
          v.src = src;
          try { v.play && v.play().catch(function () {}); } catch (e) {}
          return;
        }
        if (window.Hls && Hls.isSupported()) {
          h = new Hls({ enableWorker: false, lowLatencyMode: true });
          h.loadSource(src);
          h.attachMedia(v);
          bindHlsErrorHandler(h);
          try { v.play && v.play().catch(function () {}); } catch (e) {}
          return;
        }
        v.src = src;
        try { v.play && v.play().catch(function () {}); } catch (e) {}
      }

      function onStallTimer() {
        stallTimer = null;
        if (hasGoodProgress) return;
        softRecoveriesSinceProgress++;
        postEv("stall_3s_tick", { step: softRecoveriesSinceProgress });
        if (softRecoveriesSinceProgress < N_SOFT_BEFORE_HARD) {
          softStallRecovery();
        } else {
          softRecoveriesSinceProgress = 0;
          if (hardInPageCount < N_HARD_BEFORE_WEBVIEW) {
            hardReloadSourceInPage();
          } else {
            postEv("need_webview_reset", { hardInPage: hardInPageCount, reason: "stall_cascade" });
            hardInPageCount = 0;
            return;
          }
        }
        if (!hasGoodProgress) {
          stallTimer = setTimeout(onStallTimer, STALL_RECOVER_MS);
        }
      }

      v.addEventListener("playing", function () {
        markGoodProgress();
        postEv("playing", { target: "video" });
      });
      v.addEventListener("canplay", function () { postEv("canplay", { target: "video" }); });
      v.addEventListener("canplaythrough", function () { postEv("canplaythrough", { target: "video" }); });
      v.addEventListener("waiting", function () { postEv("waiting", { target: "video" }); });
      v.addEventListener("timeupdate", function () {
        var t = v.currentTime;
        if (t > lastKnownTime) {
          lastKnownTime = t;
          hasGoodProgress = true;
          softRecoveriesSinceProgress = 0;
          hardInPageCount = 0;
          clearStallTimer();
        }
      });
      v.addEventListener("stalled", function () {
        postEv("stalled", { target: "video" });
        hasGoodProgress = false;
        if (stallTimer) return;
        stallTimer = setTimeout(onStallTimer, STALL_RECOVER_MS);
      });
      v.addEventListener("loadstart", function () { postEv("video_loadstart", { target: "video" }); });
      v.addEventListener("error", function () {
        var m = (v && v.error) ? { code: v.error.code, message: v.error.message } : {};
        postEv("video_error", { target: "video", videoError: m });
      });

      if (v.canPlayType("application/vnd.apple.mpegurl")) {
        postEv("hls_path", { mode: "native_hls" });
        v.src = src;
        return;
      }
      if (window.Hls && Hls.isSupported()) {
        postEv("hls_path", { mode: "hls_js" });
        h = new Hls({ enableWorker: false, lowLatencyMode: true });
        h.loadSource(src);
        h.attachMedia(v);
        bindHlsErrorHandler(h);
        return;
      }
      postEv("hls_path", { mode: "fallback_src" });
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
  const webviewStallResets = useRef(0);
  const [webViewKey, setWebViewKey] = useState(0);

  const useSitePlayer =
    typeof LIVE_STREAM_PLAYER_PAGE_URL === "string" &&
    LIVE_STREAM_PLAYER_PAGE_URL.trim().length > 0;

  const horizontalPad = 16;
  const videoWidth = Math.max(0, width - horizontalPad * 2);
  const videoHeight = Math.round((videoWidth * 9) / 16);

  useEffect(() => {
    if (isFocused) return;
    webviewStallResets.current = 0;
    setBusy(false);
    webRef.current?.injectJavaScript(
      `(function(){try{var v=document.querySelector("video");if(v)v.pause();}catch(e){}})();true;`
    );
  }, [isFocused]);

  useEffect(() => {
    if (!isFocused || failed) return;
    const hideBusyTimer = setTimeout(() => {
      setBusy(false);
    }, 8000);
    return () => clearTimeout(hideBusyTimer);
  }, [isFocused, failed, useSitePlayer]);

  useEffect(() => {
    if (!isFocused || failed) return;
    const playJs = `(function(){try{var v=document.querySelector("video");if(v)v.play&&v.play();}catch(e){}})();true;`;
    const id = setTimeout(() => {
      webRef.current?.injectJavaScript(playJs);
    }, 400);
    return () => clearTimeout(id);
  }, [isFocused, failed, webViewKey]);

  const onPlayerMessage = useCallback(
    (event) => {
      const raw = event?.nativeEvent?.data;
      let msg = null;
      try {
        msg = typeof raw === "string" ? JSON.parse(raw) : null;
      } catch {
        if (raw) {
          console.warn("[DirectTV] onMessage: invalid JSON", String(raw).slice(0, 200));
        }
        return;
      }
      if (!msg || typeof msg !== "object") return;
      if (msg.ev === "need_webview_reset" && !useSitePlayer) {
        webviewStallResets.current += 1;
        if (webviewStallResets.current > 5) {
          console.warn(
            "[DirectTV] WebView stall remounts capped (5); live may need a tab change or relaunch."
          );
          return;
        }
        setFailed(false);
        setBusy(true);
        setWebViewKey((k) => k + 1);
        return;
      }
      if (useSitePlayer) return;
      if (msg.ev === "canplay" || msg.ev === "playing" || msg.ev === "canplaythrough") {
        setBusy(false);
      }
    },
    [useSitePlayer]
  );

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
                key={String(webViewKey)}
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
                onMessage={onPlayerMessage}
                injectedJavaScript={useSitePlayer ? SITE_PLAYER_INSTRUMENTATION_JS : undefined}
                onLoadStart={() => {
                  setFailed(false);
                  setBusy(true);
                }}
                onLoadEnd={() => {
                  if (useSitePlayer) setBusy(false);
                }}
                onHttpError={(e) => {
                  console.warn("[DirectTV] WebView HTTP error", e?.nativeEvent);
                }}
                onError={(e) => {
                  console.error("[DirectTV] WebView error", e?.nativeEvent);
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
