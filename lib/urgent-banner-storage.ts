import { safeGetItem, safeRemoveItem, safeSetItem } from "./safe-async-storage";

const KEY = "@affairage/last_urgent_banner";
const DISMISSED_KEY = "@affairage/urgent_banner_dismissed_sig";

/** Durée max d’affichage du bandeau (fermeture manuelle possible avant). */
export const BANNER_TTL_MS = 10 * 60 * 1000;

/** Médias pour lesquels le bandeau « URGENT » s’applique (titre avec « urgent » + push avec `sourceId`). */
export const URGENT_BANNER_MEDIA_SOURCE_IDS = ["affairage", "europeactu", "sportplus"] as const;

export function isUrgentBannerMediaSource(sourceId: string): boolean {
  const s = String(sourceId).trim().toLowerCase();
  return (URGENT_BANNER_MEDIA_SOURCE_IDS as readonly string[]).includes(s);
}

/** Mot « urgent » seul (ex. « URGENT », « Urgent : ») — pas « urgente » / « urgences ». */
export function urgentBannerTextHasUrgentWord(text: string): boolean {
  const s = String(text).normalize("NFC");
  return /\S/.test(s) && /\burgent\b/i.test(s);
}

/** Données Expo / APNs : parfois `data` est une string JSON, ou des champs sont sous `body`. */
export function coerceExpoNotificationData(raw: unknown): Record<string, unknown> | undefined {
  let obj: Record<string, unknown> | undefined;
  if (raw == null) return undefined;
  if (typeof raw === "string") {
    const t = raw.trim();
    if (!t) return undefined;
    try {
      const p = JSON.parse(t) as unknown;
      if (p && typeof p === "object" && !Array.isArray(p)) obj = p as Record<string, unknown>;
    } catch {
      return undefined;
    }
  } else if (typeof raw === "object" && !Array.isArray(raw)) {
    obj = raw as Record<string, unknown>;
  }
  if (!obj) return undefined;
  const inner = obj.body;
  if (inner && typeof inner === "object" && !Array.isArray(inner)) {
    return { ...obj, ...(inner as Record<string, unknown>) };
  }
  return obj;
}

export type UrgentBannerPayload = {
  /** Titre d’article (décodé), sert à la détection / signature. */
  title: string;
  /** Titre d’affichage dans le bandeau (sans “urgent“ / “urgence“). */
  headline: string;
  /** Extrait (non affiché dans le bandeau, conservé pour signature / rétrocompat). */
  body: string;
  postId?: string;
  sourceId: string;
  receivedAt: number;
  /** Présent si le push d’origine avait `data.type` (ex. breaking). */
  pushType?: string;
};

/** Titre d’article pour le bandeau : retirer le mot _urgent_ (et variantes) pour l’affichage. */
export function formatUrgentBannerHeadline(articleTitle: string): string {
  if (!articleTitle) return "";
  let s = articleTitle
    .replace(/^\s*[\[(]?\s*URGENT\s*[\])]?\s*[-–—:|·]\s*/gi, "")
    .replace(/^\s*URGENT\s*[:.\s-–—]+\s*/gi, "")
    .replace(/\b(urgent|urgence|urgences)\b/gi, "")
    .replace(/\s{2,}/g, " ")
    .replace(/^\s*[-–—|·:]\s*|\s*[-–—|·:]\s*$/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
  return s;
}

function parseStored(raw: string | null): UrgentBannerPayload | null {
  if (!raw) return null;
  try {
    const o = JSON.parse(raw) as UrgentBannerPayload;
    if (!o || typeof o.title !== "string" || typeof o.receivedAt !== "number") {
      return null;
    }
    if (Date.now() - o.receivedAt > BANNER_TTL_MS) return null;
    const title = o.title;
    return {
      title,
      headline: (() => {
        if (typeof o.headline === "string" && o.headline.trim()) {
          return o.headline;
        }
        const h = formatUrgentBannerHeadline(typeof title === "string" ? title : "");
        return h.trim() || "…";
      })(),
      body: typeof o.body === "string" ? o.body : "",
      postId: o.postId != null && String(o.postId) !== "" ? String(o.postId) : undefined,
      sourceId: typeof o.sourceId === "string" && o.sourceId ? o.sourceId : "affairage",
      receivedAt: o.receivedAt,
      pushType: typeof o.pushType === "string" ? o.pushType : undefined,
    };
  } catch {
    return null;
  }
}

export async function loadUrgentBanner(): Promise<UrgentBannerPayload | null> {
  return parseStored(await safeGetItem(KEY));
}

export async function saveUrgentBanner(p: UrgentBannerPayload): Promise<void> {
  await safeSetItem(KEY, JSON.stringify(p));
}

export async function clearUrgentBanner(): Promise<void> {
  await safeRemoveItem(KEY);
}

/** Identifie un bandeau pour ne pas le réafficher après fermeture / retour en app. */
export function urgentBannerSignature(p: UrgentBannerPayload): string {
  return [
    p.sourceId,
    p.postId != null && String(p.postId) !== "" ? String(p.postId) : "",
    p.title.trim(),
    p.body.trim(),
  ].join("\u001f");
}

export async function loadUrgentBannerDismissedSignature(): Promise<string | null> {
  return safeGetItem(DISMISSED_KEY);
}

export async function saveUrgentBannerDismissedSignature(sig: string): Promise<void> {
  await safeSetItem(DISMISSED_KEY, sig);
}

export async function clearUrgentBannerDismissedSignature(): Promise<void> {
  await safeRemoveItem(DISMISSED_KEY);
}

export function isUrgentTitle(title: string, body: string): boolean {
  return urgentBannerTextHasUrgentWord(`${title}\n${body}`);
}

/** Payload WP/Expo : brèves = `data.type: "breaking"`, le titre d’article ne contient pas "URGENT". */
export function isUrgentFromPushData(data: unknown): boolean {
  const o = coerceExpoNotificationData(data);
  if (!o) return false;
  const type = o.type;
  if (typeof type === "string" && type.toLowerCase() === "breaking") return true;
  if (type === "urgent" || o.urgent === true || o.isUrgent === true) return true;
  return false;
}

export function isUrgentPayloadFresh(p: UrgentBannerPayload | null | undefined): boolean {
  if (!p || typeof p.receivedAt !== "number" || !Number.isFinite(p.receivedAt)) return false;
  return Date.now() - p.receivedAt <= BANNER_TTL_MS;
}
