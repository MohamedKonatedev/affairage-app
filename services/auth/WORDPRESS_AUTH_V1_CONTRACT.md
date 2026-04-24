# WordPress Auth V1 Contract (Premium Session Model)

Contract expected by mobile app for AFFAIRAGE auth with robust server-side sessions.

## Base
- Base URL: `https://www.affairage.ci` (env-driven)
- Namespace: `/wp-json/affairage/v1`
- Auth header: `Authorization: Bearer <access_token>`

## Token model
- Access token: JWT signed, short TTL (`900s`)
- Refresh token: opaque random token
- Refresh token is stored hashed in `wp_affairage_user_sessions`
- Refresh rotation on each `/auth/refresh`

## Session table
`wp_affairage_user_sessions`
- `id`
- `user_id`
- `refresh_token_hash`
- `device_name`
- `device_type`
- `user_agent`
- `ip_address`
- `created_at`
- `last_used_at`
- `expires_at`
- `revoked_at`

## 1) Register
- `POST /auth/register`
```json
{
  "email": "user@example.com",
  "password": "secret123",
  "display_name": "User Name",
  "device_name": "iPhone 15",
  "device_type": "ios"
}
```
Success 201:
```json
{
  "access_token": "jwt",
  "refresh_token": "opaque",
  "expires_in": 900,
  "user": { "id": 123, "email": "user@example.com", "display_name": "User Name" }
}
```

## 2) Login
- `POST /auth/login`
Same request/response shape as register.

## 3) Refresh
- `POST /auth/refresh`
```json
{ "refresh_token": "opaque" }
```
Success 200:
```json
{
  "access_token": "jwt",
  "refresh_token": "new_opaque",
  "expires_in": 900
}
```

## 4) Me
- `GET /auth/me`
Success 200:
```json
{ "user": { "id": 123, "email": "user@example.com", "display_name": "User Name" } }
```

## 5) Logout (current session)
- `POST /auth/logout`
Revokes current session row (`revoked_at` set).

## 6) Logout all
- `POST /auth/logout-all`
Revokes all active sessions for authenticated user.

## 7) Forgot password
- `POST /auth/forgot-password`
```json
{ "email": "user@example.com" }
```
Always return 200 (`{"ok": true}`) to avoid account enumeration.

## Error mapping (app)
- 400 invalid payload => `missing` / `invalid`
- 401 invalid credentials or invalid session => `invalid` / `session_invalid`
- 409 existing email => `exists`
- 5xx => `auth_backend_unavailable`

