import { AUTH_CONFIG, makeAuthUrl } from "../auth/config";

export type UserFavoriteRow = {
  article_id: string;
  source_id: string;
  created_at?: string;
};

export type NewsletterExtras = {
  countries: string[];
  category_keys: string[];
  channel: "email" | "whatsapp";
  whatsapp: string;
};

export type UserPreferences = {
  followed_categories: string[];
  breaking_news: boolean;
  push_enabled: boolean;
  /** Pushes pour chaque nouvel article (type general côté serveur). */
  push_all_articles: boolean;
  /** Pushes pour contenu Côte d’Ivoire (tags / filtre serveur). */
  push_cote_ivoire: boolean;
  newsletter_marketing: boolean;
  newsletter_editorial: boolean;
  alert_frequency: "realtime" | "hourly" | "daily" | "weekly";
  alert_types: string[];
  newsletter_extras: NewsletterExtras;
};

export type DeviceRegistrationPayload = {
  push_token: string;
  device_type: "ios" | "android" | "web" | "unknown";
  device_name?: string;
};

export type UserProfile = {
  id: number;
  email: string;
  display_name: string;
  username: string;
  avatar_url?: string;
  first_name?: string;
  last_name?: string;
  phone?: string;
  country?: string;
};

export type UserSessionRow = {
  id: number;
  device_name: string;
  device_type: string;
  user_agent: string;
  ip_address: string;
  created_at: string;
  last_used_at: string;
  expires_at: string;
  is_current: boolean;
};

export type UserHistoryRow = {
  article_id: string;
  source_id: string;
  viewed_at?: string;
};

/**
 * JSON authentifié. `null` = pas de token, 401 ou 403 (ne pas lancer, ne pas bruit console).
 * Les autres codes HTTP lèvent `http_${status}`.
 */
async function authJson<T>(
  url: string,
  accessToken: string | null | undefined,
  init: RequestInit = {}
): Promise<T | null> {
  if (!accessToken) {
    return null;
  }
  const res = await fetch(url, {
    ...init,
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
      ...(init.headers ?? {}),
    },
  });
  if (res.status === 401 || res.status === 403) {
    return null;
  }
  if (!res.ok) {
    throw new Error(`http_${res.status}`);
  }
  const text = await res.text();
  if (!text.trim()) {
    return {} as T;
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

/**
 * POST/PUT/DELETE : true = 2xx, false = 401/403/sans token (silencieux).
 */
async function authRequest(
  url: string,
  accessToken: string | null | undefined,
  init: RequestInit = {}
): Promise<boolean> {
  if (!accessToken) {
    return false;
  }
  const res = await fetch(url, {
    ...init,
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
      ...(init.headers ?? {}),
    },
  });
  if (res.status === 401 || res.status === 403) {
    return false;
  }
  if (!res.ok) {
    throw new Error(`http_${res.status}`);
  }
  return true;
}

export async function getServerFavorites(
  accessToken: string
): Promise<UserFavoriteRow[] | null> {
  const data = await authJson<{ items?: UserFavoriteRow[] }>(
    makeAuthUrl("/wp-json/affairage/v1/favorites"),
    accessToken
  );
  if (data == null) return null;
  return Array.isArray(data?.items) ? data.items : [];
}

export async function addServerFavorite(
  accessToken: string,
  articleId: string,
  sourceId: string
): Promise<boolean> {
  return authRequest(
    makeAuthUrl("/wp-json/affairage/v1/favorites"),
    accessToken,
    {
      method: "POST",
      body: JSON.stringify({
        article_id: articleId,
        source_id: sourceId,
      }),
    }
  );
}

export async function deleteServerFavorite(
  accessToken: string,
  articleId: string,
  sourceId?: string
): Promise<boolean> {
  const qs = sourceId ? `?source_id=${encodeURIComponent(sourceId)}` : "";
  return authRequest(
    makeAuthUrl(`/wp-json/affairage/v1/favorites/${encodeURIComponent(articleId)}${qs}`),
    accessToken,
    { method: "DELETE" }
  );
}

