/** URLs et réglages éditoriaux centralisés (AFFAIRAGE.CI). */

export const BASE_URL = "https://www.affairage.ci";

/** Page affichée dans l’onglet Direct (fallback navigateur). */
export const DIRECT_WEB_URL = `${BASE_URL}/`;

/** URL du flux HLS (direct TV). */
export const LIVE_STREAM_HLS_URL =
  "https://edge15.vedge.infomaniak.com/livecast/ik:33dm09/manifest.m3u8";

/**
 * Page web du direct (player du site : bandeau, réglages, sous-titres si le site les propose).
 * Ex. page WordPress qui embarque le player Infomaniak. **Laisse vide** pour utiliser le lecteur
 * HTML5 intégré dans l’app (contrôles type navigateur — plus proches d’un player web que `expo-av`).
 */
export const LIVE_STREAM_PLAYER_PAGE_URL = "";

export const SOCIAL_LINKS = {
  facebook: "https://www.facebook.com/CiAffairage/",
  x: "https://x.com/AffairageCi",
  youtube: "https://www.youtube.com/channel/UCcrgk7gahPgceddF76yMS3g",
  instagram: "https://www.instagram.com/affairage.ci_/",
} as const;

export const CONTACT_URL = `${BASE_URL}/`;

/** E-mail de réception des inscriptions newsletter depuis l’app (si `NEWSLETTER_SUBMIT_URL` est vide, ouverture du client mail). */
export const NEWSLETTER_TO_EMAIL = "contact@affairage.ci";

/**
 * URL HTTPS optionnelle : POST JSON `{ email, name?, source: "affairage-app" }`.
 * Laisser vide pour n’utiliser que le mailto vers `NEWSLETTER_TO_EMAIL`.
 */
export const NEWSLETTER_SUBMIT_URL = "";
