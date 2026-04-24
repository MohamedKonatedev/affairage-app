import { Linking, Platform } from "react-native";

import Constants from "expo-constants";

function androidPackage(): string {
  return (
    (Constants.expoConfig as { android?: { package?: string } } | null)?.android?.package ??
    "com.mohamedkonate1.affairageapp"
  );
}

function iosAppStoreNumericId(): string {
  const extra = (Constants.expoConfig as { extra?: { appStoreId?: string } } | null)?.extra;
  const id = extra?.appStoreId?.trim() ?? "";
  return /^\d+$/.test(id) ? id : "";
}

/**
 * Ouvre la fiche boutique (Play Store / App Store), pas le site web.
 * iOS : renseignez `expo.extra.appStoreId` (identifiant numérique App Store Connect).
 */
export async function openStoreListingForReview(): Promise<void> {
  if (Platform.OS === "android") {
    const pkg = androidPackage();
    const market = `market://details?id=${encodeURIComponent(pkg)}`;
    try {
      const ok = await Linking.canOpenURL(market);
      if (ok) {
        await Linking.openURL(market);
        return;
      }
    } catch {
      /* fallback https */
    }
    await Linking.openURL(
      `https://play.google.com/store/apps/details?id=${encodeURIComponent(pkg)}`
    );
    return;
  }

  const numericId = iosAppStoreNumericId();
  if (numericId) {
    const itms = `itms-apps://itunes.apple.com/app/id${numericId}?action=write-review`;
    try {
      await Linking.openURL(itms);
    } catch {
      await Linking.openURL(`https://apps.apple.com/app/id${numericId}`);
    }
    return;
  }

  const term = encodeURIComponent("Affairage.ci");
  await Linking.openURL(`https://apps.apple.com/search?term=${term}`);
}
