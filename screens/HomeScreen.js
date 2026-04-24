import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import React, { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
    Animated,
    DeviceEventEmitter,
    Dimensions,
    FlatList,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View
} from "react-native";
import GlobalHeader from "../components/GlobalHeader";
import StickyCategoryBar from "../components/header/StickyCategoryBar";
import EditorSelectionDeck from "../components/home/EditorSelectionDeck";
import PeopleZoomCarousel from "../components/home/PeopleZoomCarousel";
import HomePromoCard from "../components/home/HomePromoCard";
import ScreenShell from "../components/ScreenShell";
import SkeletonBlock from "../components/SkeletonBlock";
import logoAffairage from "../assets/images/logo-affairage2.png";
import {
  CATEGORY_SECTIONS,
  EXTRA_CAROUSEL_SECTIONS,
  MENU_ITEMS,
  PEOPLE_CATEGORY_ID,
} from "../constants/categories";
import { Typography } from "../constants/theme";
import { useFavorites } from "../context/FavoritesContext";
import { useGreetingLaunch } from "../context/GreetingLaunchContext";
import { useLocale } from "../context/LocaleContext";
import { useThemeMode } from "../context/ThemeContext";
import {
  collectPostsForCategoryLabelCache,
  ensureCategoryLabelCacheForPosts,
} from "../lib/category-id-name-cache";
import { getLocalizedCategoryLabel } from "../lib/localized-category";
import {
  peekHomeOnboardingHandoff,
  readHomeFeedCacheForDisplay,
  seedHomeMemoryForFirstPaint,
  writeHomeFeedCache,
} from "../lib/home-feed-cache";
import { writeMostReadListCache } from "../lib/most-read-list-cache";
import { prefetchCategoryById, prefetchCategoryByKey } from "../lib/prefetch-category";
import { seedCategoryListCachesFromHomeData } from "../lib/seed-category-cache-from-home";
import { pushArticleFromPost } from "../lib/open-article-from-post";
import {
  formatDateTime,
  getImage,
  getPlainTitle,
} from "../lib/wp-format";
import {
  fetchEditorSelectionPosts,
  fetchExtraCarouselSections,
  fetchHomeCategorySections,
  fetchHomeFeed,
  fetchMostReadPosts,
  fetchPeoplePosts,
  sliceContinuousFromHomePosts,
} from "../services/api/posts";
import {
  fetchEditorSelectionBackend,
  fetchMostReadBackend,
} from "../services/api/content-blocks";
import { AFFAIRAGE_CONTENT_CACHE_CLEARED } from "../lib/cache-manager";

const { width } = Dimensions.get("window");
/** Largeur cartes en carrousel horizontal (évite listes “premium” toutes en lignes). */
const CAROUSEL_CARD_WIDTH = Math.min(288, width - 64);
const CAROUSEL_SNAP = CAROUSEL_CARD_WIDTH + 14;

/** Point rouge « direct » à côté de L’INFO EN CONTINU (réf. captures). */
function ContinuLiveDot() {
  const opacity = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.2, duration: 650, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 650, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);
  return (
    <Animated.View
      style={{
        width: 10,
        height: 10,
        borderRadius: 5,
        backgroundColor: "#e50808",
        marginRight: 5,
        opacity,
      }}
    />
  );
}

function HomeFeedSkeleton({ colors }) {
  const cardBg = colors.border;
  return (
    <View style={{ paddingHorizontal: 12, paddingTop: 16, paddingBottom: 32 }}>
      <SkeletonBlock
        style={{
          height: 34,
          borderRadius: 8,
          backgroundColor: cardBg,
          marginBottom: 14,
          width: "90%",
        }}
      />
      <SkeletonBlock
        style={{
          width: "100%",
          aspectRatio: 3 / 2,
          borderRadius: 14,
          backgroundColor: cardBg,
          marginBottom: 12,
        }}
      />
      <SkeletonBlock
        style={{
          height: 13,
          borderRadius: 6,
          backgroundColor: cardBg,
          marginBottom: 8,
          width: "100%",
        }}
      />
      <SkeletonBlock
        style={{
          height: 13,
          borderRadius: 6,
          backgroundColor: cardBg,
          marginBottom: 8,
          width: "78%",
        }}
      />
      <SkeletonBlock
        style={{
          height: 13,
          borderRadius: 6,
          backgroundColor: cardBg,
          marginBottom: 20,
          width: "55%",
        }}
      />
      <View style={{ flexDirection: "row", marginBottom: 22 }}>
        <SkeletonBlock
          style={{
            flex: 1,
            aspectRatio: 3 / 2,
            borderRadius: 12,
            backgroundColor: cardBg,
            marginRight: 10,
          }}
        />
        <SkeletonBlock
          style={{
            flex: 1,
            aspectRatio: 3 / 2,
            borderRadius: 12,
            backgroundColor: cardBg,
          }}
        />
      </View>
      <SkeletonBlock
        style={{
          height: 22,
          borderRadius: 6,
          backgroundColor: cardBg,
          marginBottom: 12,
          width: "40%",
        }}
      />
      <SkeletonBlock
        style={{
          width: "100%",
          aspectRatio: 3 / 2,
          borderRadius: 14,
          backgroundColor: cardBg,
        }}
      />
    </View>
  );
}

const CAT_T = {
  actu: "catActu",
  business: "catBusiness",
  "people-showbiz": "catPeople",
  lifestyle: "catLifestyle",
  "videos-interviews": "catVideos",
  "divers-archives": "catArchives",
};

