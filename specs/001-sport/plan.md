# Plan 001 — Onglet « Sport » : catalogue d'exercices

- **Statut** : ✅ Validé (v3, 2026-12-20) — revu par `tech-lead` et `senior-architect`, catalogue complété par l'utilisateur
- **Date** : 2026-12-20
- **Spec de référence** : [spec.md](./spec.md) (v3, validée le 2026-12-20)
- **Étape du workflow** : 2. Plan (cf. `AGENTS.md` §9)

## 1. Résumé de l'approche

Nouvelle route lazy-loadée `/sport` protégée par `authGuard`, et un nouvel onglet dans le header (desktop + burger mobile). Les données sont stockées dans Firestore **sous le compte de l'utilisateur** (`users/{uid}/exercises`), avec l'historique **embarqué** dans le document de l'exercice. Toute la logique métier (calculs, validation, formatage, historique, regroupement, recherche dans le catalogue) est isolée dans des **fonctions pures testées** ; les composants ne font qu'afficher et déléguer. Le catalogue d'exercices types est une **constante TypeScript** livrée avec l'application.

Logique pure et catalogue sont placés dans un nouveau dossier **`src/app/domain/`** (ni services injectables, ni composants), le reste suit l'organisation par couches existante (pas de dossier `features/`, KISS).

Aucune nouvelle dépendance npm.

## 2. Décisions d'architecture

### D1 — Emplacement des données : sous-collection par utilisateur

`users/{uid}/exercises/{exerciseId}`

