import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import Constants from "expo-constants";
import { safeGetItem, safeSetItem } from "../../lib/safe-async-storage";

import {
  getServerPreferences,
  registerPublicDevice,
  registerServerDevice,
  unregisterPublicDevice,
  unregisterServerDevice,
} from "./user-data";

let lastToken: string | null = null;
const PUSH_TOKEN_CACHE_KEY = "@affairage/push_token_cache";

/** Préférence locale : l’utilisateur a activé les notifs sans compte. */
export const GUEST_PUSH_PREF_KEY = "@affairage/guest_push_enabled";

export type PushPermissionStatus = "granted" | "denied" | "undetermined";
export type PushRegistrationResult =
  | { ok: true; token: string }
  | {
      ok: false;
      reason:
        | "permission_denied"
        | "not_device"
        | "token_unavailable"
        | "disabled_by_preferences"
        | "unauthorized";
    };

function getProjectId(): string | undefined {
  const fromExpoConfig = (Constants.expoConfig as any)?.extra?.eas?.projectId;
  if (typeof fromExpoConfig === "string" && fromExpoConfig) return fromExpoConfig;
  const fromEasConfig = (Constants as any)?.easConfig?.projectId;
  if (typeof fromEasConfig === "string" && fromEasConfig) return fromEasConfig;
  return undefined;
}

export async function getPushPermissionStatus(): Promise<PushPermissionStatus> {
  const p = await Notifications.getPermissionsAsync();
  if (p.status === "granted") return "granted";
  if (p.status === "denied") return "denied";
  return "undetermined";
}

export async function getPushToken(options?: {
  requestPermission?: boolean;
}): Promise<string | null> {
  const requestPermission = !!options?.requestPermission;
  if (lastToken) return lastToken;
  const cached = await safeGetItem(PUSH_TOKEN_CACHE_KEY);
  if (cached) {
    lastToken = cached;
    return cached;
  }
  if (!Device.isDevice) return null;
  const { status: existing } = await Notifications.getPermissionsAsync();
  let finalStatus = existing;
  if (existing !== "granted" && requestPermission) {
    const req = await Notifications.requestPermissionsAsync();
    finalStatus = req.status;
  }
  if (finalStatus !== "granted") return null;
  const projectId = getProjectId();
  if (!projectId) return null;
  const token = await Notifications.getExpoPushTokenAsync({ projectId });
  lastToken = token.data ?? null;
  if (lastToken) {
    await safeSetItem(PUSH_TOKEN_CACHE_KEY, lastToken);
  }
  return lastToken;
}

export async function registerPushDevice(
  accessToken: string,
  options?: {
    requestPermission?: boolean;
  }
): Promise<PushRegistrationResult> {
  const token = await getPushToken({ requestPermission: !!options?.requestPermission });
  if (!Device.isDevice) return { ok: false, reason: "not_device" };
  if (!token) {
    const status = await getPushPermissionStatus();
    if (status !== "granted") return { ok: false, reason: "permission_denied" };
    return { ok: false, reason: "token_unavailable" };
  }
  const registered = await registerServerDevice(accessToken, {
    push_token: token,
    device_type: Device.osName?.toLowerCase().includes("ios")
      ? "ios"
      : Device.osName?.toLowerCase().includes("android")
        ? "android"
        : "unknown",
    device_name: Device.deviceName ?? undefined,
  });
  if (!registered) {
    return { ok: false, reason: "unauthorized" };
  }
  await safeSetItem(GUEST_PUSH_PREF_KEY, "0");
  return { ok: true, token };
}

export async function unregisterPushDevice(accessToken: string): Promise<void> {
  const token = lastToken ?? (await safeGetItem(PUSH_TOKEN_CACHE_KEY));
  if (!token) return;
  await unregisterServerDevice(accessToken, token);
}

/** Notifs push sans compte (même jeton Expo, enregistrement public sur l’API). */
export async function registerGuestPushDevice(options?: {
  requestPermission?: boolean;
}): Promise<PushRegistrationResult> {
  const token = await getPushToken({ requestPermission: !!options?.requestPermission });
  if (!Device.isDevice) return { ok: false, reason: "not_device" };
  if (!token) {
    const status = await getPushPermissionStatus();
    if (status !== "granted") return { ok: false, reason: "permission_denied" };
    return { ok: false, reason: "token_unavailable" };
  }
  try {
    await registerPublicDevice({
      push_token: token,
      device_type: Device.osName?.toLowerCase().includes("ios")
        ? "ios"
        : Device.osName?.toLowerCase().includes("android")
          ? "android"
          : "unknown",
      device_name: Device.deviceName ?? undefined,
    });
  } catch {
    return { ok: false, reason: "token_unavailable" };
  }
  await safeSetItem(GUEST_PUSH_PREF_KEY, "1");
  return { ok: true, token };
}

export async function unregisterGuestPushDevice(): Promise<void> {
  const token = lastToken ?? (await safeGetItem(PUSH_TOKEN_CACHE_KEY));
  if (token) {
    await unregisterPublicDevice(token).catch(() => undefined);
  }
  await safeSetItem(GUEST_PUSH_PREF_KEY, "0");
}

export async function syncPushDeviceWithPreferences(
  accessToken: string,
  options?: { requestPermission?: boolean }
): Promise<PushRegistrationResult> {
  const prefs = await getServerPreferences(accessToken).catch(() => null);
  if (prefs == null) {
    return { ok: false, reason: "unauthorized" };
  }
  if (prefs && !prefs.push_enabled) {
    const token = lastToken ?? (await safeGetItem(PUSH_TOKEN_CACHE_KEY));
    await unregisterPushDevice(accessToken).catch(() => undefined);
    if (token) {
      await unregisterPublicDevice(token).catch(() => undefined);
    }
    await safeSetItem(GUEST_PUSH_PREF_KEY, "0");
    return { ok: false, reason: "disabled_by_preferences" };
  }
  return registerPushDevice(accessToken, options);
}

