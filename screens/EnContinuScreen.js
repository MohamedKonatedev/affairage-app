import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  DeviceEventEmitter,
  FlatList,
  RefreshControl,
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
import { tagPostWithSource, WP_SOURCES } from "../constants/sources";
import { ensureCategoryLabelCacheForPosts } from "../lib/category-id-name-cache";
import { getLocalizedCategoryLabel } from "../lib/localized-category";
import { pushArticleFromPost } from "../lib/open-article-from-post";
import { AFFAIRAGE_CONTENT_CACHE_CLEARED } from "../lib/cache-manager";
import { peekEnContinuCache, readEnContinuCache, writeEnContinuCache } from "../lib/encontinu-cache";
import {
  formatDateTime,
  getImage,
  getPlainTitle,
} from "../lib/wp-format";

const PER_SOURCE = 12;

async function fetchLatestMerged(pageNum) {
  const chunks = await Promise.all(
    WP_SOURCES.map(async (source) => {
      try {
        const url = `${source.baseUrl}/wp-json/wp/v2/posts?orderby=date&order=desc&_embed&per_page=${PER_SOURCE}&page=${pageNum}`;
        const res = await fetch(url);
        const data = await res.json();
        if (!Array.isArray(data)) return [];
        return data.map((p) => tagPostWithSource(p, source));
      } catch {
        return [];
      }
    })
  );
  const merged = chunks.flat();
  merged.sort((a, b) => new Date(b.date) - new Date(a.date));
  const seen = new Set();
  const deduped = [];
  for (const p of merged) {
    const k = `${p._sourceId}-${p.id}`;
    if (seen.has(k)) continue;
    seen.add(k);
    deduped.push(p);
  }
  return deduped;
}

