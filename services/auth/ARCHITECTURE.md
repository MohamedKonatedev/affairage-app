# Auth architecture cible (préparation)

## Objectif
Préparer une auth production-ready sans casser le flux actuel.

## Stack recommandée
- Stockage sensible: `expo-secure-store` (tokens/session), pas `AsyncStorage` pour secrets.
- État global: `AuthContext` + service d'orchestration (`AuthService`) pour login/register/refresh/logout.
- Gateway API: implémentation `AuthGateway` découplée (`wordpress`, `custom-api`, `mock`).

## Arborescence recommandée
- `services/auth/contracts.ts` (types/interfaces)
- `services/auth/gateways/wordpress-auth.ts` (JWT WP ou plugin)
- `services/auth/gateways/custom-auth.ts` (API dédiée)
- `services/auth/storage/secure-session.ts` (read/write session)
- `services/auth/auth-service.ts` (logique centrale: refresh, expiration, hydrate)
- `context/AuthContext.tsx` (consomme `auth-service`, état UI)

## Intégration WordPress possible
1. WP + plugin JWT: endpoint login renvoie token + user.
2. API dédiée (BFF): plus robuste pour multi-sources/média network.

## Endpoints V1 attendus (WordPress temporaire)
- `POST /wp-json/affairage/v1/auth/register`
- `POST /wp-json/affairage/v1/auth/login`
- `POST /wp-json/affairage/v1/auth/refresh`
- `POST /wp-json/affairage/v1/auth/logout`
- `POST /wp-json/affairage/v1/auth/logout-all`
- `GET /wp-json/affairage/v1/auth/me`
- `POST /wp-json/affairage/v1/auth/forgot-password`

Ces endpoints sont configurables via variables `EXPO_PUBLIC_WP_AUTH_*`.

## Migration proposée
1. Garder écrans login/register/account actuels.
2. Remplacer progressivement `AuthContext` actuel par `AuthService`.
3. Basculer du stockage local mock vers secure session.
4. Ajouter refresh auto + invalidation session.

## État actuel dans l'app
- **Mock explicite**: `LocalDevAuthGateway` (dev uniquement, non production).
- **Prêt prod (structure)**:
  - `AuthSession` contractuel,
  - `AuthGateway` contractuel,
  - `AuthService` orchestrateur,
  - stockage session sécurisé (`SecureStore` avec fallback de stabilité).
  - `WordPressJwtAuthGateway` implémenté (register/login/refresh/me/logout/logout-all/forgot).

## Modèle session premium
- Access token court (JWT 15min).
- Refresh token séparé (opaque), rotation à chaque refresh.
- Session persistée côté serveur (`wp_affairage_user_sessions`).
- Révocation réelle via DB (`revoked_at`) au lieu de blacklist transient.

## Points d'accroche suite produit
- Favoris liés au compte: associer `favoriteKeys` à `session.user.id`.
- Notifications liées au compte: stocker token push par `session.user.id`.
- Préférences utilisateur: endpoint `/me/preferences` (theme, langue, rubriques).
- Abonnement/newsletter: endpoint `/me/subscriptions`.

## Backend à brancher
- Option A: WordPress JWT plugin (login/refresh + endpoint profil).
- Option B: API dédiée (BFF recommandé pour réseau média multi-sites).
- Dans les 2 cas: implémenter un gateway concret et basculer `EXPO_PUBLIC_AUTH_MODE`.

