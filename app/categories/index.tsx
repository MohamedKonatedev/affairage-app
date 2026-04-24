import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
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

import SkeletonBlock from "../../components/SkeletonBlock";
import PlainPageHeader from "../../components/header/PlainPageHeader";
import ScreenShell from "../../components/ScreenShell";
import { CATEGORY_IDS, type MenuItemKey } from "../../constants/categories";
import { Colors, Typography } from "../../constants/theme";
import { ensureCategoryLabelCacheForPosts } from "../../lib/category-id-name-cache";
import { getLocalizedCategoryLabel } from "../../lib/localized-category";
import { useFavorites } from "../../context/FavoritesContext";
import { useLocale } from "../../context/LocaleContext";
import { useThemeMode } from "../../context/ThemeContext";
import { AFFAIRAGE_CONTENT_CACHE_CLEARED } from "../../lib/cache-manager";
import { peekListCacheMemory, readListCache, writeListCache } from "../../lib/list-cache";
import { pushArticleFromPost } from "../../lib/open-article-from-post";
import {
  formatDateTime,
  getImage,
  getPlainTitle,
} from "../../lib/wp-format";
import { fetchCategoryPostsWithChildren } from "../../services/api/posts";

type ThemeColors = (typeof Colors)[keyof typeof Colors];

const PER_PAGE = 10;

type CachedPayload = {
  posts: any[];
  page: number;
};

function cacheScope(parentCategoryId: number) {
  return `category:${parentCategoryId}`;
}