export default function EnContinuScreen() {
  const router = useRouter();
  const { t, dateLocale, locale } = useLocale();
  const { colors } = useThemeMode();
  const fmtDate = (d) => formatDateTime(d, dateLocale);
  const styles = useMemo(() => createEnContinuStyles(colors), [colors]);
  const { isFavorite, toggleFavorite } = useFavorites();
  const [posts, setPosts] = useState(() => peekEnContinuCache(locale)?.posts ?? []);
  const [page, setPage] = useState(() => {
    const p = peekEnContinuCache(locale);
    return p && Number(p.page) > 0 ? Number(p.page) : 1;
  });
  const [loading, setLoading] = useState(() => !peekEnContinuCache(locale)?.posts?.length);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [hasMore, setHasMore] = useState(() => {
    const p = peekEnContinuCache(locale);
    return typeof p?.hasMore === "boolean" ? p.hasMore : true;
  });

  const load = useCallback(async (pageNum, { append, keepRefreshing = false } = { append: false }) => {
    try {
      const data = await fetchLatestMerged(pageNum);
      await ensureCategoryLabelCacheForPosts(data, locale);
      if (append) {
        setPosts((prev) => {
          const keys = new Set(prev.map((p) => `${p._sourceId}-${p.id}`));
          const next = [...prev];
          for (const p of data) {
            const k = `${p._sourceId}-${p.id}`;
            if (!keys.has(k)) {
              keys.add(k);
              next.push(p);
            }
          }
          next.sort((a, b) => new Date(b.date) - new Date(a.date));
          return next;
        });
      } else {
        setPosts(data);
      }
      const nextHasMore = data.length >= PER_SOURCE;
      setHasMore(nextHasMore);
      if (!append) {
        void writeEnContinuCache(locale, 1, nextHasMore, data);
      }
    } catch {
      if (!append) {
        setHasMore(false);
      }
    } finally {
      setLoading(false);
      setLoadingMore(false);
      if (!keepRefreshing) setRefreshing(false);
    }
  }, [locale]);

  useLayoutEffect(() => {
    const p = peekEnContinuCache(locale);
    if (p?.posts?.length) {
      setPosts(p.posts);
      setPage(Number(p.page) > 0 ? Number(p.page) : 1);
      setHasMore(Boolean(p.hasMore));
      setLoading(false);
    } else {
      setPosts([]);
      setPage(1);
      setHasMore(true);
      setLoading(true);
    }
  }, [locale]);

  useEffect(() => {
    let cancelled = false;
    const boot = async () => {
      const cached = await readEnContinuCache(locale);
      if (!cancelled && cached?.posts?.length) {
        setPosts(cached.posts);
        setPage(Number(cached.page) > 0 ? Number(cached.page) : 1);
        setHasMore(Boolean(cached.hasMore));
        setLoading(false);
      } else if (!cancelled) {
        setLoading(true);
      }
      if (!cancelled) {
        setPage(1);
        void load(1, { append: false });
      }
    };
    void boot();
    return () => {
      cancelled = true;
    };
  }, [load, locale]);

  useEffect(() => {
    const sub = DeviceEventEmitter.addListener(AFFAIRAGE_CONTENT_CACHE_CLEARED, () => {
      setPage(1);
      void load(1, { append: false });
    });
    return () => sub.remove();
  }, [load]);

  const onRefresh = () => {
    setRefreshing(true);
    setPage(1);
    setTimeout(() => setRefreshing(false), 650);
    load(1, { append: false, keepRefreshing: true });
  };

  const loadMore = () => {
    if (loadingMore || !hasMore || loading) return;
    const next = page + 1;
    setPage(next);
    setLoadingMore(true);
    load(next, { append: true });
  };

  const openArticle = (post) => {
    pushArticleFromPost(router, locale, post);
  };

  if (loading && !posts.length) {
    return (
      <ScreenShell>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.brandOrange} />
        </View>
      </ScreenShell>
    );
  }

  return (
    <ScreenShell>
      <FlatList
        style={{ flex: 1 }}
        data={posts}
        keyExtractor={(item) => `${item._sourceId}-${item.id}`}
        contentContainerStyle={{ paddingBottom: 40, paddingTop: 8 }}
        ListHeaderComponent={
          <PlainPageHeader title={t("continuousTitle")} subtitle={t("continuousSubtitle")} />
        }
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.brandOrange}
          />
        }
        onEndReached={loadMore}
        onEndReachedThreshold={0.35}
        ListEmptyComponent={
          <View style={styles.center}>
            <Text style={styles.emptyText}>
              Aucun article pour le moment (vérifie la connexion ou les domaines
              des sites).
            </Text>
          </View>
        }
        ListFooterComponent={
          loadingMore ? (
            <ActivityIndicator
              style={{ marginVertical: 16 }}
              color={colors.brandOrange}
            />
          ) : null
        }
        renderItem={({ item }) => {
          const img = getImage(item);
          const fav = isFavorite(item._sourceId, item.id);
          return (
            <TouchableOpacity
              style={styles.row}
              activeOpacity={0.85}
              onPress={() => openArticle(item)}
            >
              {img ? (
                <Image
                  source={{ uri: img }}
                  style={styles.thumb}
                  contentFit="cover"
                  cachePolicy="memory-disk"
                  transition={0}
                  recyclingKey={`${item._sourceId}-${item.id}`}
                />
              ) : (
                <View style={[styles.thumb, styles.thumbPlaceholder]}>
                  <Ionicons
                    name="image-outline"
                    size={28}
                    color={colors.secondary}
                  />
                </View>
              )}
              <View style={styles.rowBody}>
                <Text style={styles.badge}>{item._sourceName}</Text>
                <Text style={styles.cat}>
                  {getLocalizedCategoryLabel(item, t)}
                </Text>
                <Text style={styles.title} numberOfLines={3}>
                  {getPlainTitle(item)}
                </Text>
                <Text style={styles.meta}>{fmtDate(item.date)}</Text>
              </View>
              <TouchableOpacity
                onPress={() => toggleFavorite(item._sourceId, item.id)}
                hitSlop={10}
              >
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

function createEnContinuStyles(colors) {
  return StyleSheet.create({
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  emptyText: {
    fontFamily: Typography.textExcerpt,
    color: colors.secondary,
    textAlign: "center",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 18,
    marginBottom: 4,
    gap: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  thumb: {
    width: 96,
    height: 72,
    borderRadius: 8,
    backgroundColor: colors.border,
  },
  thumbPlaceholder: {
    alignItems: "center",
    justifyContent: "center",
  },
  rowBody: { flex: 1 },
  badge: {
    fontFamily: Typography.accent,
    fontSize: 10,
    color: colors.brandGreen,
    textTransform: "uppercase",
    marginBottom: 2,
  },
  cat: {
    fontFamily: Typography.accent,
    fontSize: 11,
    color: colors.brandOrange,
    textTransform: "uppercase",
    marginBottom: 4,
  },
  title: {
    fontFamily: Typography.titleMain,
    fontSize: 16,
    lineHeight: 22,
    color: colors.primary,
  },
  meta: {
    marginTop: 6,
    fontFamily: Typography.textExcerpt,
    fontSize: 12,
    color: colors.secondary,
  },
  });
}
