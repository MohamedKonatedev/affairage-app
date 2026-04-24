# Content platform architecture (post-WordPress ready)

## Vision
WordPress is treated as a **temporary content provider**, not the app core.
The mobile app consumes a stable domain contract through a provider abstraction.

## Layers

### 1) UI layer
- `app/**`, `screens/**`, `components/**`
- No provider-specific payload shaping in screens.
- Consume use-cases/services only.

### 2) Business services layer
- `services/domain/**`
- Owns app contracts (`ContentArticle`, `ContentCategory`, etc.).
- Owns cross-feature use-cases (home feed, related articles, search, favorites sync).

### 3) Data providers layer
- `services/providers/**`
- `ContentProvider` interface + implementations:
  - `WordPressContentProvider` (current source)
  - `CustomBackendContentProvider` (future)

## Stable contracts (app-facing)
- Article
- Category
- Author
- Search result
- User profile
- Favorite
- Notification preference
- Subscription

Contracts are defined in `services/domain/contracts.ts`.

## Migration strategy

### Phase 1 (now)
- Introduce contracts + provider interface + WP provider implementation.
- Keep current screens running.
- Start consuming domain service from new/refactored screens.

### Phase 2
- Move existing `services/api/*` calls behind `contentService`.
- Remove direct WordPress-specific parsing from UI helpers.

### Phase 3
- Add `CustomBackendContentProvider` with same interface.
- Switch provider by env (`EXPO_PUBLIC_CONTENT_PROVIDER`) with no UI rewrite.

### Phase 4
- Sunset WordPress provider once custom backend is complete.

## Target backend (web + mobile)
- Recommended: **API-first media backend (BFF + services)**.
- Core domains:
  - Content service (articles, categories, tagging, editorial curation)
  - User service (auth/profile/preferences)
  - Engagement service (favorites, notifications, subscriptions)
  - Search service (OpenSearch/Algolia/Meilisearch)
- CDN + media pipeline for images/video renditions.
- Event bus for publish events and push triggers.

## Why this reduces migration cost
- UI and business services depend on `ContentProvider` contracts, not WP payload shape.
- Provider swap becomes infra work, not app rewrite.

