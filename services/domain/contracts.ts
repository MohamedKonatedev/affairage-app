export type ContentSourceId = "affairage" | "europeactu" | "sportplus" | "custom";

export type ContentAuthor = {
  id: string;
  displayName: string;
  avatarUrl?: string;
  bio?: string;
};

export type ContentCategory = {
  id: string;
  slug?: string;
  label: string;
  parentId?: string;
};

export type ContentArticle = {
  id: string;
  sourceId: ContentSourceId;
  sourceName: string;
  url?: string;
  title: string;
  excerpt?: string;
  contentHtml?: string;
  publishedAt?: string;
  updatedAt?: string;
  coverImageUrl?: string;
  coverImageCaption?: string;
  category?: ContentCategory;
  categoryIds?: string[];
  author?: ContentAuthor;
  metadata?: Record<string, unknown>;
};

export type ContentSearchResult = {
  query: string;
  total: number;
  items: ContentArticle[];
};

export type ProductUser = {
  id: string;
  email: string;
  displayName: string;
};

export type UserFavorite = {
  userId?: string;
  articleId: string;
  sourceId: ContentSourceId | string;
  savedAt?: string;
};

export type UserNotificationPreference = {
  userId: string;
  pushEnabled: boolean;
  categories?: string[];
  breakingNews?: boolean;
};

export type UserSubscription = {
  userId: string;
  planCode: string;
  status: "trial" | "active" | "grace" | "canceled" | "expired";
  renewAt?: string;
};

