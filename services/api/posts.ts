import {
  CATEGORY_SECTIONS,
  CONTINUOUS_TAG_ID,
  EXTRA_CAROUSEL_SECTIONS,
  FEATURED_TAG_ID,
  PEOPLE_CATEGORY_ID,
} from "../../constants/categories";
import { WP_SOURCES, getWpSourceById, tagPostWithSource, type WpSourceId } from "../../constants/sources";
import { fetchCategoryChildrenIds } from "./categories";
import { wpGetJson } from "./wp-client";

type WpPost = {
  id: number;
  date?: string;
  tags?: number[];
  categories?: number[];
};

export async function fetchHomeFeed() {
  const data = await wpGetJson<WpPost[]>("/wp-json/wp/v2/posts", {
    _embed: true,
    per_page: 40,
  });
  const posts = Array.isArray(data) ? data : [];
  const featured = posts.find((p) => p.tags?.includes(FEATURED_TAG_ID)) ?? posts[0] ?? null;
  return { posts, featured };
}

/** Même filtre que l’accueil : tag « en continu », exclut l’article à la une. */
export function sliceContinuousFromHomePosts(
  posts: unknown[] | null | undefined,
  featured: { id?: number } | null | undefined
): WpPost[] {
  const list = Array.isArray(posts) ? posts : [];
  const fid = featured?.id;
  return list
    .filter(
      (p) =>
        (p as WpPost)?.tags?.includes(CONTINUOUS_TAG_ID) &&
        (!fid || (p as WpPost).id !== fid)
    )
    .slice(0, 10) as WpPost[];
}

export async function fetchContinuousPosts(featuredPostId?: number) {
  const data = await wpGetJson<WpPost[]>("/wp-json/wp/v2/posts", {
    _embed: true,
    per_page: 40,
  });
  const posts = Array.isArray(data) ? data : [];
  return sliceContinuousFromHomePosts(posts, featuredPostId ? { id: featuredPostId } : null);
}

function localDayStartIso(): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

function sortByCommentCountDesc(posts: any[]): any[] {
  return [...posts].sort((a, b) => (Number(b?.comment_count) || 0) - (Number(a?.comment_count) || 0));
}

/** Les articles les plus commentés (proxy « les plus lus ») — classement global. */
export async function fetchMostReadPosts(perPage = 5): Promise<any[]> {
  try {
    const data = await wpGetJson<any[]>("/wp-json/wp/v2/posts", {
      _embed: true,
      per_page: perPage,
      orderby: "comment_count",
      order: "desc",
    });
    if (Array.isArray(data) && data.length) return data.slice(0, perPage);
  } catch {
    /* fallback */
  }
  const data = await wpGetJson<any[]>("/wp-json/wp/v2/posts", {
    _embed: true,
    per_page: 40,
  });
  const posts = Array.isArray(data) ? data : [];
  return sortByCommentCountDesc(posts).slice(0, perPage);
}

/**
 * Sélection rédaction : articles publiés depuis minuit (local), triés par engagement (commentaires).
 * Si peu de contenu « aujourd’hui », repli sur le top global (même logique que les plus lus).
 */
export async function fetchEditorSelectionPosts(perPage = 5): Promise<any[]> {
  const after = localDayStartIso();
  try {
    const data = await wpGetJson<any[]>("/wp-json/wp/v2/posts", {
      _embed: true,
      per_page: 40,
      after,
      orderby: "comment_count",
      order: "desc",
    });
    const posts = Array.isArray(data) ? data : [];
    if (posts.length >= perPage) return posts.slice(0, perPage);
    if (posts.length > 0) return sortByCommentCountDesc(posts).slice(0, perPage);
  } catch {
    /* continue */
  }
  try {
    const data = await wpGetJson<any[]>("/wp-json/wp/v2/posts", {
      _embed: true,
      per_page: 40,
      after,
    });
    const posts = Array.isArray(data) ? data : [];
    const sorted = sortByCommentCountDesc(posts);
    if (sorted.length >= perPage) return sorted.slice(0, perPage);
    if (sorted.length > 0) return sorted.slice(0, perPage);
  } catch {
    /* continue */
  }
  return fetchMostReadPosts(perPage);
}

