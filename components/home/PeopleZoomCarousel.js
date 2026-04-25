import { Image } from "expo-image";
import React from "react";
import { Dimensions, FlatList, Text, TouchableOpacity, View } from "react-native";
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";

const { width: WIN_W } = Dimensions.get("window");
/** Même zone utile que `contentWrapper` (padding 16+16) sur la home. */
const VIEW_W = WIN_W - 32;
/** Espacement horizontal entre emplacements de cartes. */
const H_GAP = 20;

/**
 * Même `aspectRatio` que `HomeScreen` (`peopleImageClip` : 500/650).
 * h(image) = w × (650/500).
 */
const PEOPLE_ASPECT_W_PER_H = 500 / 650;
/** Titre 3 lignes + méta + marges (stable, le bloc ne joue plus au scroll). */
const PEOPLE_TEXT_BLOCK_EST = 152;

const AnimatedFlatList = Animated.createAnimatedComponent(FlatList);

function PeopleItem({
  item,
  itemCenterX,
  itemTotal,
  cardWidth,
  rowHeight,
  scrollX,
  getImage,
  getPlainTitle,
  renderMeta,
  onOpenArticle,
  colors,
  styles,
  logoAffairage,
}) {
  /** Largeur de carte seule (pas de scale) — image = cover dans le clip, rendu net. */
  const cardSizeStyle = useAnimatedStyle(() => {
    "worklet";
    const centerViewport = scrollX.value + VIEW_W / 2;
    const dist = Math.abs(itemCenterX - centerViewport);
    const wMax = Math.min(cardWidth * 1.1, itemTotal - 8);
    const wMin = cardWidth * 0.86;
    const w = interpolate(
      dist,
      [0, itemTotal * 0.42, itemTotal * 0.88, itemTotal * 1.4],
      [wMax, cardWidth, wMin, wMin * 0.99],
      Extrapolation.CLAMP
    );
    return {
      width: w,
      zIndex: dist < itemTotal * 0.5 ? 2 : 1,
    };
  }, [itemCenterX, itemTotal, cardWidth]);

  return (
    <View
      style={{
        width: itemTotal,
        height: rowHeight,
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <Animated.View style={cardSizeStyle}>
        <TouchableOpacity
          style={[{ width: "100%", alignItems: "stretch", paddingBottom: 4 }]}
          activeOpacity={0.9}
          onPress={() => onOpenArticle(item)}
        >
          <View style={styles.peopleImageClip}>
            {getImage(item) ? (
              <Image
                source={{ uri: getImage(item) }}
                placeholder={logoAffairage}
                style={styles.peopleImageInner}
                contentFit="cover"
                transition={0}
              />
            ) : (
              <View style={[styles.peopleImageInner, { backgroundColor: colors.border }]} />
            )}
          </View>
          <Text style={styles.peopleTitle} numberOfLines={3}>
            {getPlainTitle(item)}
          </Text>
          {renderMeta(item)}
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

/**
 * Carrousel PEOPLE : la carte proche du centre a une largeur supérieure (voisine plus étroite).
 * Aucun scale : l’image reste en cover dans le conteneur (net, bien cadré).
 * Hauteur de rangée fixe : le bloc ne bouge plus au scroll ; petites cartes centrées sur la rangée.
 */
export default function PeopleZoomCarousel({
  data,
  cardWidth,
  leftPad = 16,
  getImage,
  getPlainTitle,
  renderMeta,
  onOpenArticle,
  colors,
  styles,
  logoAffairage,
}) {
  const scrollX = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler({
    onScroll: (e) => {
      scrollX.value = e.contentOffset.x;
    },
  });

  const itemTotal = cardWidth + H_GAP;
  const wMax = Math.min(cardWidth * 1.1, itemTotal - 8);
  const maxImageH = wMax / PEOPLE_ASPECT_W_PER_H;
  const rowHeight = maxImageH + PEOPLE_TEXT_BLOCK_EST;
  const itemCenterX = (i) => leftPad + i * itemTotal + itemTotal / 2;

  return (
    <View style={{ paddingTop: 8, paddingBottom: 20 }}>
      <AnimatedFlatList
        data={data}
        horizontal
        keyExtractor={(it) => `people-zoom-${it.id}`}
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        decelerationRate="fast"
        snapToInterval={itemTotal}
        snapToAlignment="start"
        disableIntervalMomentum
        removeClippedSubviews={false}
        style={{ height: rowHeight, overflow: "visible" }}
        contentContainerStyle={{
          paddingLeft: leftPad,
          paddingRight: leftPad,
          paddingTop: 0,
          paddingBottom: 0,
        }}
        renderItem={({ item, index }) => (
          <PeopleItem
            item={item}
            itemCenterX={itemCenterX(index)}
            itemTotal={itemTotal}
            cardWidth={cardWidth}
            rowHeight={rowHeight}
            scrollX={scrollX}
            getImage={getImage}
            getPlainTitle={getPlainTitle}
            renderMeta={renderMeta}
            onOpenArticle={onOpenArticle}
            colors={colors}
            styles={styles}
            logoAffairage={logoAffairage}
          />
        )}
      />
    </View>
  );
}