export default function CategoriesScreen() {
  const router = useRouter();
  const { locale, t, dateLocale } = useLocale();
  const { colors } = useThemeMode();
  const { isFavorite, toggleFavorite } = useFavorites();
  const styles = useMemo(() => createCategoryStyles(colors), [colors]);
  const params = useLocalSearchParams<{
    categoryKey?: string | string[];
    title?: string | string[];
    numericCategoryId?: string | string[];
  }>();

  const rawNumeric = Array.isArray(params.numericCategoryId)
    ? params.numericCategoryId[0]
    : params.numericCategoryId;
  const parsedNumeric = rawNumeric ? Number(rawNumeric) : NaN;

  const categoryKey = Array.isArray(params.categoryKey)
    ? params.categoryKey[0]
    : params.categoryKey;

  const title = Array.isArray(params.title) ? params.title[0] : params.title;

  const parentCategoryId =
    Number.isFinite(parsedNumeric) && parsedNumeric > 0
      ? parsedNumeric
      : categoryKey && categoryKey in CATEGORY_IDS
        ? CATEGORY_IDS[categoryKey as MenuItemKey]
        : undefined;

  const [posts, setPosts] = useState<any[]>([]);
  const [page, setPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  /** Premier chargement réseau terminé (pour vide vs squelette). */
  const [networkReady, setNetworkReady] = useState(false);
  const pageRef = useRef(1);
  const [, setCategoryLabelBump] = useState(0);

  /** RAM puis disque dès le layout (hydratation cold = souvent en RAM). */
  useLayoutEffect(() => {
    if (!parentCategoryId) return;
    const mem = peekListCacheMemory<CachedPayload>(cacheScope(parentCategoryId), locale);
    if (mem?.posts?.length) {
      setPosts(mem.posts);
      const p = Number(mem.page) || 1;
      setPage(p);
      pageRef.current = p;
      setHasMore(mem.posts.length >= PER_PAGE);
      setNetworkReady(true);
    } else {
      setPosts([]);
      setPage(1);
      pageRef.current = 1;
      setHasMore(true);
      setNetworkReady(false);
    }
    if (mem?.posts?.length) return;
    let cancelled = false;
    void (async () => {
      const fromDisk = await readListCache<CachedPayload>(
        cacheScope(parentCategoryId),
        locale
      );
      if (cancelled) return;
      if (fromDisk?.posts?.length) {
        await ensureCategoryLabelCacheForPosts(fromDisk.posts, locale);
        if (cancelled) return;
        setPosts(fromDisk.posts);
        const p = Number(fromDisk.page) || 1;
        setPage(p);
        pageRef.current = p;
        setHasMore(fromDisk.posts.length >= PER_PAGE);
        setNetworkReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [parentCategoryId, locale]);

  useEffect(() => {
    pageRef.current = page;
  }, [page]);

  useEffect(() => {
    if (!posts.length) return;
    let cancelled = false;
    void (async () => {
      await ensureCategoryLabelCacheForPosts(posts, locale);
      if (!cancelled) setCategoryLabelBump((n) => n + 1);
    })();
    return () => {
      cancelled = true;
    };
  }, [posts, locale]);

  useEffect(() => {
    if (!parentCategoryId) return;
    let cancelled = false;

    void (async () => {
      try {
        const { posts: data } = await fetchCategoryPostsWithChildren(
          parentCategoryId,
          1,
          PER_PAGE
        );
        if (cancelled) return;
        if (Array.isArray(data)) {
          await ensureCategoryLabelCacheForPosts(data, locale);
          if (cancelled) return;
          setPosts(data);
          setPage(1);
          pageRef.current = 1;
          setHasMore(data.length >= PER_PAGE);
          void writeListCache(cacheScope(parentCategoryId), locale, {
            posts: data,
            page: 1,
          });
        }
      } catch (e) {
        console.log("Erreur API catégorie :", e);
      } finally {
        if (!cancelled) setNetworkReady(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [parentCategoryId, locale]);

  const onSilentRefresh = useCallback(() => {
    if (!parentCategoryId) return;
    void (async () => {
      try {
        const { posts: data } = await fetchCategoryPostsWithChildren(
          parentCategoryId,
          1,
          PER_PAGE
        );
        if (Array.isArray(data)) {
          await ensureCategoryLabelCacheForPosts(data, locale);
          setPosts(data);
          setPage(1);
          pageRef.current = 1;
          setHasMore(data.length >= PER_PAGE);
          void writeListCache(cacheScope(parentCategoryId), locale, {
            posts: data,
            page: 1,
          });
        }
      } catch {
        /* ignore */
      }
    })();
  }, [parentCategoryId, locale]);

  useEffect(() => {
    const sub = DeviceEventEmitter.addListener(AFFAIRAGE_CONTENT_CACHE_CLEARED, () => {
      onSilentRefresh();
    });
    return () => sub.remove();
  }, [onSilentRefresh]);

  const loadMore = useCallback(() => {
    if (!parentCategoryId || loadingMore || !hasMore) return;
    const nextPage = pageRef.current + 1;
    setLoadingMore(true);
    void (async () => {
      try {
        const { posts: data } = await fetchCategoryPostsWithChildren(
          parentCategoryId,
          nextPage,
          PER_PAGE
        );
        if (Array.isArray(data) && data.length) {
          await ensureCategoryLabelCacheForPosts(data, locale);
          setPosts((prev) => {
            const merged = [...prev, ...data];
            void writeListCache(cacheScope(parentCategoryId), locale, {
              posts: merged,
              page: nextPage,
            });
            return merged;
          });
          setPage(nextPage);
          pageRef.current = nextPage;
          setHasMore(data.length >= PER_PAGE);
        } else {
          setHasMore(false);
        }
      } catch {
        setHasMore(false);
      } finally {
        setLoadingMore(false);
      }
    })();
  }, [parentCategoryId, loadingMore, hasMore, locale]);

  const fmtDate = (d: string | undefined) => formatDateTime(d ?? "", dateLocale);

  const openArticle = (post: any) => {
    pushArticleFromPost(router, locale, { ...post, _sourceId: "affairage" });
  };

  if (!parentCategoryId) {
    return (
      <ScreenShell>
        <View style={styles.center}>
          <Text style={{ color: colors.primary }}>Aucune catégorie sélectionnée.</Text>
        </View>
      </ScreenShell>
    );
  }

  const featured = posts[0];
  const featuredImage = featured ? getImage(featured) : null;
  const listData = posts.length > 1 ? posts.slice(1) : [];
  const listEmpty =
    listData.length === 0 && posts.length === 0 && !networkReady ? (
      <View style={styles.skeletonWrap}>
        <SkeletonBlock
          style={{
            width: "100%",
            height: 200,
            borderRadius: 16,
            backgroundColor: colors.border,
            marginBottom: 14,
          }}
        />
        <SkeletonBlock
          style={{
            height: 22,
            width: "92%",
            borderRadius: 8,
            backgroundColor: colors.border,
            marginBottom: 10,
          }}
        />
        <SkeletonBlock
          style={{
            height: 22,
            width: "70%",
            borderRadius: 8,
            backgroundColor: colors.border,
            marginBottom: 24,
          }}
        />
        {[0, 1, 2, 3].map((i) => (
          <View key={i} style={styles.skeletonRow}>
            <SkeletonBlock
              style={{
                width: 110,
                height: 80,
                borderRadius: 10,
                backgroundColor: colors.border,
                marginRight: 12,
              }}
            />
            <View style={{ flex: 1 }}>
              <SkeletonBlock
                style={{
                  height: 16,
                  width: "100%",
                  borderRadius: 6,
                  backgroundColor: colors.border,
                  marginBottom: 8,
                }}
              />
              <SkeletonBlock
                style={{
                  height: 16,
                  width: "80%",
                  borderRadius: 6,
                  backgroundColor: colors.border,
                }}
              />
            </View>
          </View>
        ))}
      </View>
    ) : listData.length === 0 && posts.length === 0 && networkReady ? (
      <View style={styles.center}>
        <Text style={{ color: colors.primary }}>
          Aucun article dans cette catégorie.
        </Text>
      </View>
    ) : null;

  return (
    <ScreenShell>
      <FlatList
        style={{ flex: 1, backgroundColor: colors.background }}
        contentContainerStyle={
          posts.length === 0 && !networkReady
            ? { flexGrow: 1 }
            : {}
        }
        ListHeaderComponent={
          <>
            <PlainPageHeader title={title || "Catégorie"} onBack={() => router.back()} />

            {featured ? (
              <>
                <TouchableOpacity
                  activeOpacity={0.9}
                  onPress={() => openArticle(featured)}
                  style={styles.featuredWrapper}
                >
                  {featuredImage ? (
                    <Image
                      source={{ uri: featuredImage }}
                      style={styles.featuredImage}
                      contentFit="cover"
                      cachePolicy="memory-disk"
                      transition={0}
                      recyclingKey={`catfeat-${featured.id}`}
                    />
                  ) : null}
                  <Text style={[styles.featuredTitle, { color: colors.primary }]}>
                    {getPlainTitle(featured)}
                  </Text>
                </TouchableOpacity>

                <View
                  style={[styles.separator, { backgroundColor: colors.border }]}
                />
              </>
            ) : null}
          </>
        }
        data={listData}
        keyExtractor={(item) => item.id.toString()}
        refreshControl={
          <RefreshControl
            refreshing={false}
            onRefresh={onSilentRefresh}
            tintColor={colors.background}
            colors={[colors.background]}
            progressBackgroundColor={colors.background}
          />
        }
        onEndReached={loadMore}
        onEndReachedThreshold={0.5}
        ListEmptyComponent={listEmpty}
        renderItem={({ item }) => {
          const img = getImage(item);
          const cat = getLocalizedCategoryLabel(item, t as (key: string) => string);
          const fav = isFavorite("affairage", item.id);
          return (
            <TouchableOpacity
              style={[styles.itemRow, { borderBottomColor: colors.border }]}
              onPress={() => openArticle(item)}
              activeOpacity={0.85}
            >
              {img ? (
                <Image
                  source={{ uri: img }}
                  style={styles.itemImage}
                  contentFit="cover"
                  cachePolicy="memory-disk"
                  transition={0}
                  recyclingKey={`catrow-${item.id}`}
                />
              ) : (
                <View style={[styles.itemImage, { backgroundColor: colors.border }]} />
              )}

              <View style={styles.itemBody}>
                <Text style={[styles.itemBadge]} numberOfLines={1}>
                  {cat}
                </Text>
                <Text style={[styles.itemTitle, { color: colors.primary }]} numberOfLines={3}>
                  {getPlainTitle(item)}
                </Text>
                <Text style={[styles.itemMeta, { color: colors.secondary }]}>{fmtDate(item.date)}</Text>
              </View>
              <TouchableOpacity
                onPress={() => toggleFavorite("affairage", item.id)}
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel="Favoris"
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
        ListFooterComponent={
          loadingMore ? (
            <ActivityIndicator
              size="small"
              color={colors.brandOrange}
              style={{ marginVertical: 20 }}
            />
          ) : null
        }
      />
    </ScreenShell>
  );
}

function createCategoryStyles(colors: ThemeColors) {
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },

    center: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: colors.background,
      padding: 24,
    },

    skeletonWrap: {
      paddingHorizontal: 16,
      paddingTop: 8,
      paddingBottom: 32,
    },
    skeletonRow: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 16,
    },

    featuredWrapper: {
      paddingHorizontal: 16,
      paddingBottom: 12,
      paddingTop: 10,
    },
    featuredImage: {
      width: "100%",
      height: 230,
      borderRadius: 16,
      backgroundColor: colors.border,
      marginBottom: 10,
    },
    featuredTitle: {
      fontFamily: Typography.titleMain,
      fontSize: 22,
      lineHeight: 28,
      color: colors.primary,
    },
    featuredMetaRow: {
      flexDirection: "row",
      alignItems: "center",
      marginTop: 10,
      gap: 10,
    },
    featuredMetaTextCol: {
      flex: 1,
      minWidth: 0,
    },
    featuredBadge: {
      fontFamily: Typography.accent,
      fontSize: 11,
      color: colors.brandOrange,
      textTransform: "uppercase",
      marginBottom: 4,
    },
    featuredMeta: {
      fontFamily: Typography.textExcerpt,
      fontSize: 12,
    },

    separator: {
      height: 1,
      backgroundColor: colors.border,
      marginHorizontal: 16,
      marginVertical: 10,
    },

    itemRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 16,
      paddingVertical: 16,
      gap: 14,
      borderBottomWidth: StyleSheet.hairlineWidth,
    },
    itemImage: {
      width: 96,
      height: 72,
      borderRadius: 8,
      backgroundColor: colors.border,
    },
    itemBody: {
      flex: 1,
      minWidth: 0,
    },
    itemBadge: {
      fontFamily: Typography.accent,
      fontSize: 11,
      color: colors.brandOrange,
      textTransform: "uppercase",
      marginBottom: 4,
    },
    itemTitle: {
      fontFamily: Typography.titleMain,
      fontSize: 16,
      lineHeight: 22,
      color: colors.primary,
    },
    itemMeta: {
      marginTop: 6,
      fontFamily: Typography.textExcerpt,
      fontSize: 12,
    },
  });
}
