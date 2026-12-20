# Plan 002 — Séance du jour : programme, déroulé guidé et journal des séances

- **Statut** : ✅ Validé (v1.1, 2026-12-20)
- **Date** : 2026-12-20
- **Spec de référence** : [spec.md](./spec.md) (v2, validée le 2026-12-20)
- **Étape du workflow** : 2. Plan (cf. `AGENTS.md` §9)

## 1. Résumé de l'approche

Quatre nouvelles routes lazy-loadées sous `/sport`, protégées par `authGuard` : préparation, séance en cours, journal, détail d'une séance. L'accueil Sport (page actuelle du catalogue) gagne une barre d'actions (« Préparer ma séance », « Mes séances ») et un bandeau « Reprendre / Abandonner » quand une séance est en cours.

- La **séance en cours** vit **sur l'appareil** (`localStorage`), dans un store à base de Signals : elle survit à la veille, au changement d'application et au rechargement (R12), fonctionne sans réseau, et n'a pas besoin de règle Firestore.
- Les **mises à jour de performance** (R8) et du **temps de récupération** (R15) sont écrites sur l'exercice existant, avec des mises à jour partielles.
- Les **séances enregistrées** vont dans une nouvelle sous-collection `users/{uid}/sessions`, sous forme d'instantanés indépendants des exercices (R22).
- Comme pour la spec 001, toute la logique (ordre, zones, chronomètre, récapitulatif, conversions) est faite de **fonctions pures testées** dans `src/app/domain/`.

**Une nouvelle dépendance** : `@angular/cdk` (glisser-déposer), cf. D2.

## 2. Décisions d'architecture

### D1 — Séance en cours : store local persistant (`localStorage`), pas Firestore

- Un service `ActiveSessionStore` (root) expose la séance en cours sous forme de signal et la sauvegarde dans `localStorage` à chaque changement (clé `arathy.sport.activeSession`). Au démarrage, il la relit avec une lecture tolérante : un format invalide ou d'une autre version est ignoré.
- La séance enregistre l'**uid** de son propriétaire. Elle est ignorée si un autre compte se connecte sur le même appareil, et effacée à la déconnexion.
- Contenu : `startedAt`, `phase` (`running` | `recap`), `currentIndex`, `items[]`, `timer`, `note`. Chaque item contient :
  - `exerciseId` ;
  - un **instantané** de l'exercice au lancement : nom, type, zones, performance de référence, réglages, notes, temps de récupération ;
  - le **brouillon** de performance saisi (`ExerciseFormModel`, chaînes de caractères) ;
  - un `status` (`pending` | `done` | `skipped`) ;
  - un indicateur `saved`, qui vaut faux tant que la mise à jour n'est pas confirmée par Firestore (cf. D4).
- ✅ R12 couvert sans réseau ni règle serveur. Une seule séance en cours (R4).
- ❌ Écartée : document Firestore `activeSession`. Reprise multi-appareils inutile ici, et une écriture à chaque frappe serait coûteuse et fragile à la salle (réseau faible).

### D2 — Ordre de la séance : `@angular/cdk/drag-drop` + boutons ↑ / ↓

- L'API HTML5 *drag and drop* native **ne fonctionne pas au doigt** sur mobile. Le CDK officiel d'Angular gère le tactile, le défilement automatique et l'accessibilité, et il est maintenu en phase avec Angular (`@angular/cdk@22.3.x`, dépendances compatibles avec notre version).
- Le glisser-déposer se fait avec une **poignée** (⠿), pour ne pas gêner le défilement de la liste. Les boutons ↑ / ↓ réutilisent la logique de `moveStep` (spec 001), généralisée en `moveItem`.
- Impact sur la taille : uniquement dans le chunk lazy de la préparation (≈ 30–40 kB bruts), pas dans le bundle initial.
- ❌ Écartée : implémentation maison avec des *pointer events*. Elle reviendrait à recoder ce que le CDK fait déjà (tactile, défilement, annulation), avec plus de risques de bugs.
- ⚠️ Dépendance à ajouter → accord demandé au moment de l'installation (`AGENTS.md` §7).

### D3 — Routes et écrans

| Route | Composant | Rôle |
|---|---|---|
| `/sport` | `SportComponent` (existant) | + barre d'actions, + bandeau de reprise (R4) |
| `/sport/preparer` | `SessionPrepareComponent` | Étape 1 : sélection + zones (R1, R2) · Étape 2 : ordre (R3) → « Lancer » |
| `/sport/seance` | `SessionRunComponent` | Écran d'exercice (R5–R11), puis récapitulatif (R19, R20) |
| `/sport/seances` | `SessionHistoryComponent` | Journal (R21) |
| `/sport/seances/:id` | `SessionDetailComponent` | Détail d'une séance enregistrée |

