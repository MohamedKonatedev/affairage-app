import {
  CATEGORY_SECTIONS,
  EXTRA_CAROUSEL_SECTIONS,
  PEOPLE_CATEGORY_ID,
} from "../constants/categories";
import { writeListCache } from "./list-cache";

type CategoryBlock = { featured?: unknown; grid?: unknown[] } | null | undefined;
type HomeSections = Record<string, CategoryBlock> | null | undefined;
type ExtraSection = Record<string, unknown[] | undefined> | null | undefined;

/**
 * Remplit le cache `category:<id>` avec les mêmes posts que l’accueil pour
 * ouverture instantanée des rubriques (avant le fetch include enfants).
 */
export function seedCategoryListCachesFromHomeData(
  locale: string,
  categorySectionsData: HomeSections,
  extraCarouselsData: ExtraSection,
  peoplePosts: unknown[] | null | undefined
): void {
  if (categorySectionsData && typeof categorySectionsData === "object") {
    for (const section of CATEGORY_SECTIONS) {
      const block = categorySectionsData[section.key] as
        | { featured?: unknown; grid?: unknown[] }
        | undefined;
      if (block?.featured) {
        const posts = [block.featured, ...(block.grid || [])].filter(Boolean) as object[];
        if (posts.length) {
          void writeListCache(`category:${section.id}`, locale, { posts, page: 1 });
        }
      }
    }
  }
  if (extraCarouselsData && typeof extraCarouselsData === "object") {
    for (const section of EXTRA_CAROUSEL_SECTIONS) {
      const arr = extraCarouselsData[section.key];
      if (Array.isArray(arr) && arr.length) {
        void writeListCache(`category:${section.id}`, locale, { posts: arr, page: 1 });
      }
    }
  }
  if (Array.isArray(peoplePosts) && peoplePosts.length) {
    void writeListCache(`category:${PEOPLE_CATEGORY_ID}`, locale, {
      posts: peoplePosts,
      page: 1,
    });
  }
}
