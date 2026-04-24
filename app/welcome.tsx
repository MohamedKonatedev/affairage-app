import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  FlatList,
  Linking,
  ListRenderItemInfo,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";

import fondBienvenue from "../assets/images/fond-bienvenue.jpg";
import logoAffairage from "../assets/images/logo-affairage2.png";
import logoCookies from "../assets/images/logo-affairage3.png";
import splashMark from "../assets/splash-affairage.png";
import { useLocale } from "../context/LocaleContext";
import { useThemeMode } from "../context/ThemeContext";
import {
  acceptAllCookies,
  markOnboardingCompleted,
  rejectNonEssentialCookies,
} from "../lib/onboarding-flow";
import {
  publishHomeOnboardingHandoff,
  readHomeFeedCacheForDisplay,
} from "../lib/home-feed-cache";
import { hideAppSplashOnce } from "../lib/app-splash";
import { preloadWelcomeBackgroundAssets } from "../lib/preload-welcome-assets";
import { fetchHomeFeed, sliceContinuousFromHomePosts } from "../services/api/posts";
import {
  COOKIE_WELCOME_SECTIONS,
  type CookieWelcomeBlock,
} from "../lib/cookie-policy-welcome-sections";

type SlideKind = "cookies" | "intro" | "account";

/** Orange marque (aligné sur `constants/theme` — évite d’importer tout le thème ici). */
const BRAND_ORANGE = "#ff6907";

const INTRO_VALUE_LINES = [
  "Actualités en temps réel",
  "Alertes personnalisées",
  "Sauvegarde et favoris",
] as const;

type Slide = {
  key: string;
  kind: SlideKind;
  title: string;
  subtitle?: string;
  description?: string;
};

