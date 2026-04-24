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
/** Espacement entre cartes PEOPLE (le scale s’applique à toute la carte). */
const H_GAP = 20;

const AnimatedFlatList = Animated.createAnimatedComponent(FlatList);

function PeopleItem({
  item,
  itemCenterX,
  itemTotal,
  cardWidth,
  scrollX,
  getImage,
  getPlainTitle,
  renderMeta,
  onOpenArticle,
  colors,
  styles,
  logoAffairage,
}) {
  const aStyle = useAnimatedStyle(() => {
    "worklet";
    const centerViewport = scrollX.value + VIEW_W / 2;
    const dist = Math.abs(itemCenterX - centerViewport);
    const scale = interpolate(
      dist,
      [0, itemTotal * 0.4, itemTotal * 0.85, itemTotal * 1.45],
      [1.1, 1, 0.9, 0.86],
      Extrapolation.CLAMP
    );
    return {
      transform: [{ scale }],
      zIndex: scale >= 1.02 ? 2 : 1,
    };
  }, [itemCenterX, itemTotal]);

  return (
    <Animated.View
      style={[
        { width: itemTotal, alignItems: "center", paddingBottom: 6 },
        aStyle,
      ]}
    >
      <TouchableOpacity
        style={[{ width: cardWidth, alignItems: "stretch", paddingBottom: 4 }]}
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
  );
}

/**
 * Carrousel PEOPLE : la carte proche du centre de l’écran est la plus grande (zoom).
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
  const itemCenterX = (i) => leftPad + i * itemTotal + cardWidth / 2;

  return (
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
      contentContainerStyle={{
        paddingLeft: leftPad,
        paddingRight: leftPad,
        paddingTop: 8,
        paddingBottom: 20,
      }}
      renderItem={({ item, index }) => (
        <PeopleItem
          item={item}
          itemCenterX={itemCenterX(index)}
          itemTotal={itemTotal}
          cardWidth={cardWidth}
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
  );
}