/**
 * Nouveaux articles pour la sélection du jour (exclut déjà vus / consommés).
 */
export async function fetchEditorSelectionPostsExcluding(
  excludeIds: number[],
  take = 5
): Promise<any[]> {
  const uniq = [
    ...new Set(excludeIds.map(Number).filter((n) => Number.isFinite(n) && n > 0)),
  ].slice(0, 50);
  try {
    const data = await wpGetJson<any[]>("/wp-json/wp/v2/posts", {
      _embed: true,
      per_page: Math.min(50, take + uniq.length + 8),
      orderby: "comment_count",
      order: "desc",
      ...(uniq.length ? { exclude: uniq.join(",") } : {}),
    });
    const arr = Array.isArray(data) ? data : [];
    const set = new Set(uniq);
    return arr.filter((p) => p?.id && !set.has(Number(p.id))).slice(0, take);
  } catch {
    return [];
  }
}

export async function fetchCategoryPosts(categoryId: number, page = 1, perPage = 10) {
  return wpGetJson<WpPost[]>("/wp-json/wp/v2/posts", {
    _embed: true,
    categories: categoryId,
    per_page: perPage,
    page,
  });
}

const CATEGORY_POSTS_WITH_CHILDREN_TTL_MS = 20_000;
type CategoryPostsWithChildren = { categoryIds: number[]; posts: WpPost[] };
const categoryPostsWithChildrenCache = new Map<string, { at: number; data: CategoryPostsWithChildren }>();
const categoryPostsWithChildrenInflight = new Map<string, Promise<CategoryPostsWithChildren>>();

function categoryPostsWithChildrenKey(parentCategoryId: number, page: number, perPage: number) {
  return `${parentCategoryId}:${page}:${perPage}`;
}

export async function fetchCategoryPostsWithChildren(parentCategoryId: number, page = 1, perPage = 10) {
  const key = categoryPostsWithChildrenKey(parentCategoryId, page, perPage);
  const now = Date.now();
  const cached = categoryPostsWithChildrenCache.get(key);
  if (cached && now - cached.at < CATEGORY_POSTS_WITH_CHILDREN_TTL_MS) {
    return cached.data;
  }

  const inflight = categoryPostsWithChildrenInflight.get(key);
  if (inflight) return inflight;

  const promise = (async () => {
    const categoryIds = await fetchCategoryChildrenIds(parentCategoryId);
    const posts = await wpGetJson<WpPost[]>("/wp-json/wp/v2/posts", {
      _embed: true,
      categories: categoryIds.join(","),
      per_page: perPage,
      page,
    });
    const data: CategoryPostsWithChildren = {
      categoryIds,
      posts: Array.isArray(posts) ? posts : [],
    };
    categoryPostsWithChildrenCache.set(key, { at: Date.now(), data });
    return data;
  })();

  categoryPostsWithChildrenInflight.set(key, promise);
  try {
    return await promise;
  } finally {
    categoryPostsWithChildrenInflight.delete(key);
  }
}

export async function fetchArticleById(postId: string | number, locale?: string) {
  return fetchArticleByIdForSource("affairage", postId, locale);
}

export async function fetchArticleByIdForSource(
  sourceId: string,
  postId: string | number,
  locale?: string
) {
  const source = getWpSourceById(sourceId);
  const url = `${source.baseUrl}/wp-json/wp/v2/posts/${postId}?_embed${locale ? `&lang=${encodeURIComponent(locale)}` : ""}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`wp_article_${res.status}`);
  return (await res.json()) as any;
}

export async function fetchRelatedPosts(
  sourceId: string,
  categoryId: number,
  postId: number,
  locale?: string,
  perPage = 6
) {
  const source = getWpSourceById(sourceId);
  const url = `${source.baseUrl}/wp-json/wp/v2/posts?categories=${categoryId}&exclude=${postId}&per_page=${perPage}&_embed${locale ? `&lang=${locale}` : ""}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`wp_related_${res.status}`);
  const data = (await res.json()) as any[];
  return Array.isArray(data) ? data : [];
}