export async function getServerPreferences(
  accessToken: string
): Promise<UserPreferences | null> {
  const data = await authJson<{ preferences?: UserPreferences }>(
    makeAuthUrl("/wp-json/affairage/v1/preferences"),
    accessToken
  );
  if (data == null) {
    return null;
  }
  const raw = data.preferences;
  if (!raw) {
    return {
      followed_categories: [],
      breaking_news: true,
      push_enabled: true,
      push_all_articles: true,
      push_cote_ivoire: true,
      newsletter_marketing: false,
      newsletter_editorial: true,
      alert_frequency: "realtime",
      alert_types: ["breaking", "category", "digest"],
      newsletter_extras: {
        countries: [],
        category_keys: [],
        channel: "email",
        whatsapp: "",
      },
    };
  }
  return normalizeUserPreferences(raw);
}

function normalizeUserPreferences(p: Partial<UserPreferences>): UserPreferences {
  const ex = p.newsletter_extras;
  return {
    followed_categories: Array.isArray(p.followed_categories) ? p.followed_categories : [],
    breaking_news: p.breaking_news !== false,
    push_enabled: p.push_enabled !== false,
    push_all_articles: p.push_all_articles !== false,
    push_cote_ivoire: p.push_cote_ivoire !== false,
    newsletter_marketing: !!p.newsletter_marketing,
    newsletter_editorial: p.newsletter_editorial !== false,
    alert_frequency:
      p.alert_frequency === "hourly" ||
      p.alert_frequency === "daily" ||
      p.alert_frequency === "weekly"
        ? p.alert_frequency
        : "realtime",
    alert_types: Array.isArray(p.alert_types) && p.alert_types.length
      ? p.alert_types
      : ["breaking", "category", "digest"],
    newsletter_extras: {
      countries: Array.isArray(ex?.countries) ? ex.countries : [],
      category_keys: Array.isArray(ex?.category_keys) ? ex.category_keys : [],
      channel: ex?.channel === "whatsapp" ? "whatsapp" : "email",
      whatsapp: typeof ex?.whatsapp === "string" ? ex.whatsapp : "",
    },
  };
}

export async function putServerPreferences(
  accessToken: string,
  payload: UserPreferences
): Promise<UserPreferences | null> {
  const data = await authJson<{ preferences?: UserPreferences }>(
    makeAuthUrl("/wp-json/affairage/v1/preferences"),
    accessToken,
    {
      method: "PUT",
      body: JSON.stringify(payload),
    }
  );
  if (data == null) {
    return null;
  }
  return data.preferences ?? payload;
}

