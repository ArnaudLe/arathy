# AGENTS.md — Arathy

Instructions et référence technique pour les agents IA travaillant sur ce dépôt.

## 1. Présentation du projet

**Arathy** est une application web familiale (SPA en français) permettant de :
1. **Gérer un stock domestique** (`StockComponent`) : ajout, édition, suppression, ajustement rapide des quantités (`+/-`), recherche, filtrage par catégorie, alertes de stock faible et statistiques en temps réel.
2. **Suivre des événements et durées** (`DateCalculatorComponent`) : calcul précis du temps écoulé (années, mois, jours, total en jours) sur 1 période (`date → aujourd'hui`) ou 2 périodes cumulées (`période 1` + `période 2 → aujourd'hui`), avec calcul du prochain anniversaire ou de la prochaine année pleine.
3. **Suivre ses exercices de salle** (onglet Sport) : catalogue personnel d'exercices avec historique, **séance du jour** guidée (choix et ordre des exercices, chronomètre de récupération, récapitulatif) et journal des séances.
4. **Synchroniser les données en temps réel** via **Cloud Firestore** et sécuriser l'accès par **Firebase Authentication** (email / mot de passe).

## 2. Stack technique

- **Framework** : Angular `22.3.x` (standalone par défaut, Signals, `@angular/build:application`)
- **Langage** : TypeScript `6.0.x` (`strict: true`, `moduleResolution: "bundler"`)
- **Backend / BaaS** : Firebase `13.5.x` & `@angular/fire` `22.0.x` (Firestore + Auth)
- **Réactivité** : Angular Signals (`signal`, `computed`, `toSignal`, `viewChild`) + RxJS `7.8.x`
- **Tests unitaires** : Vitest `4.x` + `jsdom` via `@angular/build:unit-test`
- **Glisser-déposer** : `@angular/cdk/drag-drop` (tactile), utilisé uniquement dans un composant lazy (préparation de séance)
- **PWA** : `@angular/service-worker` (installable sur mobile, cache hors ligne, actif uniquement en build de production)
- **Hébergement** : Netlify (`netlify.toml`, publication de `dist/arathy/browser`, déploiement automatique sur push `master`)
- **Runtime recommandé** : Node.js `26.x` (aligné avec `NODE_VERSION` de `netlify.toml`, minimum `>= 22.22.3`)

## 3. Structure du dépôt