- ✅ Confidentialité garantie par une règle Firestore simple (`request.auth.uid == uid`), sans champ `ownerId` à maintenir ni requête filtrée à ne pas oublier.
- ✅ Aucun index composite nécessaire : le tri et le regroupement se font côté client (quelques dizaines d'exercices).
- ✅ Prépare la spec 002 : un futur `users/{uid}/programs/{date}` (contenant des `exerciseIds`) s'ajoutera sous le même préfixe ; la synthèse des zones se calculera côté client à partir des exercices déjà chargés. Il faudra alors ajouter un bloc explicite dans les règles (D5), ce qui est voulu.
- ❌ Écartée : collection racine `exercises` + champ `ownerId`. Règles plus complexes (`resource.data.ownerId` en lecture, `request.resource.data.ownerId` en écriture) et risque de fuite si une requête oublie le filtre.

### D2 — Historique embarqué dans l'exercice (tableau `history`)

- ✅ **R9 gratuite** : supprimer l'exercice supprime son historique (Firestore ne supprime pas les sous-collections en cascade côté client).
- ✅ **Atomicité** : la mise à jour de la performance et de l'historique se fait en un seul `updateDoc`.
- ✅ **Une seule lecture** pour afficher la liste et l'historique.
- ✅ Volume négligeable : une entrée ≈ 100–300 octets, au maximum une par jour (R8) → des années d'historique restent très loin de la limite de 1 Mio par document.
- ❌ Écartée : sous-collection `history/{YYYY-MM-DD}`. L'id par date rendrait R8 naturelle, mais impose une suppression en cascade manuelle, des lectures supplémentaires et des écritures en batch.
- ⚠️ Réécriture du tableau complet à chaque mise à jour, calculé depuis le dernier état reçu en temps réel : acceptable pour un usage mono-utilisateur. Une modification simultanée depuis deux appareils au même instant pourrait perdre une des deux ; risque jugé négligeable (pas de transaction, qui échouerait hors ligne).
- 🔒 Taille de l'historique plafonnée à 1 000 entrées par les règles Firestore (D5).
- 🧭 Évolution : un futur **journal de séances** ira dans une collection séparée `users/{uid}/sessions`, et non dans `history`, qui reste réservé à l'évolution de la performance de référence.

### D3 — Logique métier pure et testée

Toutes les règles R2 à R10 et R12 sont implémentées dans `src/app/domain/sport-logic.ts`, sous forme de fonctions pures sans dépendance Angular ni Firebase (la date du jour `today: string` est passée en paramètre), couvertes par des tests Vitest. Le service Firestore et les composants s'appuient dessus. Les formulaires délèguent leur validation métier à `validateExercise()`, afin que les tests restent concentrés sur les fonctions pures.

### D4 — Catalogue d'exercices types : constante versionnée dans le code

- ✅ Zéro lecture Firestore, disponible hors ligne, relu en revue de code comme le reste.
- ✅ R12 « indépendance » : à la création, les valeurs du catalogue sont **copiées** dans l'exercice ; seul un `catalogId` facultatif est conservé à titre indicatif. Les ids du catalogue sont **stables** (jamais renommés), vérifié par un test.
- Format d'une entrée : `{ id, name, aliases: string[], type, primaryZone?, secondaryZones, perSide?, barWeight? }`.
- ❌ Écartée : collection Firestore `exercise-catalog`. Inutile tant que le catalogue n'est pas modifiable par l'utilisateur (hors périmètre).

### D5 — Sécurité côté serveur : nouvelles règles Firestore

Chemins **explicites** (tout ce qui n'est pas listé est refusé, pas de joker `{document=**}`) et **validation de schéma minimale** (champs autorisés, types de base, tailles maximales), sans validation profonde. Les règles existantes de `stock-items` et `date-events` restent inchangées :

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /stock-items/{itemId} {
      allow read, write: if request.auth != null;
    }
    match /date-events/{eventId} {
      allow read, write: if request.auth != null;
    }
    match /users/{uid} {
      function isOwner() {
        return request.auth != null && request.auth.uid == uid;
      }
      match /exercises/{exerciseId} {
        allow read, delete: if isOwner();
        allow create, update: if isOwner() && isValidExercise(request.resource.data);
      }
    }
    function isValidExercise(d) {
      return d.keys().hasOnly(['name', 'type', 'primaryZone', 'secondaryZones', 'performance',
                               'settings', 'notes', 'catalogId', 'history', 'createdAt', 'updatedAt'])
        && d.keys().hasAll(['name', 'type', 'secondaryZones', 'performance', 'history'])
        && d.name is string && d.name.size() > 0 && d.name.size() <= 100
        && d.type in ['guidee', 'libre', 'poids-du-corps', 'cardio']
        && d.secondaryZones is list && d.secondaryZones.size() <= 13
        && d.performance is map
        && d.history is list && d.history.size() <= 1000
        && (!('settings' in d) || (d.settings is string && d.settings.size() <= 500))
        && (!('notes' in d) || (d.notes is string && d.notes.size() <= 2000));
    }
  }
}
```

Les règles sont aujourd'hui gérées uniquement dans la console Firebase (pas de `firebase.json` ni de CLI dans le dépôt). Le plan prévoit :
- un fichier **`firestore.rules`** versionné à la racine, servant de source de vérité et de documentation, avec un commentaire d'en-tête rappelant qu'il doit être copié dans la console pour être publié ;
- la mise à jour de la section « Sécuriser les données » du README ;
- une **action manuelle de l'utilisateur** : copier les règles dans la console Firebase puis publier (sans cela, la page Sport recevra « permission denied »).

### D6 — Formulaires : Signal Forms (`@angular/forms/signals`)

L'API Signal Forms est publique depuis Angular 22.0 et s'aligne avec la convention « Signals d'abord » d'`AGENTS.md`. Elle gère la validation déclarative (règles conditionnelles selon le type d'exercice) et les tableaux dynamiques (étapes cardio).
- Vérifié dans `@angular/forms` 22.3.3 : `form`, `applyEach`, `applyWhen`, `required`, `validate`, `validateTree`, `hidden`, `submit` et la directive `FormField` (`[formField]`) sont `@publicApi 22.0`.
- **Modèle de formulaire dédié** `ExerciseFormModel`, **sans propriété optionnelle** (une propriété `?` donne un `FieldTree | undefined`) et avec les nombres en `string` (cohérent avec D7). Conversion vers `Exercise` par une fonction pure `exerciseFromForm()` / `formFromExercise()`.
- Validation métier déléguée à `validateExercise()` via `validateTree` ; `applyEach` pour les étapes cardio.
- Alternative : `FormsModule` + `ngModel`, comme le composant Stock. Plus familier, mais la validation conditionnelle et le tableau d'étapes y seraient plus verbeux ; repli possible si un blocage apparaît, signalé à l'utilisateur.
- Les composants existants ne sont **pas** migrés (hors périmètre).

### D7 — Saisie des nombres décimaux

Les charges libres (« 6,25 ») et les vitesses ou inclinaisons cardio (« 12,5 ») sont saisies dans des `<input type="text" inputmode="decimal">`, pour accepter la virgule française sur tous les navigateurs mobiles, puis converties par `parseDecimal()` (qui refuse les chaînes vides ou ne contenant que des espaces). Toutes les charges utilisent `inputmode="decimal"` (une machine guidée « par côté » accepte les décimales) ; les séries, les répétitions et les durées utilisent `inputmode="numeric"` ; ce dernier n'affiche qu'un clavier numérique, le caractère entier est donc validé dans `validateExercise()`. L'affichage passe par `Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 })`.

### D8 — Données Firestore sans `undefined`

Conformément à `AGENTS.md`, le service construit les documents via une fonction pure `toFirestoreExercise()` (dans `domain/`), plutôt que d'activer `ignoreUndefinedProperties` globalement (qui modifierait le comportement de Stock et Dates). Elle :
- omet les champs `undefined` et les chaînes vides ;
- **retire `id`** (sinon la règle `hasOnly` refuse l'écriture) ;
- **retire les champs qui ne concernent pas le type** : charges, barre, séries et répétitions pour le cardio ; étapes hors cardio ; `barWeight` hors type Libre. Sans cela, des champs cachés resteraient dans `performance` et fausseraient R7.

### D9 — Service Firestore réactif à l'utilisateur

- **Lecture** : `user$.pipe(map(u => u?.uid ?? null), distinctUntilChanged(), switchMap(uid => uid ? collectionData(...) : of([])), catchError(...))`.
  - `distinctUntilChanged` évite de relancer l'écoute à chaque rafraîchissement du jeton (environ toutes les heures).
  - `of([])` quand l'utilisateur est déconnecté, pour couper l'écoute et éviter des « permission denied » après déconnexion.
  - `collectionData` appelé dans `runInInjectionContext` (injecteur conservé dans le service), sinon AngularFire émet un avertissement hors contexte d'injection.
- **Écritures** : uid lu via `inject(Auth).currentUser`, erreur explicite s'il est absent.
- **Erreurs** : `catch (err: unknown)` avec narrowing `FirebaseError` ; `permission-denied` traduit en message français. Côté lecture, `catchError` alimente un signal `loadError` affiché dans la page (ex. « Accès refusé : les règles Firestore de l'onglet Sport ne sont pas encore publiées »), car `toSignal` relancerait sinon l'erreur et casserait la page.
- Typage : `collectionData(…, { idField: 'id' }) as Observable<Exercise[]>`, comme `StockService`, sans `any`.

## 3. Modèle de données

Nouveau fichier `src/app/models/sport.models.ts` :

```ts
export type ExerciseType = 'guidee' | 'libre' | 'poids-du-corps' | 'cardio';

