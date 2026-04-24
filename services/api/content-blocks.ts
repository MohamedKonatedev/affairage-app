import { getWpSourceById } from "@/constants/sources";

import { mergeListPostsWithWpById } from "./posts";
import { buildWpUrl, wpGetJson } from "./wp-client";

type BackendArticle = {
  id?: string;
  source_id?: string;
  title?: string | null;
  excerpt?: string | null;
  image_url?: string | null;
  published_at?: string | null;
  permalink?: string | null;
};

type BackendListItem = {
  article_id?: string;
  source_id?: string;
  views_count?: number;
  position?: number;
  article?: BackendArticle | null;
};

type MostReadResponse = {
  period?: string;
  source_id?: string | null;
  items?: BackendListItem[];
};

type EditorSelectionResponse = {
  selection_date?: string;
  fallback?: boolean;
  items?: BackendListItem[];
};

function toWpLikePost(item: BackendListItem): any | null {
  const sourceId = String(item.source_id ?? item.article?.source_id ?? "affairage");
  const source = getWpSourceById(sourceId);
  const rawId = item.article?.id ?? item.article_id ?? "";
  const idNum = Number(rawId);
  if (!Number.isFinite(idNum) || idNum <= 0) return null;

  return {
    id: idNum,
    date: item.article?.published_at ?? "",
    link: item.article?.permalink ?? "",
    title: { rendered: String(item.article?.title ?? "") },
    excerpt: { rendered: String(item.article?.excerpt ?? "") },
    featured_image_src: item.article?.image_url ?? undefined,
    _sourceId: source.id,
    _sourceName: source.brandName,
    _viewsCount: Number(item.views_count) || 0,
    _selectionPosition: Number(item.position) || 0,
  };
}

export async function fetchMostReadBackend(
  period: "24h" | "7d" = "24h",
  limit = 10,
  locale?: string
): Promise<any[]> {
  const data = await wpGetJson<MostReadResponse>("/wp-json/affairage/v1/content/most-read", {
    period,
    limit,
  });
  const items = Array.isArray(data?.items) ? data.items : [];
  const light = items.map(toWpLikePost).filter(Boolean);
  return mergeListPostsWithWpById(light, locale);
}

export async function fetchEditorSelectionBackend(
  limit = 10,
  locale?: string
): Promise<{ items: any[]; fallback: boolean }> {
  const data = await wpGetJson<EditorSelectionResponse>("/wp-json/affairage/v1/content/editor-selection", {
    limit,
  });
  const light = (Array.isArray(data?.items) ? data.items : []).map(toWpLikePost).filter(Boolean);
  const items = await mergeListPostsWithWpById(light, locale);
  return { items, fallback: Boolean(data?.fallback) };
}

export async function trackArticleView(
  articleId: string | number,
  sourceId: string,
  viewerId?: string
): Promise<void> {
  try {
    const res = await fetch(buildWpUrl("/wp-json/affairage/v1/analytics/view"), {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        article_id: String(articleId),
        source_id: String(sourceId || "affairage"),
        ...(viewerId ? { viewer_id: viewerId } : {}),
      }),
    });
    if (!res.ok) throw new Error(`analytics_http_${res.status}`);
  } catch {
    // Fire-and-forget: never block article reading UX.
  }
}

