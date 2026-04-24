# AFFAIRAGE — Audit final orienté production

**Portée** : validation de la **mise en production sans risque majeur**.  
**Méthode** : (A) **revue dépôt** — faits observables dans le code ; (B) **matrices de tests réels** — à exécuter sur **staging / prod** et à cocher ; sans exécution de ta part, l’audit reste **partiel** par nature.

**Constat dépôt (factuel)** : aucun fichier `*.test.*` / `*.spec.*` au racine du projet ; pas de suite E2E (Detox, Maestro, etc.) versionnée. La « complétude » des tests fonctionnels **ne peut pas** être attestée par ce document seul.

---

## 1. Tests fonctionnels complets

### 1.1 Matrice à exécuter (coche après test réel)

| ID | Flux | Étapes minimales | Résultat attendu |
|----|------|------------------|------------------|
| T-A1 | Inscription | Email nouveau, mot de passe, nom | Compte créé ; email validation reçu ; pas de session pleine si `verification_required` selon config backend |
| T-A2 | Connexion avant validation | Même email non vérifié | Erreur `email_not_verified` (app + API alignés) |
| T-A3 | Validation email | Lien email → navigateur → redirect `affairageapp://auth/verify-email?...` | App ouverte sur écran verify ; compte validé côté API |
| T-A4 | Connexion après validation | Login | Session avec access + refresh |
| T-A5 | Refresh token | Attendre > 15 min ou forcer JWT expiré ; action protégée | `hydrateSession` refresh (`auth-service.ts` : marge 60 s avant expiry) ou re-login si refresh révoqué |
| T-A6 | Logout | Déconnexion | Session locale effacée ; optionnellement 401 si appel API après |
| T-A7 | Logout all | Depuis réglages | Toutes sessions révoquées ; autres appareils déconnectés |
| T-A8 | Liste / révocation session | `GET /auth/sessions` + revoke une ligne | Session ciblée morte |
| T-A9 | Forgot password | Demande reset | Email reçu ; lien → reset in-app |
| T-A10 | Reset password | Nouveau MDP valide | Connexion OK ; email « mot de passe modifié » |
| T-A11 | Changement MDP (connecté) | Profil | Même cohérence que T-A10 |
| T-A12 | Suppression compte | Flow UI + API | Lignes AFFAIRAGE + user WP supprimés ; plus de login |
| T-F1 | Favoris | Ajout article source `affairage` puis autre `source_id` | `GET /favorites` reflète les deux |
| T-F2 | Retrait favori | DELETE avec `articleId` (+ source si requis) | Disparu |
| T-H1 | Historique | Lecture article puis `GET /history` | Entrée présente ; limite ~80 côté service à vérifier |
| T-P1 | Préférences | `PUT` push off / breaking off | Persisté ; push ciblés respectés (voir §5) |
| T-P2 | Newsletter prefs | Activer éditorial / marketing | Table interne + mail équipe si règle métier (opt-in) |

### 1.2 Edge cases (obligatoires avant prod)

| ID | Scénario | Comportement attendu (d’après code) | Risque si non testé |
|----|----------|-------------------------------------|------------------------|
| E1 | Access JWT expiré + refresh valide | `hydrateSession` tente refresh ; succès → session | Utilisateur déconnecté à tort |
| E2 | Refresh expiré / révoqué | Catch → `writeStoredSession(null)` | OK si UX « reconnectez-vous » |
| E3 | API 5xx / timeout login | `auth_backend_unavailable` / erreurs réseau | Message utilisateur ; pas de crash |
| E4 | **Offline** au cold start | Pas de `NetInfo` global repéré dans le grep projet | Listes peuvent rester vides ou erreurs selon écran ; **à valider manuellement** |
| E5 | Double tap notification | `shouldSkipAsDuplicate` ~1,5 s (`notifications.ts`) | Pas de double navigation |
| E6 | Notification sans `postId` mais `categoryKey` | Route vers `/categories` | Comportement métier OK |

