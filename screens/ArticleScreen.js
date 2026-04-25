import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as WebBrowser from "expo-web-browser";
import {
    ActivityIndicator,
    Keyboard,
    KeyboardAvoidingView,
    Linking,
    Modal,
    Platform,
    ScrollView,
    Share,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    useWindowDimensions,
    View,
} from "react-native";
import RenderHTML from "react-native-render-html";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import SkeletonBlock from "../components/SkeletonBlock";
import {
  NEWSLETTER_SUBMIT_URL,
  NEWSLETTER_TO_EMAIL,
} from "../constants/affairage";
import { Typography } from "../constants/theme";
import { getWpSourceById } from "../constants/sources";
import { useFavorites } from "../context/FavoritesContext";
import { useAuth } from "../context/AuthContext";
import { useLocale } from "../context/LocaleContext";
import { useReaderText } from "../context/ReaderTextContext";
import { useThemeMode } from "../context/ThemeContext";
import { ensureCategoryLabelCacheForPosts } from "../lib/category-id-name-cache";
import { getLocalizedCategoryLabel } from "../lib/localized-category";
import {
  cleanText,
  getImage,
  getPlainTitle,
  mergeFetchedPostWithPreviewImage,
  resolveWpImageSrc,
} from "../lib/wp-format";
import {
  clearArticlePreviewForNavigation,
  isArticlePreviewReadyForInstantRender,
  peekArticlePreviewForNavigation,
} from "../lib/article-navigation-preview";
import { pushArticleFromPost } from "../lib/open-article-from-post";
import {
  allowServerReadingHistory,
  allowTrackArticleViews,
  loadCookiePrefs,
} from "../lib/cookie-prefs";
import { fetchArticleByIdForSource, fetchRelatedPosts } from "../services/api/posts";
import { trackArticleView } from "../services/api/content-blocks";
import { addServerHistory } from "../services/domain/user-data";
import { pushLocalHistoryEntry } from "../services/domain/local-user-cache";

const ORANGE = "#ff7a00";

