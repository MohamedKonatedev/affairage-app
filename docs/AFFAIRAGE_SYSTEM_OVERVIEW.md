# AFFAIRAGE — Synthèse système (application + backend)

Document de référence pour présentation interne ou partenaires. Dernière mise à jour : avril 2026, alignée sur le dépôt `affairage-app`.

---

## 1. Vue d’ensemble

### Description globale

**AFFAIRAGE** est une application mobile d’information (Expo / React Native) centrée sur la Côte d’Ivoire et l’actualité, avec une expérience proche d’un média continu (type chaîne d’info : fil d’actualité, rubriques, article plein écran). Le contenu éditorial provient principalement de sites WordPress (multi-sources), tandis que **comptes, sessions, favoris, historique, préférences, newsletter et notifications push** passent par une **API REST dédiée** sous forme de plugin WordPress (`affairage-api`), namespace stable `/wp-json/affairage/v1`.

### Fonctionnalités principales (côté produit)

- Accueil avec fil, rubriques / catégories, **En continu**, **Direct TV** (selon écrans), recherche, favoris, réglages.
- Lecture d’articles (multi-sources : AFFAIRAGE.CI, Europe Actu, Sport + Inter) avec navigation cohérente.
- **Compte utilisateur** : inscription, connexion, profil, mot de passe, sessions, suppression de compte.
- **Engagement** : favoris synchronisés serveur, historique de lecture, préférences (push, breaking news, newsletters).
- **Notifications push** : articles AFFAIRAGE à la publication ; alertes multi-sources via tâche planifiée WordPress (flux distants).

### Objectif produit

Offrir une **expérience média mobile moderne** (découverte rapide, rubriques, alertes), avec un socle technique **API-first** côté compte et données utilisateur, pour pouvoir évoluer vers un backend non-WordPress sans casser les usages mobiles (contrats documentés dans le repo).

---

## 2. Architecture technique

### Frontend mobile (Expo / React Native)

- **Framework** : Expo (SDK ~54), **expo-router** (navigation fichier), React 19 / RN récents.
- **Couches** : écrans (`screens/`), routes (`app/`), contextes (`AuthContext`, `FavoritesContext`, `LocaleContext`, `ThemeContext`), services domaine (`services/domain/`, `services/api/`), fournisseur de contenu WordPress (`services/providers/wordpress-content-provider.ts`).
- **Contenu** : consommation des API REST WordPress publiques (`/wp-json/wp/v2/...`) pour les articles et catégories, avec **sources multiples** configurées dans `constants/sources.ts`.
- **Build** : EAS (`eas.json` : profils `development`, `preview`, `production` avec `autoIncrement` en prod).
- **Notifications** : `expo-notifications` ; navigation au tap centralisée dans `services/domain/notifications.ts`.
- **iOS — images dans les push** : extension **Notification Service** générée via `@bacons/apple-targets` (`targets/notification-service/`), nécessaire pour afficher la vignette à droite sur iPhone (Expo `richContent.image`).

### Backend WordPress custom (`affairage-api`)

- **Rôle** : façade REST **AFFAIRAGE** (`affairage/v1`), indépendante des détails internes WordPress pour le mobile.
- **Structure** : routes → contrôleurs → services → tables custom + `wp_users` / usermeta.
- **Tables** (création à l’activation du plugin) : sessions, favoris, préférences, appareils push, historique, abonnés newsletter internes.
- **Hooks** :
  - `transition_post_status` : push « breaking » à la **première publication** d’un article (désactivable par constante).
  - Cron `affairage_api_poll_remote_feeds` : polling des flux Europe Actu / Sport + (intervalle 10 min enregistré dans WordPress).
- **Pont web → app** : action `init` redirige des URLs du site vers le schéma d’app (`affairageapp://`) pour vérification email et reset mot de passe.

### Intégration Brevo (emails)

- Envoi transactionnel via **API Brevo** (`https://api.brevo.com/v3/smtp/email`) dans `Mail_Service`.
- Clé API lue depuis la constante PHP **`AFFAIRAGE_BREVO_API_KEY`** (typiquement dans `wp-config.php`).
- Expéditeur par défaut : **`AFFAIRAGE <no-reply@affairage.ci>`** (nom + email codés dans le service).

### Système de notifications push