**Statut revue code** : gestion refresh / logout défensive présente (`auth-service.ts`) ; **couverture offline non démontrée** au niveau global.

---

## 2. Audit mobile réel (iOS / Android)

### 2.1 À exécuter sur **deux** OS minimum

| Cas | iOS | Android | Notes |
|-----|-----|---------|--------|
| Cold start | ☐ | ☐ | Splash, fonts, pas de blocage infini |
| App **foreground** + tap push | ☐ | ☐ | Navigation article (`postId` + `sourceId`) |
| App **background** + tap push | ☐ | ☐ | |
| App **tuée** (swipe) + tap push | ☐ | ☐ | Cold start + deep route |
| verify-email deep link | ☐ | ☐ | Depuis Mail / Safari |
| reset-password deep link | ☐ | ☐ | Idem |
| Image dans push (si build avec NSE iOS) | ☐ | N/A ou ☐ | Android : `richContent` natif Expo ; iOS : extension |

### 2.2 Constats dépôt (non substitut d’essai device)

- Navigation push centralisée : `services/domain/notifications.ts` + bootstrap dans `app/_layout.tsx`.
- iOS vignette : dépend d’une **build** incluant `targets/notification-service` (déjà dans le repo).

---

## 3. Audit backend

### 3.1 Stabilité des endpoints

- Namespace unique `affairage/v1` ; contrat décrit dans `docs/BACKEND_V1_ARCHITECTURE.md` et `WORDPRESS_AUTH_V1_CONTRACT.md`.
- **Recommandation prod** : monitoring HTTP (uptime + latence p95) sur `/wp-json/affairage/v1/auth/me` (auth) et une route publique légère.

### 3.2 Gestion des erreurs

- Réponses d’erreur via `WP_Error` + helper `Response::error` (code + message + status).
- **À vérifier en prod** : pas de fuite de stack traces dans les réponses JSON (réglages WP `WP_DEBUG` désactivé).

### 3.3 Sécurité (auth, tokens, sessions)

| Élément | Implémentation | Niveau |
|---------|----------------|--------|
| JWT access | HS256, TTL 15 min, `sub` + `sid` | Standard si **secret fort** (`AFFAIRAGE_API_JWT_SECRET`) |
| Secret par défaut | Repli `wp_salt('auth')` si constante absente | **Moyen** : dépend de la config WP ; **exiger** la constante en prod |
| Refresh | Opaque, hashé en DB, rotation | Bon pattern |
| Sessions | Révocation par logout / delete row | OK |
| Push tokens publics | Validation préfixe `ExponentPushToken[` + longueur | Limite le spam de tokens ; reste surface publique **à rate-limit** côté hébergeur/WAF si abus |

### 3.4 Logs

- `error_log` PHP pour mails, push, etc. **Pas** d’agrégation (Sentry, CloudWatch, etc.) dans le plugin.
- **Risque** : diagnostic lent en incident sans accès logs serveur.

---

## 4. Audit emails

### 4.1 Délivrabilité (inbox vs spam)

**Non vérifiable dans le dépôt.** À faire avec comptes Gmail / Outlook / Orange réels :

- SPF, DKIM, DMARC sur le domaine d’envoi (`affairage.ci`).
- Alignement **From** = domaine authentifié Brevo.
- Contenu HTML : lien HTTPS, ratio texte/image OK.

### 4.2 Cohérence expéditeur

- Code : `no-reply@affairage.ci` + nom **AFFAIRAGE** (`Mail_Service`). Cohérent si le domaine est validé dans Brevo.

### 4.3 Robustesse échec

- `send_html` retourne `false` ; appels loguent mais **ne bloquent** pas toujours le flux métier (ex. forgot-password ne révèle pas si email inconnu — bon pour l’énumération).
- **Point d’attention** : si Brevo est down, utilisateurs sans mail ; à monitorer (alerte sur taux d’échec).

---

## 5. Audit notifications

### 5.1 Envoi réel

- Affairage : transition `publish` → `Push_Service::send_breaking_news_for_post` (si constante active).
- Distant : cron `affairage_api_poll_remote_feeds` — **dépend du cron WP** (trafic site ou cron système).

