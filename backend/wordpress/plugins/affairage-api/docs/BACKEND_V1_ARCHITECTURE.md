# AFFAIRAGE WordPress Backend V1 Architecture

## Role of WordPress in V1
- Temporary provider for content and user identity.
- Mobile app consumes custom AFFAIRAGE REST facade, not raw WP internals.

## Plugin tree

```text
affairage-api/
  affairage-api.php                    # plugin bootstrap
  README.md
  docs/
    BACKEND_V1_ARCHITECTURE.md         # architecture and migration notes
  includes/
    class-affairage-api-plugin.php     # wiring / boot
    routes/
      class-affairage-api-auth-routes.php
      class-affairage-api-user-data-routes.php
    controllers/
      class-affairage-api-auth-controller.php
      class-affairage-api-user-data-controller.php
    services/
      class-affairage-api-token-service.php
      class-affairage-api-user-service.php
      class-affairage-api-session-service.php
      class-affairage-api-favorite-service.php
      class-affairage-api-preference-service.php
    helpers/
      class-affairage-api-response.php
      class-affairage-api-validator.php
```

## Endpoint contract (V1)
- `POST /wp-json/affairage/v1/auth/register`
- `POST /wp-json/affairage/v1/auth/login`
- `POST /wp-json/affairage/v1/auth/refresh`
- `POST /wp-json/affairage/v1/auth/logout`
- `POST /wp-json/affairage/v1/auth/logout-all`
- `GET /wp-json/affairage/v1/auth/me`
- `POST /wp-json/affairage/v1/auth/forgot-password`
- `GET /wp-json/affairage/v1/favorites`
- `POST /wp-json/affairage/v1/favorites`
- `DELETE /wp-json/affairage/v1/favorites/{articleId}`
- `GET /wp-json/affairage/v1/preferences`
- `PUT /wp-json/affairage/v1/preferences`
- `POST /wp-json/affairage/v1/devices/register`
- `POST /wp-json/affairage/v1/devices/unregister`

## Responsibilities
- Routes: endpoint declaration + permission callbacks.
- Controller: request orchestration and HTTP responses.
- User service: user CRUD/auth-related business actions.
- Token service: issue/verify short-lived access tokens + refresh helpers.
- Helpers: validation and normalized response patterns.

## Session strategy (mobile)
- Access token JWT short-lived (15min).
- Refresh token opaque, stored hashed in DB session row.
- Refresh token rotation at each `/auth/refresh`.
- Logout revokes current session row.
- Logout-all revokes all active session rows for user.
- App persists session in secure local storage (`expo-secure-store`).

## Data storage strategy
- Users: standard `wp_users` + `wp_usermeta`.
- Sessions: custom table `wp_affairage_user_sessions`.
- Favorites: custom table `wp_affairage_user_favorites`.
- Preferences: custom table `wp_affairage_user_preferences`.
- Subscription (future): custom table `wp_affairage_user_subscriptions` or external billing source with local projection.

## Migration-out readiness
- Keep API contracts stable (`/affairage/v1/*`).
- Later replace WP implementation behind same route contract or via BFF adapter.
- Mobile app should remain unchanged if contract stays stable.

## Session SQL schema (implemented)
```sql
CREATE TABLE wp_affairage_user_sessions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  refresh_token_hash VARCHAR(255) NOT NULL,
  device_name VARCHAR(191) NULL,
  device_type VARCHAR(64) NULL,
  user_agent VARCHAR(255) NULL,
  ip_address VARCHAR(64) NULL,
  created_at DATETIME NOT NULL,
  last_used_at DATETIME NOT NULL,
  expires_at DATETIME NOT NULL,
  revoked_at DATETIME NULL,
  KEY idx_user_id (user_id),
  KEY idx_expires_at (expires_at),
  KEY idx_revoked_at (revoked_at)
);
```

## Favorites SQL schema (implemented)
```sql
CREATE TABLE wp_affairage_user_favorites (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  article_id VARCHAR(191) NOT NULL,
  source_id VARCHAR(64) NOT NULL,
  created_at DATETIME NOT NULL,
  UNIQUE KEY uq_user_article_source (user_id, article_id, source_id),
  KEY idx_user_id (user_id),
  KEY idx_created_at (created_at)
);
```

## Preferences SQL schema (implemented)
```sql
CREATE TABLE wp_affairage_user_preferences (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  followed_categories LONGTEXT NULL,
  breaking_news TINYINT(1) NOT NULL DEFAULT 1,
  push_enabled TINYINT(1) NOT NULL DEFAULT 1,
  newsletter_marketing TINYINT(1) NOT NULL DEFAULT 0,
  newsletter_editorial TINYINT(1) NOT NULL DEFAULT 1,
  alert_frequency VARCHAR(32) NOT NULL DEFAULT 'realtime',
  alert_types LONGTEXT NULL,
  updated_at DATETIME NOT NULL,
  created_at DATETIME NOT NULL,
  UNIQUE KEY uq_user_id (user_id),
  KEY idx_updated_at (updated_at)
);
```

## Devices SQL schema (implemented)
```sql
CREATE TABLE wp_affairage_user_devices (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  push_token VARCHAR(255) NOT NULL,
  device_type VARCHAR(64) NULL,
  device_name VARCHAR(191) NULL,
  user_agent VARCHAR(255) NULL,
  last_used_at DATETIME NOT NULL,
  created_at DATETIME NOT NULL,
  UNIQUE KEY uq_user_token (user_id, push_token),
  KEY idx_user_id (user_id),
  KEY idx_last_used_at (last_used_at)
);
```

## Payload contracts

### POST /favorites
```json
{
  "article_id": "12345",
  "source_id": "affairage"
}
```

### GET /favorites response
```json
{
  "items": [
    {
      "article_id": "12345",
      "source_id": "affairage",
      "created_at": "2026-04-21 11:00:00"
    }
  ]
}
```

### PUT /preferences
```json
{
  "followed_categories": ["politique", "sport"],
  "breaking_news": true,
  "push_enabled": true,
  "newsletter_marketing": false,
  "newsletter_editorial": true,
  "alert_frequency": "realtime",
  "alert_types": ["breaking", "category", "digest"]
}
```

