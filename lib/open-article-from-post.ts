import type { Router } from "expo-router";
import { Image } from "expo-image";

import { stashArticlePreviewForNavigation } from "./article-navigation-preview";
import { getImage } from "./wp-format";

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
  const href = {
    pathname: "/article/[postId]" as const,
    params: { postId: String(post.id), sourceId },
  };
  try {
    router.prefetch(href);
  } catch {
    /* best-effort */
  }
  router.push(href);
}