### 5.2 Multi-device

- Un token par ligne ; même user plusieurs lignes possibles ; `DeviceNotRegistered` → suppression token côté plugin.

### 5.3 Cohérence préférences

- Breaking : utilisateurs avec `push_enabled` + `breaking_news` (ou invités sans ligne prefs = reçu selon requête SQL dans `Device_Service::list_tokens_eligible_for_payload`).
- **Test obligatoire** : utilisateur avec breaking OFF ne doit pas recevoir type `breaking` ; invité avec préférences nulles = comportement documenté dans le code (clause SQL) — **valider** que c’est bien le produit voulu.

---

## 6. Performance

### 6.1 Mesures réelles (à faire)

| Mesure | Outil suggéré | Cible indicative |
|--------|---------------|------------------|
| API `affairage/v1` p95 | curl + ApacheBench, ou APM hébergeur | &lt; 500 ms hors gros médias |
| WP `wp/v2/posts` | Idem | Selon CDN / cache WP |
| Temps ouverture app | Xcode Instruments / Android Profiler | Sujet UX |

### 6.2 Constats code (cache)

- Listes catégories / prefetch / caches disque (`lib/*-cache.ts`, `fetchCategoryPostsWithChildren` avec cache court + IDs enfants mis en cache) — **amélioration** déjà amorcée ; mesurer sur 3G réel.

---

## 7. Points critiques / risques

| ID | Risque | Gravité | Mitigation |
|----|--------|---------|------------|
| R1 | **Aucun test automatisé** dans le repo | **Critique** (pour « preuve » de non-régression) | Introduire au minimum tests API (plugin) + smoke E2E (Maestro) sur auth + push tap |
| R2 | **Cron WordPress** non fiable (mutualisé) | **Moyen** à **Critique** si push multi-sources = promesse produit | `wp cron event run` planifié côté serveur ; surveiller `affairage_api_poll_remote_feeds` |
| R3 | **JWT secret** non défini en prod | **Critique** | Forcer `AFFAIRAGE_API_JWT_SECRET` + procédure rotation |
| R4 | **Offline** non architecturé globalement | **Moyen** | UX explicite + file d’attente ou cache ; tests avion |
| R5 | **Délivrabilité email** non validée | **Moyen** | Campagne de tests + Postmaster |
| R6 | **Surface publique** `register-public-device` | **Moyen** | WAF / rate limit ; surveillance abus |
| R7 | **File EAS gratuite** / build iOS | **Faible** (délai) | Plan build ou local |
| R8 | Logs PHP uniquement fichier | **Moyen** | Centralisation + rétention |

---

## 8. Verdict final

### Prêt production ?

**Non certifié « prêt sans risque majeur » uniquement sur la base du dépôt**, car :

1. Il n’y a **pas** de suite de tests automatisés traçables dans le projet.  
2. Les scénarios **device** (push tué/background, deep links sur vrais OS, délivrabilité) **doivent** être passés sur **ton** infra.

### Condition « go » recommandée

- Toutes les lignes des **§1–2** cochées sur **build de prod** + **backend de prod** (ou miroir staging).  
- `AFFAIRAGE_API_JWT_SECRET` + Brevo + cron validés.  
- Décision produit sur **invités** et breaking (SQL actuel).

### Ce qu’il reste à corriger / compléter **avant** lancement si tu vises un niveau « assurance »

1. Exécuter et **archiver** les résultats des matrices §1–2 (PDF / Notion).  
2. Vérifier **DNS / Brevo** sur un panel de boîtes mail.  
3. Activer **surveillance** (uptime API + alertes mail Brevo).  
4. (Fortement recommandé) Ajouter **tests automatisés minimaux** ou une **checklist QA signée**.

---

*Document généré pour compléter `docs/AFFAIRAGE_SYSTEM_OVERVIEW.md`. Les cases ☐ sont destinées à être remplies par l’équipe en charge du run de validation.*
