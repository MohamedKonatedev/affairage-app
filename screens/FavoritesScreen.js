import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter, useSegments } from "expo-router";
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import PlainPageHeader from "../components/header/PlainPageHeader";
import ScreenShell from "../components/ScreenShell";
import { Typography } from "../constants/theme";
import { useLocale } from "../context/LocaleContext";
import { useThemeMode } from "../context/ThemeContext";
import {
  useFavorites,
} from "../context/FavoritesContext";
import { ensureCategoryLabelCacheForPosts } from "../lib/category-id-name-cache";
import { getLocalizedCategoryLabel } from "../lib/localized-category";
import { peekListCacheMemory, readListCache, writeListCache } from "../lib/list-cache";
import {
  formatDateTime,
  getImage,
  getPlainTitle,
} from "../lib/wp-format";
import { pushArticleFromPost } from "../lib/open-article-from-post";
import { fetchFavoritePosts } from "../services/domain/favorites";

function favoritesCacheScope(keys) {
  return `favorites:${[...keys].map(String).sort().join("|")}`;
}

export default function FavoritesScreen() {
  const router = useRouter();
  const segments = useSegments();
  const { t, dateLocale, locale } = useLocale();
  const { colors } = useThemeMode();
  const styles = useMemo(() => createFavoritesStyles(colors), [colors]);
  const showBack = !segments.includes("section");
  const fmtDate = (d) => formatDateTime(d, dateLocale);
  const { favoriteKeys, hydrated, toggleFavorite } = useFavorites();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);

  useLayoutEffect(() => {
    if (!hydrated) return;
    if (!favoriteKeys.length) {
      setPosts([]);
      setLoading(false);
      return;
    }
    const scope = favoritesCacheScope(favoriteKeys);
    const mem = peekListCacheMemory(scope, locale);
    if (Array.isArray(mem) && mem.length) {
      setPosts(mem);
      setLoading(false);
    } else {
      setPosts([]);
      setLoading(true);
    }
  }, [hydrated, favoriteKeys, locale]);

  const loadPosts = useCallback(async () => {
    if (!favoriteKeys.length) {
      setPosts([]);
      setLoading(false);
      return;
    }
    const scope = favoritesCacheScope(favoriteKeys);
    await readListCache(scope, locale);
    const mem = peekListCacheMemory(scope, locale);
    if (Array.isArray(mem) && mem.length) {
      setPosts(mem);
      setLoading(false);
    } else {
      setLoading(true);
    }
    try {
      const flat = await fetchFavoritePosts(favoriteKeys);
      await ensureCategoryLabelCacheForPosts(flat, locale);
      setPosts(flat);
      void writeListCache(scope, locale, flat);
    } catch {
      setPosts((prev) => (Array.isArray(prev) && prev.length > 0 ? prev : []));
    } finally {
      setLoading(false);
    }
  }, [favoriteKeys, locale]);

  useEffect(() => {
    if (!hydrated) return;
    void loadPosts();
  }, [hydrated, loadPosts]);

  const openArticle = (post) => {
    pushArticleFromPost(router, locale, post);
  };

  const clearAllFavorites = () => {
    if (!favoriteKeys.length) return;
    Alert.alert(
      "Supprimer tous les favoris ?",
      "Cette action retirera tous les articles sauvegardes.",
      [
        { text: "Annuler", style: "cancel" },
        {
          text: "Supprimer tout",
          style: "destructive",
          onPress: () => {
            favoriteKeys.forEach((key) => {
              const idx = key.lastIndexOf(":");
              if (idx <= 0) return;
              const sourceId = key.slice(0, idx);
              const postId = Number(key.slice(idx + 1));
              if (!Number.isFinite(postId)) return;
              toggleFavorite(sourceId, postId);
            });
          },
        },
      ]
    );
  };

  const grouped = useMemo(() => {
    return posts.reduce(
      (acc, item) => {
        const source = String(item._sourceId || "").toLowerCase();
        if (source === "europeactu") acc.europeactu.push(item);
        else if (source === "sportplus") acc.sportplus.push(item);
        else if (source === "mondehebdo") acc.mondehebdo.push(item);
        else acc.affairage.push(item);
        return acc;
      },
      { affairage: [], europeactu: [], sportplus: [], mondehebdo: [] }
    );
  }, [posts]);

  return (
    <ScreenShell>
      <PlainPageHeader
        title={t("favoritesTitle")}
        onBack={showBack ? () => router.back() : undefined}
      />
      {favoriteKeys.length > 0 ? (
        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.clearBtn}
            onPress={clearAllFavorites}
            activeOpacity={0.8}
          >
            <Ionicons
              name="trash-outline"
              size={18}
              color={colors.primary}
            />
            <Text style={[styles.clearBtnText, { color: colors.primary }]}>
              Tout supprimer
            </Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {!hydrated ||
      (loading && posts.length === 0 && favoriteKeys.length > 0) ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.brandOrange} />
        </View>
      ) : favoriteKeys.length === 0 ? (
        <View style={styles.center}>
          <View style={styles.emptyBlock}>
            <Ionicons
              name="bookmark-outline"
              size={48}
              color={colors.border}
            />
            <Text style={styles.emptyTitle}>{t("favoritesEmptyTitle")}</Text>
            <Text style={styles.emptyText}>{t("favoritesEmptyText")}</Text>
            <TouchableOpacity
              style={styles.homeBtn}
              onPress={() => router.push("/(tabs)")}
              activeOpacity={0.85}
            >
              <Text style={styles.homeBtnText}>Aller sur l'accueil</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 32 }}>
          <Text style={styles.sectionTitle}>AFFAIRAGE.CI</Text>
          <SourceCarousel items={grouped.affairage} onOpen={openArticle} colors={colors} t={t} />

          <Text style={[styles.sectionTitle, styles.sectionSpacing]}>EUROPE ACTU</Text>
          <SourceCarousel items={grouped.europeactu} onOpen={openArticle} colors={colors} t={t} />

          <Text style={[styles.sectionTitle, styles.sectionSpacing]}>SPORT PLUS INTER</Text>
          <SourceCarousel items={grouped.sportplus} onOpen={openArticle} colors={colors} t={t} />
        </ScrollView>
      )}
    </ScreenShell>
  );
}

