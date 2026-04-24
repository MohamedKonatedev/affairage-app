import * as SecureStore from "expo-secure-store";

import { safeGetItem, safeRemoveItem, safeSetItem } from "../../../lib/safe-async-storage";
import type { AuthSession } from "../contracts";

const SESSION_KEY = "@affairage/auth_session_v2";

async function secureGet(key: string) {
  try {
    return await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}

async function secureSet(key: string, value: string) {
  try {
    await SecureStore.setItemAsync(key, value);
    return true;
  } catch {
    return false;
  }
}

async function secureDelete(key: string) {
  try {
    await SecureStore.deleteItemAsync(key);
    return true;
  } catch {
    return false;
  }
}

export async function readStoredSession(): Promise<AuthSession | null> {
  const raw = (await secureGet(SESSION_KEY)) ?? (await safeGetItem(SESSION_KEY));
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthSession;
  } catch {
    return null;
  }
}

export async function writeStoredSession(session: AuthSession | null) {
  if (!session) {
    const deleted = await secureDelete(SESSION_KEY);
    if (!deleted) await safeRemoveItem(SESSION_KEY);
    return;
  }
  const raw = JSON.stringify(session);
  const saved = await secureSet(SESSION_KEY, raw);
  if (!saved) await safeSetItem(SESSION_KEY, raw);
}

