import {
  CATEGORY_SECTIONS,
  CONTINUOUS_TAG_ID,
  FEATURED_TAG_ID,
} from "../../constants/categories";
import { WP_SOURCES, getWpSourceById, tagPostWithSource } from "../../constants/sources";
import { getLocalizedCategoryLabel } from "../../lib/localized-category";
import { cleanText, getPlainTitle, resolveWpImageSrc } from "../../lib/wp-format";
import type { ContentArticle, ContentCategory, ContentSourceId } from "../domain/contracts";
import type { CategoryFeedPayload, ContentProvider, HomeFeedPayload } from "./content-provider";
import { fetchCategoryChildrenIds } from "../api/categories";
import { wpGetJson } from "../api/wp-client";

type WpPost = {
  id: number;
  date?: string;
  modified?: string;
  link?: string;
  title?: { rendered?: string };
  excerpt?: { rendered?: string };
  content?: { rendered?: string };
  tags?: number[];
  categories?: number[];
  _sourceId?: ContentSourceId;
  _sourceName?: string;
  _embedded?: any;
};

function mapCategory(post: WpPost): ContentCategory | undefined {
  const label = getLocalizedCategoryLabel(post as any, (k: string) => k);
  if (!label) return undefined;
  const id = post.categories?.[0];
  return { id: id ? String(id) : "unknown", label };
}

function mapWpPostToContent(post: WpPost, fallbackSourceId: string = "affairage"): ContentArticle {
  const sourceId = (post._sourceId as ContentSourceId | undefined) ?? (fallbackSourceId as ContentSourceId);
  const source = getWpSourceById(sourceId);
  const media = post?._embedded?.["wp:featuredmedia"]?.[0];
  const author = post?._embedded?.author?.[0];
  const coverUrl = media?.source_url ? resolveWpImageSrc(media.source_url, source.baseUrl) : undefined;
  return {
    id: String(post.id),
    sourceId,
    sourceName: post._sourceName ?? source.brandName,
    url: post.link,
    title: getPlainTitle(post as any),
    excerpt: cleanText(post?.excerpt?.rendered),
    contentHtml: post?.content?.rendered,
    publishedAt: post.date,
    updatedAt: post.modified,
    coverImageUrl: coverUrl,
    coverImageCaption: cleanText(media?.caption?.rendered),
    category: mapCategory(post),
    categoryIds: post.categories?.map((id) => String(id)),
    author: author
      ? {
          id: String(author.id ?? "0"),
          displayName: String(author.name ?? ""),
          avatarUrl: author.avatar_urls?.["96"],
        }
      : undefined,
    metadata: {
      wpId: post.id,
      wpCategories: post.categories ?? [],
      wpTags: post.tags ?? [],
    },
  };
}

export class WordPressContentProvider implements ContentProvider {
  async getHomeFeed(): Promise<HomeFeedPayload> {
    const data = await wpGetJson<WpPost[]>("/wp-json/wp/v2/posts", {
      _embed: true,
      per_page: 40,
    });
    const posts = Array.isArray(data) ? data : [];
    const featured = posts.find((p) => p.tags?.includes(FEATURED_TAG_ID)) ?? posts[0] ?? null;
    const continuous = posts
      .filter((p) => p.tags?.includes(CONTINUOUS_TAG_ID) && (!featured || p.id !== featured.id))
      .slice(0, 10)
      .map((p) => mapWpPostToContent(p));
    return {
      featured: featured ? mapWpPostToContent(featured) : null,
      continuous,
    };
  }

  async getCategoryFeed(parentCategoryId: string, page = 1, perPage = 10): Promise<CategoryFeedPayload> {
    const ids = await fetchCategoryChildrenIds(Number(parentCategoryId));
    const posts = await wpGetJson<WpPost[]>("/wp-json/wp/v2/posts", {
      _embed: true,
      categories: ids.join(","),
      per_page: perPage,
      page,
    });
    return {
      categoryIds: ids.map((id) => String(id)),
      posts: (Array.isArray(posts) ? posts : []).map((p) => mapWpPostToContent(p)),
    };
  }

  async getArticleById(postId: string, sourceId = "affairage", locale?: string): Promise<ContentArticle | null> {
    const source = getWpSourceById(sourceId);
    const res = await fetch(
      `${source.baseUrl}/wp-json/wp/v2/posts/${postId}?_embed${locale ? `&lang=${locale}` : ""}`
    );
    if (!res.ok) return null;
    const post = (await res.json()) as WpPost;
    return mapWpPostToContent(post, source.id);
  }

  async getRelatedArticles(postId: string, categoryId: string, sourceId = "affairage", locale?: string) {
    const source = getWpSourceById(sourceId);
    const res = await fetch(
      `${source.baseUrl}/wp-json/wp/v2/posts?categories=${categoryId}&exclude=${postId}&per_page=6&_embed${locale ? `&lang=${locale}` : ""}`
    );
    if (!res.ok) return [];
    const data = (await res.json()) as WpPost[];
    return (Array.isArray(data) ? data : []).map((p) => mapWpPostToContent(p, source.id));
  }

  async searchArticles(query: string, perPage = 12): Promise<ContentArticle[]> {
    const trimmed = query.trim();
    if (trimmed.length < 2) return [];
    const chunks = await Promise.all(
      WP_SOURCES.map(async (source) => {
        try {
          const res = await fetch(
            `${source.baseUrl}/wp-json/wp/v2/posts?search=${encodeURIComponent(trimmed)}&_embed&per_page=${perPage}`
          );
          if (!res.ok) return [];
          const data = (await res.json()) as WpPost[];
          return (Array.isArray(data) ? data : []).map((p) =>
            mapWpPostToContent(tagPostWithSource(p as any, source) as any, source.id)
          );
        } catch {
          return [];
        }
      })
    );
    return chunks.flat().sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));
  }

  async getArticlesByIds(sourceId: string, ids: string[]): Promise<ContentArticle[]> {
    const source = getWpSourceById(sourceId);
    const unique = [...new Set(ids)].slice(0, 40);
    if (!unique.length) return [];
    const res = await fetch(
      `${source.baseUrl}/wp-json/wp/v2/posts?include=${unique.join(",")}&_embed`
    );
    if (!res.ok) return [];
    const data = (await res.json()) as WpPost[];
    return (Array.isArray(data) ? data : []).map((p) =>
      mapWpPostToContent({ ...p, _sourceId: source.id, _sourceName: source.brandName }, source.id)
    );
  }
}

export async function getSectionBlocks() {
  const provider = new WordPressContentProvider();
  const results: Record<string, { featured: WpPost; grid: WpPost[] }> = {};
  await Promise.all(
    CATEGORY_SECTIONS.map(async (section) => {
      try {
        const sectionFeed = await provider.getCategoryFeed(String(section.id), 1, 7);
        const mappedRaw = sectionFeed.posts;
        if (mappedRaw.length > 0) {
          results[section.key] = {
            featured: mappedRaw[0] as unknown as WpPost,
            grid: mappedRaw.slice(1) as unknown as WpPost[],
          };
        }
      } catch {
        // keep section empty
      }
    })
  );
  return results;
}