export async function fetchPostsByIdsForSource(
  sourceId: string,
  ids: number[],
  locale?: string
) {
  const source = getWpSourceById(sourceId);
  const unique = [...new Set(ids)].slice(0, 40);
  if (!unique.length) return [];
  const langQ = locale ? `&lang=${encodeURIComponent(locale)}` : "";
  const url = `${source.baseUrl}/wp-json/wp/v2/posts?include=${unique.join(",")}&_embed${langQ}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`wp_include_${res.status}`);
  const data = (await res.json()) as any[];
  if (!Array.isArray(data)) return [];
  return data.map((p) => ({ ...p, _sourceId: source.id, _sourceName: source.brandName }));
}

/**
 * Les réponses `affairage/v1/…` (plus lus, sélection) n’incluent pas `categories` / `_embedded` :
 * on réhydrate en une requête `GET /wp/v2/posts?include=…&_embed` par source.
 */
export async function mergeListPostsWithWpById(
  items: { id: number; _sourceId?: string; categories?: number[]; _embedded?: unknown }[] | null | undefined,
  locale?: string
): Promise<any[]> {
  if (!Array.isArray(items) || !items.length) return items ?? [];

  const bySource = new Map<string, number[]>();
  for (const it of items) {
    const id = Number(it.id);
    if (!Number.isFinite(id) || id <= 0) continue;
    if (Array.isArray(it.categories) && it.categories.length > 0) continue;
    const sid = String(it._sourceId || "affairage");
    if (!bySource.has(sid)) bySource.set(sid, []);
    const acc = bySource.get(sid)!;
    if (!acc.includes(id)) acc.push(id);
  }

  if (bySource.size === 0) return items;

  const byId = new Map<number, any>();
  for (const [sourceId, idList] of bySource) {
    try {
      const full = await fetchPostsByIdsForSource(sourceId, idList, locale);
      for (const p of full) {
        if (p?.id != null) byId.set(Number(p.id), p);
      }
    } catch {
      /* ignore */
    }
  }
  if (!byId.size) return items;

  return items.map((it) => {
    const id = Number(it.id);
    const f = byId.get(id);
    if (!f) return it;
    return { ...it, categories: f.categories, _embedded: f._embedded };
  });
}

export async function searchPostsAcrossSources(query: string, perPage = 12) {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];
  const chunks = await Promise.all(
    WP_SOURCES.map(async (source) => {
      try {
        const url = `${source.baseUrl}/wp-json/wp/v2/posts?search=${encodeURIComponent(
          trimmed
        )}&_embed&per_page=${perPage}`;
        const res = await fetch(url);
        if (!res.ok) return [];
        const data = (await res.json()) as any[];
        if (!Array.isArray(data)) return [];
        return data.map((p) => tagPostWithSource(p, source));
      } catch {
        return [];
      }
    })
  );
  const merged = chunks.flat();
  merged.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  return merged;
}

export async function fetchHomeCategorySections() {
  const results: Record<string, { featured: WpPost; grid: WpPost[] }> = {};
  await Promise.all(
    CATEGORY_SECTIONS.map(async (section) => {
      try {
        const arr = await fetchCategoryPosts(section.id, 1, 7);
        if (Array.isArray(arr) && arr.length > 0) {
          results[section.key] = { featured: arr[0], grid: arr.slice(1) };
        }
      } catch {
        // keep section empty on partial failure
      }
    })
  );
  return results;
}

export async function fetchPeoplePosts() {
  const arr = await fetchCategoryPosts(PEOPLE_CATEGORY_ID, 1, 10);
  return Array.isArray(arr) ? arr : [];
}

export async function fetchExtraCarouselSections() {
  const results: Record<string, WpPost[]> = {};
  await Promise.all(
    EXTRA_CAROUSEL_SECTIONS.map(async (section) => {
      try {
        const arr = await fetchCategoryPosts(section.id, 1, 10);
        if (Array.isArray(arr) && arr.length > 0) {
          results[section.key] = arr;
        }
      } catch {
        // keep section empty on partial failure
      }
    })
  );
  return results;
}