export async function registerServerDevice(
  accessToken: string,
  payload: DeviceRegistrationPayload
): Promise<boolean> {
  return authRequest(
    makeAuthUrl("/wp-json/affairage/v1/devices/register"),
    accessToken,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

export async function unregisterServerDevice(
  accessToken: string,
  pushToken: string
): Promise<void> {
  await authRequest(
    makeAuthUrl("/wp-json/affairage/v1/devices/unregister"),
    accessToken,
    {
      method: "POST",
      body: JSON.stringify({ push_token: pushToken }),
    }
  );
}

async function publicJson(url: string, body: unknown): Promise<void> {
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(`http_${res.status}`);
  }
}

/** Push sans compte (enregistré côté serveur avec user_id = 0). */
export async function registerPublicDevice(payload: DeviceRegistrationPayload): Promise<void> {
  await publicJson(makeAuthUrl("/wp-json/affairage/v1/devices/register-public"), payload);
}

export async function unregisterPublicDevice(pushToken: string): Promise<void> {
  await publicJson(makeAuthUrl("/wp-json/affairage/v1/devices/unregister-public"), {
    push_token: pushToken,
  });
}

export async function getServerProfile(
  accessToken: string
): Promise<UserProfile | null> {
  const data = await authJson<{ profile?: UserProfile }>(
    makeAuthUrl("/wp-json/affairage/v1/profile"),
    accessToken
  );
  if (data == null) {
    return null;
  }
  if (!data.profile) throw new Error("profile_missing");
  return data.profile;
}

export async function putServerProfile(
  accessToken: string,
  payload: {
    display_name?: string;
    avatar_url?: string;
    first_name?: string;
    last_name?: string;
    phone?: string;
    country?: string;
  }
): Promise<UserProfile | null> {
  const data = await authJson<{ profile?: UserProfile }>(
    makeAuthUrl("/wp-json/affairage/v1/profile"),
    accessToken,
    {
      method: "PUT",
      body: JSON.stringify(payload),
    }
  );
  if (data == null) {
    return null;
  }
  if (!data.profile) throw new Error("profile_missing");
  return data.profile;
}

export async function uploadServerAvatar(
  accessToken: string,
  imageBase64: string,
  mimeType: string
): Promise<UserProfile | null> {
  const data = await authJson<{ profile?: UserProfile }>(
    makeAuthUrl("/wp-json/affairage/v1/profile/avatar"),
    accessToken,
    {
      method: "POST",
      body: JSON.stringify({
        image_base64: imageBase64,
        mime_type: mimeType,
      }),
    }
  );
  if (data == null) {
    return null;
  }
  if (!data.profile) throw new Error("profile_missing");
  return data.profile;
}

export async function changeServerPassword(
  accessToken: string,
  payload: { current_password: string; new_password: string }
): Promise<boolean> {
  return authRequest(
    makeAuthUrl("/wp-json/affairage/v1/profile/change-password"),
    accessToken,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

export async function getServerSessions(
  accessToken: string
): Promise<UserSessionRow[] | null> {
  const data = await authJson<{ items?: UserSessionRow[] }>(
    makeAuthUrl("/wp-json/affairage/v1/auth/sessions"),
    accessToken
  );
  if (data == null) {
    return null;
  }
  return Array.isArray(data.items) ? data.items : [];
}

export async function revokeServerSession(
  accessToken: string,
  sessionId: number
): Promise<void> {
  await authRequest(
    makeAuthUrl(`/wp-json/affairage/v1/auth/sessions/${sessionId}`),
    accessToken,
    { method: "DELETE" }
  );
}

export async function getServerHistory(
  accessToken: string
): Promise<UserHistoryRow[] | null> {
  const data = await authJson<{ items?: UserHistoryRow[] }>(
    makeAuthUrl("/wp-json/affairage/v1/history"),
    accessToken
  );
  if (data == null) {
    return null;
  }
  return Array.isArray(data.items) ? data.items : [];
}

export async function addServerHistory(
  accessToken: string,
  articleId: string,
  sourceId: string
): Promise<void> {
  await authRequest(
    makeAuthUrl("/wp-json/affairage/v1/history"),
    accessToken,
    {
      method: "POST",
      body: JSON.stringify({
        article_id: articleId,
        source_id: sourceId,
      }),
    }
  );
}

export async function deleteServerHistory(
  accessToken: string,
  articleId: string,
  sourceId: string
): Promise<void> {
  const qs = `?source_id=${encodeURIComponent(sourceId)}`;
  await authRequest(
    makeAuthUrl(`/wp-json/affairage/v1/history/${encodeURIComponent(articleId)}${qs}`),
    accessToken,
    { method: "DELETE" }
  );
}

export async function deleteServerAccount(
  accessToken: string,
  currentPassword: string
): Promise<boolean> {
  return authRequest(
    makeAuthUrl("/wp-json/affairage/v1/profile/delete-account"),
    accessToken,
    {
      method: "POST",
      body: JSON.stringify({ current_password: currentPassword }),
    }
  );
}