```text
arathy/
├── .agents/
│   └── agents/                          # Définitions des sous-agents du projet (tech-lead, senior-architect)
├── angular.json                         # Builders @angular/build (application, dev-server, unit-test)
├── ngsw-config.json                     # Configuration du service worker Angular (PWA)
├── CHANGELOG.md                         # Historique des modifications (section [Non publié] + versions AAAAMMJJ)
├── firestore.rules                      # Règles de sécurité Firestore (source de vérité, à copier dans la console)
├── netlify.toml                         # Build command + fallback SPA /* -> /index.html (200)
├── specs/                               # Specs des features (workflow §9) : specs/NNN-nom-feature/{spec,plan,tasks}.md
├── scripts/
│   └── build.mjs                        # Wrapper de `ng build` : injecte la version AAAAMMJJ-sha (__APP_VERSION__)
├── public/                              # Fichiers statiques copiés tels quels : manifest.webmanifest, icônes PWA, favicon
├── package.json                         # Dépendances et scripts npm
├── tsconfig.json / tsconfig.app.json    # Config TypeScript stricte
└── src/
    ├── main.ts                          # Bootstrap standalone + providers Router & Firebase
    ├── index.html                       # Document HTML racine (lang="fr")
    ├── typings.d.ts                     # Déclaration globale de __APP_VERSION__
    ├── styles.css                       # Styles globaux, variables CSS (:root), utilitaires (.card, .btn, .input, .grid)
    ├── environments/
    │   └── environment.ts               # Configuration Firebase
    └── app/
        ├── app.component.{ts,html,css}  # Shell principal (loading auth, header desktop/mobile burger, router-outlet)
        ├── app.routes.ts                # Routes lazy-loadées (/login, /stock, /dates, /sport, /sport/preparer, /sport/seance, /sport/seances[/:id])
        ├── guards/
        │   ├── auth.guard.ts            # CanActivateFn vérifiant l'état Firebase Auth
        │   └── active-session.guard.ts  # Accès à /sport/seance (séance en cours) et /sport/preparer (aucune)
        ├── models/
        │   ├── models.ts                # Interfaces StockItem, DateEvent, DateCalculation
        │   ├── sport.models.ts          # Types, constantes (types, zones musculaires) de l'onglet Sport
        │   └── session.models.ts        # Séance en cours (ActiveSession), chronomètre, séance enregistrée (WorkoutSession)
        ├── domain/                      # Logique métier pure et testée (sans Angular ni Firebase)
        │   ├── sport-logic.ts           # Validation, calculs, historique, regroupement, conversions Firestore
        │   ├── session-logic.ts         # Séance du jour : ordre, zones, chronomètre, déroulé, récapitulatif, persistance
        │   └── exercise-catalog.ts      # Catalogue d'exercices types (ids stables)
        ├── services/
        │   ├── app-update.service.ts    # Mises à jour PWA (SwUpdate) : bandeau « Nouvelle version disponible »
        │   ├── auth.service.ts          # Connexion / déconnexion / observable User | null
        │   ├── stock.service.ts         # CRUD Firestore sur la collection 'stock-items'
        │   ├── date.service.ts          # CRUD Firestore sur 'date-events' + calculs de dates locales
        │   ├── sport.service.ts         # CRUD Firestore sur 'users/{uid}/exercises' (réactif à l'utilisateur)
        │   ├── session.service.ts       # Journal Firestore 'users/{uid}/sessions'
        │   ├── active-session.store.ts  # Séance en cours (Signals + localStorage), écritures non bloquantes rejouées
        │   └── date.service.spec.ts     # Tests unitaires de DateService
        └── components/
            ├── login/                   # Formulaire de connexion Firebase Auth
            ├── stock/                   # Gestion du stock domestique
            ├── date-calculator/         # Calculateur de dates et anniversaires
            └── sport/                   # Onglet Sport : page, exercise-card/, exercise-form/ (Signal Forms),
                                         # session-prepare/, session-run/, performance-editor/, rest-timer/,
                                         # session-summary/, session-history/, session-detail/
```

## 4. Commandes utiles

```bash
npm install           # Installer les dépendances
npm start             # Serveur de développement (http://localhost:4200)
npm test              # Lancer les tests unitaires Vitest (mode run, sans watch)
npm run test:watch    # Lancer les tests unitaires en mode watch
npm run typecheck     # Vérification TypeScript stricte (tsc --noEmit -p tsconfig.app.json)
npm run build         # Build de production dans dist/arathy/browser (via scripts/build.mjs, injecte __APP_VERSION__)
```

Toujours exécuter `npm test`, `npm run typecheck` et `npm run build` après toute modification de code pour valider les changements.

## 5. Architecture, données & règles métier

### Collections Firestore & Modèles (`src/app/models/models.ts`)
- **`stock-items`** (`StockItem`) : `id?`, `name`, `quantity`, `unit`, `category`, `alertThreshold`, `notes?`, `createdAt?`, `updatedAt?`.
  - Triés par `createdAt` décroissant.
  - Alerte stock faible lorsque `item.quantity <= item.alertThreshold`.
  - Catégories actuelles : `['Cuisine', 'Hygiène', 'Entretien', 'Autre']`.
- **`date-events`** (`DateEvent`) : `id?`, `title`, `period1Start`, `period1End?`, `period2Start?`, `useTwoPeriods`, `createdAt?`.
  - Triés par `createdAt` décroissant.
  - **Important Firestore** : ne jamais envoyer de propriétés `undefined` dans `addDoc` / `updateDoc`.
