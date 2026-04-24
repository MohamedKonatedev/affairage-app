import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import React, { useState } from "react";
import {
  Dimensions,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/* Noms = constants/typography.ts (littéraux = pas d’import au chargement). */
const FF_MAIN = "RobotoCondensed_700Bold";
const FF_EXCERPT = "Manrope_400Regular";

const { width: WIN_W, height: WIN_H } = Dimensions.get("window");

type Props = {
  displayName: string;
  email: string;
  avatarUrl?: string;
  loading?: boolean;
  colors: {
    primary: string;
    secondary: string;
    border: string;
    card: string;
    brandOrange: string;
  };
};

function AvatarZoomBody({
  uri,
  onClose,
  closeColor,
}: {
  uri: string;
  onClose: () => void;
  closeColor: string;
}) {
  const insets = useSafeAreaInsets();
  const imgW = Math.min(WIN_W - 32, 420);
  const imgH = Math.min(WIN_H * 0.52, 520);

  return (
    <View style={styles.zoomBackdrop}>
      <TouchableOpacity
        style={[styles.zoomCloseBtn, { top: 12 + insets.top }]}
        onPress={onClose}
        hitSlop={12}
        accessibilityLabel="Fermer"
        accessibilityRole="button"
      >
        <Ionicons name="close" size={30} color={closeColor} />
      </TouchableOpacity>
      {Platform.OS === "ios" ? (
        <ScrollView
          style={{ flex: 1, width: "100%" }}
          contentContainerStyle={styles.zoomScrollContent}
          maximumZoomScale={4}
          minimumZoomScale={1}
          centerContent
          bouncesZoom
          showsHorizontalScrollIndicator={false}
          showsVerticalScrollIndicator={false}
        >
          <Image
            source={{ uri }}
            style={{ width: imgW, height: imgH }}
            contentFit="contain"
            cachePolicy="memory-disk"
            transition={0}
          />
        </ScrollView>
      ) : (
        <View style={styles.zoomAndroidInner}>
          <Image
            source={{ uri }}
            style={{ width: imgW, height: imgH }}
            contentFit="contain"
            cachePolicy="memory-disk"
            transition={0}
          />
          <Text style={styles.zoomAndroidHint}>Fermez avec la croix en haut à droite.</Text>
        </View>
      )}
    </View>
  );
}

export default function AccountProfileHeader({
  displayName,
  email,
  avatarUrl,
  loading = false,
  colors,
}: Props) {
  const [avatarZoom, setAvatarZoom] = useState(false);
  const styles = createStyles(colors);

  if (loading) {
    return (
      <View style={styles.card}>
        <View style={styles.skeletonAvatar} />
        <View style={styles.skeletonLineLg} />
        <View style={styles.skeletonLineSm} />
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <LinearGradient
        colors={[
          `${colors.brandOrange}14`,
          `${colors.brandOrange}08`,
          `${colors.brandOrange}00`,
        ]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.gradientLayer}
      />
      <Pressable
        onPress={() => {
          if (avatarUrl) setAvatarZoom(true);
        }}
        style={({ pressed }) => [styles.avatarPress, { opacity: pressed && avatarUrl ? 0.88 : 1 }]}
        accessibilityLabel="Agrandir la photo de profil"
        accessibilityRole="button"
        disabled={!avatarUrl}
      >
        {avatarUrl ? (
          <Image
            source={{ uri: avatarUrl }}
            style={styles.avatar}
            contentFit="cover"
            cachePolicy="memory-disk"
            transition={0}
          />
        ) : (
          <View style={styles.avatar}>
            <Ionicons name="person" size={24} color={colors.secondary} />
          </View>
        )}
      </Pressable>
      <Text style={styles.name}>{displayName || "Utilisateur"}</Text>
      <Text style={styles.email}>{email || ""}</Text>
      <Modal
        visible={avatarZoom}
        transparent
        animationType="fade"
        onRequestClose={() => setAvatarZoom(false)}
      >
        {avatarUrl ? (
          <AvatarZoomBody
            uri={avatarUrl}
            onClose={() => setAvatarZoom(false)}
            closeColor="rgba(255,255,255,0.92)"
          />
        ) : null}
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  zoomBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.92)",
    justifyContent: "center",
    alignItems: "center",
  },
  zoomCloseBtn: {
    position: "absolute",
    right: 16,
    zIndex: 10,
    padding: 8,
  },
  zoomScrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 24,
  },
  zoomAndroidInner: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  zoomAndroidHint: {
    marginTop: 16,
    color: "rgba(255,255,255,0.65)",
    fontSize: 13,
    fontFamily: FF_EXCERPT,
  },
});

function createStyles(colors: Props["colors"]) {
  return StyleSheet.create({
    card: {
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.card,
      borderRadius: 20,
      paddingVertical: 22,
      paddingHorizontal: 18,
      alignItems: "center",
      marginBottom: 20,
      shadowColor: "#000",
      shadowOpacity: 0.08,
      shadowRadius: 14,
      shadowOffset: { width: 0, height: 6 },
      elevation: 4,
      position: "relative",
      overflow: "hidden",
    },
    gradientLayer: {
      ...StyleSheet.absoluteFillObject,
    },
    avatarPress: {
      marginBottom: 12,
    },
    avatar: {
      height: 80,
      width: 80,
      borderRadius: 40,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(255,255,255,0.04)",
    },
    name: {
      fontFamily: FF_MAIN,
      fontSize: 24,
      color: colors.primary,
      marginBottom: 5,
      textAlign: "center",
    },
    email: {
      fontFamily: FF_EXCERPT,
      fontSize: 14,
      color: colors.secondary,
      textAlign: "center",
    },
    skeletonAvatar: {
      width: 80,
      height: 80,
      borderRadius: 40,
      backgroundColor: colors.border,
      marginBottom: 14,
    },
    skeletonLineLg: {
      width: "72%",
      height: 18,
      borderRadius: 8,
      backgroundColor: colors.border,
      marginBottom: 10,
    },
    skeletonLineSm: {
      width: "55%",
      height: 14,
      borderRadius: 8,
      backgroundColor: colors.border,
    },
  });
}
