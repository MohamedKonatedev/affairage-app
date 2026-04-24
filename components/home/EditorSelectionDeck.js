import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Dimensions, Text, TouchableOpacity, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import { useThemeMode } from "../../context/ThemeContext";
import {
  loadEditorSelectionState,
  saveEditorSelectionState,
} from "../../lib/editor-selection-storage";
import { getImage, getPlainTitle } from "../../lib/wp-format";
import { fetchEditorSelectionPostsExcluding } from "../../services/api/posts";

const { width: SCREEN_W } = Dimensions.get("window");
const SWIPE_COMMIT_DX = 90;
const SWIPE_COMMIT_VX = 550;
const EXIT_X = SCREEN_W * 1.2;

function SwipeDeckCard({
  post,
  colors,
  homeStyles,
  categoryLabelFor,
  fmtDate,
  onOpenArticle,
  onSwiped,
}) {
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const rotDirection = 1;

  const pan = Gesture.Pan()
    .onUpdate((e) => {
      tx.value = e.translationX;
      ty.value = e.translationY * 0.14;
    })
    .onEnd((e) => {
      const absX = Math.abs(tx.value);
      const fast = Math.abs(e.velocityX) > SWIPE_COMMIT_VX;
      if (absX > SWIPE_COMMIT_DX || fast) {
        const dir = tx.value > 0 ? 1 : -1;
        tx.value = withTiming(dir * EXIT_X, { duration: 210 }, () => {
          runOnJS(onSwiped)(post, dir > 0 ? "keep" : "skip");
          tx.value = 0;
          ty.value = 0;
        });
      } else {
        tx.value = withSpring(0, { damping: 14, stiffness: 160 });
        ty.value = withSpring(0, { damping: 14, stiffness: 160 });
      }
    });

  const cardStyle = useAnimatedStyle(() => {
    const rot = interpolate(
      tx.value,
      [-280, 0, 280],
      [-8 * rotDirection, 0, 8 * rotDirection],
      Extrapolation.CLAMP
    );
    return {
      transform: [{ translateX: tx.value }, { translateY: ty.value }, { rotateZ: `${rot}deg` }],
    };
  });

  const likeStyle = useAnimatedStyle(() => ({
    opacity: interpolate(tx.value, [10, 60, 160], [0, 0.45, 1], Extrapolation.CLAMP),
    transform: [{ scale: interpolate(tx.value, [0, 140], [0.9, 1], Extrapolation.CLAMP) }],
  }));

  const nopeStyle = useAnimatedStyle(() => ({
    opacity: interpolate(tx.value, [-10, -60, -160], [0, 0.45, 1], Extrapolation.CLAMP),
    transform: [{ scale: interpolate(tx.value, [-140, 0], [1, 0.9], Extrapolation.CLAMP) }],
  }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        style={[
          homeStyles.editorCard,
          {
            borderColor: colors.border,
            backgroundColor: colors.background,
          },
          cardStyle,
        ]}
      >
        <Animated.View style={[homeStyles.swipeBadge, homeStyles.swipeRightBadge, likeStyle]}>
          <Ionicons name="bookmark" size={18} color="#fff" />
        </Animated.View>
        <Animated.View style={[homeStyles.swipeBadge, homeStyles.swipeLeftBadge, nopeStyle]}>
          <Ionicons name="close" size={20} color="#fff" />
        </Animated.View>

        <TouchableOpacity style={{ flex: 1 }} activeOpacity={0.95} onPress={() => onOpenArticle(post)}>
          {getImage(post) ? (
            <Image source={{ uri: getImage(post) }} style={homeStyles.editorCardImage} contentFit="cover" transition={120} />
          ) : (
            <View style={[homeStyles.editorCardImage, { backgroundColor: colors.border }]} />
          )}
          <View style={homeStyles.editorCardOverlay}>
            <Text style={[homeStyles.editorCardTitle, { color: "#fff" }]} numberOfLines={3}>
              {getPlainTitle(post)}
            </Text>
            <View style={homeStyles.editorOverlayMetaCol}>
              <Text style={homeStyles.editorOverlayMetaCategory} numberOfLines={1}>
                {categoryLabelFor(post).toUpperCase()}
              </Text>
              <Text style={homeStyles.editorOverlayMetaTime} numberOfLines={1}>
                {fmtDate(post.date)}
              </Text>
            </View>
          </View>
        </TouchableOpacity>
      </Animated.View>
    </GestureDetector>
  );
}

export default function EditorSelectionDeck({
  posts,
  colors,
  styles: homeStyles,
  onOpenArticle,
  isFavorite,
  toggleFavorite,
  categoryLabelFor,
  fmtDate,
}) {
  const { isDark } = useThemeMode();
  const [queue, setQueue] = useState(() => {
    const inFeed = Array.isArray(posts) ? posts.filter((p) => !!p?.id) : [];
    if (!inFeed.length) return [];
    const next = inFeed.filter((p) => !isFavorite("affairage", Number(p.id)));
    return next.length ? next : inFeed;
  });
  const [reloading, setReloading] = useState(false);
  const hydratedOnce = useRef(false);

  const getQueueFromSources = useCallback(
    async (preferUnseenOnly = true) => {
      const inFeed = Array.isArray(posts) ? posts.filter((p) => !!p?.id) : [];
      if (!preferUnseenOnly) {
        if (inFeed.length) return inFeed;
        return fetchEditorSelectionPostsExcluding([], 5);
      }

      let next = inFeed.filter((p) => !isFavorite("affairage", Number(p.id)));
      if (next.length) return next;

      const extra = await fetchEditorSelectionPostsExcluding([], 5);
      next = extra.filter((p) => p?.id && !isFavorite("affairage", Number(p.id)));
      if (next.length) return next;

      // Fallback dur: si tout est favori ou filtre vide, on affiche quand meme un deck.
      if (inFeed.length) return inFeed;
      return extra;
    },
    [posts, isFavorite]
  );

  const hydrate = useCallback(async () => {
    const st = await loadEditorSelectionState();
    if (st.consumedPostIds.length > 0) {
      await saveEditorSelectionState({ dateKey: st.dateKey, consumedPostIds: [] });
    }
    const next = await getQueueFromSources(true);
    if (next.length) {
      setQueue(next);
    }
  }, [getQueueFromSources]);

  useEffect(() => {
    if (hydratedOnce.current) return;
    hydratedOnce.current = true;
    void hydrate();
  }, [hydrate]);

  // Si le parent reçoit `posts` après le 1er rendu, afficher la file tout de suite.
  useEffect(() => {
    const inFeed = Array.isArray(posts) ? posts.filter((p) => !!p?.id) : [];
    if (!inFeed.length) return;
    setQueue((q) => {
      if (q.length > 0) return q;
      const n = inFeed.filter((p) => !isFavorite("affairage", Number(p.id)));
      return n.length ? n : inFeed;
    });
  }, [posts, isFavorite]);

  const advanceAfterSwipe = useCallback(
    async (direction /* 'keep' | 'skip' */, post) => {
      if (!post?.id) return;
      const id = Number(post.id);
      if (direction === "keep" && !isFavorite("affairage", id)) {
        toggleFavorite("affairage", id);
      }
      setQueue((q) => q.filter((p) => p.id !== id));
    },
    [isFavorite, toggleFavorite]
  );

  const settleCard = useCallback(
    (post, direction) => {
      void advanceAfterSwipe(direction, post);
    },
    [advanceAfterSwipe]
  );

  const restartSelection = useCallback(async () => {
    setReloading(true);
    const st = await loadEditorSelectionState();
    await saveEditorSelectionState({ dateKey: st.dateKey, consumedPostIds: [] });
    const next = await getQueueFromSources(false);
    setQueue(next);
    setReloading(false);
  }, [getQueueFromSources]);

  const current = queue[0] || null;

  /** Fond type France 24 : vert / teal transparent sur tout le bloc (titre + deck). */
  const selectionBlockTint = isDark
    ? "rgba(32, 150, 130, 0.22)"
    : "rgba(0, 130, 108, 0.1)";

  return (
    <View style={homeStyles.editorSection}>
      <View style={[homeStyles.editorSelectionBlock, { backgroundColor: selectionBlockTint }]}>
        <View style={homeStyles.editorHeaderRow}>
          <View style={homeStyles.categorySquare} />
          <Text style={[homeStyles.editorSectionTitle, { color: colors.primary }]}>
            LA SÉLECTION DE LA RÉDACTION
          </Text>
        </View>

        <View style={[homeStyles.editorDeckShell, { backgroundColor: "transparent" }]}>
          {!current ? (
            <View style={[homeStyles.editorEmptyCard, { borderColor: colors.border, backgroundColor: colors.background }]}>
              <Ionicons name="albums-outline" size={40} color={colors.secondary} />
              <Text style={[homeStyles.editorEmptyTitle, { color: colors.primary }]}>
                Fin de la sélection du jour
              </Text>
              <Text style={[homeStyles.editorEmptyHint, { color: colors.secondary }]}>
                Relance la sélection pour revoir les cartes proposées.
              </Text>
              <TouchableOpacity
                style={[
                  homeStyles.editorActBtn,
                  { borderColor: colors.brandOrange, backgroundColor: "rgba(255,122,0,0.08)" },
                ]}
                onPress={() => void restartSelection()}
                activeOpacity={0.85}
                disabled={reloading}
              >
                <Ionicons
                  name={reloading ? "hourglass-outline" : "refresh-outline"}
                  size={18}
                  color={colors.brandOrange}
                />
                <Text style={[homeStyles.editorActLabel, { color: colors.brandOrange }]}>
                  {reloading ? "Chargement..." : "Recommencer"}
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={homeStyles.editorDeckWrap}>
              <SwipeDeckCard
                key={current.id}
                post={current}
                colors={colors}
                homeStyles={homeStyles}
                categoryLabelFor={categoryLabelFor}
                fmtDate={fmtDate}
                onOpenArticle={onOpenArticle}
                onSwiped={settleCard}
              />
            </View>
          )}
        </View>
      </View>
    </View>
  );
}
