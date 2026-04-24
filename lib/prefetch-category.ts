import { CATEGORY_IDS, type MenuItemKey } from "../constants/categories";
import { writeListCache } from "./list-cache";
import { fetchCategoryPostsWithChildren } from "../services/api/posts";

/**
 * Précharge la page 1 d’une rubrique (au doigt sur la barre) pour ouverture instantanée.
 */
export function prefetchCategoryByKey(locale: string, categoryKey: string): void {
  const id = CATEGORY_IDS[categoryKey as MenuItemKey];
  if (!id) return;
  prefetchCategoryById(locale, id);
}

export function prefetchCategoryById(locale: string, categoryId: number): void {
  if (!categoryId) return;
  void (async () => {
    try {
      const { posts } = await fetchCategoryPostsWithChildren(categoryId, 1, 10);
      if (!Array.isArray(posts) || !posts.length) return;
      await writeListCache(`category:${categoryId}`, locale, {
        posts,
        page: 1,
      });
    } catch {
      /* ignore */
    }
  })();
}
