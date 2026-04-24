import { WordPressContentProvider } from "../providers/wordpress-content-provider";
import type { ContentProvider } from "../providers/content-provider";

const providerKind = process.env.EXPO_PUBLIC_CONTENT_PROVIDER ?? "wordpress";

function createProvider(): ContentProvider {
  switch (providerKind) {
    case "wordpress":
    default:
      return new WordPressContentProvider();
  }
}

export class ContentService {
  private provider: ContentProvider;

  constructor(provider: ContentProvider = createProvider()) {
    this.provider = provider;
  }

  get providerName() {
    return providerKind;
  }

  getHomeFeed() {
    return this.provider.getHomeFeed();
  }

  getCategoryFeed(parentCategoryId: string, page?: number, perPage?: number) {
    return this.provider.getCategoryFeed(parentCategoryId, page, perPage);
  }

  getArticleById(postId: string, sourceId?: string, locale?: string) {
    return this.provider.getArticleById(postId, sourceId, locale);
  }

  getRelatedArticles(postId: string, categoryId: string, sourceId?: string, locale?: string) {
    return this.provider.getRelatedArticles(postId, categoryId, sourceId, locale);
  }

  searchArticles(query: string, perPage?: number) {
    return this.provider.searchArticles(query, perPage);
  }

  getArticlesByIds(sourceId: string, ids: string[]) {
    return this.provider.getArticlesByIds(sourceId, ids);
  }
}

export const contentService = new ContentService();