function decodeEntities(input: string): string {
  if (!input) return input;
  return input
    .replace(/&rsquo;|&lsquo;|&#8217;|&#039;/g, "'")
    .replace(/&rdquo;|&ldquo;|&quot;|&#8220;|&#8221;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/&eacute;/g, "é")
    .replace(/&egrave;/g, "è")
    .replace(/&ecirc;/g, "ê")
    .replace(/&ccedil;/g, "ç")
    .replace(/&ocirc;/g, "ô")
    .replace(/&agrave;/g, "à")
    .replace(/&ugrave;/g, "ù")
    .replace(/&hellip;|&#8230;/g, "…")
    .replace(/&#(\d+);/g, (_, code) => {
      const n = parseInt(code, 10);
      return Number.isFinite(n) && n > 0 ? String.fromCharCode(n) : _;
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => {
      const n = parseInt(h, 16);
      return Number.isFinite(n) && n > 0 ? String.fromCharCode(n) : _;
    });
}

const SLIDES: Slide[] = [
  {
    key: "cookies",
    kind: "cookies",
    title: "Politique cookies",
    description: "",
  },
  {
    key: "intro",
    kind: "intro",
    title: "Bienvenue sur Affairage",
    subtitle: "Toute l'info en continu, personnalisée et instantanée.",
  },
  {
    key: "account",
    kind: "account",
    title: "Personnalisez votre expérience",
  },
];

type CookieUi = {
  slideBg: string;
  headerBorder: string;
  tabActive: string;
  tabSecondary: string;
  title: string;
  body: string;
  secondaryBtnBg: string;
  secondaryBtnBorder: string;
  secondaryLabel: string;
  primaryBg: string;
  accordionSurface: string;
};

function CookiePolicyAccordions({
  cookieUi,
  openSectionId,
  onToggleSection,
}: {
  cookieUi: CookieUi;
  openSectionId: string | null;
  onToggleSection: (id: string) => void;
}) {
  const renderBlock = (block: CookieWelcomeBlock, index: number, isFirst: boolean) => {
    switch (block.type) {
      case "p":
        return (
          <Text
            key={`p-${index}`}
            style={[
              styles.cookieBlockP,
              { color: cookieUi.body },
              isFirst && styles.cookieBlockPFirst,
            ]}
          >
            {block.text}
          </Text>
        );
      case "sub":
        return (
          <Text
            key={`sub-${index}`}
            style={[
              styles.cookieBlockSub,
              { color: cookieUi.title },
              isFirst && styles.cookieBlockSubFirst,
            ]}
          >
            {block.text}
          </Text>
        );
      case "ul":
        return (
          <View key={`ul-${index}`} style={[styles.cookieUl, isFirst && styles.cookieUlFirst]}>
            {block.items.map((line, j) => (
              <View key={j} style={styles.cookieLiRow}>
                <Text style={[styles.cookieBullet, { color: cookieUi.tabActive }]}>{"\u2022"}</Text>
                <Text style={[styles.cookieLiText, { color: cookieUi.body }]}>{line}</Text>
              </View>
            ))}
          </View>
        );
      case "mail":
        return (
          <Pressable
            key={`mail-${index}`}
            onPress={() => void Linking.openURL(`mailto:${block.address}`)}
            accessibilityRole="link"
            style={!isFirst ? styles.cookieMailWrap : undefined}
          >
            <Text style={[styles.cookieMail, { color: cookieUi.tabActive }]}>{block.address}</Text>
          </Pressable>
        );
      default:
        return null;
    }
  };

  return (
    <ScrollView
      style={styles.cookiesScroll}
      contentContainerStyle={styles.cookiesScrollContent}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      nestedScrollEnabled
    >
      <View style={styles.cookiesHero}>
        <Text style={[styles.cookiesHeroTitle, { color: cookieUi.title }]}>Gestion des cookies</Text>
        <Text style={[styles.cookiesHeroLead, { color: cookieUi.body }]}>
          Nous utilisons des cookies pour améliorer votre expérience, analyser l’audience et personnaliser
          les contenus.
        </Text>
        <Text style={[styles.cookiesHeroLead, { color: cookieUi.body, marginTop: 10 }]}>
          Vous pouvez accepter, refuser ou personnaliser vos préférences à tout moment.
        </Text>
      </View>
      {COOKIE_WELCOME_SECTIONS.map((section) => {
        const open = openSectionId === section.id;
        return (
          <View
            key={section.id}
            style={[
              styles.cookieAccWrap,
              {
                borderColor: cookieUi.headerBorder,
                backgroundColor: cookieUi.accordionSurface,
              },
            ]}
          >
            <Pressable
              onPress={() => onToggleSection(section.id)}
              style={styles.cookieAccHead}
              accessibilityRole="button"
              accessibilityState={{ expanded: open }}
            >
              <Ionicons
                name="document-text-outline"
                size={20}
                color={cookieUi.tabActive}
                style={styles.cookieAccHeadIcon}
              />
              <Text style={[styles.cookieAccTitle, { color: cookieUi.title }]} numberOfLines={3}>
                {section.title}
              </Text>
              <Ionicons
                name={open ? "chevron-up" : "chevron-down"}
                size={22}
                color={cookieUi.tabActive}
              />
            </Pressable>
            {open ? (
              <View style={styles.cookieAccBody}>
                {section.blocks.map((b, i) => renderBlock(b, i, i === 0))}
              </View>
            ) : null}
          </View>
        );
      })}
    </ScrollView>
  );
}

export default function WelcomeScreen() {
  const router = useRouter();
  const { locale } = useLocale();
  const { isDark, colors } = useThemeMode();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ slide?: string }>();
  const listRef = useRef<FlatList<Slide>>(null);
  const featuredRef = useRef<unknown | null>(null);
  /** Dernier flux accueil (pour publier « en continu » sans refetch à la fin d’onboarding). */
  const homeFeedRef = useRef<{ posts: unknown[]; featured: unknown } | null>(null);
  const { width } = useWindowDimensions();
  const [activeIndex, setActiveIndex] = useState(0);
  const hasJumpedToParamSlideRef = useRef(false);
  const [previewTitle, setPreviewTitle] = useState("Le dernier article du moment");
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const hPad = 20;

  const cookieUi = useMemo((): CookieUi => {
    if (isDark) {
      return {
        slideBg: colors.background,
        headerBorder: colors.border,
        tabActive: colors.brandGreen,
        tabSecondary: colors.secondary,
        title: colors.primary,
        body: colors.text,
        secondaryBtnBg: colors.card,
        secondaryBtnBorder: colors.border,
        secondaryLabel: colors.primary,
        primaryBg: "#0f7a4e",
        accordionSurface: colors.card,
      };
    }
    return {
      slideBg: "#f3f5f9",
      headerBorder: "#c8d8ce",
      tabActive: "#0d4f32",
      tabSecondary: "#24543e",
      title: "#0d4f32",
      body: "#2c4338",
      secondaryBtnBg: "#fff",
      secondaryBtnBorder: "#c8d8ce",
      secondaryLabel: "#0d4f32",
      primaryBg: "#0f7a4e",
      accordionSurface: "#ffffff",
    };
  }, [isDark, colors]);

  const [cookiesAccordionOpen, setCookiesAccordionOpen] = useState<string | null>(null);
  const toggleCookieSection = useCallback((id: string) => {
    setCookiesAccordionOpen((prev) => (prev === id ? null : id));
  }, []);

  useLayoutEffect(() => {
    void hideAppSplashOnce();
  }, []);

  useEffect(() => {
    void preloadWelcomeBackgroundAssets();
  }, []);

  const dots = useMemo(
    () =>
      SLIDES.map((slide, idx) => (
        <View
          key={slide.key}
          style={[styles.dot, idx === activeIndex ? styles.dotActive : null]}
        />
      )),
    [activeIndex]
  );

  const applyFeaturedPreview = useCallback((featured: any) => {
    if (!featured) return;
    featuredRef.current = featured;
    const title =
      decodeEntities(featured?.title?.rendered?.replace(/<[^>]+>/g, "").trim() ?? "") ||
      "Le dernier article du moment";
    const image =
      featured?._embedded?.["wp:featuredmedia"]?.[0]?.source_url ||
      featured?.jetpack_featured_media_url ||
      null;
    setPreviewTitle(title);
    setPreviewImage(image);
    if (image) {
      void Image.prefetch?.([image]);
    }
  }, []);

  const publishOnboardingHandoffFromFeed = useCallback(
    (featured: unknown, posts: unknown[] | null | undefined) => {
      if (!featured) return;
      const continuousPosts = sliceContinuousFromHomePosts(
        posts,
        featured as { id?: number } | null | undefined
      );
      publishHomeOnboardingHandoff(locale, {
        featured,
        continuousPosts,
        categorySectionsData: {},
        peoplePosts: [],
        extraCarouselsData: {},
        editorDeckPosts: [],
        mostReadPosts: [],
      });
    },
    [locale]
  );

  const completeFlow = async () => {
    let f = featuredRef.current;
    let posts: unknown[] | null | undefined = homeFeedRef.current?.posts ?? null;
    if (!f) {
      try {
        const feed = await fetchHomeFeed();
        f = feed.featured ?? null;
        posts = feed.posts ?? [];
        if (f) {
          applyFeaturedPreview(f);
          homeFeedRef.current = { featured: f, posts: posts ?? [] };
        }
      } catch {
        // on garde l’éventuel aperçu cache
      }
    } else if (!posts || (Array.isArray(posts) && posts.length === 0)) {
      try {
        const feed = await fetchHomeFeed();
        posts = feed.posts ?? [];
        homeFeedRef.current = { featured: f, posts: posts ?? [] };
      } catch {
        posts = [];
      }
    }
    if (f) publishOnboardingHandoffFromFeed(f, posts ?? []);
    await markOnboardingCompleted();
    router.replace("/(tabs)");
  };

  const completeAndOpenLogin = async () => {
    await markOnboardingCompleted();
    router.push("/auth/login?from=welcome-account");
  };

  const completeAndOpenRegister = async () => {
    await markOnboardingCompleted();
    router.push("/auth/register?from=welcome-account");
  };

  const goNext = () => {
    const next = Math.min(activeIndex + 1, SLIDES.length - 1);
    listRef.current?.scrollToIndex({ index: next, animated: true });
    setActiveIndex(next);
  };

  useEffect(() => {
    if (hasJumpedToParamSlideRef.current) return;
    if (!listRef.current) return;

    let targetIndex = -1;
    if (params.slide === "intro") targetIndex = 1;
    if (params.slide === "account") targetIndex = 2;
    if (targetIndex < 0) return;

    hasJumpedToParamSlideRef.current = true;
    requestAnimationFrame(() => {
      listRef.current?.scrollToOffset({ offset: targetIndex * width, animated: false });
      setActiveIndex(targetIndex);
    });
  }, [params.slide, width]);

  useEffect(() => {
    let mounted = true;
    void (async () => {
      const cached = await readHomeFeedCacheForDisplay(locale);
      if (mounted && cached?.featured) {
        applyFeaturedPreview(cached.featured);
        publishHomeOnboardingHandoff(locale, {
          featured: cached.featured,
          continuousPosts: Array.isArray(cached.continuousPosts) ? cached.continuousPosts : [],
          categorySectionsData: {},
          peoplePosts: [],
          extraCarouselsData: {},
          editorDeckPosts: [],
          mostReadPosts: [],
        });
        homeFeedRef.current = { featured: cached.featured, posts: [] };
      }
      try {
        const { featured, posts } = await fetchHomeFeed();
        if (!mounted || !featured) return;
        applyFeaturedPreview(featured);
        homeFeedRef.current = { featured, posts: posts ?? [] };
        publishOnboardingHandoffFromFeed(featured, posts);
      } catch {
        // garde l’éventuel cache / handoff déjà publié
      }
    })();
    return () => {
      mounted = false;
    };
  }, [locale, applyFeaturedPreview, publishOnboardingHandoffFromFeed]);

  const renderSlide = ({ item }: ListRenderItemInfo<Slide>) => {
    if (item.kind === "cookies") {
      return (
        <SafeAreaView
          style={[styles.slide, { width, backgroundColor: cookieUi.slideBg }]}
          edges={["top", "left", "right", "bottom"]}
        >
          <View
            style={[
              styles.cookiesSafe,
              {
                paddingLeft: hPad + insets.left,
                paddingRight: hPad + insets.right,
              },
            ]}
          >
            <View style={[styles.cookiesHeader, { borderBottomColor: cookieUi.headerBorder }]}>
              <Text style={[styles.cookiesTabActive, { color: cookieUi.tabActive }]} numberOfLines={1}>
                Cookies
              </Text>
              <Pressable
                onPress={async () => {
                  await rejectNonEssentialCookies();
                  goNext();
                }}
                style={styles.cookiesHeaderRight}
              >
                <Text
                  style={[styles.cookiesTabSecondary, { color: cookieUi.tabSecondary }]}
                  numberOfLines={2}
                >
                  Continuer sans accepter
                </Text>
              </Pressable>
            </View>
            <Image source={logoCookies} style={styles.cookiesLogo} contentFit="contain" />
            <CookiePolicyAccordions
              cookieUi={cookieUi}
              openSectionId={cookiesAccordionOpen}
              onToggleSection={toggleCookieSection}
            />
            <View style={styles.cookiesActions}>
              <Pressable
                onPress={() => router.push("/cookies-settings")}
                style={[
                  styles.cookiesSecondaryBtn,
                  {
                    backgroundColor: cookieUi.secondaryBtnBg,
                    borderColor: cookieUi.secondaryBtnBorder,
                  },
                ]}
              >
                <Text style={[styles.cookiesSecondaryBtnLabel, { color: cookieUi.secondaryLabel }]}>
                  Parametrer
                </Text>
              </Pressable>
              <Pressable
                onPress={async () => {
                  await acceptAllCookies();
                  goNext();
                }}
                style={[styles.cookiesPrimaryBtn, { backgroundColor: cookieUi.primaryBg }]}
              >
                <Text style={styles.cookiesPrimaryBtnLabel}>Tout accepter</Text>
              </Pressable>
            </View>
          </View>
        </SafeAreaView>
      );
    }

    const isLast = item.kind === "account";
    return (
      <View style={[styles.slide, styles.darkSlide, { width }]}>
        <Image
          source={fondBienvenue}
          style={styles.bgImage}
          contentFit="cover"
          contentPosition="left"
          transition={0}
          cachePolicy="memory"
          priority="high"
        />
        <LinearGradient
          colors={["rgba(0,28,18,0.35)", "rgba(0,32,20,0.68)", "rgba(0,22,14,0.88)"]}
          style={StyleSheet.absoluteFill}
        />
        <SafeAreaView style={styles.darkSafeOuter} edges={["top", "left", "right", "bottom"]}>
          <View
            style={[
              styles.darkSafe,
              {
                paddingLeft: hPad + insets.left,
                paddingRight: hPad + insets.right,
              },
            ]}
          >
          <View style={styles.topBar}>
            {isLast ? (
              <Pressable
                onPress={() => {
                  listRef.current?.scrollToOffset({ offset: width, animated: true });
                  setActiveIndex(1);
                }}
                style={styles.backArrow}
              >
                <Ionicons name="chevron-back" size={22} color="#fff" />
              </Pressable>
            ) : (
              <View style={styles.backArrowPlaceholder} />
            )}
            <Pressable
              onPress={completeFlow}
              style={({ pressed }) => [styles.skipPremiumBtn, pressed && styles.skipPremiumBtnPressed]}
              accessibilityRole="button"
              accessibilityLabel="Fermer l’introduction"
            >
              <Ionicons name="close" size={18} color="rgba(255,255,255,0.98)" />
              <Text style={styles.skipPremiumLabel}>Fermer</Text>
            </Pressable>
          </View>

          {item.kind === "intro" ? (
            <>
              <View style={styles.heroBlock}>
                <View style={styles.splashAboveCopyWrap}>
                  <Image
                    source={splashMark}
                    style={styles.splashAboveCopy}
                    contentFit="contain"
                    cachePolicy="memory"
                    accessible
                    accessibilityLabel="Affairage"
                  />
                </View>
                <View style={styles.introGlassPanel}>
                  <Text style={styles.darkTitle}>{item.title}</Text>
                  <Text style={styles.darkSubtitle}>{item.subtitle}</Text>
                  <View
                    style={styles.introValueList}
                    accessibilityLabel="Fonctionnalités : actualités en temps réel, alertes personnalisées, favoris"
                  >
                    {INTRO_VALUE_LINES.map((line) => (
                      <View key={line} style={styles.introValueRow}>
                        <View style={styles.introCheckWrap}>
                          <Ionicons name="checkmark" size={16} color="#fff" />
                        </View>
                        <Text style={styles.introValueText}>{line}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              </View>
              <View style={styles.actionsBlock}>
                <Pressable style={styles.nextCta} onPress={goNext}>
                  <Text style={styles.nextCtaLabel}>Suivant</Text>
                </Pressable>
              </View>
            </>
          ) : (
            <View style={styles.accountCenterWrap}>
              <View style={styles.accountHeroPanel}>
                <Text style={styles.darkTitle}>{item.title}</Text>
                {item.subtitle ? (
                  <Text style={[styles.darkSubtitle, styles.darkSubtitleAccount]}>{item.subtitle}</Text>
                ) : null}
              </View>
              <View style={styles.accountActionsBlock}>
                <View style={styles.premiumCard}>
                  <View style={styles.premiumBadgePill}>
                    <Text style={styles.premiumBadgeText}>Dernière actualité</Text>
                  </View>
                  <View style={styles.premiumMedia}>
                    {previewImage ? (
                      <Image
                        source={{ uri: previewImage }}
                        placeholder={logoAffairage}
                        style={StyleSheet.absoluteFill}
                        contentFit="cover"
                        transition={80}
                        cachePolicy="memory-disk"
                      />
                    ) : (
                      <Image
                        source={logoAffairage}
                        style={StyleSheet.absoluteFill}
                        contentFit="contain"
                      />
                    )}
                    <LinearGradient
                      colors={["rgba(0,0,0,0.04)", "rgba(0,0,0,0.42)"]}
                      style={StyleSheet.absoluteFill}
                    />
                  </View>
                  <Text style={styles.premiumTitle} numberOfLines={3}>
                    {previewTitle}
                  </Text>
                </View>
                <Pressable style={styles.registerPrimaryCta} onPress={completeAndOpenRegister}>
                  <Text style={styles.registerPrimaryCtaLabel}>Créer un compte</Text>
                </Pressable>
                <Pressable style={styles.outlineCta} onPress={completeAndOpenLogin}>
                  <Text style={styles.outlineCtaLabel}>Se connecter</Text>
                </Pressable>
                <Pressable style={styles.laterBtn} onPress={completeFlow}>
                  <Text style={styles.laterBtnLabel}>Plus tard</Text>
                </Pressable>
              </View>
            </View>
          )}
          </View>
        </SafeAreaView>
      </View>
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: isDark ? colors.background : "#fff" }]}>
      <FlatList
        ref={listRef}
        data={SLIDES}
        horizontal
        pagingEnabled
        keyExtractor={(item) => item.key}
        renderItem={renderSlide}
        getItemLayout={(_, index) => ({
          length: width,
          offset: width * index,
          index,
        })}
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(event) => {
          const idx = Math.round(event.nativeEvent.contentOffset.x / width);
          setActiveIndex(idx);
        }}
      />
      <View style={[styles.dotsWrap, { bottom: 12 + insets.bottom }]}>{dots}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  slide: { flex: 1 },
  cookiesSafe: { flex: 1, paddingTop: 12, paddingBottom: 12 },
  cookiesHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingBottom: 12,
    marginBottom: 16,
  },
  cookiesHeaderRight: { flex: 1, minWidth: 0, alignItems: "flex-end" },
  cookiesTabActive: { fontWeight: "700", fontSize: 17, flexShrink: 0 },
  cookiesTabSecondary: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: "right",
    textDecorationLine: "underline",
    flexShrink: 1,
  },
  cookiesLogo: {
    width: "100%",
    maxWidth: 280,
    height: 72,
    alignSelf: "center",
    marginTop: 8,
    marginBottom: 10,
  },
  cookiesScroll: { flex: 1, minHeight: 0 },
  cookiesScrollContent: { paddingBottom: 10, flexGrow: 1 },
  cookiesHero: { marginBottom: 18 },
  cookiesHeroTitle: { fontSize: 26, lineHeight: 32, fontWeight: "800", marginBottom: 10 },
  cookiesHeroLead: { fontSize: 15.5, lineHeight: 23 },
  cookieAccWrap: {
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 12,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.07,
        shadowRadius: 6,
      },
      android: { elevation: 2 },
      default: {},
    }),
  },
  cookieAccHead: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 14,
  },
  cookieAccHeadIcon: { marginRight: 10 },
  cookieAccTitle: { flex: 1, fontSize: 17, fontWeight: "700", lineHeight: 23 },
  cookieAccBody: { paddingHorizontal: 14, paddingTop: 4, paddingBottom: 16 },
  cookieBlockP: { fontSize: 15, lineHeight: 23, marginTop: 12 },
  cookieBlockPFirst: { marginTop: 0 },
  cookieBlockSub: { fontSize: 15, fontWeight: "700", lineHeight: 20, marginTop: 12 },
  cookieBlockSubFirst: { marginTop: 0 },
  cookieUl: { marginTop: 4 },
  cookieUlFirst: { marginTop: 0 },
  cookieLiRow: { flexDirection: "row", alignItems: "flex-start", marginTop: 6 },
  cookieBullet: { width: 18, fontSize: 15, lineHeight: 22 },
  cookieLiText: { flex: 1, fontSize: 15, lineHeight: 22 },
  cookieMailWrap: { marginTop: 6 },
  cookieMail: { fontSize: 15, fontWeight: "600", textDecorationLine: "underline" },
  cookiesActions: { marginTop: "auto", gap: 10, marginBottom: 14 },
  cookiesSecondaryBtn: {
    borderRadius: 12,
    borderWidth: 1,
    height: 56,
    alignItems: "center",
    justifyContent: "center",
  },
  cookiesSecondaryBtnLabel: { fontSize: 20, fontWeight: "600" },
  cookiesPrimaryBtn: {
    borderRadius: 12,
    height: 56,
    alignItems: "center",
    justifyContent: "center",
  },
  cookiesPrimaryBtnLabel: { color: "#fff", fontSize: 20, fontWeight: "700" },
  darkSlide: { backgroundColor: "#0a2418" },
  bgImage: { ...StyleSheet.absoluteFillObject },
  splashAboveCopyWrap: {
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  splashAboveCopy: {
    width: 152,
    height: 56,
    maxWidth: "70%",
  },
  darkSafeOuter: { flex: 1 },
  darkSafe: { flex: 1 },
  topBar: {
    marginTop: 8,
    marginBottom: 6,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  backArrow: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.14)",
  },
  backArrowPlaceholder: {
    width: 34,
    height: 34,
  },
  skipPremiumBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 11,
    paddingHorizontal: 18,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.16)",
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.42)",
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.25,
        shadowRadius: 10,
      },
      android: { elevation: 4 },
      default: {},
    }),
  },
  skipPremiumBtnPressed: { opacity: 0.88, transform: [{ scale: 0.98 }] },
  skipPremiumLabel: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: 0.35,
  },
  heroBlock: { marginTop: 14, maxWidth: "100%" },
  introGlassPanel: {
    borderRadius: 26,
    paddingVertical: 28,
    paddingHorizontal: 22,
    gap: 16,
    backgroundColor: "rgba(12,10,8,0.42)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 12 },
        shadowOpacity: 0.35,
        shadowRadius: 24,
      },
      android: { elevation: 10 },
      default: {},
    }),
  },
  accountCenterWrap: {
    flex: 1,
    minHeight: 0,
    width: "100%",
    justifyContent: "center",
    paddingTop: 10,
    paddingBottom: 28,
    gap: 26,
  },
  accountHeroPanel: {
    borderRadius: 22,
    paddingVertical: 22,
    paddingHorizontal: 18,
    backgroundColor: "rgba(8,6,5,0.45)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
    gap: 12,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.22,
        shadowRadius: 16,
      },
      android: { elevation: 6 },
      default: {},
    }),
  },
  accountActionsBlock: {
    width: "100%",
    alignSelf: "stretch",
    gap: 14,
  },
  darkTitle: {
    color: "#fff",
    fontSize: 32,
    lineHeight: 38,
    fontWeight: "800",
    textShadowColor: "rgba(0,0,0,0.4)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 10,
  },
  darkSubtitle: { color: "rgba(255,255,255,0.94)", fontSize: 17, lineHeight: 26, fontWeight: "500" },
  darkSubtitleAccount: {
    color: "rgba(255,255,255,0.98)",
    fontSize: 17,
    lineHeight: 27,
    fontWeight: "500",
    marginTop: 2,
  },
  introValueList: { marginTop: 30, gap: 20 },
  introValueRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.08)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  introCheckWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: BRAND_ORANGE,
    alignItems: "center",
    justifyContent: "center",
  },
  introValueText: {
    flex: 1,
    color: "rgba(255,255,255,0.98)",
    fontSize: 16.5,
    lineHeight: 23,
    fontWeight: "600",
    letterSpacing: 0.2,
  },
  actionsBlock: { marginTop: "auto", marginBottom: 34, gap: 14 },
  premiumCard: {
    borderRadius: 22,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
    backgroundColor: "rgba(8,6,5,0.45)",
    padding: 20,
    marginBottom: 6,
    width: "100%",
    alignSelf: "stretch",
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.22,
        shadowRadius: 16,
      },
      android: { elevation: 6 },
      default: {},
    }),
  },
  premiumBadgePill: {
    alignSelf: "center",
    backgroundColor: "#fff",
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 7,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "rgba(255,105,7,0.35)",
  },
  premiumBadgeText: {
    color: BRAND_ORANGE,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.35,
  },
  premiumMedia: {
    height: 112,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.09)",
    marginBottom: 16,
    overflow: "hidden",
  },
  premiumTitle: {
    color: "#fff",
    textAlign: "center",
    fontSize: 18,
    fontWeight: "700",
    lineHeight: 25,
  },
  registerPrimaryCta: {
    marginTop: 18,
    backgroundColor: BRAND_ORANGE,
    borderRadius: 14,
    minHeight: 56,
    paddingVertical: 16,
    paddingHorizontal: 20,
    alignItems: "center",
    justifyContent: "center",
    ...Platform.select({
      ios: {
        shadowColor: BRAND_ORANGE,
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.45,
        shadowRadius: 12,
      },
      android: { elevation: 6 },
      default: {},
    }),
  },
  registerPrimaryCtaLabel: { color: "#fff", fontSize: 18, fontWeight: "800", letterSpacing: 0.2 },
  outlineCta: {
    borderRadius: 14,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.88)",
    minHeight: 54,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent",
  },
  outlineCtaLabel: { color: "#fff", fontSize: 17, fontWeight: "700" },
  laterBtn: {
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    marginTop: 4,
  },
  laterBtnLabel: {
    color: "rgba(255,255,255,0.98)",
    fontSize: 17,
    fontWeight: "600",
    letterSpacing: 0.2,
    textDecorationLine: "underline",
    textDecorationColor: "rgba(255,255,255,0.55)",
  },
  nextCta: {
    backgroundColor: "#fff",
    borderRadius: 14,
    minHeight: 58,
    paddingVertical: 18,
    paddingHorizontal: 24,
    alignItems: "center",
    justifyContent: "center",
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.22,
        shadowRadius: 16,
      },
      android: { elevation: 8 },
      default: {},
    }),
  },
  nextCtaLabel: { color: "#111", fontSize: 18, fontWeight: "800", letterSpacing: 0.2 },
  dotsWrap: {
    position: "absolute",
    bottom: 18,
    left: 0,
    right: 0,
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "center",
    gap: 8,
  },
  dot: { width: 8, height: 8, borderRadius: 999, backgroundColor: "rgba(255,255,255,0.35)" },
  dotActive: { width: 18, backgroundColor: "#fff" },
});