- **Transport** : **Expo Push API** (`exp.host/--/api/v2/push/send`) depuis `Push_Service`.
- **Jetons** : stockés en base (`wp_affairage_user_devices`), filtrage selon préférences (`push_enabled`, `breaking_news` pour le type `breaking`).
- **Invités** : routes publiques `POST .../devices/register-public` et `.../unregister-public` pour enregistrer un token sans compte (`user_id = 0`), migrable au login.
- **Payload** : `title`, `body`, `data` (type, postId, url, sourceId, sourceName, imageUrl), et pour les images compatibles Expo : `mutableContent` + `richContent.image` (HTTPS).
- **Admin / test** : `POST /affairage/v1/push/test` (utilisateur connecté), `POST /affairage/v1/push/broadcast` (capability `manage_options`).

### Gestion des deep links

- **Site WordPress** : liens dans les emails pointent vers `home_url` avec query `affairage_action=verify_email|reset_password` ; le plugin **redirige** vers `affairageapp://auth/verify-email?...` ou `affairageapp://auth/reset-password?...`.
- **App** : routes Expo Router sous `app/auth/` (verify-email, reset-password, etc.) ; schéma d’app défini dans `app.json` (`scheme`: `affairageapp`).
- **Push** : au tap, `notifications.ts` pousse vers `/article/[postId]` si `postId` est présent dans `data`, sinon rubrique si `categoryId` / `categoryKey`.

---

## 3. Authentification et comptes

| Fonction | API (namespace `affairage/v1`) | Notes |
|----------|-------------------------------|--------|
| Inscription | `POST /auth/register` | Crée un utilisateur WP, méta `affairage_email_verified=0`, envoi email de validation. |
| Connexion | `POST /auth/login` | Refuse si email non vérifié. |
| Déconnexion session courante | `POST /auth/logout` | Révoque la ligne de session active. |
| Déconnexion partout | `POST /auth/logout-all` | Révoque toutes les sessions. |
| Profil courant | `GET /auth/me` | Bearer access token. |
| Refresh | `POST /auth/refresh` | Rotation du refresh token ; nouveau JWT access. |
| Mot de passe oublié | `POST /auth/forgot-password` | Email avec lien web → redirection app. |
| Renvoyer validation | `POST /auth/resend-verification` | |
| Valider email (API) | `GET /auth/verify-email` | Jeton + expiration ; méta utilisateur mises à jour. |
| Reset mot de passe | `POST /auth/reset-password` | Clé WordPress standard. |
| Pont reset (web) | `GET /auth/open-reset-password` | Complément au flux lien email. |
| Test email (connecté) | `POST /auth/test-email` | Vérification Brevo / configuration. |

**Sessions multi-appareils** : table `wp_affairage_user_sessions` ; liste `GET /auth/sessions`, révocation unitaire `DELETE /auth/sessions/{sessionId}`.

**Profil** (`/profile`, `/profile/change-password`, `/profile/delete-account`, `/profile/avatar`) : lecture / mise à jour profil, changement mot de passe, suppression de compte (purge des tables AFFAIRAGE + `wp_delete_user`).

---

## 4. Données utilisateur

| Domaine | Endpoints | Persistance |
|---------|-----------|-------------|
| Favoris | `GET/POST /favorites`, `DELETE /favorites/{articleId}` | Table dédiée, clé `(user_id, article_id, source_id)`. |
| Historique | `GET/POST /history` | Liste limitée (ex. 80 entrées côté service), upsert à la vue. |
| Préférences | `GET/PUT /preferences` | Rubriques suivies, breaking news, push, newsletters, fréquence / types d’alertes (champs prévus). |
| Newsletter | Pas d’endpoint REST séparé listé | À la **mise à jour des préférences**, synchronisation table `affairage_newsletter_subscribers` + email équipe si opt-in. |
| Appareils push | `POST /devices/register`, `POST /devices/unregister` (+ variantes **public** sans auth) | Table `wp_affairage_user_devices`. |

---

## 5. Emails

### Système Brevo

- Appel HTTP JSON authentifié par header **`api-key`**.
- Échecs logués côté PHP (`error_log` préfixe `[AFFAIRAGE][MAIL]`).

### Types d’emails envoyés (implémentés)

