import AsyncStorage from "@react-native-async-storage/async-storage";

const HISTORY_KEY = "affairage_local_history_v1";
const AVATAR_KEY_PREFIX = "affairage_local_avatar_v1:";
let historyMemory = [];
const avatarMemory = new Map();

export async function pushLocalHistoryEntry(entry) {
  historyMemory = [
    entry,
    ...historyMemory.filter(
      (x) => !(x.articleId === entry.articleId && x.sourceId === entry.sourceId)
    ),
  ].slice(0, 120);
  try {
    const raw = await AsyncStorage.getItem(HISTORY_KEY);
    const list = raw ? JSON.parse(raw) : [];
    const next = [entry, ...list.filter((x) => !(x.articleId === entry.articleId && x.sourceId === entry.sourceId))].slice(0, 120);
    await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch {
    // ignore local cache failures
  }
}

export async function clearAllLocalHistory() {
  historyMemory = [];
  try {
    await AsyncStorage.removeItem(HISTORY_KEY);
  } catch {
    /* ignore */
  }
}

export async function getLocalHistoryEntries() {
  if (historyMemory.length > 0) return historyMemory;
  try {
    const raw = await AsyncStorage.getItem(HISTORY_KEY);
    const list = raw ? JSON.parse(raw) : [];
    if (Array.isArray(list)) {
      historyMemory = list;
      return list;
    }
    return [];
  } catch {
    return [];
  }
}

export async function removeLocalHistoryEntry(articleId, sourceId) {
  const sid = String(sourceId || "affairage").toLowerCase();
  const aid = String(articleId);
  historyMemory = historyMemory.filter(
    (x) => String(x.articleId) !== aid || String(x.sourceId).toLowerCase() !== sid
  );
  try {
    const raw = await AsyncStorage.getItem(HISTORY_KEY);
    const list = raw ? JSON.parse(raw) : [];
    if (Array.isArray(list)) {
      const next = list.filter(
        (x) => String(x.articleId) !== aid || String(x.sourceId).toLowerCase() !== sid
      );
      await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(next));
    }
  } catch {
    // ignore
  }
}

export async function setLocalAvatarForUser(userId, uri) {
  if (!userId) return;
  avatarMemory.set(String(userId), uri || "");
  try {
    await AsyncStorage.setItem(`${AVATAR_KEY_PREFIX}${userId}`, uri || "");
  } catch {
    // ignore
  }
}

export async function getLocalAvatarForUser(userId) {
  if (!userId) return "";
  const fromMemory = avatarMemory.get(String(userId));
  if (typeof fromMemory === "string" && fromMemory) return fromMemory;
  try {
    const value = (await AsyncStorage.getItem(`${AVATAR_KEY_PREFIX}${userId}`)) || "";
    if (value) avatarMemory.set(String(userId), value);
    return value;
  } catch {
    return "";
  }
}

