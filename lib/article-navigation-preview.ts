const MAX_ENTRIES = 36;

type Entry = { post: unknown; at: number };

function cacheKey(sourceId: string, postId: string, locale: string) {
  return `${String(sourceId).toLowerCase()}:${String(postId)}:${locale}`;
}

const store = new Map<string, Entry>();

export function clearArticlePreviewNavigationCache() {
  store.clear();
}

function trimStore() {
  while (store.size > MAX_ENTRIES) {
    const first = store.keys().next().value as string | undefined;
    if (first === undefined) break;
    store.delete(first);
  }
}

function stripTags(s: string) {
  return s.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function plainTitleFromPost(post: Record<string, unknown>): string {
  const t = post.title;
  if (t && typeof t === "object" && "rendered" in t) {
    return stripTags(String((t as { rendered?: string }).rendered || ""));
  }
  if (typeof t === "string") return stripTags(t);
  return "";
}

function imageFromPost(post: Record<string, unknown>): string {
  const embedded = post._embedded as
    | { "wp:featuredmedia"?: Array<{ source_url?: string; media_details?: { sizes?: Record<string, { source_url?: string }> } }> }
    | undefined;
  const media = embedded?.["wp:featuredmedia"]?.[0];
  const sizes = media?.media_details?.sizes;
  const src =
    sizes?.medium_large?.source_url ||
    sizes?.large?.source_url ||
    media?.source_url ||
    (post.jetpack_featured_media_url as string | undefined) ||
    (post.featured_media_url as string | undefined) ||
    (post.featured_image_src as string | undefined) ||
    "";
  return typeof src === "string" ? src.trim() : "";
}

/**
 * Données liste WP suffisantes pour afficher l’article sans écran « chargement »
 * (titre + texte article ou extrait).
 */
export function isArticlePreviewReadyForInstantRender(
  p: unknown,
  expectedPostId: string
): p is Record<string, unknown> {
  if (!p || typeof p !== "object") return false;
  const post = p as Record<string, unknown>;
  const id = Number(post.id);
  if (!Number.isFinite(id) || String(id) !== String(expectedPostId)) return false;
  if (plainTitleFromPost(post).length < 2) return false;
  const content =
    post.content &&
    typeof post.content === "object" &&
    "rendered" in post.content
      ? String((post.content as { rendered?: string }).rendered || "")
      : "";
  const excerpt =
    post.excerpt &&
    typeof post.excerpt === "object" &&
    "rendered" in post.excerpt
      ? String((post.excerpt as { rendered?: string }).rendered || "")
      : "";
  const c = stripTags(content).length;
  const e = stripTags(excerpt).length;
  const hasImage = imageFromPost(post).length > 0;
  // Rendu instantané agressif: dès qu'on a un vrai titre, on affiche.
  // Le réseau mettra ensuite à jour le contenu complet en arrière-plan.
  if (plainTitleFromPost(post).length >= 2) return true;
  return c >= 24 || e >= 24 || hasImage;
}

export function stashArticlePreviewForNavigation(
  sourceId: string,
  postId: string | number,
  locale: string,
  post: unknown
): void {
  if (post == null || postId == null || postId === "") return;
  const k = cacheKey(sourceId, String(postId), locale);
  store.set(k, { post, at: Date.now() });
  trimStore();
}

export function peekArticlePreviewForNavigation(
  sourceId: string,
  postId: string,
  locale: string
): unknown | null {
  const e = store.get(cacheKey(sourceId, postId, locale));
  return e?.post ?? null;
}

export function clearArticlePreviewForNavigation(
  sourceId: string,
  postId: string,
  locale: string
): void {
  store.delete(cacheKey(sourceId, postId, locale));
}
