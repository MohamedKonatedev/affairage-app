import { wpGetJson } from "../services/api/wp-client";

const idToName = new Map<number, string>();

type WpPostLike = {
  _embedded?: { "wp:term"?: { id?: number; name?: string; taxonomy?: string }[][] };
  categories?: (number | string)[];
};

export function getCachedCategoryName(id: number): string | undefined {
  return idToName.get(id);
}

function registerName(id: number, name: string) {
  const n = name?.trim();
  if (id > 0 && n) idToName.set(id, n);
}

/** Enregistre les noms depuis `wp:term` (quand l’API les fournit). */
export function ingestCategoryTermsFromPosts(posts: WpPostLike[] | null | undefined): void {
  if (!Array.isArray(posts) || !posts.length) return;
  for (const p of posts) {
    const buckets = p?._embedded?.["wp:term"];
    if (!buckets) continue;
    for (const bucket of buckets) {
      if (!Array.isArray(bucket)) continue;
      for (const term of bucket) {
        if (term?.taxonomy === "category" && term.id != null && term.name) {
          const n = Number(term.id);
          if (Number.isFinite(n) && n > 0) registerName(n, term.name);
        }
      }
    }
  }
}

const CHUNK = 100;

/**
 * Remplit le cache des noms de catégorie pour les IDs présents sur les posts
 * mais absents de `_embedded` (cas fréquent côté WordPress / plugins).
 */
export async function fetchMissingCategoryNamesForPosts(
  posts: WpPostLike[] | null | undefined,
  locale?: string
): Promise<void> {
  if (!Array.isArray(posts) || !posts.length) return;
  ingestCategoryTermsFromPosts(posts);
  const needed: number[] = [];
  for (const p of posts) {
    for (const raw of p?.categories || []) {
      const id = Number(raw);
      if (!Number.isFinite(id) || id <= 0) continue;
      if (!idToName.has(id) && !needed.includes(id)) {
        needed.push(id);
      }
    }
  }
  if (needed.length === 0) return;

  const run = (async () => {
    for (let i = 0; i < needed.length; i += CHUNK) {
      const include = needed.slice(i, i + CHUNK);
      try {
        const params: Record<string, string | number> = {
          include: include.join(","),
          per_page: CHUNK,
        };
        if (locale) params.lang = locale;
        const cats = await wpGetJson<{ id: number; name: string }[]>("/wp-json/wp/v2/categories", params);
        for (const c of cats || []) {
          if (c?.id && c.name) registerName(c.id, c.name);
        }
      } catch {
        /* ignore : affichage reprendra via catDefault si besoin */
      }
    }
  })();

  await run;
}

export const ensureCategoryLabelCacheForPosts = fetchMissingCategoryNamesForPosts;

type LabelCachePayload = {
  homePosts?: WpPostLike[];
  featured?: WpPostLike;
  continuousPosts?: WpPostLike[];
  categorySectionsData?: Record<string, { featured?: WpPostLike; grid?: WpPostLike[] } | null | undefined>;
  peoplePosts?: WpPostLike[];
  extraCarouselsData?: Record<string, WpPostLike[] | undefined>;
  editorDeckPosts?: WpPostLike[];
  mostReadPosts?: WpPostLike[];
};

export function collectPostsForCategoryLabelCache(payload: LabelCachePayload): WpPostLike[] {
  const out: WpPostLike[] = [];
  const p = payload;
  if (Array.isArray(p.homePosts)) out.push(...p.homePosts);
  if (p.featured) out.push(p.featured);
  if (Array.isArray(p.continuousPosts)) out.push(...p.continuousPosts);
  if (p.categorySectionsData && typeof p.categorySectionsData === "object") {
    for (const block of Object.values(p.categorySectionsData)) {
      if (block?.featured) out.push(block.featured);
      if (Array.isArray(block?.grid)) out.push(...block.grid);
    }
  }
  if (Array.isArray(p.peoplePosts)) out.push(...p.peoplePosts);
  if (p.extraCarouselsData && typeof p.extraCarouselsData === "object") {
    for (const arr of Object.values(p.extraCarouselsData)) {
      if (Array.isArray(arr)) out.push(...arr);
    }
  }
  if (Array.isArray(p.editorDeckPosts)) out.push(...p.editorDeckPosts);
  if (Array.isArray(p.mostReadPosts)) out.push(...p.mostReadPosts);
  return out;
}
