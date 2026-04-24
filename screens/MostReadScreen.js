import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  DeviceEventEmitter,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import PlainPageHeader from "../components/header/PlainPageHeader";
import ScreenShell from "../components/ScreenShell";
import { Typography } from "../constants/theme";
import { useFavorites } from "../context/FavoritesContext";
import { useLocale } from "../context/LocaleContext";
import { useThemeMode } from "../context/ThemeContext";
import { AFFAIRAGE_CONTENT_CACHE_CLEARED } from "../lib/cache-manager";
import {
  peekMostReadListCache,
  readMostReadListCache,
  writeMostReadListCache,
} from "../lib/most-read-list-cache";
import { ensureCategoryLabelCacheForPosts } from "../lib/category-id-name-cache";
import { getLocalizedCategoryLabel } from "../lib/localized-category";
import { pushArticleFromPost } from "../lib/open-article-from-post";
import {
  formatDateTime,
  getImage,
  getPlainTitle,
} from "../lib/wp-format";
import { fetchMostReadBackend } from "../services/api/content-blocks";
import { fetchMostReadPosts } from "../services/api/posts";

export default function MostReadScreen() {
  const router = useRouter();
  const { t, dateLocale, locale } = useLocale();
  const { colors } = useThemeMode();
  const { isFavorite, toggleFavorite } = useFavorites();
  const fmtDate = (d) => formatDateTime(d, dateLocale);
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [posts, setPosts] = useState(() => {
    const p = peekMostReadListCache(locale);
    return Array.isArray(p) && p.length ? p.slice(0, 10) : [];
  });
  const [loading, setLoading] = useState(() => {
    const p = peekMostReadListCache(locale);
    return !Array.isArray(p) || p.length === 0;
  });
  const [, setCategoryLabelBump] = useState(0);

  const load = useCallback(async () => {
    let showedFromCache = false;
    const cached = await readMostReadListCache(locale);
    if (Array.isArray(cached) && cached.length) {
      const slice = cached.slice(0, 10);
      void ensureCategoryLabelCacheForPosts(slice, locale).then(() =>
        setCategoryLabelBump((n) => n + 1)
      );
      setPosts(slice);
      setLoading(false);
      showedFromCache = true;
    }
    try {
      const fresh = await fetchMostReadBackend("24h", 10, locale);
      if (Array.isArray(fresh) && fresh.length) {
        const fr = fresh.slice(0, 10);
        await ensureCategoryLabelCacheForPosts(fr, locale);
        setPosts(fr);
        void writeMostReadListCache(locale, fresh);
      }
    } catch {
      try {
        const fresh = await fetchMostReadPosts(10);
        if (Array.isArray(fresh) && fresh.length) {
          const fr = fresh.slice(0, 10);
          await ensureCategoryLabelCacheForPosts(fr, locale);
          setPosts(fr);
          void writeMostReadListCache(locale, fresh);
        }
      } catch {
        /* ignore */
      }
    } finally {
      if (!showedFromCache) setLoading(false);
    }
  }, [locale]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const sub = DeviceEventEmitter.addListener(AFFAIRAGE_CONTENT_CACHE_CLEARED, () => {
      void load();
    });
    return () => sub.remove();
  }, [load]);

  const openArticle = (post) => {
    if (!post?.id) return;
    pushArticleFromPost(router, locale, { ...post, _sourceId: post._sourceId || "affairage" });
  };

  if (loading && !posts.length) {
    return (
      <ScreenShell hideHeader>
        <PlainPageHeader title="Les plus lus" onBack={() => router.back()} includeTopInset />
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.brandOrange} />
        </View>
      </ScreenShell>
    );
  }

  return (
    <ScreenShell hideHeader>
      <PlainPageHeader title="Les plus lus" onBack={() => router.back()} includeTopInset />
      <FlatList
        style={{ flex: 1, backgroundColor: colors.background }}
        data={posts}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={{ paddingBottom: 32 }}
        ListEmptyComponent={
          <View style={styles.center}>
            <Text style={[styles.empty, { color: colors.secondary }]}>Aucun article pour le moment.</Text>
          </View>
        }
        renderItem={({ item, index }) => {
          const img = getImage(item);
          const fav = isFavorite("affairage", item.id);
          return (
            <TouchableOpacity
              style={[styles.row, { borderBottomColor: colors.border }]}
              onPress={() => openArticle(item)}
              activeOpacity={0.88}
            >
              <Text style={[styles.rank, { color: colors.secondary }]}>{index + 1}</Text>
              {img ? (
                <Image
                  source={{ uri: img }}
                  style={styles.thumb}
                  contentFit="cover"
                  transition={160}
                  recyclingKey={`mr-${item.id}`}
                />
              ) : (
                <View style={[styles.thumb, { backgroundColor: colors.border }]} />
              )}
              <View style={styles.mid}>
                <Text style={[styles.title, { color: colors.primary }]}>{getPlainTitle(item)}</Text>
                <View style={styles.catRow}>
                  <View style={[styles.catDot, { backgroundColor: colors.brandOrange }]} />
                  <Text style={[styles.cat, { color: colors.primary }]}>
                    {getLocalizedCategoryLabel(item, t).toUpperCase()}
                  </Text>
                </View>
                <Text style={[styles.meta, { color: colors.secondary }]}>{fmtDate(item.date)}</Text>
              </View>
              <TouchableOpacity onPress={() => toggleFavorite("affairage", item.id)} hitSlop={10}>
                <Ionicons
                  name={fav ? "bookmark" : "bookmark-outline"}
                  size={22}
                  color={colors.brandOrange}
                />
              </TouchableOpacity>
            </TouchableOpacity>
          );
        }}
      />
    </ScreenShell>
  );
}

function createStyles(colors) {
  return StyleSheet.create({
    center: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      padding: 24,
    },
    empty: {
      fontFamily: Typography.textExcerpt,
      fontSize: 15,
      textAlign: "center",
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 16,
      paddingHorizontal: 14,
      borderBottomWidth: StyleSheet.hairlineWidth,
      gap: 10,
    },
    rank: {
      fontFamily: Typography.titleCategory,
      fontSize: 22,
      width: 28,
      textAlign: "center",
      opacity: 0.35,
    },
    thumb: {
      width: 88,
      height: 66,
      borderRadius: 8,
      backgroundColor: colors.border,
    },
    mid: {
      flex: 1,
      minWidth: 0,
    },
    title: {
      fontFamily: Typography.titleMain,
      fontSize: 16,
      lineHeight: 22,
    },
    catRow: {
      flexDirection: "row",
      alignItems: "center",
      marginTop: 6,
      gap: 6,
    },
    catDot: {
      width: 8,
      height: 8,
    },
    cat: {
      fontFamily: Typography.accent,
      fontSize: 11,
      letterSpacing: 0.4,
    },
    meta: {
      fontFamily: Typography.textExcerpt,
      fontSize: 12,
      marginTop: 4,
    },
  });
}
