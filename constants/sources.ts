/** Sources WordPress du groupe (flux multi-sites). */

export type WpSourceId = "affairage" | "europeactu" | "sportplus";

export type WpSource = {
  id: WpSourceId;
  brandName: string;
  baseUrl: string;
};

export const WP_SOURCES: WpSource[] = [
  {
    id: "affairage",
    brandName: "AFFAIRAGE.CI",
    baseUrl: "https://www.affairage.ci",
  },
  {
    id: "europeactu",
    brandName: "Europe Actu",
    baseUrl: "https://www.europeactu.com",
  },
  {
    id: "sportplus",
    brandName: "Sport + Inter",
    baseUrl: "https://sportplusinter.fr",
  },
];

export function getWpSourceById(
  id: string | undefined | null
): WpSource {
  const found = WP_SOURCES.find((s) => s.id === id);
  return found ?? WP_SOURCES[0];
}

export function tagPostWithSource<T extends { id: number }>(
  post: T,
  source: WpSource
): T & { _sourceId: WpSourceId; _sourceName: string } {
  return {
    ...post,
    _sourceId: source.id,
    _sourceName: source.brandName,
  };
}
