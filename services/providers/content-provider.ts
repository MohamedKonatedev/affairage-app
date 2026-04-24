import type { ContentArticle } from "../domain/contracts";

export type HomeFeedPayload = {
  featured: ContentArticle | null;
  continuous: ContentArticle[];
};

export type CategoryFeedPayload = {
  categoryIds: string[];
  posts: ContentArticle[];
};

export interface ContentProvider {
  getHomeFeed(): Promise<HomeFeedPayload>;
  getCategoryFeed(parentCategoryId: string, page?: number, perPage?: number): Promise<CategoryFeedPayload>;
  getArticleById(postId: string, sourceId?: string, locale?: string): Promise<ContentArticle | null>;
  getRelatedArticles(postId: string, categoryId: string, sourceId?: string, locale?: string): Promise<ContentArticle[]>;
  searchArticles(query: string, perPage?: number): Promise<ContentArticle[]>;
  getArticlesByIds(sourceId: string, ids: string[]): Promise<ContentArticle[]>;
}