export default function HomeScreen() {
  const router = useRouter();
  const { t, locale, dateLocale } = useLocale();
  const { colors, isDark } = useThemeMode();
  const { signalHomeReady } = useGreetingLaunch();
  const hasSignaledGreeting = useRef(false);
  const [featured, setFeatured] = useState(() => {
    const h = peekHomeOnboardingHandoff(locale);
    return h?.featured ?? null;
  });
  const [continuousPosts, setContinuousPosts] = useState(() => {
    const h = peekHomeOnboardingHandoff(locale);
    return Array.isArray(h?.continuousPosts) ? h.continuousPosts : [];
  });
  const [categorySectionsData, setCategorySectionsData] = useState(() => {
    const h = peekHomeOnboardingHandoff(locale);
    return h?.categorySectionsData && typeof h.categorySectionsData === "object" ? h.categorySectionsData : {};
  });
  const [peoplePosts, setPeoplePosts] = useState(() => {
    const h = peekHomeOnboardingHandoff(locale);
    return Array.isArray(h?.peoplePosts) ? h.peoplePosts : [];
  });
  const [extraCarouselsData, setExtraCarouselsData] = useState(() => {
    const h = peekHomeOnboardingHandoff(locale);
    return h?.extraCarouselsData && typeof h.extraCarouselsData === "object" ? h.extraCarouselsData : {};
  });
  const [editorDeckPosts, setEditorDeckPosts] = useState(() => {
    const h = peekHomeOnboardingHandoff(locale);
    return Array.isArray(h?.editorDeckPosts) ? h.editorDeckPosts : [];
  });
  const [mostReadPosts, setMostReadPosts] = useState(() => {
    const h = peekHomeOnboardingHandoff(locale);
    return Array.isArray(h?.mostReadPosts) ? h.mostReadPosts : [];
  });
  const [loading, setLoading] = useState(() => {
    const h = peekHomeOnboardingHandoff(locale);
    return !h?.featured;
  });
  const [refreshing, setRefreshing] = useState(false);
  const { isFavorite, toggleFavorite } = useFavorites();

  const warmedCategoryPrefetchLocale = useRef(null);
  const continuListRef = useRef(null);
  const continuCarouselScrollX = useRef(0);

  /** Rubriques uniquement (À la une / En continu → onglets du bas). */
  const CATEGORY_TABS = useMemo(
    () =>
      MENU_ITEMS.map((item) => ({
        ...item,
        label: t(CAT_T[item.key]),
      })),
    [t, locale]
  );

  const fmtDate = (d) => formatDateTime(d, dateLocale);

  const styles = useMemo(() => createHomeStyles(colors), [colors]);
  const [, setCategoryLabelBump] = useState(0);

  const handleCategoryChange = (item) => {
    router.push({
      pathname: "/categories",
      params: {
        categoryKey: item.key,
        title: item.label,
      },
    });
  };

  // chargement API (+ cache stale-while-revalidate)
  const loadData = useCallback(
    async ({ skipCache = false, keepRefreshing = false } = {}) => {
      let hydratedFromCache = false;
      if (!skipCache && peekHomeOnboardingHandoff(locale)?.featured) {
        hydratedFromCache = true;
      }
      if (!skipCache) {
        const cached = await readHomeFeedCacheForDisplay(locale);
        if (cached?.featured) {
          hydratedFromCache = true;
          setFeatured(cached.featured ?? null);
          setContinuousPosts(Array.isArray(cached.continuousPosts) ? cached.continuousPosts : []);
          setCategorySectionsData(
            cached.categorySectionsData && typeof cached.categorySectionsData === "object"
              ? cached.categorySectionsData
              : {}
          );
          setPeoplePosts(Array.isArray(cached.peoplePosts) ? cached.peoplePosts : []);
          setExtraCarouselsData(
            cached.extraCarouselsData && typeof cached.extraCarouselsData === "object"
              ? cached.extraCarouselsData
              : {}
          );
          setEditorDeckPosts(Array.isArray(cached.editorDeckPosts) ? cached.editorDeckPosts : []);
          setMostReadPosts(Array.isArray(cached.mostReadPosts) ? cached.mostReadPosts : []);
          setLoading(false);
          seedHomeMemoryForFirstPaint(locale, cached);
          seedCategoryListCachesFromHomeData(
            locale,
            cached.categorySectionsData,
            cached.extraCarouselsData,
            cached.peoplePosts
          );
          void (async () => {
            const labelPosts = collectPostsForCategoryLabelCache({
              featured: cached.featured,
              continuousPosts: Array.isArray(cached.continuousPosts) ? cached.continuousPosts : [],
              categorySectionsData: cached.categorySectionsData,
              peoplePosts: Array.isArray(cached.peoplePosts) ? cached.peoplePosts : [],
              extraCarouselsData: cached.extraCarouselsData,
              editorDeckPosts: Array.isArray(cached.editorDeckPosts) ? cached.editorDeckPosts : [],
              mostReadPosts: Array.isArray(cached.mostReadPosts) ? cached.mostReadPosts : [],
            });
            await ensureCategoryLabelCacheForPosts(labelPosts, locale);
            setCategoryLabelBump((n) => n + 1);
          })();
        }
      }

      try {
        const [homeFeed, sectionsResult, people, extraResult] = await Promise.all([
          fetchHomeFeed(),
          fetchHomeCategorySections(),
          fetchPeoplePosts(),
          fetchExtraCarouselSections(),
        ]);
        const f = homeFeed.featured;
        const infoList = sliceContinuousFromHomePosts(homeFeed.posts, f);
        let editorPosts = [];
        let topRead10 = [];
        try {
          const [editorResp, mostReadResp] = await Promise.all([
            fetchEditorSelectionBackend(10, locale),
            fetchMostReadBackend("24h", 10, locale),
          ]);
          editorPosts = editorResp.items;
          topRead10 = mostReadResp;
        } catch {
          // Fallback legacy WP ranking if backend endpoint unavailable.
          try {
            [editorPosts, topRead10] = await Promise.all([
              fetchEditorSelectionPosts(10),
              fetchMostReadPosts(10),
            ]);
          } catch {
            /* ignore */
          }
        }
        const topRead5 = Array.isArray(topRead10) ? topRead10.slice(0, 5) : [];
        await ensureCategoryLabelCacheForPosts(
          collectPostsForCategoryLabelCache({
            homePosts: homeFeed.posts,
            featured: f ?? null,
            continuousPosts: infoList,
            categorySectionsData: sectionsResult,
            peoplePosts: people,
            extraCarouselsData: extraResult,
            editorDeckPosts: Array.isArray(editorPosts) ? editorPosts : [],
            mostReadPosts: topRead5,
          }),
          locale
        );
        setFeatured(f ?? null);
        setContinuousPosts(infoList);
        setCategorySectionsData(sectionsResult);
        setPeoplePosts(people);
        setExtraCarouselsData(extraResult);
        setEditorDeckPosts(Array.isArray(editorPosts) ? editorPosts : []);
        setMostReadPosts(topRead5);
        seedCategoryListCachesFromHomeData(locale, sectionsResult, extraResult, people);
        if (topRead10.length) void writeMostReadListCache(locale, topRead10);
        void writeHomeFeedCache(locale, {
          featured: f ?? null,
          continuousPosts: infoList,
          categorySectionsData: sectionsResult,
          peoplePosts: people,
          extraCarouselsData: extraResult,
          editorDeckPosts: Array.isArray(editorPosts) ? editorPosts : [],
          mostReadPosts: topRead5,
        });

        // Précharge les rubriques principales en arrière-plan.
        // Objectif : ouverture instantanée même si l'utilisateur tape vite.
        if (warmedCategoryPrefetchLocale.current !== locale) {
          warmedCategoryPrefetchLocale.current = locale;
          MENU_ITEMS.forEach((it) => prefetchCategoryByKey(locale, it.key));
        }
      } catch (e) {
        console.log("Erreur API AFFAIRAGE :", e);
        if (!hydratedFromCache) {
          setFeatured(null);
          setContinuousPosts([]);
          setCategorySectionsData({});
          setPeoplePosts([]);
          setExtraCarouselsData({});
          setEditorDeckPosts([]);
          setMostReadPosts([]);
        }
      } finally {
        setLoading(false);
        if (!keepRefreshing) setRefreshing(false);
      }
    },
    [locale]
  );

  useEffect(() => {
    void loadData({ skipCache: false });
  }, [loadData]);

  useEffect(() => {
    const sub = DeviceEventEmitter.addListener(AFFAIRAGE_CONTENT_CACHE_CLEARED, () => {
      void loadData({ skipCache: true, keepRefreshing: false });
    });
    return () => sub.remove();
  }, [loadData]);

  useLayoutEffect(() => {
    if (loading) return;
    if (hasSignaledGreeting.current) return;
    hasSignaledGreeting.current = true;
    signalHomeReady();
  }, [loading, signalHomeReady]);

  useEffect(() => {
    if (!featured) return;
    const uri = getImage(featured);
    if (uri) {
      void Image.prefetch(uri);
    }
  }, [featured]);

  useEffect(() => {
    CATEGORY_SECTIONS.forEach((section) => {
      prefetchCategoryById(locale, section.id);
    });
  }, [locale]);

  const onRefresh = () => {
    setRefreshing(true);
    setTimeout(() => setRefreshing(false), 650);
    void loadData({ skipCache: true, keepRefreshing: true });
  };

  const openArticle = (post) => {
    if (!post?.id) return;
    pushArticleFromPost(router, locale, { ...post, _sourceId: post._sourceId || "affairage" });
  };

  const openArchive = (categoryId, title) => {
    router.push({
      pathname: "/categories",
      params: {
        numericCategoryId: String(categoryId),
        title: title ?? "",
      },
    });
  };

  if (loading) {
    return (
      <ScreenShell hideHeader>
        <View style={{ flex: 1, backgroundColor: colors.background }}>
          <GlobalHeader />
          <StickyCategoryBar
            tabs={CATEGORY_TABS}
            onPress={handleCategoryChange}
            onTabPressIn={(item) => prefetchCategoryByKey(locale, item.key)}
          />
          <View style={styles.topContentDivider} />
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ flexGrow: 1, paddingBottom: 24 }}
            showsVerticalScrollIndicator={false}
          >
            <HomeFeedSkeleton colors={colors} />
          </ScrollView>
        </View>
      </ScreenShell>
    );
  }

  if (!featured) {
    return (
      <ScreenShell hideHeader>
        <View style={styles.center}>
          <Text>{t("noArticles")}</Text>
        </View>
      </ScreenShell>
    );
  }

  const renderSectionHeader = (title, onPressArchive) => (
    <View style={styles.categoryHeaderRow}>
      <View style={styles.categoryTitleLeft}>
        <View style={styles.categorySquare} />
        <Text style={styles.categoryTitle}>{title}</Text>
      </View>
      <TouchableOpacity
        onPress={onPressArchive}
        activeOpacity={0.75}
        style={styles.categoryArrowBtn}
      >
        <Ionicons name="chevron-forward" size={18} color={colors.secondary} />
      </TouchableOpacity>
    </View>
  );

  /** Même logique que les captures : titre + rubrique orange + date + favori. */
  const renderCarouselArticleMeta = (post) => {
    const fav = isFavorite("affairage", post.id);
    return (
      <View style={styles.carouselMetaRow}>
        <View style={styles.carouselMetaLeft}>
          <Text style={styles.carouselMetaCategory} numberOfLines={1}>
            {getLocalizedCategoryLabel(post, t)}
          </Text>
          <Text style={styles.carouselMetaTime} numberOfLines={1}>
            {fmtDate(post.date)}
          </Text>
        </View>
        <TouchableOpacity
          onPress={(e) => {
            e.stopPropagation();
            toggleFavorite("affairage", post.id);
          }}
          style={styles.carouselFavHit}
          hitSlop={10}
        >
          <Ionicons
            name={fav ? "bookmark" : "bookmark-outline"}
            size={18}
            color={colors.brandOrange}
          />
        </TouchableOpacity>
      </View>
    );
  };

  const scrollContinuStep = () => CAROUSEL_CARD_WIDTH + 14;
  const scrollContinuBy = (dir) => {
    const list = continuListRef.current;
    if (!list) return;
    const next = Math.max(0, continuCarouselScrollX.current + dir * scrollContinuStep());
    list.scrollToOffset({ offset: next, animated: true });
  };

  // --------- bloc catégorie : une à la une + carrousel horizontal ---------
  const renderCategorySection = (section) => {
    const data = categorySectionsData[section.key];
    if (!data || !data.featured) return null;
    const grid = Array.isArray(data.grid) ? data.grid : [];
    return (
      <View key={section.key} style={styles.blockWrapper}>
        <View style={styles.sectionRule} />
        {renderSectionHeader(section.title, () => {
          prefetchCategoryById(locale, section.id);
          openArchive(section.id, section.title);
        })}
        <TouchableOpacity activeOpacity={0.9} onPress={() => openArticle(data.featured)}>
          <View style={styles.categoryFeaturedCard}>
            {getImage(data.featured) ? (
              <Image
                source={{ uri: getImage(data.featured) }}
                placeholder={logoAffairage}
                style={styles.categoryFeaturedImage}
                contentFit="cover"
                transition={0}
              />
            ) : null}
            <Text style={styles.categoryFeaturedTitle} numberOfLines={3}>
              {getPlainTitle(data.featured)}
            </Text>
            {renderCarouselArticleMeta(data.featured)}
          </View>
        </TouchableOpacity>
        {grid.length > 0 ? (
          <View style={styles.categoryGrid2Col}>
            {grid.slice(0, 6).map((item) => (
              <TouchableOpacity
                key={`${section.key}-grid-${item.id}`}
                style={styles.categoryGrid2Cell}
                activeOpacity={0.9}
                onPress={() => openArticle(item)}
              >
                {getImage(item) ? (
                  <Image
                    source={{ uri: getImage(item) }}
                    placeholder={logoAffairage}
                    style={styles.categoryGridImage2}
                    contentFit="cover"
                    transition={0}
                  />
                ) : (
                  <View style={[styles.categoryGridImage2, { backgroundColor: colors.border }]} />
                )}
                <Text style={styles.categoryGridTitle} numberOfLines={3}>
                  {getPlainTitle(item)}
                </Text>
                {renderCarouselArticleMeta(item)}
              </TouchableOpacity>
            ))}
          </View>
        ) : null}
      </View>
    );
  };

  // --------- PEOPLE : carrousel horizontal ---------
  const renderPeopleSection = () => {
    if (!peoplePosts.length) return null;
    return (
      <View style={styles.blockWrapper}>
        <View style={styles.sectionRule} />
        {renderSectionHeader("PEOPLE", () => openArchive(PEOPLE_CATEGORY_ID, "PEOPLE"))}
        <PeopleZoomCarousel
          data={peoplePosts}
          cardWidth={CAROUSEL_CARD_WIDTH}
          leftPad={8}
          getImage={getImage}
          getPlainTitle={getPlainTitle}
          renderMeta={renderCarouselArticleMeta}
          onOpenArticle={openArticle}
          colors={colors}
          styles={styles}
          logoAffairage={logoAffairage}
        />
      </View>
    );
  };

  // --------- EXTRA (interview / events / musique) : carrousels horizontaux ---------
  const renderExtraCarouselSection = (section) => {
    const posts = extraCarouselsData[section.key];
    if (!posts || !posts.length) return null;
    return (
      <View key={section.key} style={styles.blockWrapper}>
        <View style={styles.sectionRule} />
        {renderSectionHeader(section.title, () => openArchive(section.id, section.title))}
        <FlatList
          horizontal
          data={posts}
          keyExtractor={(item) => `extra-${section.key}-${item.id}`}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingVertical: 8, paddingRight: 12 }}
          ItemSeparatorComponent={() => <View style={{ width: 14 }} />}
          decelerationRate="fast"
          snapToInterval={CAROUSEL_SNAP}
          snapToAlignment="start"
          disableIntervalMomentum
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[styles.extraCarouselCard, { width: CAROUSEL_CARD_WIDTH }]}
              activeOpacity={0.9}
              onPress={() => openArticle(item)}
            >
              {getImage(item) ? (
                <Image
                  source={{ uri: getImage(item) }}
                  placeholder={logoAffairage}
                  style={styles.extraCarouselImage}
                  contentFit="cover"
                  transition={0}
                />
              ) : (
                <View style={[styles.extraCarouselImage, { backgroundColor: colors.border }]} />
              )}
              <Text style={styles.extraCarouselTitle} numberOfLines={3}>
                {getPlainTitle(item)}
              </Text>
              {renderCarouselArticleMeta(item)}
            </TouchableOpacity>
          )}
        />
      </View>
    );
  };

  // ================== RENDER ==================

  return (
    <ScreenShell hideHeader>
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <GlobalHeader />
        <StickyCategoryBar
          tabs={CATEGORY_TABS}
          onPress={handleCategoryChange}
          onTabPressIn={(item) => prefetchCategoryByKey(locale, item.key)}
        />
        <View style={styles.topContentDivider} />

        <Animated.ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ flexGrow: 1 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[colors.brandOrange]}
              tintColor={colors.brandOrange}
              progressBackgroundColor={colors.background}
            />
          }
          nestedScrollEnabled
          scrollEventThrottle={16}
        >
        <View style={styles.contentWrapper}>
            {/* GROS ARTICLE À LA UNE */}
            <View style={styles.blockWrapper}>
              <TouchableOpacity
                activeOpacity={0.9}
                onPress={() => openArticle(featured)}
              >
                <View style={styles.featuredContainer}>
                  {getImage(featured) && (
                    <Image
                      source={{ uri: getImage(featured) }}
                      placeholder={logoAffairage}
                      style={styles.featuredImage}
                      contentFit="cover"
                      transition={0}
                      recyclingKey={`featured-${featured.id}`}
                    />
                  )}

                  <Text style={styles.featuredTitle}>
                    {getPlainTitle(featured)}
                  </Text>

                  <View style={styles.metaRow}>
                    <View>
                      <Text style={styles.metaCategory}>
                        {getLocalizedCategoryLabel(featured, t)}
                      </Text>
                      <Text style={styles.metaTime}>
                        {fmtDate(featured.date)}
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={(e) => {
                        e.stopPropagation();
                        toggleFavorite("affairage", featured.id);
                      }}
                      style={styles.metaFavBtn}
                      activeOpacity={0.8}
                    >
                      <Ionicons
                        name={
                          isFavorite("affairage", featured.id)
                            ? "bookmark"
                            : "bookmark-outline"
                        }
                        size={18}
                        color={colors.brandOrange}
                      />
                    </TouchableOpacity>
                  </View>
                </View>
              </TouchableOpacity>
            </View>

            <View style={styles.sectionRule} />

            {/* L’INFO EN CONTINU — carrousel + point live + flèches (ref. captures) */}
            {continuousPosts.length > 0 && (
              <View style={[styles.blockWrapper, styles.carouselSection]}>
                <View style={styles.categoryHeaderRow}>
                  <View style={styles.categoryTitleLeft}>
                    <View style={styles.infoTitleRow}>
                      <ContinuLiveDot />
                      <Text style={styles.categoryTitle}>L’INFO EN CONTINU</Text>
                    </View>
                  </View>
                  <TouchableOpacity
                    onPress={() => router.push("/encontinu")}
                    activeOpacity={0.75}
                    style={styles.categoryArrowBtn}
                  >
                    <Ionicons name="chevron-forward" size={18} color={colors.secondary} />
                  </TouchableOpacity>
                </View>
                <View style={styles.carouselWrapper}>
                  <FlatList
                    ref={continuListRef}
                    horizontal
                    data={continuousPosts}
                    keyExtractor={(item) => `continu-${item.id}`}
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ paddingRight: 12 }}
                    ItemSeparatorComponent={() => <View style={{ width: 14 }} />}
                    onScroll={(e) => {
                      continuCarouselScrollX.current = e.nativeEvent.contentOffset.x;
                    }}
                    scrollEventThrottle={16}
                    decelerationRate="fast"
                    snapToInterval={CAROUSEL_SNAP}
                    snapToAlignment="start"
                    disableIntervalMomentum
                    renderItem={({ item }) => (
                      <TouchableOpacity
                        style={[styles.carouselCard, { width: CAROUSEL_CARD_WIDTH, marginRight: 0 }]}
                        activeOpacity={0.9}
                        onPress={() => openArticle(item)}
                      >
                        {getImage(item) ? (
                          <Image
                            source={{ uri: getImage(item) }}
                            placeholder={logoAffairage}
                            style={styles.carouselImage}
                            contentFit="cover"
                            transition={0}
                            recyclingKey={`continu-${item.id}`}
                          />
                        ) : (
                          <View style={styles.carouselImage} />
                        )}
                        <View style={styles.carouselContent}>
                          <Text style={styles.carouselTitle} numberOfLines={3}>
                            {getPlainTitle(item)}
                          </Text>
                          {renderCarouselArticleMeta(item)}
                        </View>
                      </TouchableOpacity>
                    )}
                  />
                  <TouchableOpacity
                    style={styles.arrowOverlayLeft}
                    onPress={() => scrollContinuBy(-1)}
                    activeOpacity={0.85}
                    hitSlop={8}
                    accessibilityLabel="Défiler vers la gauche"
                  >
                    <Ionicons name="chevron-back" size={18} color={colors.primary} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.arrowOverlayRight}
                    onPress={() => scrollContinuBy(1)}
                    activeOpacity={0.85}
                    hitSlop={8}
                    accessibilityLabel="Défiler vers la droite"
                  >
                    <Ionicons name="chevron-forward" size={18} color={colors.primary} />
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {continuousPosts.length > 0 && editorDeckPosts.length === 0 ? <View style={styles.sectionRule} /> : null}

            {editorDeckPosts.length > 0 ? (
              <Fragment>
                <EditorSelectionDeck
                  posts={editorDeckPosts}
                  colors={colors}
                  styles={styles}
                  onOpenArticle={openArticle}
                  isFavorite={isFavorite}
                  toggleFavorite={toggleFavorite}
                  categoryLabelFor={(p) => getLocalizedCategoryLabel(p, t)}
                  fmtDate={fmtDate}
                />
              </Fragment>
            ) : null}

            {mostReadPosts.length > 0 ? (
              <View
                style={[
                  styles.blockWrapper,
                  editorDeckPosts.length > 0 ? styles.mostReadSpacerFromEditor : null,
                ]}
              >
                <TouchableOpacity
                  style={styles.mostReadHeaderRow}
                  activeOpacity={0.85}
                  onPress={() => router.push("/most-read")}
                >
                  <View style={styles.categorySquare} />
                  <Text style={[styles.mostReadHeaderTitle, { color: colors.primary }]}>
                    LES PLUS LUS
                  </Text>
                  <Ionicons name="chevron-forward" size={22} color={colors.secondary} />
                </TouchableOpacity>
                {mostReadPosts.map((item, index) => {
                  const fav = isFavorite("affairage", item.id);
                  const isLast = index === mostReadPosts.length - 1;
                  return (
                    <TouchableOpacity
                      key={item.id}
                      style={[
                        styles.mostReadRow,
                        !isLast
                          ? { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border }
                          : { borderBottomWidth: 0 },
                      ]}
                      onPress={() => openArticle(item)}
                      activeOpacity={0.88}
                    >
                      <Text style={[styles.mostReadRank, { color: colors.secondary }]}>{index + 1}</Text>
                      <View style={styles.mostReadMid}>
                        <Text style={[styles.mostReadTitle, { color: colors.primary }]}>
                          {getPlainTitle(item)}
                        </Text>
                        <View style={styles.mostReadCatRow}>
                          <View style={[styles.categorySquare, styles.mostReadCatSquare]} />
                          <Text style={[styles.mostReadCat, { color: colors.brandOrange }]} numberOfLines={1}>
                            {getLocalizedCategoryLabel(item, t).toUpperCase()}
                          </Text>
                        </View>
                      </View>
                      <TouchableOpacity
                        onPress={() => toggleFavorite("affairage", item.id)}
                        hitSlop={10}
                        style={styles.mostReadFav}
                      >
                        <Ionicons
                          name={fav ? "bookmark" : "bookmark-outline"}
                          size={22}
                          color={colors.brandOrange}
                        />
                      </TouchableOpacity>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ) : null}

            {/* BLOCS CATEGORIES + encarts type actu.fr */}
            {CATEGORY_SECTIONS.map((section) => (
              <Fragment key={section.key}>
                {renderCategorySection(section)}
                {section.key === "politique" ? (
                  <>
                    <View style={styles.sectionRule} />
                    <HomePromoCard variant="newsletter" colors={colors} />
                  </>
                ) : null}
                {section.key === "sport" ? (
                  <>
                    <View style={styles.sectionRule} />
                    <HomePromoCard variant="local" colors={colors} />
                  </>
                ) : null}
              </Fragment>
            ))}

            {/* PEOPLE */}
            {renderPeopleSection()}

            {/* INTERVIEW / EVENTS / MUSIQUE */}
            {EXTRA_CAROUSEL_SECTIONS.map((section) =>
              renderExtraCarouselSection(section)
            )}
          </View>
        </Animated.ScrollView>
      </View>
    </ScreenShell>
  );
}

// ratios images
const IMAGE_RATIO = 3 / 2;
const PEOPLE_IMAGE_RATIO = 500 / 650;

function createHomeStyles(colors) {
  return StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },

  contentWrapper: {
    paddingHorizontal: 16,
    paddingTop: 0,
    /** Espace sous le dernier bloc (ex. MUSIQUE) pour ne pas passer sous la tab bar. */
    paddingBottom: 112,
  },
  blockWrapper: {
    marginBottom: 0,
  },
  /** Espace entre le deck « sélection de la rédaction » et « les plus lus ». */
  mostReadSpacerFromEditor: {
    marginTop: 14,
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  // À LA UNE
  featuredContainer: {
    marginBottom: 0,
    marginHorizontal: -16,
  },
  featuredTitle: {
    fontFamily: Typography.titleCategory,
    fontSize: 23,
    lineHeight: 30,
    marginBottom: 10,
    marginTop: 10,
    paddingHorizontal: 16,
    color: colors.primary,
  },
  featuredImage: {
    width: "100%",
    aspectRatio: IMAGE_RATIO,
    borderRadius: 0,
    backgroundColor: colors.border,
  },

  // META
  metaRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    marginTop: 2,
    paddingHorizontal: 16,
  },
  metaCategory: {
    fontFamily: Typography.titleMain,
    fontSize: 13,
    fontWeight: "800",
    color: colors.brandOrange,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  metaTime: {
    fontFamily: Typography.textExcerpt,
    fontSize: 13,
    lineHeight: 18,
    color: colors.secondary,
    marginTop: 1,
  },
  metaFavBtn: {
    paddingHorizontal: 4,
    paddingVertical: 2,
  },

  /** Lignes entre gros blocs accueil — un peu plus visibles. */
  sectionRule: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
    opacity: 1,
    marginVertical: 24,
  },
  topContentDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
    opacity: 1,
  },

  // CARROUSEL INFO EN CONTINU
  carouselSection: {
    marginTop: 0,
  },
  carouselHeader: {
    marginBottom: 12,
  },
  infoTitleRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  carouselTitleSection: {
    fontFamily: Typography.titleCategory,
    fontSize: 20,
    lineHeight: 24,
    color: colors.primary,
    textTransform: "uppercase",
  },
  carouselWrapper: {
    position: "relative",
    paddingVertical: 8,
  },
  arrowOverlayLeft: {
    position: "absolute",
    left: 0,
    top: "50%",
    transform: [{ translateY: -16 }],
    zIndex: 2,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.card,
    justifyContent: "center",
    alignItems: "center",
    opacity: 0.9,
  },
  arrowOverlayRight: {
    position: "absolute",
    right: 0,
    top: "50%",
    transform: [{ translateY: -16 }],
    zIndex: 2,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.card,
    justifyContent: "center",
    alignItems: "center",
    opacity: 0.9,
  },
  carouselCard: {
    marginRight: 14,
  },
  carouselImage: {
    width: "100%",
    aspectRatio: IMAGE_RATIO,
    borderRadius: 12,
    marginBottom: 8,
    backgroundColor: colors.border,
  },
  carouselContent: {
    paddingTop: 2,
  },
  carouselTitle: {
    fontFamily: Typography.titleMain,
    fontSize: 16,
    lineHeight: 22,
    color: colors.primary,
    marginBottom: 4,
    flexShrink: 1,
  },
  carouselMetaRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    marginTop: 2,
  },
  carouselMetaLeft: {
    flex: 1,
    marginRight: 6,
  },
  carouselMetaCategory: {
    fontFamily: Typography.titleMain,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "800",
    color: colors.brandOrange,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  carouselMetaTime: {
    fontFamily: Typography.textExcerpt,
    fontSize: 11,
    lineHeight: 15,
    color: colors.secondary,
    marginTop: 3,
  },
  carouselFavHit: {
    padding: 2,
  },

  // BLOCS CATÉGORIES
  categoryHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  categoryTitleLeft: {
    flexDirection: "row",
    alignItems: "center",
  },
  /** Pastille devant les titres de section (continu, PEOPLE, plus lus, etc.). */
  categorySquare: {
    width: 11,
    height: 11,
    borderRadius: 0,
    backgroundColor: colors.brandOrange,
    marginRight: 5,
  },
  /** Taille unifiée pour tous les titres de blocs accueil. */
  categoryTitle: {
    fontFamily: Typography.titleCategory,
    fontSize: 20,
    lineHeight: 24,
    color: colors.primary,
  },
  categoryArrowBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 8,
    paddingVertical: 4,
    justifyContent: "flex-end",
  },
  categoryArrowLine: { width: 0, height: 0, marginRight: 0 },
  sectionList: {
    gap: 0,
  },
  articleRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  articleRowImage: {
    width: 88,
    height: 66,
    borderRadius: 2,
    backgroundColor: colors.border,
  },
  articleRowBody: {
    flex: 1,
    gap: 4,
    paddingTop: 1,
  },
  articleRowTitle: {
    fontFamily: Typography.titleMain,
    fontSize: 17,
    lineHeight: 23,
    color: colors.primary,
  },
  articleRowMeta: {
    fontFamily: Typography.textExcerpt,
    fontSize: 13,
    lineHeight: 18,
    color: colors.secondary,
  },
  articleRowFav: {
    paddingTop: 2,
    paddingLeft: 4,
  },
  categoryFeaturedCard: {
    marginBottom: 0,
  },
  categoryFeaturedImage: {
    width: "100%",
    aspectRatio: IMAGE_RATIO,
    borderRadius: 14,
    marginBottom: 12,
    backgroundColor: colors.border,
  },
  categoryFeaturedTitle: {
    fontFamily: Typography.titleMain,
    fontSize: 16,
    lineHeight: 26,
    color: colors.primary,
    marginBottom: 4,
  },
  gridSeparator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
    opacity: 0.75,
    marginVertical: 16,
  },
  categoryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 14,
  },
  categoryGridItem: {
    width: (width - 12 * 2 - 14) / 2,
  },
  categoryGridImage: {
    width: "100%",
    aspectRatio: IMAGE_RATIO,
    borderRadius: 12,
    marginBottom: 10,
    backgroundColor: colors.border,
  },
  categoryGridTitle: {
    fontFamily: Typography.titleMain,
    fontSize: 16,
    lineHeight: 22,
    color: colors.primary,
    marginBottom: 4,
  },
  /** Politique / Sport / Société : 6 articles en grille 2×3 (pas carrousel). */
  categoryGrid2Col: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 22,
    marginTop: 12,
    marginBottom: 8,
  },
  categoryGrid2Cell: {
    width: (width - 32 - 12) / 2,
  },
  categoryGridImage2: {
    width: "100%",
    aspectRatio: IMAGE_RATIO,
    borderRadius: 12,
    marginBottom: 8,
    backgroundColor: colors.border,
  },

  // PEOPLE
  peopleCard: {
    width: "100%",
    borderRadius: 16,
  },
  /** Masque + léger zoom type « portrait » (ref. captures). */
  peopleImageClip: {
    width: "100%",
    aspectRatio: PEOPLE_IMAGE_RATIO,
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: colors.border,
    marginBottom: 12,
  },
  /** Image sans zoom interne : le scale vient du carrousel PEOPLE (carte entière). */
  peopleImageInner: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  peopleTitle: {
    fontFamily: Typography.titleMain,
    fontSize: 16,
    lineHeight: 24,
    color: colors.primary,
    marginBottom: 6,
  },

  // EXTRA CAROUSELS
  extraCarouselCard: {
    width: "100%",
    borderRadius: 16,
  },
  extraCarouselImage: {
    width: "100%",
    aspectRatio: IMAGE_RATIO,
    borderRadius: 16,
    backgroundColor: colors.border,
    marginBottom: 12,
  },
  extraCarouselTitle: {
    fontFamily: Typography.titleMain,
    fontSize: 16,
    lineHeight: 24,
    color: colors.primary,
    marginBottom: 4,
  },

  // VUE EN CONTINU (liste verticale)
  continuItem: {
    flexDirection: "row",
    marginBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingBottom: 12,
  },
  continuImage: {
    width: 100,
    height: 80,
    borderRadius: 8,
    backgroundColor: colors.border,
    marginRight: 10,
  },
  continuTitle: {
    fontFamily: Typography.titleMain,
    fontSize: 16,
    lineHeight: 22,
    color: colors.primary,
    marginBottom: 4,
  },

  refreshLoader: {
    paddingVertical: 10,
    alignItems: "center",
    justifyContent: "center",
  },

  editorSection: {
    marginHorizontal: -12,
    marginBottom: 0,
    /** Espace au-dessus du bloc (sous le carrousel continu ou l’à la une). */
    marginTop: 16,
  },
  /** Conteneur vert/teal transparent (titre + deck), type France 24. */
  editorSelectionBlock: {
    marginHorizontal: 0,
    marginBottom: 12,
    marginTop: 0,
    paddingHorizontal: 12,
    /** Marge interne du fond vert : même espace haut / bas. */
    paddingTop: 20,
    paddingBottom: 20,
    borderRadius: 0,
    overflow: "hidden",
    borderTopWidth: 0,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  editorDeckShell: {
    borderRadius: 0,
    paddingVertical: 6,
    paddingHorizontal: 0,
  },
  editorHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 14,
    gap: 4,
  },
  editorSectionTitle: {
    fontFamily: Typography.titleCategory,
    fontSize: 20,
    lineHeight: 24,
    color: colors.primary,
    textTransform: "uppercase",
    flex: 1,
  },
  /** Hauteur = carte uniquement (plus de `minHeight` type écran = vide vert énorme sous la carte). */
  editorDeckWrap: {
    marginTop: 0,
    position: "relative",
    alignSelf: "center",
    width: "100%",
    maxWidth: width - 24,
    alignItems: "center",
    paddingBottom: 0,
  },
  /** Silhouettes empilées : carré (même largeur que hauteur). */
  editorCardBack: {
    position: "absolute",
    alignSelf: "center",
    width: Math.min(width * 0.9, width - 24),
    height: Math.min(width * 0.9, width - 24),
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    zIndex: 0,
  },
  editorCard: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: "hidden",
    width: Math.min(width * 0.92, width - 24),
    aspectRatio: 1,
    alignSelf: "center",
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  /** Image sélection rédac. au format carré. */
  editorCardImage: {
    width: "100%",
    height: "100%",
    backgroundColor: colors.border,
  },
  editorCardOverlay: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 14,
    paddingTop: 28,
    paddingBottom: 16,
    backgroundColor: "rgba(5, 12, 20, 0.72)",
  },
  editorCardTitle: {
    fontFamily: Typography.titleMain,
    fontSize: 21,
    lineHeight: 27,
  },
  editorOverlayMetaCol: {
    marginTop: 10,
    flexDirection: "column",
    alignItems: "flex-start",
    gap: 4,
  },
  editorOverlayMetaCategory: {
    fontFamily: Typography.titleMain,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    color: "#ffffff",
  },
  editorOverlayMetaTime: {
    fontFamily: Typography.textExcerpt,
    fontSize: 12,
    lineHeight: 16,
    color: "rgba(255, 255, 255, 0.88)",
  },
  swipeBadge: {
    position: "absolute",
    top: 14,
    zIndex: 6,
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
  },
  swipeRightBadge: {
    left: 14,
    backgroundColor: "rgba(17, 142, 77, 0.92)",
  },
  swipeLeftBadge: {
    right: 14,
    backgroundColor: "rgba(203, 45, 45, 0.92)",
  },
  editorActions: {
    flexDirection: "row",
    paddingHorizontal: 12,
    paddingBottom: 14,
    paddingTop: 4,
    gap: 10,
  },
  editorActBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  editorActLabel: {
    fontFamily: Typography.titleMain,
    fontSize: 16,
  },
  /** « Fin de la sélection » : bloc carré centré (un peu plus grand). */
  editorEmptyCard: {
    width: Math.min(width - 20, 310),
    height: Math.min(width - 20, 310),
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 20,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    alignSelf: "center",
  },
  editorEmptyTitle: {
    fontFamily: Typography.titleMain,
    fontSize: 17,
    textAlign: "center",
  },
  editorEmptyHint: {
    fontFamily: Typography.textExcerpt,
    fontSize: 14,
    textAlign: "center",
    lineHeight: 20,
  },

  mostReadHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    marginTop: 4,
    gap: 4,
  },
  mostReadHeaderTitle: {
    fontFamily: Typography.titleCategory,
    fontSize: 20,
    lineHeight: 24,
    flex: 1,
    textTransform: "uppercase",
  },
  mostReadRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    position: "relative",
  },
  mostReadRank: {
    fontFamily: Typography.titleCategory,
    fontSize: 58,
    lineHeight: 60,
    width: 64,
    textAlign: "center",
    alignSelf: "center",
    opacity: 0.32,
    marginRight: 10,
    letterSpacing: -2,
  },
  mostReadMid: {
    flex: 1,
    minWidth: 0,
    paddingRight: 8,
  },
  mostReadTitle: {
    fontFamily: Typography.titleMain,
    fontSize: 17,
    lineHeight: 23,
  },
  mostReadCatRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 6,
    gap: 3,
  },
  mostReadCatSquare: {
    width: 10,
    height: 10,
    marginRight: 0,
  },
  mostReadCat: {
    fontFamily: Typography.titleMain,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.35,
  },
  mostReadFav: {
    padding: 4,
  },
});
}
