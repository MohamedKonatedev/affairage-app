import {
  CATEGORY_IDS,
  MENU_CATEGORY_I18N_KEY,
  SECTION_CATEGORY_I18N_KEY,
  type MenuItemKey,
} from "@/constants/categories";
import { getCachedCategoryName } from "./category-id-name-cache";

type WpTerm = { id?: number; name?: string; taxonomy?: string };

type WpPostLike = {
  _embedded?: { "wp:term"?: WpTerm[][] };
  /** IDs catégories WordPress (nombres ou parfois chaînes JSON). */
  categories?: (number | string)[];
};

function labelFromPostCategoryIds(
  post: WpPostLike,
  t: (key: string) => string
): string | undefined {
  const ids = post?.categories;
  if (!Array.isArray(ids) || !ids.length) return undefined;
  for (const raw of ids) {
    const tid = Number(raw);
    if (!Number.isFinite(tid) || tid <= 0) continue;
    const secKey = SECTION_CATEGORY_I18N_KEY[tid];
    if (secKey) return t(secKey);
    const menuKey = menuKeyForCategoryId(tid);
    if (menuKey) return t(MENU_CATEGORY_I18N_KEY[menuKey]);
    const cached = getCachedCategoryName(tid);
    if (cached) return cached;
  }
  return undefined;
}

function menuKeyForCategoryId(id: number): MenuItemKey | undefined {
  const entry = Object.entries(CATEGORY_IDS).find(([, v]) => v === id);
  return entry ? (entry[0] as MenuItemKey) : undefined;
}

/**
 * Libellé de catégorie selon la langue de l’app (IDs WP connus → clés DICT),
 * sinon nom brut renvoyé par WordPress.
 *
 * On priorise `taxonomy === "category"` (souvent mélangé avec tags / formats dans `_embedded`).
 */
export function getLocalizedCategoryLabel(
  post: WpPostLike,
  t: (key: string) => string
): string {
  const buckets = post?._embedded?.["wp:term"];
  if (!buckets?.length) {
    return labelFromPostCategoryIds(post, t) ?? t("catDefault");
  }

  let firstCategoryName: string | undefined;

  for (const bucket of buckets) {
    if (!Array.isArray(bucket)) continue;
    for (const term of bucket) {
      if (term?.taxonomy !== "category" || term.id == null) continue;

      const tid = Number(term.id);
      if (!Number.isFinite(tid) || tid <= 0) continue;
      const secKey = SECTION_CATEGORY_I18N_KEY[tid];
      if (secKey) return t(secKey);

      const menuKey = menuKeyForCategoryId(tid);
      if (menuKey) return t(MENU_CATEGORY_I18N_KEY[menuKey]);

      if (term.name && !firstCategoryName) {
        firstCategoryName = term.name;
      }
    }
  }

  if (firstCategoryName) return firstCategoryName;

  let fallbackName = "";
  for (const bucket of buckets) {
    if (!Array.isArray(bucket)) continue;
    for (const term of bucket) {
      const tax = term?.taxonomy;
      if (tax === "post_tag" || tax === "post_format" || tax === "nav_menu") continue;
      if (term?.id == null) continue;

      const tnum = Number(term.id);
      if (!Number.isFinite(tnum) || tnum <= 0) continue;
      const secKey = SECTION_CATEGORY_I18N_KEY[tnum];
      if (secKey) return t(secKey);
      const menuKey = menuKeyForCategoryId(tnum);
      if (menuKey) return t(MENU_CATEGORY_I18N_KEY[menuKey]);
      if (term.name && !fallbackName) fallbackName = term.name;
    }
  }

  return labelFromPostCategoryIds(post, t) || fallbackName || t("catDefault");
}
