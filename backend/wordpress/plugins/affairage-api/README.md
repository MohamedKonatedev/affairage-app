# AFFAIRAGE API (WordPress plugin)

Custom REST backend layer for AFFAIRAGE mobile app.

## Goals
- Avoid opaque plugin-centric auth flows.
- Expose stable `/affairage/v1/*` routes.
- Keep WordPress as temporary provider while preparing future migration.

## Routes (V1)
- `POST /affairage/v1/auth/register`
- `POST /affairage/v1/auth/login`
- `POST /affairage/v1/auth/refresh`
- `POST /affairage/v1/auth/logout`
- `POST /affairage/v1/auth/logout-all`
- `GET /affairage/v1/auth/me`
- `POST /affairage/v1/auth/forgot-password`
- `POST /affairage/v1/push/test` (auth user)
- `POST /affairage/v1/push/broadcast` (admin)

Future-ready route groups:
- `/affairage/v1/favorites/*`
- `/affairage/v1/preferences/*`
- `/affairage/v1/devices/*`
- `/affairage/v1/subscriptions/*`

## Install
1. Copy `affairage-api` folder to `wp-content/plugins/`.
2. Activate plugin in WP admin.
3. Set secret key in `wp-config.php`:
   - `define('AFFAIRAGE_API_JWT_SECRET', 'long-random-secret');`
4. Set Brevo API key in `wp-config.php`:
   - `define('AFFAIRAGE_BREVO_API_KEY', 'xkeysib-...');`

## Push — diagnostic image multi-sources

Pour logger chaque envoi Expo (sourceId, postId, titre, URL brute vs normalisée, payload `data` / `richContent`) dans `debug.log` :

```php
define('AFFAIRAGE_LOG_PUSH_IMAGE_DIAG', true);
```

À désactiver après diagnostic (`false` ou supprimer la ligne).

## Notes
- Short-lived access JWT (15min, HMAC SHA-256).
- Refresh token is opaque and stored hashed in DB session table.
- Logout revokes current session row; logout-all revokes all rows.
- This plugin is intentionally modular (routes/controllers/services/helpers).
- Push dispatch uses Expo Push API and removes invalid tokens (`DeviceNotRegistered`).
- Transactional email sending is handled by `Mail_Service` through Brevo API.
- Sender is forced to `AFFAIRAGE <no-reply@affairage.ci>`.
- Email flows using Brevo:
  - account verification email
  - resend verification email
  - admin new registration notification (`inscription@affairage.ci`)
  - admin newsletter notification (`newsletter@affairage.ci`)
- Email test route:
  - `POST /affairage/v1/auth/test-email` (authenticated)

