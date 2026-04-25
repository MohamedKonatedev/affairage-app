import { BASE_URL } from "@/constants/affairage";

export function cleanText(html: string | undefined | null): string {
  if (!html) return "";
  const decoded = html
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) ? String.fromCodePoint(code) : _m;
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : _m;
    });
  return decoded
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&rsquo;|&#8217;/g, "’")
    .replace(/&lsquo;|&#8216;/g, "‘")
    .replace(/&quot;|&#8220;|&#8221;/g, '"')
    .replace(/&laquo;/g, "«")
    .replace(/&raquo;/g, "»")
    .replace(/&hellip;/g, "…")
    .replace(/&ndash;/g, "–")
    .replace(/&mdash;/g, "—")
    .replace(/&Eacute;/g, "É")
    .replace(/&eacute;/g, "é")
    .replace(/&Egrave;/g, "È")
    .replace(/&egrave;/g, "è")
    .replace(/&Ecirc;/g, "Ê")
    .replace(/&ecirc;/g, "ê")
    .replace(/&Agrave;/g, "À")
    .replace(/&agrave;/g, "à")
    .replace(/&Acirc;/g, "Â")
    .replace(/&acirc;/g, "â")
    .replace(/&Icirc;/g, "Î")
    .replace(/&icirc;/g, "î")
    .replace(/&Ocirc;/g, "Ô")
    .replace(/&ocirc;/g, "ô")
    .replace(/&Ugrave;/g, "Ù")
    .replace(/&ugrave;/g, "ù")
    .replace(/&Ccedil;/g, "Ç")
    .replace(/&ccedil;/g, "ç")
    .replace(/&Euml;/g, "Ë")
    .replace(/&euml;/g, "ë")
    .replace(/&Iuml;/g, "Ï")
    .replace(/&iuml;/g, "ï")
    .replace(/&Uacute;/g, "Ú")
    .replace(/&uacute;/g, "ú")
    .replace(/&Oacute;/g, "Ó")
    .replace(/&oacute;/g, "ó")
    .replace(/&amp;/g, "&")
    .replace(/\\u00([0-9a-fA-F]{2})/g, (_m, hex) => {
      const c = parseInt(String(hex), 16);
      return Number.isFinite(c) && c > 0 && c < 0x110000 ? String.fromCodePoint(c) : _m;
    })
    .trim();
}

export function getPlainTitle(post: {
  title?: { rendered?: string };
}): string {
  return post?.title?.rendered ? cleanText(post.title.rendered) : "";
}

export function getImage(post: {
  _embedded?: {
    "wp:featuredmedia"?: {
      source_url?: string;
      media_details?: {
        sizes?: Record<string, { source_url?: string }>;
      };
    }[];
  };
  jetpack_featured_media_url?: string;
  featured_image_src?: string;
  featured_media_url?: string;
}): string | undefined {
  const media = post?._embedded?.["wp:featuredmedia"]?.[0];
  const sizes = media?.media_details?.sizes;
  return (
    sizes?.medium_large?.source_url ||
    sizes?.large?.source_url ||
    media?.source_url ||
    post?.jetpack_featured_media_url ||
    post?.featured_media_url ||
    post?.featured_image_src
  );
}

/**
 * Après fetch REST : conserve tout le contenu `data`, mais si `getImage(data)` est vide
 * alors que l’aperçu (liste / notif) avait une URL, on la recopie sur `featured_image_src`
 * pour que `getImage` reste aligné (évite une image perdue uniquement côté WP).
 */
export function mergeFetchedPostWithPreviewImage<T extends Record<string, unknown>>(
  data: T,
  preview: unknown
): T {
  const fromFetch = String(getImage(data as never) ?? "").trim();
  if (fromFetch) return data;
  if (!preview || typeof preview !== "object") return data;
  const fromPreview = String(getImage(preview as never) ?? "").trim();
  if (!fromPreview) return data;
  return { ...data, featured_image_src: fromPreview } as T;
}

export function getCategoryName(post: {
  _embedded?: { "wp:term"?: { name?: string }[][] };
}): string {
  const terms = post?._embedded?.["wp:term"];
  if (!terms?.[0]?.[0]) return "";
  return terms[0][0].name ?? "";
}

export function limitWords(text: string, maxWords: number): string {
  const words = text.split(/\s+/);
  if (words.length <= maxWords) return text;
  return words.slice(0, maxWords).join(" ") + "…";
}

export function formatDateTime(
  dateString: string,
  dateLocale: string = "fr-FR"
): string {
  const d = new Date(dateString);
  return (
    d.toLocaleDateString(dateLocale) +
    " • " +
    d.toLocaleTimeString(dateLocale, {
      hour: "2-digit",
      minute: "2-digit",
    })
  );
}

export function resolveWpImageSrc(
  src: string,
  siteBaseUrl: string = BASE_URL
): string {
  if (src.startsWith("//")) return `https:${src}`;
  if (src.startsWith("http")) return src;
  const base = siteBaseUrl.replace(/\/$/, "");
  return `${base}${src.startsWith("/") ? "" : "/"}${src}`;
}
