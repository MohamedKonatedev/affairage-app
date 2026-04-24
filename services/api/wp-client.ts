import { BASE_URL } from "../../constants/affairage";

function encodeQuery(params: Record<string, string | number | boolean | undefined>) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined) return;
    qs.set(key, String(value));
  });
  return qs.toString();
}

export function buildWpUrl(path: string, params: Record<string, string | number | boolean | undefined> = {}) {
  const query = encodeQuery(params);
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${BASE_URL}${normalizedPath}${query ? `?${query}` : ""}`;
}

export async function wpGetJson<T>(
  path: string,
  params: Record<string, string | number | boolean | undefined> = {}
): Promise<T> {
  const res = await fetch(buildWpUrl(path, params));
  if (!res.ok) {
    throw new Error(`wp_http_${res.status}`);
  }
  return (await res.json()) as T;
}

