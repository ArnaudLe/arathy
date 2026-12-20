# AGENTS.md — Arathy

Instructions et référence technique pour les agents IA travaillant sur ce dépôt.

## 1. Présentation du projet

**Arathy** est une application web familiale (SPA en français) permettant de :
1. **Gérer un stock domestique** (`StockComponent`) : ajout, édition, suppression, ajustement rapide des quantités (`+/-`), recherche, filtrage par catégorie, alertes de stock faible et statistiques en temps réel.
2. **Suivre des événements et durées** (`DateCalculatorComponent`) : calcul précis du temps écoulé (années, mois, jours, total en jours) sur 1 période (`date → aujourd'hui`) ou 2 périodes cumulées (`période 1` + `période 2 → aujourd'hui`), avec calcul du prochain anniversaire ou de la prochaine année pleine.
3. **Synchroniser les données en temps réel** via **Cloud Firestore** et sécuriser l'accès par **Firebase Authentication** (email / mot de passe).

## 2. Stack technique

- **Framework** : Angular `22.3.x` (standalone par défaut, Signals, `@angular/build:application`)
- **Langage** : TypeScript `6.0.x` (`strict: true`, `moduleResolution: "bundler"`)
- **Backend / BaaS** : Firebase `13.5.x` & `@angular/fire` `22.0.x` (Firestore + Auth)
- **Réactivité** : Angular Signals (`signal`, `computed`, `toSignal`, `viewChild`) + RxJS `7.8.x`
- **Tests unitaires** : Vitest `4.x` + `jsdom` via `@angular/build:unit-test`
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
├── netlify.toml                         # Build command + fallback SPA /* -> /index.html (200)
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
        ├── app.routes.ts                # Routes lazy-loadées (/login, /stock, /dates)
        ├── guards/
        │   └── auth.guard.ts            # CanActivateFn vérifiant l'état Firebase Auth
        ├── models/
        │   └── models.ts                # Interfaces StockItem, DateEvent, DateCalculation
        ├── services/
        │   ├── app-update.service.ts    # Mises à jour PWA (SwUpdate) : bandeau « Nouvelle version disponible »
        │   ├── auth.service.ts          # Connexion / déconnexion / observable User | null
        │   ├── stock.service.ts         # CRUD Firestore sur la collection 'stock-items'
        │   ├── date.service.ts          # CRUD Firestore sur 'date-events' + calculs de dates locales
        │   └── date.service.spec.ts     # Tests unitaires de DateService
        └── components/
            ├── login/                   # Formulaire de connexion Firebase Auth
            ├── stock/                   # Gestion du stock domestique
            └── date-calculator/         # Calculateur de dates et anniversaires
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
- **Authentification** : `/stock` et `/dates` sont protégés par `authGuard`. La session Firebase Auth reste persistante côté navigateur.

### Calculs de dates (`DateService`)
- Les champs `<input type="date">` utilisent le format `YYYY-MM-DD`.
- Toujours utiliser `dateService.parseLocalDate(dateString)` et `dateService.formatLocalDate(date)` pour éviter les décalages de fuseau horaire liés à `new Date('YYYY-MM-DD')` (UTC) ou `.toISOString()`.
- Le calcul de jours utilise l'arrondi `Math.round` entre minuits locaux afin de rester exact lors des changements d'heure (DST).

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
- **Sécurité** :
  - Ne jamais commiter de mots de passe, identifiants utilisateurs ou clés privées serveur dans le dépôt.

## 7. Autonomie, lectures et validation utilisateur

- **Lectures et exploration sans accord préalable** : les opérations en lecture seule (listage de dossiers `ls`, lecture de fichiers, recherches dans le code, consultation d'historique ou exécution de vérifications non destructives) ne nécessitent **aucune** demande d'accord auprès de l'utilisateur.
- **Validation utilisateur obligatoire uniquement pour les actions à risque** :
  - Toute **suppression de fichier** (`rm`, suppression via outil).
  - Toute **modification de fichier sensible**, notamment : `src/environments/`, `package.json`, `package-lock.json`, `angular.json`, `tsconfig.json`, `tsconfig.app.json`, `netlify.toml`, règles ou configurations Firebase/Auth, et tout fichier contenant des secrets ou affectant directement le build, le déploiement ou la sécurité.

## 8. Agents spécialisés du projet

Deux agents permanents sont définis pour ce dépôt dans `.agents/agents/` :

- **`tech-lead`** ([.agents/agents/tech-lead.md](.agents/agents/tech-lead.md)) — **Tech Lead (développeur senior)** : référent technique sur les choix de librairies, plugins, outillage, conventions de code (`AGENTS.md`), bonnes pratiques Angular/TypeScript/Firebase, stratégie de tests et revue technique.
- **`senior-architect`** ([.agents/agents/senior-architect.md](.agents/agents/senior-architect.md)) — **Architecte Senior** : prend les décisions d'architecture **conjointement avec `tech-lead`** en veillant au respect de l'état de l'art et des bonnes pratiques d'architecture logicielle moderne (découplage, gestion d'état, sécurité, maintenabilité, évolutivité).

### Utilisation & gouvernance conjointe

- **Décision technique / librairies / conventions** : solliciter `tech-lead`.
- **Décision structurante d'architecture** (découpage modulaire, flux de données, modèles Firestore, sécurité, évolution majeure) : solliciter `senior-architect` et `tech-lead` conjointement pour obtenir un arbitrage aligné.
- Si ces types d'agents ne sont pas déjà enregistrés dans la session courante, les déclarer via `define_subagent` à partir des instructions de `.agents/agents/tech-lead.md` et `.agents/agents/senior-architect.md` avant de les invoquer avec `invoke_subagent`.