- Un guard `activeSessionGuard` redirige `/sport/seance` vers `/sport` s'il n'y a pas de séance en cours. `/sport/preparer` redirige vers `/sport/seance` s'il y en a déjà une (R4).
- Les deux étapes de la préparation restent dans un seul composant : la sélection en cours de construction est un état local, inutile de la persister.
- Le récapitulatif fait partie de `/sport/seance` (`phase: 'recap'`). Recharger la page sur le récapitulatif le réaffiche donc.
- Composants de présentation réutilisés : `SessionSummaryComponent` (affichage d'un récapitulatif, en fin de séance comme dans le détail du journal), `RestTimerComponent` (chronomètre), `PerformanceEditorComponent` (saisie de la performance en séance).
- L'onglet « 💪 Sport » du header reste actif sur toutes les sous-routes (`startsWith('/sport')` au lieu de l'égalité stricte actuelle).

### D4 — Écritures pendant la séance : mises à jour partielles, non bloquantes

- Sur « Exercice suivant » (R8), le brouillon est validé avec `validateExercise()` (spec 001, R3 à R6). En cas d'erreur, on reste sur l'exercice et le message s'affiche (CA9).
- Si la performance diffère de la **performance actuelle** de l'exercice (lue en temps réel) :
  - nouvel historique calculé avec `applyPerformanceChange()` (déjà testé : une entrée par jour) ;
  - écriture par `updateDoc` partiel (`performance`, `history`, `updatedAt`), et non par `setDoc` complet, pour ne pas écraser un champ modifié ailleurs.
- **Non bloquant** : à la salle, le réseau peut être faible. Or une promesse Firestore n'est résolue qu'à la confirmation du serveur ; l'attendre figerait l'écran. On passe donc à l'exercice suivant immédiatement :
  - Firestore met l'écriture en file d'attente et l'onglet Sport affiche déjà la nouvelle valeur (compensation de latence) ;
  - l'item passe à `saved: true` à la confirmation ;
  - en cas d'échec ou de rechargement avant confirmation, l'écriture est **rejouée** à la reprise et avant l'enregistrement du récapitulatif. Le rejeu est sans danger : rejouer une valeur déjà écrite ne change rien (`isSamePerformance`).
- « Précédent » puis modification (R10) : même mécanisme ; l'entrée du jour est remplacée (règle R8 de la spec 001).
- Exercice supprimé pendant la séance : l'écran le signale, il peut seulement être passé ; aucune écriture.

### D5 — Temps de récupération : nouveau champ `restSeconds` sur l'exercice

