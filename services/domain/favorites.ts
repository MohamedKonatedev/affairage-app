import { fetchPostsByIdsForSource } from "../api/posts";

export function parseFavoriteKey(key: string): { sourceId: string; postId: number } | null {
  const idx = key.lastIndexOf(":");
  if (idx <= 0) return null;
  const sourceId = key.slice(0, idx);
  const postId = Number(key.slice(idx + 1));
  if (!Number.isFinite(postId)) return null;
  return { sourceId, postId };
}

export async function fetchFavoritePosts(favoriteKeys: string[]) {
  const bySource = new Map<string, number[]>();
  for (const key of favoriteKeys) {
    const parsed = parseFavoriteKey(key);
    if (!parsed) continue;
    const current = bySource.get(parsed.sourceId) ?? [];
    current.push(parsed.postId);
    bySource.set(parsed.sourceId, current);
  }

  const chunks = await Promise.all(
    [...bySource.entries()].map(async ([sourceId, ids]) => {
      try {
        return await fetchPostsByIdsForSource(sourceId, ids);
      } catch {
        return [];
      }
    })
  );

  const flat = chunks.flat();
  const order = new Map(favoriteKeys.map((k, i) => [k, i]));
  flat.sort((a, b) => {
    const ka = `${a._sourceId}:${a.id}`;
    const kb = `${b._sourceId}:${b.id}`;
    return (order.get(ka) ?? 999) - (order.get(kb) ?? 999);
  });
  return flat;
}

