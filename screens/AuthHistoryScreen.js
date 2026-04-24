import { Image } from "expo-image";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import ScreenShell from "../components/ScreenShell";
import AuthOrangeHeader from "../components/header/AuthOrangeHeader";
import { Typography } from "../constants/theme";
import { useAuth } from "../context/AuthContext";
import { useLocale } from "../context/LocaleContext";
import { useThemeMode } from "../context/ThemeContext";
import {
  loadHistoryDisplayCache,
  peekHistoryDisplayCache,
  saveHistoryDisplayCache,
} from "../lib/history-display-cache";
import { pushArticleFromPost } from "../lib/open-article-from-post";
import { getImage, getPlainTitle } from "../lib/wp-format";
import { fetchPostsByIdsForSource } from "../services/api/posts";
import { deleteServerHistory, getServerHistory } from "../services/domain/user-data";
import { getLocalHistoryEntries, removeLocalHistoryEntry } from "../services/domain/local-user-cache";

export default function AuthHistoryScreen() {
  const router = useRouter();
  const { locale } = useLocale();
  const { accessToken, user } = useAuth();
  const { colors } = useThemeMode();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const initSnap = peekHistoryDisplayCache();
  const [loading, setLoading] = useState(
    !Array.isArray(initSnap) || initSnap.length === 0
  );
  const [items, setItems] = useState(
    () => (Array.isArray(initSnap) ? initSnap : [])
  );

  const load = useCallback(async () => {
    const snap = await loadHistoryDisplayCache();
    if (Array.isArray(snap) && snap.length) {
      setItems(snap);
      setLoading(false);
    } else {
      setLoading(true);
    }

    if (!user || !accessToken) {
      const localRows = await getLocalHistoryEntries();
      const localItems = localRows.map((x) => ({
        id: Number(x.articleId) || 0,
        _sourceId: String(x.sourceId || "affairage").toLowerCase(),
        _sourceName: x.sourceName || "AFFAIRAGE.CI",
        title: { rendered: x.title || `Article ${x.articleId}` },
        featured_image_src: x.imageUrl || "",
      }));
      setItems(localItems);
      setLoading(false);
      void saveHistoryDisplayCache(localItems);
      return;
    }
    try {
      let rows = await getServerHistory(accessToken);
      if (rows == null) {
        const localRows = await getLocalHistoryEntries();
        const localItems = localRows.map((x) => ({
          id: Number(x.articleId) || 0,
          _sourceId: String(x.sourceId || "affairage").toLowerCase(),
          _sourceName: x.sourceName || "AFFAIRAGE.CI",
          title: { rendered: x.title || `Article ${x.articleId}` },
          featured_image_src: x.imageUrl || "",
        }));
        setItems(localItems);
        setLoading(false);
        void saveHistoryDisplayCache(localItems);
        return;
      }
      if (!Array.isArray(rows) || rows.length === 0) {
        const localRows = await getLocalHistoryEntries();
        rows = localRows.map((x) => ({
          article_id: x.articleId,
          source_id: x.sourceId,
          viewed_at: x.viewedAt,
          _title: x.title,
          _source_name: x.sourceName,
          _image_url: x.imageUrl,
        }));
      }
      const grouped = rows.reduce((acc, row) => {
        const source = String(row.source_id || "").toLowerCase();
        const articleId = Number(row.article_id);
        if (!source || !Number.isFinite(articleId)) return acc;
        if (!acc[source]) acc[source] = [];
        acc[source].push(articleId);
        return acc;
      }, {});

      const loadedByKey = {};
      const deletedIdsBySource = {};
      await Promise.all(
        Object.entries(grouped).map(async ([sourceId, ids]) => {
          try {
            const posts = await fetchPostsByIdsForSource(sourceId, ids);
            const got = new Set(posts.map((p) => p.id));
            for (const id of ids) {
              if (!got.has(id)) {
                if (!deletedIdsBySource[sourceId]) deletedIdsBySource[sourceId] = new Set();
                deletedIdsBySource[sourceId].add(id);
              }
            }
            posts.forEach((p) => {
              loadedByKey[`${p._sourceId}:${p.id}`] = p;
            });
          } catch {
            // source injoignable : on garde les entrées, pas de filtre "supprimé"
          }
        })
      );

      const rowsFiltered = rows.filter((r) => {
        const sourceId = String(r.source_id || "").toLowerCase();
        const id = Number(r.article_id);
        if (deletedIdsBySource[sourceId]?.has(id)) return false;
        return true;
      });

      const ordered = rowsFiltered.map((r) => {
        const sourceId = String(r.source_id || "").toLowerCase();
        const key = `${sourceId}:${r.article_id}`;
        const found = loadedByKey[key];
        if (found) {
          if (!getImage(found) && r._image_url) {
            return {
              ...found,
              featured_image_src: r._image_url,
            };
          }
          return found;
        }
        return {
          id: Number(r.article_id) || 0,
          _sourceId: sourceId || "affairage",
          _sourceName: r._source_name || sourceId || "AFFAIRAGE.CI",
          title: { rendered: r._title || `Article ${r.article_id}` },
          featured_image_src: r._image_url || "",
        };
      });
      setItems(ordered);
      void saveHistoryDisplayCache(ordered);
    } catch {
      const localRows = await getLocalHistoryEntries();
      const localItems = localRows.map((x) => ({
        id: Number(x.articleId) || 0,
        _sourceId: String(x.sourceId || "affairage").toLowerCase(),
        _sourceName: x.sourceName || "AFFAIRAGE.CI",
        title: { rendered: x.title || `Article ${x.articleId}` },
        featured_image_src: x.imageUrl || "",
      }));
      setItems(localItems);
      void saveHistoryDisplayCache(localItems);
    } finally {
      setLoading(false);
    }
  }, [accessToken, user?.id]);

  useEffect(() => {
    void load();
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const removeItem = useCallback(
    (item) => {
      const aid = String(item.id);
      const sid = String(item._sourceId || "affairage").toLowerCase();
      Alert.alert("Retirer de l’historique", "Cet article ne sera plus listé ici.", [
        { text: "Annuler", style: "cancel" },
        {
          text: "Retirer",
          style: "destructive",
          onPress: () => {
            void (async () => {
              await removeLocalHistoryEntry(aid, sid);
              setItems((prev) => {
                const next = prev.filter(
                  (x) =>
                    !(
                      String(x._sourceId).toLowerCase() === sid &&
                      String(x.id) === aid
                    )
                );
                void saveHistoryDisplayCache(next);
                return next;
              });
              if (user && accessToken) {
                void deleteServerHistory(accessToken, aid, sid).catch(() => undefined);
              }
            })();
          },
        },
      ]);
    },
    [accessToken, user]
  );

  return (
    <ScreenShell hideHeader>
      <AuthOrangeHeader title="Historique" onBack={() => router.back()} />
      <View style={styles.root}>
        {loading && items.length === 0 ? (
          <ActivityIndicator color={colors.brandOrange} />
        ) : (
          <ScrollView contentContainerStyle={styles.scrollContent}>
            {items.length === 0 ? (
              <Text style={styles.empty}>Aucun article lu pour le moment.</Text>
            ) : (
              <HistorySections
                items={items}
                onOpen={(item) => pushArticleFromPost(router, locale, item)}
                onRemove={removeItem}
                colors={colors}
              />
            )}
          </ScrollView>
        )}
      </View>
    </ScreenShell>
  );
}

function HistorySections({ items, onOpen, onRemove, colors }) {
  const fadeAff = useRef(new Animated.Value(0)).current;
  const fadeEu = useRef(new Animated.Value(0)).current;
  const fadeSp = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.stagger(80, [
      Animated.timing(fadeAff, { toValue: 1, duration: 320, useNativeDriver: true }),
      Animated.timing(fadeEu, { toValue: 1, duration: 320, useNativeDriver: true }),
      Animated.timing(fadeSp, { toValue: 1, duration: 320, useNativeDriver: true }),
    ]).start();
  }, [fadeAff, fadeEu, fadeSp]);

  const grouped = items.reduce(
    (acc, item) => {
      const source = String(item._sourceId || "").toLowerCase();
      if (source === "europeactu") acc.europeactu.push(item);
      else if (source === "sportplus") acc.sportplus.push(item);
      else acc.affairage.push(item);
      return acc;
    },
    { affairage: [], europeactu: [], sportplus: [] }
  );

  return (
    <>
      <Animated.View style={{ opacity: fadeAff }}>
        <View style={[stylesShared.mediaBlock, { borderColor: colors.border, backgroundColor: colors.card }]}>
          <Text style={[stylesShared.sectionTitle, { color: colors.primary }]}>AFFAIRAGE.CI</Text>
      {grouped.affairage.length ? (
        <FlatList
          horizontal
          data={grouped.affairage}
          keyExtractor={(item) => `aff-${item.id}`}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={stylesShared.carouselContent}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[stylesShared.carouselCard, { borderColor: colors.border, backgroundColor: colors.card }]}
              activeOpacity={0.9}
              onPress={() => onOpen(item)}
              onLongPress={() => onRemove(item)}
            >
              {getImage(item) ? (
                <Image
                  source={{ uri: getImage(item) }}
                  style={stylesShared.carouselImage}
                  contentFit="cover"
                  cachePolicy="memory-disk"
                  transition={0}
                  recyclingKey={`hist-aff-${item.id}`}
                />
              ) : (
                <View style={[stylesShared.carouselImage, { backgroundColor: colors.border }]} />
              )}
              <View style={stylesShared.carouselBody}>
                <Text numberOfLines={3} style={[stylesShared.carouselTitle, { color: colors.primary }]}>
                  {getPlainTitle(item)}
                </Text>
              </View>
            </TouchableOpacity>
          )}
        />
      ) : (
        <Text style={[stylesShared.emptySection, { color: colors.secondary }]}>Aucun article.</Text>
      )}
        </View>
      </Animated.View>

      <Animated.View style={{ opacity: fadeEu, marginTop: 18 }}>
        <View style={[stylesShared.mediaBlock, { borderColor: colors.border, backgroundColor: colors.card }]}>
          <Text style={[stylesShared.sectionTitle, { color: colors.primary }]}>EUROPE ACTU</Text>
      <MediaCarousel items={grouped.europeactu} onOpen={onOpen} onRemove={onRemove} colors={colors} />
        </View>
      </Animated.View>

      <Animated.View style={{ opacity: fadeSp, marginTop: 18 }}>
        <View style={[stylesShared.mediaBlock, { borderColor: colors.border, backgroundColor: colors.card }]}>
          <Text style={[stylesShared.sectionTitle, { color: colors.primary }]}>SPORT PLUS INTER</Text>
      <MediaCarousel items={grouped.sportplus} onOpen={onOpen} onRemove={onRemove} colors={colors} />
        </View>
      </Animated.View>
    </>
  );
}