- Champ facultatif `restSeconds` (entier de 15 à 600). S'il est absent, la valeur est 60 (R14). Pas de migration des données existantes.
- Modifié depuis l'écran de séance par pas de 15 s. Écriture par `updateDoc({ restSeconds, updatedAt })` avec un **anti-rebond de 1 s**, pour regrouper plusieurs appuis sur − / + en une seule écriture (R15). Pas d'entrée d'historique.
- ⚠️ **Point d'attention** : `SportService.updateExercise()` (formulaire d'édition) réécrit tout le document avec `setDoc`. Il doit **conserver** `restSeconds` (et l'ajouter à `toFirestoreExercise()`), sinon modifier un exercice effacerait son temps de récupération. Ce cas sera couvert par un test.

### D6 — Chronomètre : calculé à partir d'horodatages

- État pur : `{ durationSec, endsAt?: number, pausedRemainingMs?: number }`, avec `Date.now()` passé en paramètre aux fonctions (`startTimer`, `remainingMs`, `pause`, `resume`, `addSeconds`, `stop`).
- Le temps restant est **recalculé à partir de `endsAt`**, jamais décompté : il reste juste après une mise en veille ou un passage en arrière-plan (R16, CA6). L'état est sauvegardé avec la séance (D1). Un rechargement de page conserve donc le chronomètre.
- L'affichage est rafraîchi par un intervalle de 250 ms, actif seulement quand le chronomètre tourne, et un recalcul a lieu au retour dans l'application (`visibilitychange`).
- **Fin (R17)** : `navigator.vibrate([200, 100, 200, 100, 200])` si l'API existe, et un message visuel « C'est reparti ! ». Aucun son. La vibration n'est déclenchée qu'une fois, et seulement si la fin survient pendant que l'application est visible (pas de vibration en retard au retour).
- ⚠️ **Limite iPhone** : Safari sur iOS ne propose **pas** l'API de vibration, même en PWA installée. Sur iPhone, il n'y aura donc que l'alerte visuelle. Sur Android (Chrome), les vibrations fonctionnent. Cf. question Q1.
- « Exercice suivant » arrête un chronomètre en cours. Pas de chronomètre pour le cardio (R18).

### D7 — Journal : sous-collection `users/{uid}/sessions`

Document (instantané, R22) :

```ts
interface WorkoutSession {
  id?: string;
  startedAt: string;     // ISO
  endedAt: string;       // ISO
  durationSec: number;
  note?: string;         // ≤ 1 000 caractères
  items: Array<{
    exerciseId: string;
    name: string;
    type: ExerciseType;
    primaryZone?: MuscleZone;
    secondaryZones: MuscleZone[];
    status: 'done' | 'skipped' | 'not-done';
    before: ExercisePerformance;   // performance de référence
    after?: ExercisePerformance;   // si modifiée
  }>;                    // ≤ 50
  createdAt: string;
}
```

- Lecture : `orderBy('startedAt', 'desc')` + `limit(20 × n)` pour « Afficher plus ». L'index sur un seul champ est automatique : aucun index composite.
- Les zones travaillées, la progression (▲ / ▼, comparée sur la charge totale ou la distance) et le nombre d'exercices faits sont **recalculés à l'affichage** par des fonctions pures, et ne sont pas stockés.
- Enregistrement (R20) : l'id est généré côté client et `setDoc` est lancé sans attendre la confirmation ; on revient à l'accueil immédiatement. La séance en cours n'est effacée de l'appareil qu'**à la confirmation**. En cas de rechargement avant confirmation, le bandeau de reprise réaffiche le récapitulatif.
- Pas de modification d'une séance enregistrée (hors périmètre) : la règle Firestore n'autorise que la création, la lecture et la suppression.

### D8 — Règles Firestore

```
match /users/{uid} {
  …
  match /exercises/{exerciseId} { … inchangé, + 'restSeconds' dans hasOnly … }

  match /sessions/{sessionId} {
    allow read, delete: if isOwner();
    allow create: if isOwner() && isValidSession(request.resource.data);
    // pas d'update (V1)
  }
}

function isValidExercise(d) { … && (!('restSeconds' in d) || (d.restSeconds is int && d.restSeconds >= 15 && d.restSeconds <= 600)) }

function isValidSession(d) {
  return d.keys().hasOnly(['startedAt', 'endedAt', 'durationSec', 'note', 'items', 'createdAt'])
    && d.keys().hasAll(['startedAt', 'endedAt', 'durationSec', 'items', 'createdAt'])
    && d.startedAt is string && d.endedAt is string
    && d.durationSec is int && d.durationSec >= 0
    && d.items is list && d.items.size() >= 1 && d.items.size() <= 50
    && (!('note' in d) || (d.note is string && d.note.size() <= 1000));
}
```

- ⚠️ Fichier sensible : accord demandé au moment de la modification, puis **publication manuelle** dans la console par l'utilisateur. Tant que ce n'est pas fait, l'enregistrement des séances et du temps de récupération sera refusé (`permission-denied`, message déjà traduit).

### D9 — Mise à jour de la performance en séance : éditeur dédié, validation partagée

- `PerformanceEditorComponent` utilise Signal Forms comme le formulaire d'exercice, mais avec seulement les champs de performance (charge min / max, séries, répétitions ; étapes cardio éditables avec ↑ / ↓ / ✕).
- Il travaille sur un `ExerciseFormModel` complet, construit avec `formFromExercise()` à partir de l'instantané : les champs non affichés restent valides. La validation passe donc par `validateExercise()` inchangée, avec les mêmes messages que dans le formulaire (CA9).
- La **charge** (min / max) reste modifiable en séance pour **tous** les types, y compris haltères et barre (ex. passer de 8 à 10 kg par côté ; le total est recalculé en direct). Seuls deux **réglages de configuration** sont affichés en lecture seule : la case « Charge par côté » (le fait que la charge saisie soit celle d'un côté) et le **poids de la barre à vide** (ex. 20 kg). Ils restent modifiables dans le formulaire habituel.

## 3. Fichiers impactés

**Nouveaux**
- `src/app/models/session.models.ts` : `ActiveSession`, `ActiveSessionItem`, `TimerState`, `WorkoutSession`, `SessionItemStatus`.
- `src/app/domain/session-logic.ts` + `.spec.ts` : `toggleSelection` (ordre des coches), `moveItem`, `zonesWorked` (principales, secondaires hors principales, par région), `createActiveSession`, fonctions du chronomètre, `clampRest` / `stepRest`, `buildWorkoutSession` (instantané, statuts `not-done`), `formatDuration` (« 52 min », « 1 h 05 »), `formatTimer` (« 1:30 »), `progression` (▲ / ▼ / =), `parseActiveSession` (lecture tolérante), `toFirestoreSession`.
- `src/app/services/active-session.store.ts` (+ spec avec un `Storage` factice) : signal, persistance, garde de l'uid, rejeu des écritures non confirmées.
- `src/app/services/session.service.ts` : journal (liste paginée, lecture d'une séance, création, suppression).
- `src/app/guards/active-session.guard.ts`.
- `src/app/components/sport/session-prepare/`, `session-run/`, `session-history/`, `session-detail/`, `session-summary/`, `rest-timer/`, `performance-editor/` (`.ts`, `.html`, `.css`).

**Modifiés**
- `src/app/models/sport.models.ts` : `restSeconds?` dans `Exercise`.
- `src/app/domain/sport-logic.ts` : `toFirestoreExercise` conserve `restSeconds` ; `moveStep` s'appuie sur un `moveItem` générique.
- `src/app/services/sport.service.ts` : `updatePerformance()`, `updateRestSeconds()` (mises à jour partielles) ; `updateExercise()` conserve `restSeconds`.
- `src/app/components/sport/sport.component.*` : barre d'actions, bandeau de reprise.
- `src/app/app.routes.ts` : 4 routes.
- `src/app/app.component.html` / `.ts` : onglet Sport actif sur les sous-routes.
- ⚠️ `firestore.rules` (D8) · ⚠️ `package.json` / `package-lock.json` (`@angular/cdk`, D2).
- `CHANGELOG.md`, `README.md`, `AGENTS.md` (structure, collection `sessions`, champ `restSeconds`).

## 4. Risques

| Risque | Mitigation |
|---|---|
| Réseau faible à la salle → écran figé | Écritures non bloquantes, compensation de latence, rejeu idempotent (D4, D7) |
| Perte de la séance (veille, rechargement) | Store `localStorage` sauvegardé à chaque changement (D1) |
| Le formulaire d'édition efface `restSeconds` | Conservation explicite et test dédié (D5) |
| Pas de vibration sur iPhone / écran verrouillé | Alerte visuelle, limites documentées (D6, spec R17) |
| Règles non publiées → `permission-denied` | Message clair existant, étape de validation dédiée (V2) |
| Séance en cours d'un autre compte sur un appareil partagé | uid stocké, séance ignorée ou effacée (D1) |
| Taille du bundle (CDK) | Uniquement dans un chunk lazy ; budgets vérifiés au build |

## 5. Stratégie de test

- **Vitest, fonctions pures** (le gros des tests) : ordre des coches et `moveItem`, `zonesWorked`, chronomètre (démarrage, pause, reprise, +15 s, fin, temps écoulé « en arrière-plan »), `clampRest` / `stepRest`, `buildWorkoutSession` (statuts, `after` seulement si modifiée), `progression`, `formatDuration`, `parseActiveSession` (données corrompues, version inconnue), `toFirestoreSession` / `toFirestoreExercise` avec `restSeconds`.
- **Store** : persistance et relecture, séance d'un autre uid ignorée, effacement.
- **Composants** : `SessionRunComponent` (blocage sur une charge invalide, passage à l'exercice suivant avec ou sans modification, avec services factices) et `RestTimerComponent` (minuteries factices de Vitest).
- **Validation manuelle** (avec ton compte) : parcours complet de l'exemple de référence sur smartphone, rechargement en pleine séance, vibrations (Android), mode hors ligne (mode avion pendant la séance), second compte pour les règles.

## 6. Questions tranchées (2026-12-20)

- **Q1 — Vibrations** → ✅ vibrations sur Android, bandeau visuel « C'est reparti ! » dans tous les cas (seule alerte sur iPhone).
- **Q2 — Charge en séance** → ✅ la charge est modifiable pour tous les types (haltères et barre compris) ; seuls « Charge par côté » et le poids de la barre à vide sont en lecture seule en séance.

## 7. Écarts constatés pendant l'implémentation

- **D7 / D8 — Rejeu de l'enregistrement d'une séance** : si la confirmation d'un `setDoc` est perdue (rechargement hors ligne), le rejeu vise un document qui existe déjà, ce qu'une règle « création seule » refuserait. Les règles autorisent donc une **réécriture strictement identique** (`request.resource.data == resource.data`), et `createdAt` vaut la fin de séance (au lieu de l'heure d'enregistrement), pour que le document rejoué soit identique. Une séance enregistrée reste non modifiable.
- **D3 — Guards** : `activeSessionGuard` charge la séance depuis l'appareil via `ActiveSessionStore.sessionFor(uid)`, car il peut s'exécuter avant que le store ait reçu l'utilisateur connecté (rechargement direct de `/sport/seance`).
- **Récapitulatif en échec** : si l'enregistrement est refusé (ex. règles non publiées), l'écran propose « Réessayer » ou « Ne pas enregistrer » ; le bandeau de l'accueil propose toujours « Abandonner ».

