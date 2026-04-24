import type { Router } from "expo-router";
import { Image } from "expo-image";

import { stashArticlePreviewForNavigation } from "./article-navigation-preview";
import { getImage } from "./wp-format";

function pushArticleRoute(
  router: Router,
  postId: string,
  sourceId: string
): void {
  const href = {
    pathname: "/article/[postId]" as const,
    params: { postId, sourceId },
  };
  try {
    router.prefetch(href);
  } catch {
    /* best-effort */
  }
  router.push(href);
}

/**
 * Navigation vers l’article + enregistrement du post liste pour affichage immédiat sur ArticleScreen.
 */
export function pushArticleFromPost(
  router: Router,
  locale: string,
  post: { id: number | string; _sourceId?: string; [key: string]: unknown }
): void {
  if (post?.id == null) return;
  const sourceId = String(post._sourceId || "affairage");
  stashArticlePreviewForNavigation(sourceId, post.id, locale, post);
  const imageUri = getImage(post as any);
  if (imageUri) {
    void Image.prefetch(imageUri, "memory-disk");
  }
  pushArticleRoute(router, String(post.id), sourceId);
}

/**
 * Ouverture article sans post liste complet (ex. notif) : aperçu minimal pour 1er rendu immédiat.
 */
export function pushArticleById(
  router: Router,
  locale: string,
  postId: string,
  sourceId: string = "affairage",
  minimal?: { title?: string; imageUri?: string }
): void {
  const titleRaw = (minimal?.title ?? "").replace(/\s+/g, " ").trim();
  const rendered =
    titleRaw.length >= 2
      ? titleRaw
      : "Article";
  const p: Record<string, unknown> = {
    id: postId,
    title: { rendered },
  };
  if (minimal?.imageUri) {
    p.featured_image_src = minimal.imageUri;
  }
  const sid = sourceId && sourceId.trim() ? sourceId.trim() : "affairage";
  stashArticlePreviewForNavigation(sid, postId, locale, p);
  if (minimal?.imageUri) {
    void Image.prefetch(minimal.imageUri, "memory-disk");
  }
  pushArticleRoute(router, String(postId), sid);
}
