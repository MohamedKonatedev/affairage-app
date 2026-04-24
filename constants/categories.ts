/** Menus et correspondance WordPress (IDs stables côté site). */

export const MENU_ITEMS = [
  { key: "actu", label: "ACTUALITÉS" },
  { key: "business", label: "BUSINESS & ÉCONOMIE" },
  { key: "people-showbiz", label: "PEOPLE & SHOWBIZ" },
  { key: "lifestyle", label: "LIFESTYLE" },
  { key: "videos-interviews", label: "VIDÉOS / INTERVIEWS" },
  { key: "divers-archives", label: "DIVERS / ARCHIVES" },
] as const;

export type MenuItemKey = (typeof MENU_ITEMS)[number]["key"];
export type MenuItem = (typeof MENU_ITEMS)[number];

/** Clés `t()` du `LocaleContext` pour les rubriques menu. */
export const MENU_CATEGORY_I18N_KEY: Record<
  MenuItemKey,
  | "catActu"
  | "catBusiness"
  | "catPeople"
  | "catLifestyle"
  | "catVideos"
  | "catArchives"
> = {
  actu: "catActu",
  business: "catBusiness",
  "people-showbiz": "catPeople",
  lifestyle: "catLifestyle",
  "videos-interviews": "catVideos",
  "divers-archives": "catArchives",
};

/** Sous-rubriques (blocs d’accueil) → clés `t()`. */
export const SECTION_CATEGORY_I18N_KEY: Record<
  number,
  "secPolitique" | "secSport" | "secSociete"
> = {
  7649: "secPolitique",
  7634: "secSport",
  7632: "secSociete",
};

export const CATEGORY_IDS: Record<MenuItemKey, number> = {
  actu: 7635,
  business: 7614,
  "people-showbiz": 7628,
  lifestyle: 7638,
  "videos-interviews": 7615,
  "divers-archives": 7639,
};

export const CATEGORY_SECTIONS = [
  { key: "politique", id: 7649, title: "POLITIQUE" },
  { key: "sport", id: 7634, title: "SPORT" },
  { key: "societe", id: 7632, title: "SOCIÉTÉ" },
] as const;

export const PEOPLE_CATEGORY_ID = 10;

export const EXTRA_CAROUSEL_SECTIONS = [
  { key: "interview", id: 23, title: "INTERVIEWS" },
  { key: "events", id: 256, title: "EVENTS" },
  { key: "musique", id: 17, title: "MUSIQUE" },
] as const;

/** Tags WP : À la une / fil « en continu » */
export const FEATURED_TAG_ID = 7675;
export const CONTINUOUS_TAG_ID = 7676;
