import Constants from "expo-constants";
import { Linking, Platform } from "react-native";

function androidPackage(): string {
  return (
    (Constants.expoConfig as { android?: { package?: string } } | null)?.android?.package ??
    "com.mohamedkonate1.affairageapp"
  );
}

/**
 * Ouvre les réglages de l’app sur l’appareil (notifications, etc.), comme les apps presse (ex. actu.fr).
 */
export async function openAppNotificationSettings(): Promise<void> {
  if (Platform.OS === "android") {
    const pkg = androidPackage();
    try {
      await Linking.sendIntent("android.settings.APP_NOTIFICATION_SETTINGS", [
        { key: "android.provider.extra.APP_PACKAGE", value: pkg },
      ]);
      return;
    } catch {
      /* fallback fiche appli */
    }
    try {
      await Linking.openSettings();
    } catch {
      /* ignore */
    }
    return;
  }
  if (Platform.OS === "ios") {
    try {
      await Linking.openSettings();
      return;
    } catch {
      /* ignore */
    }
    try {
      await Linking.openURL("app-settings:");
    } catch {
      /* ignore */
    }
    return;
  }
  try {
    await Linking.openSettings();
  } catch {
    /* ignore */
  }
}
