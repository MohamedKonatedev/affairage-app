import { Image } from "expo-image";
import React from "react";
import { type StyleProp, type ImageStyle } from "react-native";

import Logo from "@/assets/images/logo-affairage2.png";

type Props = {
  style?: StyleProp<ImageStyle>;
};

/**
 * Logo marque (même ressource partout) : décodage via expo-image, transition désactivée.
 */
export function AffairageBrandLogo({ style }: Props) {
  return (
    <Image
      source={Logo}
      style={style}
      contentFit="contain"
      transition={0}
      cachePolicy="memory-disk"
    />
  );
}
