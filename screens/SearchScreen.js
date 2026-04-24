import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import ScreenTitleBar from "../components/header/ScreenTitleBar";
import ScreenShell from "../components/ScreenShell";
import { Typography } from "../constants/theme";
import { useLocale } from "../context/LocaleContext";
import { useThemeMode } from "../context/ThemeContext";
import { ensureCategoryLabelCacheForPosts } from "../lib/category-id-name-cache";
import { getLocalizedCategoryLabel } from "../lib/localized-category";
import {
  formatDateTime,
  getImage,
  getPlainTitle,
} from "../lib/wp-format";
import { pushArticleFromPost } from "../lib/open-article-from-post";
import { searchPostsAcrossSources } from "../services/api/posts";

export default function SearchScreen() {
  const router = useRouter();
  const { q } = useLocalSearchParams();
  const { dateLocale, t, locale } = useLocale();
  const { colors } = useThemeMode();
  const fmtDate = (d) => formatDateTime(d, dateLocale);
  const styles = useMemo(() => createSearchStyles(colors), [colors]);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (typeof q === "string" && q.trim().length >= 2) {
      setQuery(q.trim());
    }
  }, [q]);

  const runSearch = useCallback(async (q) => {
    if (q.trim().length < 2) {
      setResults([]);
      return;
    }
    setLoading(true);
    try {
      const data = await searchPostsAcrossSources(q, 12);
      await ensureCategoryLabelCacheForPosts(data, locale);
      setResults(data);
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, [locale]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void runSearch(query);
    }, 450);
    return () => clearTimeout(timer);
  }, [query, runSearch]);

  const openArticle = (post) => {
    pushArticleFromPost(router, locale, post);
  };

  return (
    <ScreenShell>
      <ScreenTitleBar title={t("search")} onBack={() => router.back()} />

      <View style={styles.searchBox}>
        <Ionicons name="search" size={20} color={colors.secondary} />
        <TextInput
          style={styles.input}
          placeholder="Rechercher sur tout le réseau…"
          placeholderTextColor={colors.secondary}
          value={query}
          onChangeText={setQuery}
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
        />
        {query.length > 0 ? (
          <TouchableOpacity onPress={() => setQuery("")} hitSlop={8}>
            <Ionicons
              name="close-circle"
              size={22}
              color={colors.secondary}
            />
          </TouchableOpacity>
        ) : null}
      </View>

      {loading ? (
        <ActivityIndicator
          style={{ marginTop: 20 }}
          color={colors.brandOrange}
        />
      ) : null}

      <FlatList
        style={{ flex: 1, backgroundColor: colors.background }}
        data={results}
        keyExtractor={(item) => `${item._sourceId}-${item.id}`}
        contentContainerStyle={{ paddingBottom: 32 }}
        ListEmptyComponent={
          !loading && query.trim().length >= 2 ? (
            <Text style={styles.empty}>Aucun résultat sur les trois médias.</Text>
          ) : !loading && query.trim().length < 2 ? (
            <Text style={styles.empty}>
              Saisis au moins 2 caractères (Affairage, Europe Actu, Sport+).
            </Text>
          ) : null
        }
        renderItem={({ item }) => {
          const img = getImage(item);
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
                />
              ) : (
                <View style={[styles.thumb, styles.thumbPh]} />
              )}
              <View style={{ flex: 1 }}>
                <Text style={styles.badge}>{item._sourceName}</Text>
                <Text style={styles.cat}>
                  {getLocalizedCategoryLabel(item, t)}
                </Text>
                <Text style={styles.title} numberOfLines={3}>
                  {getPlainTitle(item)}
                </Text>
                <Text style={styles.meta}>{fmtDate(item.date)}</Text>
              </View>
            </TouchableOpacity>
          );
        }}
      />
    </ScreenShell>
  );
}

function createSearchStyles(colors) {
  return StyleSheet.create({
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  input: {
    flex: 1,
    fontFamily: Typography.textExcerpt,
    fontSize: 16,
    color: colors.primary,
    paddingVertical: 0,
  },
  empty: {
    marginTop: 32,
    textAlign: "center",
    paddingHorizontal: 32,
    fontFamily: Typography.textExcerpt,
    color: colors.secondary,
  },
  row: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  thumb: {
    width: 88,
    height: 66,
    borderRadius: 8,
    backgroundColor: colors.border,
  },
  thumbPh: { backgroundColor: colors.border },
  badge: {
    fontFamily: Typography.accent,
    fontSize: 10,
    color: colors.brandGreen,
    textTransform: "uppercase",
  },
  cat: {
    fontFamily: Typography.accent,
    fontSize: 11,
    color: colors.brandOrange,
    textTransform: "uppercase",
    marginTop: 2,
  },
  title: {
    marginTop: 4,
    fontFamily: Typography.titleMain,
    fontSize: 15,
    lineHeight: 21,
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