export type MuscleZone =
  | 'pectoraux' | 'dos' | 'epaules' | 'biceps' | 'triceps' | 'avant-bras'
  | 'abdominaux' | 'lombaires'
  | 'quadriceps' | 'ischio-jambiers' | 'fessiers' | 'mollets' | 'adducteurs-abducteurs';

export type BodyRegion = 'haut-du-corps' | 'tronc' | 'bas-du-corps';

export interface CardioStep {
  durationMin: number;   // entier > 0
  speedKmh: number;      // ≥ 0, décimales autorisées
  inclinePct: number;    // 0–30, décimales autorisées
}

/** Ce qui constitue la « performance » au sens de R7 (déclenche l'historique). */
export interface ExercisePerformance {
  loadMin?: number;
  loadMax?: number;
  perSide?: boolean;
  barWeight?: number;
  sets?: number;
  reps?: number;
  cardioSteps?: CardioStep[];
}

export interface HistoryEntry {
  date: string;                  // 'YYYY-MM-DD' local (DateService.formatLocalDate)
  performance: ExercisePerformance;
}

export interface Exercise {
  id?: string;
  name: string;
  type: ExerciseType;
  primaryZone?: MuscleZone;      // obligatoire hors cardio (R2)
  secondaryZones: MuscleZone[];
  performance: ExercisePerformance;
  settings?: string;
  notes?: string;
  catalogId?: string;
  history: HistoryEntry[];       // trié du plus récent au plus ancien
  createdAt?: string;
  updatedAt?: string;
}
```

Le regroupement de la performance dans un sous-objet `performance` rend la règle R7 triviale : une entrée d'historique est créée si et seulement si `performance` change (comparaison structurelle).

`isSamePerformance` normalise avant de comparer : un champ absent équivaut à `false` (`perSide`) ou à « non renseigné », l'ordre des clés est ignoré.

Constantes associées : `EXERCISE_TYPES` (ordre et libellés de R1), `MUSCLE_ZONES` (ordre, libellés, région de R2, réutilisées par la spec 002), `BODY_REGIONS`.

Modèle de formulaire `ExerciseFormModel` (dans le composant de formulaire) : mêmes informations, sans propriété optionnelle, nombres en `string`, étapes cardio en `{ durationMin: string; speedKmh: string; inclinePct: string }[]`.

**Exemple de document** (`users/{uid}/exercises/abc123`) :

```json
{
  "name": "Développé couché barre",
  "type": "libre",
  "primaryZone": "pectoraux",
  "secondaryZones": ["triceps", "epaules"],
  "performance": { "loadMin": 10, "perSide": true, "barWeight": 20, "sets": 4, "reps": 8 },
  "catalogId": "developpe-couche-barre",
  "history": [
    { "date": "2026-12-20", "performance": { "loadMin": 10, "perSide": true, "barWeight": 20, "sets": 4, "reps": 8 } }
  ],
  "createdAt": "2026-12-20T10:00:00.000Z",
  "updatedAt": "2026-12-20T10:00:00.000Z"
}
```

## 4. Fichiers impactés

| Fichier | Action | Contenu |
|---|---|---|
| `src/app/models/sport.models.ts` | Créer | Types et constantes (§3) |
| `src/app/domain/exercise-catalog.ts` | Créer | Catalogue des exercices types (§6) |
| `src/app/domain/exercise-catalog.spec.ts` | Créer | Cohérence du catalogue (ids uniques et stables, zones, cardio) |
| `src/app/domain/sport-logic.ts` | Créer | Fonctions pures (§5) |
| `src/app/domain/sport-logic.spec.ts` | Créer | Tests Vitest des fonctions pures |
| `src/app/services/sport.service.ts` | Créer | CRUD Firestore sous `users/{uid}/exercises` (D9) |
| `src/app/components/sport/sport.component.{ts,html,css}` | Créer | Page : barre d'outils (recherche, filtres, bascule de regroupement, bouton d'ajout), liste groupée |
| `src/app/components/sport/exercise-card/…` | Créer | Carte d'un exercice : charge, totaux, séries, réglages, badges, panneau historique |
| `src/app/components/sport/exercise-form/…` | Créer | Formulaire d'ajout/édition (Signal Forms), suggestions du catalogue, éditeur d'étapes cardio |
| `src/app/app.routes.ts` | Modifier | Route `/sport` (`loadComponent` + `authGuard`) |
| `src/app/app.component.html` | Modifier | Bouton « 💪 Sport » dans le header desktop et le menu mobile |
| `firestore.rules` | Créer ⚠️ sensible | Règles Firestore complètes (existantes + `users/{uid}/**`) |
| `README.md` | Modifier | Règles Firestore mises à jour, description de l'onglet Sport |
| `AGENTS.md` | Modifier | Arborescence (dont `domain/`), collection `users/{uid}/exercises`, règles métier Sport |

Budget CSS (`angular.json`) : avertissement à 4 kB, erreur à 8 kB par composant. Le découpage en trois composants vise moins de 4 kB minifiés chacun, en s'appuyant au maximum sur les classes globales. L'ajout de l'onglet dans `app.component` est vérifié au build.

## 5. Fonctions pures (`sport-logic.ts`)

| Fonction | Règle | Rôle |
|---|---|---|
| `parseDecimal(text)` | R3, R6 | « 6,25 » / « 6.25 » → 6.25 ; `null` si vide ou invalide |
| `formatKg(value)` / `formatNumber(value)` | R3 | Affichage français sans décimale inutile (« 8 », « 6,25 ») |
| `validateExercise(draft)` | R2–R6 | Liste d'erreurs en français (charge entière en guidée sauf « par côté », 2 décimales max sinon, max ≥ min, séries ↔ reps, étapes valides, zone principale ≠ secondaire…) |
| `formatLoad(perf)` | R3, R4, R4 bis | « 30–35 kg », « 8 kg / côté · 16 kg au total », « 10 kg / côté + barre 20 kg · 40 kg au total » |
| `totalLoad(perf)` | R4, R4 bis | `{ min, max }` totaux (× 2 + barre) |
| `formatSetsReps(perf)` | R5 | « 4 × 10 · 40 reps » |
| `cardioTotals(steps)` | R6 | `{ durationMin, distanceKm }` |
| `isSamePerformance(a, b)` | R7 | Comparaison structurelle normalisée |
| `applyPerformanceChange(history, perf, today)` | R7, R8 | Ajoute une entrée, ou remplace celle du jour |
| `groupExercises(list, mode)` | R10 | Groupes ordonnés par zone (R2 + « Cardio ») ou par type (R1), tri alphabétique `localeCompare('fr')` |
| `filterExercises(list, { search, type, zone })` | US7 | Recherche insensible à la casse et aux accents, filtre par zone (principale **ou** secondaire) |
| `searchCatalog(text)` | R12 | Suggestions insensibles à la casse et aux accents, sur le nom **et les alias** (ex. « pec deck », « butterfly » → Pectoral) |
| `draftFromCatalog(entry)` | R12 | Copie les valeurs du catalogue dans un brouillon d'exercice |
| `defaultPerSide(type)` | R4 | `true` pour Libre, `false` sinon (appliqué au changement de type) |
| `moveStep(steps, index, direction)` | R6 | Déplace une étape cardio d'un cran (↑ / ↓) |
| `toFirestoreExercise(exercise)` | D8 | Document Firestore propre (sans `id`, sans `undefined`, sans champ hors type) |
| `exerciseFromForm(model)` / `formFromExercise(exercise)` | D6 | Conversion modèle de formulaire ↔ exercice |

## 6. Catalogue d'exercices types (proposition v2, à relire)

Charges non pré-remplies : seuls le type, les zones, « par côté » et le poids de barre suggéré sont copiés. Les noms reprennent ceux utilisés à la salle ; la colonne « Alias » alimente la recherche (`searchCatalog`). ★ = exercice pratiqué aujourd'hui par l'utilisateur (prioritaire, présent dans les tests).

**Poulies** : classées *Guidée*. La charge se règle avec une goupille sur une pile de plaques, ce qui correspond aux kg entiers de R3, même si le mouvement est plus libre qu'une machine.

### Machines guidées et poulies

| # | Exercice | Alias | Zone principale | Zones secondaires | Options |
|---|---|---|---|---|---|
| 1 | ★ Chest press | développé machine | Pectoraux | Triceps, Épaules | |
| 2 | ★ Pectoral | pec deck, butterfly, écarté machine | Pectoraux | Épaules | |
| 3 | ★ Shoulder press | développé épaules machine | Épaules | Triceps | |
| 4 | ★ Iso-lateral low row | Hammer Strength, rowing machine, tirage bas | Dos | Biceps, Épaules | par côté |
| 5 | Tirage vertical | lat pulldown | Dos | Biceps | |
| 6 | Tirage horizontal | seated row, tirage poulie basse | Dos | Biceps, Épaules | |
| 7 | ★ Leg press | presse à cuisses | Quadriceps | Fessiers, Ischio-jambiers | |
| 8 | ★ Leg extension | extension jambes | Quadriceps | — | |
| 9 | ★ Leg curl | flexion jambes | Ischio-jambiers | Mollets | |
| 10 | ★ Adductor | adducteurs | Adducteurs / abducteurs | — | |
| 11 | ★ Abductor | abducteurs | Adducteurs / abducteurs | Fessiers | |
| 12 | Mollets (machine) | calf raise | Mollets | — | |
| 13 | ★ Triceps (poulie) | pushdown, extension triceps poulie | Triceps | — | |
| 14 | ★ Biceps curl (poulie) | curl poulie | Biceps | Avant-bras | |
| 15 | Biceps curl (machine) | curl pupitre machine | Biceps | Avant-bras | |
| 16 | ★ Abdos Hammer Strength | crunch machine, abdominal machine | Abdominaux | — | |
| 17 | Extension lombaires (machine) | back extension | Lombaires | Fessiers | |

### Poids libres

| # | Exercice | Alias | Zone principale | Zones secondaires | Options |
|---|---|---|---|---|---|
| 18 | ★ Biceps curl (haltères) | curl biceps | Biceps | Avant-bras | par côté |
| 19 | ★ Développé épaules (haltères) | développé militaire, shoulder press haltères | Épaules | Triceps | par côté |
| 20 | Arnold press | développé Arnold | Épaules | Triceps | par côté |
| 21 | Élévations latérales | lateral raise | Épaules | — | par côté |
| 22 | Curl marteau | hammer curl | Biceps | Avant-bras | par côté |
| 23 | Curl barre EZ | curl barre | Biceps | Avant-bras | par côté, barre 10 kg |
| 24 | Développé couché barre | bench press | Pectoraux | Triceps, Épaules | par côté, barre 20 kg |
| 25 | Développé couché haltères | dumbbell press | Pectoraux | Triceps, Épaules | par côté |
| 26 | Développé incliné haltères | incline press | Pectoraux | Épaules, Triceps | par côté |
| 27 | Rowing haltère | dumbbell row | Dos | Biceps | par côté |
| 28 | Extension triceps haltère | triceps nuque | Triceps | — | par côté |
| 29 | Squat barre | squat | Quadriceps | Fessiers, Ischio-jambiers, Lombaires | par côté, barre 20 kg |
| 30 | Soulevé de terre | deadlift | Ischio-jambiers | Fessiers, Lombaires, Dos | par côté, barre 20 kg |
| 31 | Fentes haltères | lunges | Quadriceps | Fessiers, Ischio-jambiers | par côté |
| 32 | Hip thrust barre | hip thrust | Fessiers | Ischio-jambiers | par côté, barre 20 kg |

### Poids du corps

| # | Exercice | Alias | Zone principale | Zones secondaires |
|---|---|---|---|---|
| 33 | Pompes | push-up | Pectoraux | Triceps, Épaules |
| 34 | Tractions | pull-up | Dos | Biceps |
| 35 | Dips | — | Triceps | Pectoraux, Épaules |
| 36 | Gainage (planche) | plank | Abdominaux | Lombaires |
| 37 | Crunch | abdos au sol | Abdominaux | — |

### Cardio

| # | Exercice | Alias |
|---|---|---|
| 38 | ★ Tapis de course | treadmill, marche, course |
| 39 | Vélo | vélo d'appartement, bike |
| 40 | Vélo elliptique | elliptique |
| 41 | Rameur | rowing |
| 42 | Stepper | — |

## 7. Interface (mobile d'abord)

- **Barre d'outils** : recherche, filtre Type, filtre Zone, bascule segmentée « Par zone | Par type » (mémorisée dans `localStorage`, clé `arathy.sport.groupBy`, via deux petites fonctions `loadGroupBy()` / `saveGroupBy()` tolérantes aux valeurs invalides et testées), bouton « ➕ Exercice ».
- **Groupes** : titre du groupe + nombre d'exercices ; en mode zone, les groupes suivent l'ordre des régions (Haut du corps, Tronc, Bas du corps, puis Cardio).
- **Carte** : nom, badge de type (mode « par zone ») ou zone principale (mode « par type », R10), charge formatée en gros (lisible à la salle), badge barre 🏋️ le cas échéant, séries × répétitions, réglages, zones secondaires en petits badges, notes repliées ; actions « ✏️ Modifier », « 📈 Historique (n) », « 🗑️ ».
- **Formulaire** : carte en haut de page comme pour Stock. Nom avec suggestions du catalogue (liste déroulante sous le champ), type, zones, puis champs conditionnels selon le type (charge / barre / séries ou étapes cardio). Placeholder des réglages : « position siège, position boudin, … ».
  - Changer le type applique `defaultPerSide(type)` : « Charge par côté » se coche pour Libre (R4, CA7), et reste modifiable.
  - Saisir un poids de barre coche et verrouille « Charge par côté » (R4 bis) ; la barre est validée comme décimal > 0.
  - Les zones secondaires sont des cases à cocher ; la zone principale choisie y est masquée (R2), en plus de la validation.
  - Étapes cardio : ajout, suppression et réordonnancement par boutons ↑ / ↓ (pas de glisser-déposer).
  - Champs non pertinents pour le type masqués (et retirés à l'enregistrement, D8).
- **Historique** : liste déroulée sous la carte (date au format « 20 déc. 2026 » + performance formatée), avec suppression d'une entrée (confirmation). La date d'une entrée est toujours la date du jour de la mise à jour, non modifiable (décision utilisateur du 2026-12-20).
- Réutilisation des classes globales (`.card`, `.btn`, `.input`, `.label`, `.badge`, `.grid`) et des variables CSS.

## 8. Risques et garde-fous

| Risque | Garde-fou |
|---|---|
| Règles Firestore non publiées → « permission denied » sur la page Sport | Action utilisateur explicite dans `tasks.md`, message d'erreur clair dans la page, vérification CA13 |
| Fuite de données entre comptes | D1 + D5, test manuel avec un second compte et requête directe (console ou Rules Playground) |
| Valeurs `undefined`, `id` ou champs hors type envoyés à Firestore | D8 + tests sur `toFirestoreExercise()` |
| Écoute Firestore après déconnexion, ou relancée à chaque rafraîchissement du jeton | D9 (`distinctUntilChanged`, `of([])`) |
| Erreur Firestore qui casse la page (via `toSignal`) | D9 : `catchError` + signal `loadError` |
| Écart entre `firestore.rules` du dépôt et la console | En-tête du fichier, case à cocher dans `tasks.md`, CA13 vérifié après publication |
| Décalage de date de l'historique (UTC) | Dates d'historique produites par `DateService.formatLocalDate` |
| Saisie de décimales sur mobile (virgule) | D7 + tests de `parseDecimal` |
| Budget CSS par composant (avertissement 4 kB, erreur 8 kB) | Découpage en 3 composants, classes globales, vérification au build |
| Courbe d'apprentissage Signal Forms | API publique depuis 22.0 ; repli possible sur `FormsModule` si un blocage apparaît, signalé à l'utilisateur |

## 9. Stratégie de test

- **Unitaires (Vitest)** : toutes les fonctions de `sport-logic.ts`, avec les 5 exemples de référence de la spec comme jeux de données (CA2–CA7, CA9–CA11), plus `toFirestoreExercise()` (aucun `undefined`, pas d'`id`, champs hors type retirés lors d'un changement de type), les conversions formulaire ↔ exercice, `loadGroupBy` / `saveGroupBy`, et la cohérence du catalogue (ids uniques et stables, zone principale absente des zones secondaires, cardio sans charge).
- **Vérifications** : `npm test`, `npm run typecheck`, `npm run build` (budgets compris).
- **Manuel dans l'application** (`npm start`) : parcours complet avec les 5 exemples, affichage mobile (CA15), non-régression Stock / Dates (CA16).
- **Sécurité** : après publication des règles par l'utilisateur, test avec un second compte et dans le Rules Playground de la console (CA13).

## 10. Hors plan

Migration des formulaires existants vers Signal Forms, émulateur Firebase et tests automatisés des règles (nécessiteraient `firebase-tools` et Java : à envisager dans une feature dédiée), spec 002 « programme du jour ».

## 11. Revue `tech-lead` / `senior-architect` (2026-12-20)

Verdict commun : **plan OK avec ajustements**, tous intégrés ci-dessus.

| Sujet | Décision |
|---|---|
| D1 sous-collection, D2 historique embarqué, D4 catalogue copié | Validés (architecte), avec plafond d'historique et journal futur dans `sessions` |
| D5 règles | Chemins explicites + validation de schéma minimale (architecte) |
| D6 Signal Forms | Validé (tech-lead), API vérifiée publique en 22.3.3, modèle de formulaire dédié |
| D8 | Retire aussi `id` et les champs hors type (les deux) |
| D9 service | `distinctUntilChanged` + `of([])` + `runInInjectionContext` + `loadError` (les deux) |
| Emplacement de la logique pure | Divergence `domain/` (architecte) / `utils/` (tech-lead) → **`domain/`** retenu, nom plus explicite et accueillant aussi le catalogue |
| Modification de la date d'historique | Report suggéré (tech-lead) → **retirée** par décision utilisateur : toujours la date du jour |

Hors périmètre signalé par l'architecte : si l'inscription libre est activée dans Firebase Auth, tout compte créé pourrait lire Stock et Dates. À vérifier dans la console (Authentication → Paramètres → actions utilisateur).