1. **Vérification de compte** — sujet du type « Activez votre compte AFFAIRAGE », lien web → app.
2. **Réinitialisation mot de passe** — lien web → app.
3. **Compte validé** — confirmation post-vérification.
4. **Mot de passe modifié** — alerte sécurité après reset / changement.
5. **Notification équipe** — nouvelle inscription utilisateur → `inscription@affairage.ci`.
6. **Notification équipe** — inscription / changement newsletter → `newsletter@affairage.ci`.

### Templates

- Fonction **`render_brand_template`** : HTML responsive simple (fond gris, carte blanche, accent orange `#ff6907`, logo optionnel).
- Logo : constante **`AFFAIRAGE_MAIL_LOGO_URL`**, sinon logo du thème, sinon URL upload par défaut documentée dans le code.

### Expéditeur

- **`no-reply@affairage.ci`**, nom d’affichage **AFFAIRAGE** (modifiable dans le code si besoin métier).

### Sécurité et délivrabilité

- Pas de secrets dans le dépôt : clé Brevo uniquement côté serveur (`wp-config.php`).
- En-tête custom **`X-Affairage-Mail`** avec le type logique pour le traçage côté outils.
- Délivrabilité : dépend du domaine `affairage.ci` (SPF/DKIM/DMARC côté DNS — hors périmètre code ; à valider en production).

---

## 6. Notifications

### Push mobile

- Cible **Expo** (tokens `ExponentPushToken[...]`).
- Corps tronqué (~**118 caractères**, équivalent environ **3 lignes** sur mobile) ; **image à la une** en HTTPS pour les articles AFFAIRAGE et pour les flux distants avec `_embed`.

### Déclenchement

- **Publication** : hook WordPress sur passage à `publish` (sauf republication) — constante **`AFFAIRAGE_API_PUSH_ON_PUBLISH`** pour désactiver si défini à `false`.
- **Multi-sources** : cron **`affairage_api_poll_remote_feeds`** (toutes les 10 min) ; comparaison du dernier ID par source ; désactivable avec **`AFFAIRAGE_API_REMOTE_FEED_POLL`** à `false`.

### Multi-sources

- Sources distantes configurées dans `Remote_Feed_Poll_Service` (Europe Actu, Sport + Inter) ; titres / extraits / liens / images issus du JSON REST WordPress distant.

### Navigation depuis notification

- Données `data` : au minimum **`postId`** (+ `sourceId` pour l’article hors site principal).
- L’app ouvre **`/article/[postId]`** avec les paramètres attendus par `ArticleScreen` / navigation article.

---

## 7. Fonctionnement côté app mobile

### Navigation

- **Onglets** : fichier `app/(tabs)/_layout.tsx` ; écrans métier dans `screens/` importés par les routes légères `app/**`.
- **Modales / piles** : article en modal plein écran, auth, catégories, recherche, favoris, réglages, etc.

### États (loading, erreurs)

- Patterns classiques React (états locaux, indicateurs de chargement, refresh) sur les écrans liste et article ; caches disque / mémoire pour listes (ex. rubriques, accueil) selon fichiers `lib/*-cache.ts`.

### Deep linking

- Schéma **`affairageapp`** ; écrans `app/auth/verify-email`, `app/auth/reset-password`, etc.
- Le plugin assure la **redirection HTTPS → deep link** pour les liens dans les emails.

### Synchronisation avec le backend

- Client API centralisé vers `affairage/v1` avec **Bearer JWT** ; refresh automatique côté `auth-service` / stockage sécurisé (`expo-secure-store`).
- Favoris et préférences : lecture / écriture via les routes documentées ; newsletter alignée côté serveur lors du `PUT /preferences`.

---

## 8. Sécurité et robustesse

### Tokens

- **Access** : JWT **HS256**, TTL **900 s (15 min)**, claims `sub` (user), `sid` (session).
- **Refresh** : opaque, **TTL 30 jours**, stocké **hashé** en base ; rotation à chaque refresh.
- Secret : constante **`AFFAIRAGE_API_JWT_SECRET`** (recommandé en prod) ; repli sur `wp_salt('auth')` si absent (moins idéal pour la portabilité).

### Sessions

- Révocation par logout / logout-all / révocation d’une ligne ; contrôle d’accès sur routes sensibles via décodage JWT + session active.

### Erreurs API

