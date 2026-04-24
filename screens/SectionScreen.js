import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import ScreenShell from "../components/ScreenShell";
import { BASE_URL } from "../constants/affairage";
import { CATEGORY_SECTIONS } from "../constants/categories";
import { Typography } from "../constants/theme";
import { useFavorites } from "../context/FavoritesContext";
import { useLocale } from "../context/LocaleContext";
import { useThemeMode } from "../context/ThemeContext";
import { ensureCategoryLabelCacheForPosts } from "../lib/category-id-name-cache";
import { getLocalizedCategoryLabel } from "../lib/localized-category";
import { peekListCacheMemory, writeListCache } from "../lib/list-cache";
import { pushArticleFromPost } from "../lib/open-article-from-post";
import {
  formatDateTime,
  getImage,
  getPlainTitle,
} from "../lib/wp-format";

export default function SectionScreen() {
  const router = useRouter();
  const { t, dateLocale, locale } = useLocale();
  const { colors } = useThemeMode();
  const fmtDate = (d) => formatDateTime(d, dateLocale);
  const styles = useMemo(() => createSectionStyles(colors), [colors]);
  const { isFavorite, toggleFavorite } = useFavorites();
  const [bySection, setBySection] = useState({});
  const [loading, setLoading] = useState(true);

  useLayoutEffect(() => {
    const mem = peekListCacheMemory("section:all", locale);
    if (mem && typeof mem === "object" && Object.keys(mem).length) {
      setBySection(mem);
      setLoading(false);
    } else {
      setBySection({});
      setLoading(true);
    }
  }, [locale]);

  const load = useCallback(async () => {
    const next = {};
    await Promise.all(
      CATEGORY_SECTIONS.map(async (section) => {
        try {
          const url = `${BASE_URL}/wp-json/wp/v2/posts?categories=${section.id}&_embed&per_page=8`;
          const res = await fetch(url);
          const data = await res.json();
          next[section.key] = Array.isArray(data) ? data : [];
        } catch {
          next[section.key] = [];
        }
      })
    );
    const flat = Object.values(next).reduce((a, k) => a.concat(k), []);
    await ensureCategoryLabelCacheForPosts(flat, locale);
    setBySection(next);
    void writeListCache("section:all", locale, next);
    setLoading(false);
  }, [locale]);

  useEffect(() => {
    void load();
  }, [load]);

  const openArticle = (post) => {
    pushArticleFromPost(router, locale, { ...post, _sourceId: "affairage" });
  };

  if (loading && !Object.keys(bySection).length) {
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
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: 32 }}
      >
        <View style={styles.header}>
          <Text style={styles.headerTitle}>{t("sectionTitle")}</Text>
          <Text style={styles.headerSubtitle}>{t("sectionSubtitle")}</Text>
        </View>

        {CATEGORY_SECTIONS.map((section) => {
          const posts = bySection[section.key] || [];
          if (!posts.length) return null;
          const featured = posts[0];
          const rest = posts.slice(1);
          const img = getImage(featured);
          const heroFav = isFavorite("affairage", featured.id);
          return (
            <View key={section.key} style={styles.block}>
              <View style={styles.blockTitleRow}>
                <View style={styles.square} />
                <Text style={styles.blockTitle}>{section.title}</Text>
              </View>

              <View style={styles.hero}>
                <TouchableOpacity
                  activeOpacity={0.9}
                  onPress={() => openArticle(featured)}
                >
                  {img ? (
                    <Image source={{ uri: img }} style={styles.heroImg} />
                  ) : null}
                  <Text style={styles.heroTitle}>{getPlainTitle(featured)}</Text>
                </TouchableOpacity>
                <View style={styles.heroMetaRow}>
                  <Text style={styles.heroMeta} numberOfLines={2}>
                    {getLocalizedCategoryLabel(featured, t)} ·{" "}
                    {fmtDate(featured.date)}
                  </Text>
                  <TouchableOpacity
                    onPress={() => toggleFavorite("affairage", featured.id)}
                    hitSlop={12}
                    accessibilityRole="button"
                    accessibilityLabel="Favoris"
                  >
                    <Ionicons
                      name={heroFav ? "bookmark" : "bookmark-outline"}
                      size={24}
                      color={colors.brandOrange}
                    />
                  </TouchableOpacity>
                </View>
              </View>

              {rest.map((post) => {
                const thumb = getImage(post);
                const fav = isFavorite("affairage", post.id);
                return (
                  <TouchableOpacity
                    key={post.id}
                    style={styles.row}
                    onPress={() => openArticle(post)}
                    activeOpacity={0.85}
                  >
                    {thumb ? (
                      <Image source={{ uri: thumb }} style={styles.thumb} />
                    ) : (
                      <View style={[styles.thumb, styles.thumbPh]} />
                    )}
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowTitle} numberOfLines={2}>
                        {getPlainTitle(post)}
                      </Text>
                      <Text style={styles.rowMeta} numberOfLines={2}>
                        {getLocalizedCategoryLabel(post, t)} · {fmtDate(post.date)}
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => toggleFavorite("affairage", post.id)}
                    >
                      <Ionicons
                        name={fav ? "bookmark" : "bookmark-outline"}
                        size={20}
                        color={colors.brandOrange}
                      />
                    </TouchableOpacity>
                  </TouchableOpacity>
                );
              })}
            </View>
          );
        })}
      </ScrollView>
    </ScreenShell>
  );
}

function createSectionStyles(colors) {
  return StyleSheet.create({
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  headerTitle: {
    fontFamily: Typography.titleCategory,
    fontSize: 24,
    color: colors.primary,
  },
  headerSubtitle: {
    marginTop: 6,
    fontFamily: Typography.textExcerpt,
    fontSize: 14,
    color: colors.secondary,
  },
  block: {
    marginBottom: 24,
    paddingHorizontal: 16,
  },
  blockTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 12,
  },
  square: {
    width: 12,
    height: 12,
    backgroundColor: colors.brandOrange,
  },
  blockTitle: {
    fontFamily: Typography.titleMain,
    fontSize: 18,
    color: colors.primary,
  },
  hero: {
    marginBottom: 12,
  },
  heroMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 8,
    gap: 10,
  },
  heroImg: {
    width: "100%",
    height: 200,
    borderRadius: 14,
    backgroundColor: colors.border,
    marginBottom: 10,
  },
  heroTitle: {
    fontFamily: Typography.titleMain,
    fontSize: 18,
    lineHeight: 24,
    color: colors.primary,
  },
  heroMeta: {
    flex: 1,
    minWidth: 0,
    fontFamily: Typography.textExcerpt,
    fontSize: 12,
    color: colors.secondary,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    gap: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  thumb: {
    width: 72,
    height: 54,
    borderRadius: 8,
    backgroundColor: colors.border,
  },
  thumbPh: { backgroundColor: "#eee" },
  rowTitle: {
    fontFamily: Typography.titleMain,
    fontSize: 15,
    color: colors.primary,
  },
  rowMeta: {
    marginTop: 4,
    fontFamily: Typography.textExcerpt,
    fontSize: 11,
    color: colors.secondary,
  },
  });
}
