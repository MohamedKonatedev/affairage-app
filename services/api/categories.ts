import { wpGetJson } from "./wp-client";

type WpCategory = { id: number };

const childrenIdsCache = new Map<number, number[]>();
const childrenIdsInflight = new Map<number, Promise<number[]>>();

export async function fetchCategoryChildrenIds(parentId: number): Promise<number[]> {
  const cached = childrenIdsCache.get(parentId);
  if (cached) return cached;

  const pending = childrenIdsInflight.get(parentId);
  if (pending) return pending;

  const promise = (async () => {
    const data = await wpGetJson<WpCategory[]>("/wp-json/wp/v2/categories", {
      parent: parentId,
      per_page: 100,
    });
    const children = Array.isArray(data) ? data.map((cat) => cat.id) : [];
    const ids = [parentId, ...children];
    childrenIdsCache.set(parentId, ids);
    return ids;
  })();

  childrenIdsInflight.set(parentId, promise);
  try {
    return await promise;
  } finally {
    childrenIdsInflight.delete(parentId);
  }
}