- Réponses normalisées via helper **`Response`** (codes métier type `unauthorized`, `invalid_payload`, etc.).

### Logs

- **`error_log`** pour échecs mail, push, clés reset, etc. Pas de stack centralisée dans le plugin (à compléter au besoin avec monitoring hébergeur).

---

## 9. Ce qui est prêt pour la production (fonctionnel dans le code)

- API auth complète + sessions listables / révocables.
- Profil, avatar, changement mot de passe, suppression de compte.
- Favoris, historique, préférences, enregistrement appareils push (connecté + invité).
- Emails transactionnels Brevo (validation, reset, alertes, notifications internes).
- Push à la publication + polling multi-sources + test utilisateur + broadcast admin.
- Payload push enrichi (image HTTPS, texte court) ; extension iOS pour rendu image.
- Deep links email → app.
- Documentation contrat auth (`services/auth/WORDPRESS_AUTH_V1_CONTRACT.md`) et architecture backend V1 (`backend/.../docs/BACKEND_V1_ARCHITECTURE.md`).

**À valider en conditions réelles** : DNS / réputation email, charge cron hébergeur, quotas Expo push, politique App Store / Play (comptes, données, notifications).

---

## 10. Points restant à améliorer (pistes)

- **Tests automatisés** (API + app) : peu ou pas dans le dépôt pour l’instant.
- **Performance** : caches réseau côté catégories / listes ; poursuivre le profilage sur gros flux.
- **UX** : parcours hors-ligne, messages d’erreur homogènes, accessibilité.
- **Observabilité** : agrégation des logs, alertes sur échecs Brevo / push.
- **Newsletter** : aujourd’hui **projection interne** + alertes équipe ; intégration Brevo **listes / automations** ou double opt-in strict si exigence légale renforcée.
- **Évolutions** : BFF non-WordPress derrière les mêmes routes ; abonnements payants (tables / contrats déjà évoqués dans la doc d’architecture).

---

## 11. Instructions de déploiement

### Backend WordPress (plugin)

1. Déployer le dossier **`backend/wordpress/plugins/affairage-api/`** vers `wp-content/plugins/affairage-api/` (rsync : script `scripts/deploy-affairage-plugin.sh` + fichier `scripts/deploy-affairage-plugin.env`, ou zip `npm run package:plugin` + upload / FTP).
2. **Activer** le plugin dans l’admin WordPress (création des tables).
3. Vérifier que le **cron WordPress** tourne (visites du site ou tâche système `wp cron event run` selon hébergeur) pour le polling des flux distants.

### Variables et constantes (`wp-config.php` recommandé)

| Constante | Rôle |
|-----------|------|
| `AFFAIRAGE_API_JWT_SECRET` | Secret HMAC des JWT (fort, unique). |
| `AFFAIRAGE_BREVO_API_KEY` | Clé API Brevo transactionnelle. |
| `AFFAIRAGE_MAIL_LOGO_URL` | (Optionnel) URL absolue du logo dans les emails. |
| `AFFAIRAGE_API_PUSH_ON_PUBLISH` | (Optionnel) `false` pour désactiver les push à la publication. |
| `AFFAIRAGE_API_REMOTE_FEED_POLL` | (Optionnel) `false` pour désactiver le cron multi-sources. |

### Application mobile

1. Variables d’environnement Expo (**URL WordPress**, endpoints) selon `services/auth/config.ts` / constantes du projet.
2. **`eas build`** (iOS / Android) ; pour les **images dans les notifications iOS**, build incluant la cible **Notification Service** (prebuild iOS déjà prévu dans le repo avec `@bacons/apple-targets`).
3. Soumission **App Store Connect** / **Google Play** selon vos canaux.

### Schéma récapitulatif

```text
[ App Expo ] --HTTPS--> [ WP REST wp/v2 ]   (contenu)
[ App Expo ] --HTTPS--> [ /wp-json/affairage/v1 ]   (compte, données, push tokens)
[ Plugin ] --HTTPS--> [ Brevo API ]   (emails)
[ Plugin ] --HTTPS--> [ Expo Push API ]   (notifications)
[ Emails ] --HTTPS--> [ Site WP ] --redirect--> [ affairageapp:// ]   (deep links)
```

---

*Ce document est une photographie du dépôt ; en cas de divergence, le code et les fichiers `docs/` du plugin font foi.*