function MediaCarousel({ items, onOpen, onRemove, colors }) {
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
      renderItem={({ item }) => (
        <TouchableOpacity
          style={[stylesShared.carouselCard, { borderColor: colors.border, backgroundColor: colors.card }]}
          activeOpacity={0.9}
          onPress={() => onOpen(item)}
          onLongPress={() => onRemove(item)}
        >
          {getImage(item) ? (
            <Image
              source={{ uri: getImage(item) }}
              style={stylesShared.carouselImage}
              contentFit="cover"
              cachePolicy="memory-disk"
              transition={0}
              recyclingKey={`hist-mc-${item.id}`}
            />
          ) : (
            <View style={[stylesShared.carouselImage, { backgroundColor: colors.border }]} />
          )}
          <View style={stylesShared.carouselBody}>
            <Text numberOfLines={3} style={[stylesShared.carouselTitle, { color: colors.primary }]}>
              {getPlainTitle(item)}
            </Text>
          </View>
        </TouchableOpacity>
      )}
    />
  );
}

function createStyles(colors) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.background, padding: 16 },
    scrollContent: { paddingTop: 8, paddingBottom: 32 },
    empty: { color: colors.secondary, fontFamily: Typography.textExcerpt, textAlign: "center" },
  });
}

const stylesShared = StyleSheet.create({
  mediaBlock: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    paddingTop: 12,
    paddingHorizontal: 10,
    paddingBottom: 14,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  sectionTitle: {
    fontFamily: Typography.accent,
    fontSize: 13,
    letterSpacing: 0.4,
    marginBottom: 10,
    textTransform: "uppercase",
  },
  sectionSpacing: {
    marginTop: 20,
  },
  carouselContent: {
    paddingRight: 12,
  },
  carouselCard: {
    width: 230,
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
  carouselTitle: {
    fontFamily: Typography.titleMain,
    fontSize: 15,
    lineHeight: 20,
  },
  emptySection: {
    fontFamily: Typography.textExcerpt,
    opacity: 0.75,
    marginBottom: 4,
  },
});
