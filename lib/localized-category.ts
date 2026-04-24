import {
  CATEGORY_IDS,
  MENU_CATEGORY_I18N_KEY,
  SECTION_CATEGORY_I18N_KEY,
  type MenuItemKey,
} from "@/constants/categories";

type WpTerm = { id?: number; name?: string; taxonomy?: string };

type WpPostLike = {
  _embedded?: { "wp:term"?: WpTerm[][] };
};

function menuKeyForCategoryId(id: number): MenuItemKey | undefined {
  const entry = Object.entries(CATEGORY_IDS).find(([, v]) => v === id);
  return entry ? (entry[0] as MenuItemKey) : undefined;
}

function isCategoryTerm(term: WpTerm): boolean {
  const tax = term.taxonomy;
  if (tax === "post_tag") return false;
  if (!tax || tax === "category") return true;
  return false;
}

/**
 * Libellé de catégorie selon la langue de l’app (IDs WP connus → clés DICT),
 * sinon nom brut renvoyé par WordPress.
 */
export function getLocalizedCategoryLabel(
  post: WpPostLike,
  t: (key: string) => string
): string {
  const buckets = post?._embedded?.["wp:term"];
  if (!buckets?.length) return t("catDefault");

  let fallbackName = "";

  for (const bucket of buckets) {
    if (!Array.isArray(bucket)) continue;
    for (const term of bucket) {
      if (!isCategoryTerm(term)) continue;
      const tid = term.id;
      if (tid == null) continue;

      const secKey = SECTION_CATEGORY_I18N_KEY[tid];
      if (secKey) return t(secKey);

      const menuKey = menuKeyForCategoryId(tid);
      if (menuKey) return t(MENU_CATEGORY_I18N_KEY[menuKey]);

      if (term.name && !fallbackName) fallbackName = term.name;
    }
  }

  return fallbackName || t("catDefault");
}