export default function ArticleScreen() {
  const params = useLocalSearchParams();
  const rawPostId = params.postId;
  const postId = Array.isArray(rawPostId) ? rawPostId[0] : rawPostId;
  const rawSource = params.sourceId;
  const sourceIdParam =
    (Array.isArray(rawSource) ? rawSource[0] : rawSource) || "affairage";
  const site = getWpSourceById(String(sourceIdParam));
  const apiBase = site.baseUrl;

  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { isFavorite, toggleFavorite } = useFavorites();
  const { user, accessToken } = useAuth();
  const { t, dateLocale, locale } = useLocale();
  const { colors, isDark } = useThemeMode();
  const { scale: textScale } = useReaderText();
  const styles = useMemo(
    () => createArticleStyles(colors, textScale),
    [colors, textScale]
  );
  const initialPreview = useMemo(() => {
    if (!postId) return null;
    const preview = peekArticlePreviewForNavigation(site.id, String(postId), locale);
    return isArticlePreviewReadyForInstantRender(preview, String(postId)) ? preview : null;
  }, [postId, site.id, locale]);

  const [post, setPost] = useState(initialPreview);
  const [relatedPosts, setRelatedPosts] = useState([]);
  const [loading, setLoading] = useState(!initialPreview);
  const [loadError, setLoadError] = useState("");
  const [loadingRelated, setLoadingRelated] = useState(true);

  // viewer d'image plein écran
  const [imageViewerVisible, setImageViewerVisible] = useState(false);
  const [imageViewerUri, setImageViewerUri] = useState(null);
  const [newsletterVisible, setNewsletterVisible] = useState(false);
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [newsletterName, setNewsletterName] = useState("");
  const [newsletterSubmitting, setNewsletterSubmitting] = useState(false);
  const [newsletterSent, setNewsletterSent] = useState(false);
  const [newsletterError, setNewsletterError] = useState("");
  const trackedViewKeyRef = useRef("");

  const submitNewsletter = async () => {
    const email = newsletterEmail.trim();
    const simpleEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!simpleEmail.test(email)) {
      setNewsletterError(t("newsletterInvalidEmail"));
      return;
    }
    setNewsletterError("");
    Keyboard.dismiss();
    setNewsletterSubmitting(true);
    const name = newsletterName.trim();
    const apiUrl = String(NEWSLETTER_SUBMIT_URL || "").trim();
    try {
      if (apiUrl) {
        const res = await fetch(apiUrl, {
          method: "POST",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email,
            name: name || undefined,
            source: "affairage-app",
          }),
        });
        if (!res.ok) throw new Error("newsletter_http");
        setNewsletterSent(true);
      } else {
        const subject = encodeURIComponent("Inscription newsletter (app Affairage)");
        const body = encodeURIComponent(
          `E-mail : ${email}\n${name ? `Nom : ${name}\n` : ""}— Demande depuis l’application mobile.`
        );
        const mailto = `mailto:${NEWSLETTER_TO_EMAIL}?subject=${subject}&body=${body}`;
        await Linking.openURL(mailto);
        setNewsletterSent(true);
      }
    } catch {
      setNewsletterError(t("newsletterErrorSend"));
    } finally {
      setNewsletterSubmitting(false);
    }
  };

  useEffect(() => {
    if (!newsletterVisible) {
      setNewsletterEmail("");
      setNewsletterName("");
      setNewsletterSent(false);
      setNewsletterError("");
      setNewsletterSubmitting(false);
    }
  }, [newsletterVisible]);

  const openImageViewer = useCallback((uri) => {
    if (!uri) return;
    setImageViewerUri(uri);
    setImageViewerVisible(true);
  }, []);

  // Affichage instantané si le post vient d’une liste (aperçu en mémoire).
  useLayoutEffect(() => {
    if (!postId) return;
    const preview = peekArticlePreviewForNavigation(site.id, String(postId), locale);
    if (isArticlePreviewReadyForInstantRender(preview, String(postId))) {
      setPost(preview);
      setLoading(false);
      setLoadError("");
    } else {
      setPost(null);
      setLoading(true);
    }
  }, [postId, site.id, locale]);

  // Rafraîchissement réseau (remplace l’aperçu par la version complète _embed).
  useEffect(() => {
    if (!postId) return;
    let cancelled = false;
    const load = async () => {
      const preview = peekArticlePreviewForNavigation(site.id, String(postId), locale);
      const hasInstant = isArticlePreviewReadyForInstantRender(preview, String(postId));
      if (!hasInstant) {
        setLoading(true);
        setLoadError("");
      }
      try {
        const data = await fetchArticleByIdForSource(site.id, String(postId), locale);
        if (cancelled) return;
        await ensureCategoryLabelCacheForPosts([data], locale);
        if (cancelled) return;
        const merged = mergeFetchedPostWithPreviewImage(data, preview);
        setPost(merged);
        setLoadError("");
        clearArticlePreviewForNavigation(site.id, String(postId), locale);
      } catch (e) {
        if (cancelled) return;
        if (!hasInstant) {
          setPost(null);
          setLoadError("article_load_failed");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [postId, apiBase, locale, site.id]);

  // charger les articles "LIRE AUSSI"
  useEffect(() => {
    const loadRelated = async () => {
      if (!post) return;
      const catId = post.categories?.[0];
      if (!catId) {
        setLoadingRelated(false);
        return;
      }
      setLoadingRelated(true);
      try {
        const data = await fetchRelatedPosts(site.id, catId, post.id, locale, 6);
        setRelatedPosts(data);
      } catch (e) {
        setRelatedPosts([]);
      } finally {
        setLoadingRelated(false);
      }
    };

    loadRelated();
  }, [post, locale, site.id]);

  useEffect(() => {
    if (!post?.id) return;
    let cancelled = false;
    const trackKey = `${site.id}:${String(post.id)}`;
    const id = setTimeout(() => {
      void (async () => {
        const prefs = await loadCookiePrefs();
        if (cancelled) return;

        if (allowTrackArticleViews(prefs) && trackedViewKeyRef.current !== trackKey) {
          trackedViewKeyRef.current = trackKey;
          void trackArticleView(String(post.id), String(site.id));
        }

        void pushLocalHistoryEntry({
          articleId: String(post.id),
          sourceId: String(site.id),
          viewedAt: new Date().toISOString(),
          title: getPlainTitle(post),
          sourceName: site.brandName,
          imageUrl: getImage(post) || "",
        });

        if (!user || !accessToken) return;
        if (!allowServerReadingHistory(prefs)) return;
        void addServerHistory(accessToken, String(post.id), String(site.id)).catch(() => undefined);
      })();
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(id);
    };
  }, [post?.id, post?.title?.rendered, user?.id, accessToken, site.id]);

  const s = textScale;
  const tagsStyles = useMemo(
    () => ({
      p: {
        fontSize: 16 * s,
        lineHeight: 26 * s,
        marginBottom: 12,
        color: colors.primary,
      },
      h2: {
        fontSize: 20 * s,
        fontWeight: "700",
        marginVertical: 12,
        color: colors.primary,
      },
      h3: {
        fontSize: 20 * s,
        fontWeight: "700",
        marginVertical: 12,
        color: colors.primary,
      },
      h4: {
        fontSize: 20 * s,
        fontWeight: "700",
        marginVertical: 12,
        color: colors.primary,
      },
      h5: {
        fontSize: 20 * s,
        fontWeight: "700",
        marginVertical: 12,
        color: colors.primary,
      },
      a: {
        textDecorationLine: "underline",
        fontWeight: "700",
        color: colors.primary,
      },
      figure: {
        marginVertical: 12,
      },
      figcaption: {
        fontSize: 10 * s,
        color: colors.secondary,
        marginTop: 2,
      },
    }),
    [colors.primary, colors.secondary, s]
  );

  const onHtmlLinkPress = useCallback((_event, href) => {
    if (!href) return;
    void WebBrowser.openBrowserAsync(href);
  }, []);

  const linkRenderersProps = useMemo(
    () => ({
      a: { onPress: onHtmlLinkPress },
    }),
    [onHtmlLinkPress]
  );

  const articleBodyHtml = useMemo(() => {
    if (!post) return "<p></p>";
    const raw =
      typeof post.content?.rendered === "string" ? post.content.rendered.trim() : "";
    if (raw) return raw;
    const ex =
      typeof post.excerpt?.rendered === "string" ? post.excerpt.rendered.trim() : "";
    if (ex) return `<div>${ex}</div>`;
    return "<p></p>";
  }, [post?.id, post?.content?.rendered, post?.excerpt?.rendered]);

  // rendu custom des <img> dans le contenu HTML
  const renderers = useMemo(
    () => ({
      img: ({ tnode }) => {
        const src = tnode.attributes.src;
        if (!src) return null;
        const uri = resolveWpImageSrc(src, apiBase);
        return (
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={() => openImageViewer(uri)}
            style={{ marginVertical: 12 }}
          >
            <Image
              source={{ uri }}
              style={{
                width: width - 40,
                height: ((width - 40) * 2) / 3,
                borderRadius: 8,
                backgroundColor: colors.border,
              }}
              contentFit="cover"
              cachePolicy="memory-disk"
              transition={0}
            />
          </TouchableOpacity>
        );
      },
    }),
    [apiBase, colors.border, openImageViewer, width]
  );

  if (loading && !post) {
    const heroH = (width * 2) / 3;
    return (
      <View style={[styles.fullRoot, { backgroundColor: colors.card }]}>
        <StatusBar barStyle={isDark ? "light-content" : "dark-content"} />
        <View
          style={{
            height: insets.top,
            width: "100%",
            backgroundColor: colors.brandOrange,
          }}
        />
        <View style={{ flex: 1, paddingHorizontal: 20, paddingTop: 18 }}>
          <SkeletonBlock
            style={{
              height: 14,
              width: "32%",
              borderRadius: 6,
              backgroundColor: colors.border,
              marginBottom: 18,
            }}
          />
          <SkeletonBlock
            style={{
              height: 22,
              width: "100%",
              borderRadius: 8,
              backgroundColor: colors.border,
              marginBottom: 10,
            }}
          />
          <SkeletonBlock
            style={{
              height: 22,
              width: "94%",
              borderRadius: 8,
              backgroundColor: colors.border,
              marginBottom: 16,
            }}
          />
          <SkeletonBlock
            style={{
              width: "100%",
              height: heroH,
              borderRadius: 12,
              backgroundColor: colors.border,
              marginBottom: 18,
            }}
          />
          <SkeletonBlock
            style={{
              height: 12,
              width: "100%",
              borderRadius: 6,
              backgroundColor: colors.border,
              marginBottom: 8,
            }}
          />
          <SkeletonBlock
            style={{
              height: 12,
              width: "88%",
              borderRadius: 6,
              backgroundColor: colors.border,
              marginBottom: 8,
            }}
          />
          <SkeletonBlock
            style={{
              height: 12,
              width: "72%",
              borderRadius: 6,
              backgroundColor: colors.border,
              marginBottom: 24,
            }}
          />
          <View style={styles.center}>
            <ActivityIndicator size="small" color={colors.brandOrange} />
          </View>
        </View>
      </View>
    );
  }

  if (!post) {
    return (
      <View style={[styles.fullRoot, { backgroundColor: colors.card }]}>
        <StatusBar barStyle={isDark ? "light-content" : "dark-content"} />
        <View
          style={{
            height: insets.top,
            width: "100%",
            backgroundColor: colors.brandOrange,
          }}
        />
        <View style={styles.center}>
          <Text style={{ color: colors.primary }}>{t("articleLoadError")}</Text>
          {loadError ? (
            <TouchableOpacity onPress={() => router.replace("/(tabs)")}>
              <Text style={{ color: colors.brandOrange, marginTop: 8 }}>
                {t("tabHome")}
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
    );
  }

  // --------- Données préparées ---------
  const imageUrlRaw = getImage(post);
  const imageUrl = imageUrlRaw ? String(imageUrlRaw).trim() || null : null;
  const imageCaption = cleanText(
    post?._embedded?.["wp:featuredmedia"]?.[0]?.caption?.rendered
  );

  const excerptText = cleanText(post?.excerpt?.rendered);

  const authorName =
    post?._embedded?.author?.[0]?.name ||
    `${t("editorialDesk")} ${site.brandName}`;

  const category = getLocalizedCategoryLabel(post, t);

  const published = new Date(post.date);
  const modified = new Date(post.modified);

  const publishedLabel =
    t("publishedOn") +
    published.toLocaleDateString(dateLocale, {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });

  const modifiedLabel =
    t("modifiedOn") +
    modified.toLocaleDateString(dateLocale, {
      day: "numeric",
      month: "short",
      year: "numeric",
    }) +
    t("atTime") +
    modified.toLocaleTimeString(dateLocale, {
      hour: "2-digit",
      minute: "2-digit",
    });

  const articleLink = post.link;
  const mainImageHeight = (width * 2) / 3; // ratio 3/2

  const shareTitle = getPlainTitle(post);
  const shareSnippet = (excerptText || "").trim().slice(0, 420);
  const shareMessage = shareSnippet
    ? `${shareTitle}\n\n${shareSnippet}\n\n${articleLink}`
    : `${shareTitle}\n\n${articleLink}`;

  // partage réseaux (extrait + lien préremplis quand la plateforme le permet)
  const shareToFacebook = () => {
    if (!articleLink) return;
    const quote = (shareSnippet || shareTitle).slice(0, 500);
    const url =
      "https://www.facebook.com/sharer/sharer.php?u=" +
      encodeURIComponent(articleLink) +
      "&quote=" +
      encodeURIComponent(quote);
    Linking.openURL(url);
  };

  const shareToTelegram = () => {
    if (!articleLink) return;
    const url =
      "https://t.me/share/url?url=" +
      encodeURIComponent(articleLink) +
      "&text=" +
      encodeURIComponent(shareMessage);
    Linking.openURL(url);
  };

  const shareToX = () => {
    if (!articleLink) return;
    const snippetShort = shareSnippet ? `${shareSnippet.slice(0, 160)}${shareSnippet.length > 160 ? "…" : ""}` : "";
    const textPart = snippetShort
      ? `${shareTitle}\n\n${snippetShort}`
      : shareTitle;
    const maxText = 260 - articleLink.length - 2;
    const text =
      textPart.length > maxText ? `${textPart.slice(0, maxText - 1)}…` : textPart;
    const url =
      "https://twitter.com/intent/tweet?url=" +
      encodeURIComponent(articleLink) +
      "&text=" +
      encodeURIComponent(text);
    Linking.openURL(url);
  };

  const shareNative = async () => {
    if (!articleLink) return;
    try {
      await Share.share({
        title: shareTitle,
        message: shareMessage,
        url: articleLink,
      });
    } catch {
      /* user dismissed */
    }
  };

  return (
    <View style={[styles.fullRoot, { backgroundColor: colors.card }]}>
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} />
      <View
        style={{
          height: insets.top,
          width: "100%",
          backgroundColor: colors.brandOrange,
        }}
      />

      <ScrollView
        style={[styles.container, { flex: 1, backgroundColor: colors.card }]}
        contentContainerStyle={{
          paddingBottom: 56 + insets.bottom + 24,
        }}
        scrollEventThrottle={16}
        bounces
        overScrollMode={Platform.OS === "android" ? "always" : undefined}
        onScrollEndDrag={(e) => {
          if (e.nativeEvent.contentOffset.y < -64) {
            router.back();
          }
        }}
      >
        <View style={styles.content}>
          {/* catégorie + favori */}
          <View style={styles.categoryRow}>
            <Text style={styles.categoryText}>{category}</Text>

            <TouchableOpacity
              onPress={() => post?.id && toggleFavorite(site.id, post.id)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons
                name={
                  post?.id && isFavorite(site.id, post.id)
                    ? "bookmark"
                    : "bookmark-outline"
                }
                size={22}
                color={ORANGE}
              />
            </TouchableOpacity>
          </View>

          {/* TITRE */}
          <Text style={[styles.title, { color: colors.primary }]}>
            {getPlainTitle(post)}
          </Text>

          {/* EXTRAIT */}
          {excerptText ? (
            <Text style={[styles.excerpt, { color: colors.primary }]}>
              {excerptText}
            </Text>
          ) : null}

          {/* IMAGE + LÉGENDE */}
          {imageUrl && (
            <View style={styles.imageBlock}>
              <TouchableOpacity
                activeOpacity={0.9}
                onPress={() => openImageViewer(imageUrl)}
              >
                <Image
                  source={{ uri: imageUrl }}
                  style={[styles.image, { height: mainImageHeight }]}
                  contentFit="cover"
                  cachePolicy="memory-disk"
                  transition={0}
                />
              </TouchableOpacity>
              {imageCaption ? (
                <Text style={[styles.imageCaption, { color: colors.secondary }]}>
                  {imageCaption}
                </Text>
              ) : null}
            </View>
          )}

          {/* AUTEUR + DATES */}
          <View style={styles.metaBlock}>
            <Text style={[styles.authorLine, { color: colors.primary }]}>
              <Text style={styles.authorPrefix}>{t("byAuthor")}</Text>
              <Text style={styles.authorName}>{authorName}</Text>
            </Text>
            <Text style={[styles.metaDate, { color: colors.secondary }]}>
              {publishedLabel}
            </Text>
            <Text style={[styles.metaDate, { color: colors.secondary }]}>
              {modifiedLabel}
            </Text>
          </View>

          {/* SÉPARATEUR */}
          <View
            style={[
              styles.sectionSeparator,
              { backgroundColor: colors.border },
            ]}
          />

          {/* PARTAGE */}
          <View style={styles.shareRow}>
            <Text style={[styles.shareLabel, { color: colors.primary }]}>
              {t("share")}
            </Text>
            <View style={styles.shareButtons}>
              <TouchableOpacity
                style={styles.shareIconWrapper}
                onPress={shareNative}
              >
                <Ionicons
                  name="share-social-outline"
                  size={22}
                  color={colors.primary}
                />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.shareIconWrapper}
                onPress={shareToFacebook}
              >
                <Ionicons name="logo-facebook" size={20} color="#1877F2" />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.shareIconWrapper}
                onPress={shareToTelegram}
              >
                <Ionicons
                  name="paper-plane-outline"
                  size={20}
                  color="#229ED9"
                />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.shareIconWrapper}
                onPress={shareToX}
              >
                <Ionicons name="logo-twitter" size={20} color={colors.primary} />
              </TouchableOpacity>
            </View>
          </View>

          {/* CONTENU PRINCIPAL */}
          <RenderHTML
            contentWidth={width - 40}
            source={{ html: articleBodyHtml }}
            renderers={renderers}
            renderersProps={linkRenderersProps}
            tagsStyles={tagsStyles}
          />
        </View>

        {/* barre entre contenu et LIRE AUSSI */}
        <View style={[styles.bottomBar, { backgroundColor: colors.primary }]} />

        {/* LIRE AUSSI */}
        <View style={styles.relatedBlock}>
          <View style={styles.relatedHeaderRow}>
            <View style={styles.relatedSquare} />
            <Text style={[styles.relatedTitle, { color: colors.primary }]}>
              {t("readAlso")}
            </Text>
          </View>

          {loadingRelated ? (
            <View style={{ marginTop: 12 }}>
              {[0, 1, 2].map((i) => (
                <View
                  key={i}
                  style={{
                    flexDirection: "row",
                    alignItems: "flex-start",
                    marginBottom: i < 2 ? 14 : 0,
                  }}
                >
                  <View style={{ flex: 1, marginRight: 12 }}>
                    <SkeletonBlock
                      style={{
                        height: 11,
                        width: "36%",
                        borderRadius: 4,
                        backgroundColor: colors.border,
                        marginBottom: 8,
                      }}
                    />
                    <SkeletonBlock
                      style={{
                        height: 16,
                        width: "100%",
                        borderRadius: 6,
                        backgroundColor: colors.border,
                        marginBottom: 6,
                      }}
                    />
                    <SkeletonBlock
                      style={{
                        height: 16,
                        width: "70%",
                        borderRadius: 6,
                        backgroundColor: colors.border,
                        marginBottom: 6,
                      }}
                    />
                    <SkeletonBlock
                      style={{
                        height: 11,
                        width: "52%",
                        borderRadius: 4,
                        backgroundColor: colors.border,
                      }}
                    />
                  </View>
                  <SkeletonBlock
                    style={{
                      width: 100,
                      height: 72,
                      borderRadius: 8,
                      backgroundColor: colors.border,
                    }}
                  />
                </View>
              ))}
            </View>
          ) : (
            relatedPosts.map((item, index) => {
              const relImage =
                item?._embedded?.["wp:featuredmedia"]?.[0]?.source_url ?? null;
              const relDate = new Date(item.date);
              const relCategory = getLocalizedCategoryLabel(item, t);

              const dateLabel =
                relDate.toLocaleDateString(dateLocale, {
                  day: "2-digit",
                  month: "2-digit",
                  year: "numeric",
                }) +
                " • " +
                relDate.toLocaleTimeString(dateLocale, {
                  hour: "2-digit",
                  minute: "2-digit",
                });

              const goToRelated = () => {
                pushArticleFromPost(router, locale, {
                  ...item,
                  _sourceId: site.id,
                });
              };

              return (
                <View key={item.id}>
                  <TouchableOpacity
                    style={styles.relatedItem}
                    onPress={goToRelated}
                  >
                    <View style={styles.relatedTextPart}>
                      <Text style={styles.relatedCategory}>{relCategory}</Text>
                      <Text
                        style={[styles.relatedTitleText, { color: colors.primary }]}
                      >
                        {getPlainTitle(item)}
                      </Text>
                      <Text style={[styles.relatedMeta, { color: colors.secondary }]}>
                        {dateLabel}
                      </Text>
                    </View>
                    {relImage && (
                      <Image
                        source={{ uri: relImage }}
                        style={styles.relatedImage}
                        contentFit="cover"
                        cachePolicy="memory-disk"
                        transition={0}
                        recyclingKey={`related-${item.id}`}
                      />
                    )}
                  </TouchableOpacity>
                  {index < relatedPosts.length - 1 && (
                    <View
                      style={[
                        styles.relatedSeparator,
                        { backgroundColor: colors.border },
                      ]}
                    />
                  )}
                </View>
              );
            })
          )}
        </View>
      </ScrollView>

      {/* FOOTER FIXE (sans texte AFFAIRAGE.CI) */}
      <View
        style={[
          styles.footerBar,
          {
            paddingBottom: insets.bottom || 10,
            backgroundColor: colors.card,
            borderTopColor: colors.border,
          },
        ]}
      >
        <TouchableOpacity
          style={styles.footerIconButton}
          onPress={() => router.back()}
        >
          <Ionicons name="close" size={20} color={colors.primary} />
        </TouchableOpacity>

  <TouchableOpacity
    style={styles.footerSubscribe}
    onPress={() => setNewsletterVisible(true)}
    activeOpacity={0.85}
  >
    <Text style={styles.footerSubscribeText}>{t("subscribe")}</Text>
  </TouchableOpacity>
</View>

      <Modal
        visible={newsletterVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setNewsletterVisible(false)}
      >
        <SafeAreaView
          style={[styles.newsletterRoot, { backgroundColor: colors.card }]}
          edges={["top", "left", "right", "bottom"]}
        >
          <View
            style={[
              styles.newsletterHeader,
              { borderBottomColor: colors.border },
            ]}
          >
            <Text style={[styles.newsletterTitle, { color: colors.primary }]}>
              {t("newsletterModalTitle")}
            </Text>
            <TouchableOpacity
              onPress={() => setNewsletterVisible(false)}
              hitSlop={12}
              accessibilityRole="button"
            >
              <Ionicons name="close" size={26} color={colors.primary} />
            </TouchableOpacity>
          </View>
          <KeyboardAvoidingView
            style={styles.newsletterKb}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
          >
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.newsletterScroll}
            >
              {newsletterSent ? (
                <Text
                  style={[styles.newsletterSuccess, { color: colors.primary }]}
                >
                  {String(NEWSLETTER_SUBMIT_URL || "").trim()
                    ? t("newsletterThanksApi")
                    : t("newsletterThanksMailto")}
                </Text>
              ) : (
                <>
                  <Text
                    style={[styles.newsletterIntro, { color: colors.secondary }]}
                  >
                    {t("newsletterIntro")}
                  </Text>
                  <Text
                    style={[styles.newsletterFieldLabel, { color: colors.primary }]}
                  >
                    {t("authEmail")}
                  </Text>
                  <TextInput
                    value={newsletterEmail}
                    onChangeText={setNewsletterEmail}
                    placeholder={t("newsletterEmailPlaceholder")}
                    placeholderTextColor={colors.secondary}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    style={[
                      styles.newsletterInput,
                      {
                        color: colors.primary,
                        borderColor: colors.border,
                        backgroundColor: colors.background,
                      },
                    ]}
                  />
                  <Text
                    style={[styles.newsletterFieldLabel, { color: colors.primary }]}
                  >
                    {t("newsletterNameOptional")}
                  </Text>
                  <TextInput
                    value={newsletterName}
                    onChangeText={setNewsletterName}
                    placeholder={t("newsletterNameOptional")}
                    placeholderTextColor={colors.secondary}
                    autoCapitalize="words"
                    style={[
                      styles.newsletterInput,
                      {
                        color: colors.primary,
                        borderColor: colors.border,
                        backgroundColor: colors.background,
                      },
                    ]}
                  />
                  {newsletterError ? (
                    <Text style={styles.newsletterErrorText}>{newsletterError}</Text>
                  ) : null}
                  <TouchableOpacity
                    style={[
                      styles.newsletterSubmitBtn,
                      { backgroundColor: colors.brandOrange },
                    ]}
                    onPress={() => void submitNewsletter()}
                    disabled={newsletterSubmitting}
                    activeOpacity={0.85}
                  >
                    {newsletterSubmitting ? (
                      <ActivityIndicator color="#fff" />
                    ) : (
                      <Text style={styles.newsletterSubmitBtnText}>
                        {t("newsletterSubmit")}
                      </Text>
                    )}
                  </TouchableOpacity>
                </>
              )}
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>

      {/* MODAL IMAGE PLEIN ÉCRAN AVEC ZOOM */}
      <Modal
        visible={imageViewerVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setImageViewerVisible(false)}
      >
        <View style={styles.imageModal}>
          <TouchableOpacity
            style={styles.imageModalClose}
            onPress={() => setImageViewerVisible(false)}
          >
            <Ionicons name="close" size={26} color="#fff" />
          </TouchableOpacity>

          {imageViewerUri && (
  <ScrollView
    style={{ flex: 1, width: "100%" }}
    contentContainerStyle={{
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
    }}
    minimumZoomScale={1}
    maximumZoomScale={3}
    bouncesZoom
    scrollEventThrottle={16}
    onScrollEndDrag={(e) => {
      // si on tire vers le bas (offset négatif) → on ferme
      if (e.nativeEvent.contentOffset.y < -40) {
        setImageViewerVisible(false);
      }
    }}
  >
    <Image
      source={{ uri: imageViewerUri }}
      style={styles.imageModalImage}
      contentFit="contain"
      cachePolicy="memory-disk"
      transition={0}
    />
  </ScrollView>
)}

        </View>
      </Modal>
    </View>
  );
}

function createArticleStyles(colors, textScale = 1) {
  const z = textScale;
  return StyleSheet.create({
  fullRoot: {
    flex: 1,
    backgroundColor: colors.card,
  },
  root: {
    flex: 1,
    backgroundColor: colors.card,
  },
  statusBarFill: {
    width: "100%",
  },
  container: {
    flex: 1,
    backgroundColor: colors.card,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 24,
  },
  categoryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  categoryText: {
    fontSize: 13 * z,
    fontWeight: "800",
    color: ORANGE,
    textTransform: "uppercase",
  },
  title: {
    fontSize: 23 * z,
    fontWeight: "900",
    marginBottom: 18,
    lineHeight: 30 * z,
  },
  excerpt: {
    fontSize: 15 * z,
    fontWeight: "700",
    marginTop: 6,
    marginBottom: 20,
    lineHeight: 24 * z,
  },
  imageBlock: {
    marginBottom: 8,
  },
  image: {
    width: "100%",
    borderRadius: 8,
    backgroundColor: colors.border,
  },
  imageCaption: {
    marginTop: 4,
    fontSize: 10 * z,
    color: colors.secondary,
  },
  metaBlock: {
    marginTop: 12,
    marginBottom: 12,
  },
  authorLine: {
    fontSize: 14 * z,
    marginBottom: 4,
  },
  authorPrefix: {},
  authorName: {
    fontSize: 14 * z,
    fontWeight: "700",
    color: ORANGE,
  },
  metaDate: {
    fontSize: 13 * z,
    color: colors.secondary,
    marginTop: 2,
  },
  sectionSeparator: {
    height: 1,
    backgroundColor: colors.border,
    marginTop: 16,
    marginBottom: 14,
    alignSelf: "stretch",
  },
  shareRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  shareLabel: {
    fontSize: 14 * z,
    fontWeight: "700",
  },
  shareButtons: {
    flexDirection: "row",
    alignItems: "center",
  },
  shareIconWrapper: {
    marginLeft: 12,
  },
  bottomBar: {
    height: 2,
    marginHorizontal: 20,
    marginTop: 25,
    marginBottom: 10,
    borderRadius: 2,
  },
  relatedBlock: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 24,
  },
  relatedHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  relatedSquare: {
    width: 15,
    height: 15,
    backgroundColor: ORANGE,
    marginRight: 8,
  },
  relatedTitle: {
    fontSize: 20,
    fontWeight: "900",
  },
  relatedItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
  },
  relatedTextPart: {
    flex: 1,
    marginRight: 10,
  },
  relatedCategory: {
    fontSize: 13,
    textTransform: "uppercase",
    color: ORANGE,
    fontWeight: "800",
    marginBottom: 2,
  },
  relatedTitleText: {
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 2,
  },
  relatedMeta: {
    fontSize: 11,
    color: colors.secondary,
  },
  relatedImage: {
    width: 110,
    height: 75,
    borderRadius: 6,
    backgroundColor: colors.border,
  },
  relatedSeparator: {
    height: 1,
    backgroundColor: colors.border,
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },

  // modal image
  imageModal: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.95)",
    justifyContent: "center",
    alignItems: "center",
  },
  imageModalImage: {
    width: "100%",
    height: "80%",
  },
  imageModalClose: {
    position: "absolute",
    top: 40,
    right: 20,
    padding: 8,
  },

  // footer
  footerBar: {
  position: "absolute",
  left: 0,
  right: 0,
  bottom: 0,
  backgroundColor: colors.card,
  flexDirection: "row",
  alignItems: "center",
  justifyContent: "space-between",
  paddingHorizontal: 16,
  paddingVertical: 10,
  borderTopWidth: 1,
  borderTopColor: colors.border,
},
footerIconButton: {
  padding: 8,
},
footerSubscribe: {
  paddingHorizontal: 16,
  paddingVertical: 8,
  backgroundColor: ORANGE,
  borderRadius: 16,
},
footerSubscribeText: {
  color: "#fff",
  fontWeight: "700",
  fontSize: 13,
},
  newsletterRoot: {
    flex: 1,
  },
  newsletterHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  newsletterTitle: {
    flex: 1,
    marginRight: 12,
    fontFamily: Typography.titleMain,
    fontSize: 18,
  },
  newsletterKb: {
    flex: 1,
  },
  newsletterScroll: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 28,
  },
  newsletterIntro: {
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 20,
  },
  newsletterFieldLabel: {
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 8,
  },
  newsletterInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    marginBottom: 16,
  },
  newsletterErrorText: {
    color: "#c62828",
    fontSize: 14,
    marginBottom: 12,
  },
  newsletterSubmitBtn: {
    marginTop: 8,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
  },
  newsletterSubmitBtnText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
  },
  newsletterSuccess: {
    fontSize: 16,
    lineHeight: 24,
  },
  });
}