- **`users/{uid}/exercises`** (`Exercise`, `src/app/models/sport.models.ts`) : données **personnelles** de l'onglet Sport (spec `specs/001-sport/`).
  - Champs : `name`, `type` (`guidee` | `libre` | `poids-du-corps` | `cardio`), `primaryZone?`, `secondaryZones`, `performance` (`loadMin?`, `loadMax?`, `perSide?`, `barWeight?`, `sets?`, `reps?`, `cardioSteps?`), `settings?`, `notes?`, `catalogId?`, `history`, `createdAt`, `updatedAt`.
  - Historique **embarqué** (`history`, plus récent en premier, au plus une entrée par jour, 1 000 au maximum) : une entrée est créée quand `performance` change.
  - Toujours écrire via `toFirestoreExercise()` (retire `id`, les `undefined` et les champs hors type) : la règle Firestore `hasOnly` refuse tout champ inconnu.
  - Charges : kg entiers sur machine guidée, sauf « par côté » ; décimales (2 max) sinon.
  - `restSeconds?` (15–600, 60 si absent) : temps de récupération, réglé pendant les séances. Le formulaire d'édition ne l'affiche pas : `updateExercise()` doit le **conserver**.
- **`users/{uid}/sessions`** (`WorkoutSession`, `src/app/models/session.models.ts`) : journal des séances (spec `specs/002-seance-du-jour/`).
  - Instantané figé (noms, performances `before` / `after`, statuts `done` | `skipped` | `not-done`), indépendant des exercices ; zones et progressions recalculées à l'affichage.
  - Création, lecture et suppression seulement ; les règles n'autorisent qu'une réécriture **identique** (rejeu idempotent, id généré côté client, `createdAt` = fin de séance).