function SourceCarousel({ items, onOpen, colors, t }) {
  if (!items.length) {
    return <Text style={[stylesShared.emptySection, { color: colors.secondary }]}>Aucun article.</Text>;
  }
  return (
    <FlatList
      horizontal
      data={items}
      keyExtractor={(item) => `${item._sourceId}-${item.id}`}
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={stylesShared.carouselContent}
      renderItem={({ item }) => {
        const img = getImage(item);
        return (
          <TouchableOpacity
            style={[stylesShared.carouselCard, { borderColor: colors.border, backgroundColor: colors.background }]}
            activeOpacity={0.9}
            onPress={() => onOpen(item)}
          >
            {img ? (
              <Image
                source={{ uri: img }}
                style={stylesShared.carouselImage}
                contentFit="cover"
                cachePolicy="memory-disk"
                transition={0}
                recyclingKey={`fav-${item._sourceId}-${item.id}`}
              />
            ) : (
              <View style={[stylesShared.carouselImage, { backgroundColor: colors.border }]} />
            )}
            <View style={stylesShared.carouselBody}>
              <Text style={[stylesShared.sourceBadge, { color: colors.brandGreen }]}>{item._sourceName}</Text>
              <Text style={[stylesShared.cat, { color: colors.brandOrange }]}>
                {getLocalizedCategoryLabel(item, t)}
              </Text>
              <Text numberOfLines={3} style={[stylesShared.carouselTitle, { color: colors.primary }]}>
                {getPlainTitle(item)}
              </Text>
            </View>
          </TouchableOpacity>
        );
      }}
    />
  );
}

function createFavoritesStyles(colors) {
  return StyleSheet.create({
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 32,
    width: "100%",
    alignSelf: "center",
  },
  emptyBlock: {
    width: "100%",
    maxWidth: 380,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyTitle: {
    marginTop: 16,
    fontFamily: Typography.titleMain,
    fontSize: 20,
    color: colors.primary,
    textAlign: "center",
    width: "100%",
  },
  emptyText: {
    marginTop: 8,
    textAlign: "center",
    fontFamily: Typography.textExcerpt,
    fontSize: 15,
    color: colors.secondary,
    width: "100%",
  },
  headerActions: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    alignItems: "flex-end",
  },
  clearBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  clearBtnDisabled: {
    opacity: 0.5,
  },
  clearBtnText: {
    fontFamily: Typography.textExcerpt,
    fontSize: 12,
  },
  homeBtn: {
    marginTop: 14,
    backgroundColor: colors.brandOrange,
    width: "92%",
    maxWidth: 340,
    paddingHorizontal: 28,
    paddingVertical: 15,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  homeBtnText: {
    color: "#fff",
    fontFamily: Typography.titleMain,
    fontSize: 16,
  },
  sectionTitle: {
    fontFamily: Typography.accent,
    fontSize: 13,
    letterSpacing: 0.4,
    marginTop: 16,
    marginHorizontal: 16,
    marginBottom: 10,
    color: colors.primary,
    textTransform: "uppercase",
  },
  sectionSpacing: {
    marginTop: 22,
  },
  });
}

const stylesShared = StyleSheet.create({
  carouselContent: {
    paddingHorizontal: 16,
    paddingRight: 28,
  },
  carouselCard: {
    width: 240,
    borderRadius: 14,
    borderWidth: 1,
    overflow: "hidden",
    marginRight: 10,
  },
  carouselImage: {
    width: "100%",
    height: 130,
  },
  carouselBody: {
    padding: 10,
  },
  sourceBadge: {
    fontFamily: Typography.accent,
    fontSize: 10,
    textTransform: "uppercase",
    marginBottom: 2,
  },
  cat: {
    fontFamily: Typography.accent,
    fontSize: 10,
    textTransform: "uppercase",
    marginBottom: 6,
  },
  carouselTitle: {
    fontFamily: Typography.titleMain,
    fontSize: 15,
    lineHeight: 20,
  },
  emptySection: {
    marginHorizontal: 16,
    fontFamily: Typography.textExcerpt,
    opacity: 0.75,
  },
});