- **Séance en cours** : jamais dans Firestore, mais dans `localStorage` (`arathy.sport.activeSession`, avec l'uid du propriétaire) via `ActiveSessionStore`. Les écritures Firestore pendant la séance ne sont **pas attendues** (réseau faible à la salle) et sont rejouées tant qu'elles ne sont pas confirmées.
- **Règles Firestore** : `firestore.rules` est la source de vérité. Toute nouvelle collection doit y être ajoutée explicitement (tout le reste est refusé), puis publiée manuellement dans la console.
- **Authentification** : `/stock`, `/dates` et `/sport` sont protégés par `authGuard`. La session Firebase Auth reste persistante côté navigateur.

### Calculs de dates (`DateService`)
- Les champs `<input type="date">` utilisent le format `YYYY-MM-DD`.
- Toujours utiliser `dateService.parseLocalDate(dateString)` et `dateService.formatLocalDate(date)` pour éviter les décalages de fuseau horaire liés à `new Date('YYYY-MM-DD')` (UTC) ou `.toISOString()`.
- Le calcul de jours utilise l'arrondi `Math.round` entre minuits locaux afin de rester exact lors des changements d'heure (DST).

### Logique métier pure (`src/app/domain/`)
- Les règles métier non triviales sont écrites en fonctions pures, sans dépendance Angular ni Firebase, et testées avec Vitest (`*.spec.ts` à côté du fichier). La date du jour est passée en paramètre.
- Services et composants délèguent à ces fonctions (validation des formulaires comprise).

## 6. Conventions & bonnes pratiques

- **Composants Angular** :
  - Standalone par défaut (ne pas ajouter `standalone: true`).
  - Toujours utiliser `changeDetection: ChangeDetectionStrategy.OnPush`.
  - Utiliser `styleUrl` (singulier) pour une feuille de style unique.
  - Utiliser `inject(...)` plutôt que l'injection par constructeur.
- **État & réactivité** :
  - Privilégier les Signals (`signal`, `computed`, `toSignal`, `viewChild`) pour l'état des composants et les requêtes DOM.
  - Pour les souscriptions RxJS manuelles, utiliser `takeUntilDestroyed()`.
  - Dans les templates, utiliser exclusivement le control flow moderne (`@if`, `@else`, `@for (...; track ...)`, `@let`) et non `*ngIf` / `*ngFor`.
- **Routage & Guards** :
  - Lazy-loader les composants de route via `loadComponent`.
  - Les guards (`CanActivateFn`) doivent retourner `true` ou un `UrlTree` (`router.createUrlTree(['/login'])`).
- **TypeScript strict** :
  - Interdiction d'utiliser `any` : typer explicitement les observables (`Observable<User | null>`), objets métier et erreurs (`catch (err: unknown)` avec narrowing `FirebaseError`).
- **HTML / CSS / Langue** :
  - Interface utilisateur, labels et messages en **français**.
  - Réutiliser les classes globales de `src/styles.css` (`.card`, `.btn`, `.input`, `.label`, `.grid`, `.alert`, `.badge`) et les variables CSS (`--primary-color`, etc.).
  - Ajouter `type="button"` sur tout `<button>` qui ne soumet pas un formulaire.
- **Changelog** (`CHANGELOG.md`) :
  - Toute modification visible par l'utilisateur, correction de bug, changement de sécurité, de dépendance ou de déploiement est ajoutée dans la section **`[Non publié]`**, dans la bonne catégorie (Ajouté, Modifié, Corrigé, Supprimé, Sécurité, Technique), en français et du point de vue de l'utilisateur.
  - **Mise en production** (fusion sur `master`) : renommer `[Non publié]` en `[AAAAMMJJ] - AAAA-MM-JJ` (date du jour, cohérente avec le numéro de version affiché en pied de page), en fusionnant avec la section du jour si elle existe déjà, puis recréer une section `[Non publié]` vide. Ce renommage doit faire partie du commit publié.
  - L'agent n'est **pas informé** des commits, fusions ou pushes faits hors de sa session : il fait ce renommage quand l'utilisateur annonce une publication (« je publie », « on met en prod ») ou lui demande de fusionner / pousser sur `master`. Avant de proposer un commit destiné à `master`, il vérifie que `[Non publié]` a bien été daté.
  - Les modifications purement internes sans impact (renommage local, reformatage) n'y figurent pas.
- **Sécurité** :
  - Ne jamais commiter de mots de passe, identifiants utilisateurs ou clés privées serveur dans le dépôt.

## 7. Autonomie : mode « smart approve »

L'agent agit **sans demander d'accord** pour tout ce qui est local, réversible et dans le périmètre de la demande. Il **demande avant d'agir** dès qu'une action est sensible, irréversible, visible de l'extérieur ou sort du périmètre. En cas de doute, il demande.

### ✅ Sans accord préalable

- Lecture et exploration : listage, lecture de fichiers, recherches dans le code, historique git (`git status`, `git diff`, `git log`).
- Création et modification du code source, des tests, des styles et de la documentation (`src/app/**`, `README.md`, `AGENTS.md`, `specs/**`, `.agents/**`) dans le périmètre de la demande.
- Commandes de vérification locales : `npm test`, `npm run typecheck`, `npm run build`, serveur de développement, scripts d'analyse.
- Suppression de fichiers **créés par l'agent pendant la tâche en cours** (fichiers temporaires, essais).
- Fichiers temporaires hors du dépôt (ex. `/tmp`).

### ⚠️ Accord obligatoire avant d'agir

- **Fichiers sensibles** : `src/environments/`, `package.json`, `package-lock.json`, `angular.json`, `tsconfig*.json`, `netlify.toml`, `ngsw-config.json`, règles ou configurations Firebase/Auth, tout fichier contenant des secrets ou affectant directement le build, le déploiement ou la sécurité.
- **Dépendances** : ajout, suppression ou montée de version (`npm install <pkg>`, `npm update`, `ng add`, `ng update`).
- **Suppression** de fichiers existants versionnés ou n'ayant pas été créés par l'agent pendant la tâche.
- **Git** : `commit`, `push`, `merge`, `rebase`, `reset`, `checkout`/`restore` sur des modifications non commitées, changement de branche, toute opération réécrivant l'historique ou `--force`.
- **Actions externes ou en production** : déploiement, écriture ou suppression de données Firestore réelles, modification de comptes Firebase Auth, console Netlify/Firebase, envoi de contenu vers un service tiers.
- **Changements hors périmètre** : refactoring non demandé, modification de comportement existant non prévue, ou écart au plan validé (§9).
- Toute commande destructive ou difficilement réversible.

Quand l'agent demande, il explique en une phrase **quoi** et **pourquoi**, puis attend la réponse. Un accord vaut pour l'action demandée, pas pour les suivantes du même type.

## 8. Agents spécialisés du projet

Deux agents permanents sont définis pour ce dépôt dans `.agents/agents/` :

- **`tech-lead`** ([.agents/agents/tech-lead.md](.agents/agents/tech-lead.md)) — **Tech Lead (développeur senior)** : référent technique sur les choix de librairies, plugins, outillage, conventions de code (`AGENTS.md`), bonnes pratiques Angular/TypeScript/Firebase, stratégie de tests et revue technique.
- **`senior-architect`** ([.agents/agents/senior-architect.md](.agents/agents/senior-architect.md)) — **Architecte Senior** : prend les décisions d'architecture **conjointement avec `tech-lead`** en veillant au respect de l'état de l'art et des bonnes pratiques d'architecture logicielle moderne (découplage, gestion d'état, sécurité, maintenabilité, évolutivité).

### Utilisation & gouvernance conjointe

- **Décision technique / librairies / conventions** : solliciter `tech-lead`.
- **Décision structurante d'architecture** (découpage modulaire, flux de données, modèles Firestore, sécurité, évolution majeure) : solliciter `senior-architect` et `tech-lead` conjointement pour obtenir un arbitrage aligné.
- Si ces types d'agents ne sont pas déjà enregistrés dans la session courante, les déclarer via `define_subagent` à partir des instructions de `.agents/agents/tech-lead.md` et `.agents/agents/senior-architect.md` avant de les invoquer avec `invoke_subagent`.

## 9. Workflow de développement agentique (Spec-Driven Development)

Toute **feature significative** suit le cycle **Specs → Plan → Tasks → Implement → Validate**, avec une **validation explicite de l'utilisateur** à la fin des étapes 1, 2 et 3 avant de passer à la suivante. `AGENTS.md` sert de « constitution » : chaque étape doit en respecter les conventions.

### Quand l'appliquer

- **Obligatoire** pour une feature significative, c'est-à-dire au moins un des cas suivants :
  - nouvel écran, nouvelle route ou nouveau composant métier ;
  - modification d'un modèle ou d'une collection Firestore, de l'authentification ou des règles de sécurité ;
  - ajout d'une dépendance, modification de la configuration de build ou de déploiement ;
  - changement touchant plus de 3 fichiers de code ou nécessitant une décision d'architecture (§8).
- **Facultatif** pour les petits correctifs, ajustements de style ou de libellé, mises à jour de documentation et refactorings locaux sans changement de comportement. En cas de doute, demander à l'utilisateur.

### Artefacts

Les documents sont rédigés en français et versionnés dans `specs/NNN-nom-feature/` (`NNN` = numéro incrémental sur 3 chiffres, ex. `specs/001-liste-de-courses/`) :

| Étape | Livrable | Contenu attendu |
|---|---|---|
| **1. Specs** | `spec.md` | Le **quoi** et le **pourquoi**, sans choix technique : contexte, objectifs, user stories, critères d'acceptation vérifiables, hors périmètre, questions ouvertes. L'agent pose ses questions de clarification **avant** de finaliser. |
| **2. Plan** | `plan.md` | Le **comment** : approche technique, composants/services/modèles impactés, impacts Firestore et sécurité, dépendances éventuelles, alternatives écartées, risques, stratégie de test. Solliciter `tech-lead` (et `senior-architect` pour toute décision structurante, cf. §8). |
| **3. Tasks** | `tasks.md` | Liste ordonnée de tâches petites et vérifiables (cases à cocher `- [ ]`), chacune reliée à un critère d'acceptation, en signalant les fichiers sensibles (§7) concernés. |
| **4. Implement** | Code + tests | Réalisation tâche par tâche en cochant `tasks.md` au fur et à mesure. Tout écart au plan est signalé à l'utilisateur et reporté dans `plan.md`. |
| **5. Validate** | Section « Validation » de `tasks.md` | `npm test`, `npm run typecheck` et `npm run build` au vert, vérification de chaque critère d'acceptation (dans l'application si possible), revue de code (§6), mise à jour de `CHANGELOG.md` (section `[Non publié]`) et de `README.md` / `AGENTS.md` si nécessaire. Résultats consignés fidèlement, y compris les échecs. |

### Règles

- Ne jamais passer à l'étape suivante sans l'accord de l'utilisateur sur le livrable de l'étape en cours (sauf Implement → Validate, qui s'enchaînent).
- Les règles du §7 (mode « smart approve ») restent applicables pendant l'implémentation, même si le plan a été validé.
- Une feature est terminée uniquement quand l'étape Validate est réussie ; le commit référence le dossier de spec (ex. `feat(courses): … (specs/001)`).
