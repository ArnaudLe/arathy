# Tasks 002 — Séance du jour : programme, déroulé guidé et journal des séances

- **Statut** : 🔨 Implémentée, validation en cours (actions utilisateur V2 à V6 restantes)
- **Date** : 2026-12-20
- **Références** : [spec.md](./spec.md) (v2 validée) · [plan.md](./plan.md) (v1.1 validé)
- **Étape du workflow** : 3. Tasks (cf. `AGENTS.md` §9)

Légende : ⚠️ = fichier sensible (accord utilisateur requis au moment de l'action, `AGENTS.md` §7) · 👤 = action manuelle de l'utilisateur · R = règle de la spec · CA = critère d'acceptation · D = décision du plan.

Chaque phase se termine par `npm test` et `npm run typecheck` au vert avant de passer à la suivante.

## Phase 1 — Domaine (logique pure, sans Angular ni Firebase)

- [x] **T1** — Créer `src/app/models/session.models.ts` : `SessionItemStatus`, `TimerState`, `ActiveSessionItem` (exerciseId, instantané, brouillon `ExerciseFormModel`, status, saved), `ActiveSession` (version, uid, startedAt, phase, currentIndex, items, timer, note), `WorkoutSession` et `WorkoutSessionItem`. Ajouter `restSeconds?` à `Exercise` dans `sport.models.ts`. → D1, D5, D7
- [x] **T2** — `sport-logic.ts` : extraire un `moveItem<T>()` générique (utilisé par `moveStep`) ; `toFirestoreExercise` conserve `restSeconds`. Tests : `moveStep` inchangé, `restSeconds` conservé ou absent. → D2, D5
- [x] **T3** — Créer `src/app/domain/session-logic.ts`, partie **préparation** : `toggleSelection` (ordre des coches, retrait qui renumérote), `zonesWorked` (principales, secondaires hors principales, groupées par région dans l'ordre R2), `createActiveSession` (instantanés + brouillons via `formFromExercise`). → R1–R3, CA1, CA2
- [x] **T4** — `session-logic.ts`, partie **chronomètre** : `DEFAULT_REST_SECONDS = 60`, `restSecondsOf`, `clampRest` / `stepRest` (pas de 15 s, 15 s à 10 min), `startTimer`, `remainingMs`, `pauseTimer`, `resumeTimer`, `addTimerSeconds`, `stopTimer`, `isTimerFinished`, `formatTimer` (« 1:30 »). `now` est passé en paramètre. → R14–R16, D6, CA4, CA5
- [x] **T5** — `session-logic.ts`, partie **déroulé** : `goToNext` / `goToPrevious` / `skipCurrent` (statuts, arrêt du chronomètre, passage en `recap` après le dernier), `finishEarly`, `pendingPerformance` (brouillon validé → `ExercisePerformance` ou erreurs, via `validateExercise` / `exerciseFromForm`), `needsWrite` (comparaison avec la performance actuelle via `isSamePerformance`). → R6–R11, D4, D9, CA7–CA9, CA14
- [x] **T6** — `session-logic.ts`, partie **récapitulatif et persistance** : `buildWorkoutSession` (instantanés, `after` seulement si modifiée, `not-done` pour les exercices non atteints), `formatDuration` (« 52 min », « 1 h 05 »), `progression` (▲ / ▼ / =, charge totale ou distance cardio), `toFirestoreSession` (sans `id` ni `undefined`), `parseActiveSession` (lecture tolérante : JSON invalide, version inconnue, champs manquants → `null`). → R19–R22, D1, D7, CA10, CA15
- [x] **T7** — Créer `src/app/domain/session-logic.spec.ts` : tests de T3 à T6 avec l'exemple de référence de la spec (§9) comme jeu de données, dont : ordre Leg extension → Chest press → Biceps curl, zones « Quadriceps, Pectoraux (+ Triceps, Épaules) », chronomètre juste après 30 s « en arrière-plan », 1:30 retenu, charge 32,5 kg refusée en guidée, aucune écriture sans modification, « 30–35 kg → 35–40 kg ▲ », Biceps curl « passé », Tapis « fait ».

## Phase 2 — Données et état

- [x] **T8** — Installer ⚠️ `@angular/cdk@~22.3` (`package.json`, `package-lock.json`), en vérifiant la compatibilité avec la version d'Angular installée. → D2
- [x] **T9** — `sport.service.ts` : `updatePerformance(exercise, performance)` (`updateDoc` partiel `performance` + `history` + `updatedAt`), `updateRestSeconds(exerciseId, seconds)` ; `updateExercise()` conserve `restSeconds`. Écritures de séance **non bloquantes** (la promesse est rendue à l'appelant, qui ne l'attend pas pour naviguer). → R8, R15, D4, D5
- [x] **T10** — Créer `src/app/services/session.service.ts` : `sessions$(limit)` (`orderBy('startedAt', 'desc')`, `limit`), `session$(id)`, `saveSession` (id généré côté client, `setDoc`), `deleteSession` ; erreurs traduites via `sportErrorMessage`. → R20, R21, D7
- [x] **T11** — Créer `src/app/services/active-session.store.ts` : signal `session`, persistance `localStorage` à chaque changement, relecture via `parseActiveSession`, garde de l'uid (ignorée pour un autre compte, effacée à la déconnexion), actions (démarrer, abandonner, suivant, précédent, passer, terminer, chronomètre, note), écriture du temps de récupération avec anti-rebond de 1 s, **rejeu** des écritures non confirmées (à la reprise et avant l'enregistrement), effacement à la confirmation de l'enregistrement. Test `active-session.store.spec.ts` avec `Storage` et services factices. → R4, R12, R15, R20, D1, D4, D5, CA12, CA13
- [x] **T12** — ⚠️ Modifier `firestore.rules` : `restSeconds` dans `isValidExercise`, bloc `users/{uid}/sessions` (lecture, création, suppression par le propriétaire, pas de modification) et `isValidSession` ; en-tête mis à jour. → R23, D8, CA16

## Phase 3 — Interface

- [x] **T13** — Créer `src/app/components/sport/rest-timer/` : durée avec − / + (pas de 15 s), bouton « ⏱ Chronomètre », compte à rebours en grand, pause / reprise / +15 s / arrêt, rafraîchissement 250 ms seulement quand il tourne, recalcul au retour (`visibilitychange`), fin : `navigator.vibrate([200, 100, 200, 100, 200])` si disponible et application visible, bandeau « C'est reparti ! » ; aucun son. Test de composant avec minuteries factices. → R14–R18, D6, CA4–CA6
- [x] **T14** — Créer `src/app/components/sport/performance-editor/` (Signal Forms) : charge min / max (total recalculé en direct), séries, répétitions, ou étapes cardio (↑ / ↓ / ✕, ajout) ; « Charge par côté » et poids de la barre en lecture seule ; erreurs de `validateExercise`. → R7, D9, CA9
- [x] **T15** — Créer `src/app/components/sport/session-summary/` (présentation) : date, heure de début, durée, faits / prévus, liste des exercices avec statut, performance et progression ▲ / ▼, zones travaillées. → R19, CA10
- [x] **T16** — Créer `src/app/components/sport/session-prepare/` (`/sport/preparer`) : étape 1, liste des exercices avec cases numérotées dans l'ordre des coches, recherche et filtres, compteur, zones travaillées en direct ; étape 2, « Ordre de la séance » avec `cdkDrag` (poignée ⠿), ↑ / ↓ et retrait ; bouton « Lancer la séance ». → R1–R3, CA1, CA2
- [x] **T17** — Créer `src/app/components/sport/session-run/` (`/sport/seance`) : en-tête « 3 / 7 », nom, type, performance de référence, réglages, notes, exercice suivant ; `performance-editor` ; `rest-timer` (masqué pour le cardio) ; boutons « Précédent », « Passer », « Exercice suivant » / « Terminer » (larges), « Terminer la séance » (confirmation) ; exercice supprimé signalé. Phase `recap` : `session-summary` + note + « Enregistrer la séance » / « Ne pas enregistrer » (confirmation) → retour à `/sport`. Test de composant (blocage sur charge invalide, suivant avec ou sans écriture). → R4–R13, R18–R20, CA3, CA7–CA11, CA14, CA17
- [x] **T18** — Créer `src/app/components/sport/session-history/` (`/sport/seances`, 20 + « Afficher plus », date, durée, nombre d'exercices, zones principales) et `session-detail/` (`/sport/seances/:id`, `session-summary` + note + suppression avec confirmation). → R21, R22, CA11, CA15
- [x] **T19** — Modifier `sport.component.*` : barre d'actions « 🏋️ Préparer ma séance » / « 📅 Mes séances » ; bandeau « Séance en cours » avec « Reprendre » / « Abandonner » (confirmation), ou « Récapitulatif à enregistrer » si `phase: 'recap'`. → R4, CA13
- [x] **T20** — Modifier `app.routes.ts` (4 routes lazy, `authGuard`, `activeSessionGuard`), créer `guards/active-session.guard.ts`, et rendre l'onglet Sport actif sur les sous-routes (`app.component.ts` / `.html`). → D3

## Phase 4 — Documentation

- [x] **T21** — `README.md` : utilisation de la séance du jour, du chronomètre et du journal ; limites (vibrations absentes sur iPhone et écran verrouillé) ; publication des règles.
- [x] **T22** — `AGENTS.md` : arborescence (nouveaux composants, services, guard, `session-logic`, `session.models`), collection `users/{uid}/sessions`, champ `restSeconds`, séance en cours dans `localStorage`, dépendance `@angular/cdk`.
- [x] **T23** — `CHANGELOG.md` : section `[Non publié]` (Ajouté : séance du jour, chronomètre, journal ; Sécurité : règles `sessions` ; Technique : `@angular/cdk`).

## Phase 5 — Validation (étape 5 du workflow)

- [x] **V1** — `npm test`, `npm run typecheck`, `npm run build` au vert, sans dépassement de budget ; vérifier que `@angular/cdk` n'est pas dans le bundle initial.
- [ ] **V2** — 👤 Publier `firestore.rules` dans la console Firebase (Firestore → Règles → coller → Publier).
- [ ] **V3** — Vérification dans l'application (compte réel) : parcours complet de l'exemple de référence, chronomètre mémorisé, historique mis à jour ou non, récapitulatif, enregistrement ou non, journal, détail, suppression. → CA1–CA5, CA7–CA11, CA13–CA15
- [ ] **V4** — 👤 Sur ton smartphone Android : vibrations en fin de chronomètre, chronomètre juste après 30 s d'écran verrouillé, rechargement en pleine séance, mode avion pendant une séance puis retour du réseau, glisser-déposer au doigt, utilisation d'une main. → CA6, CA12, CA17
- [ ] **V5** — Non-régression : catalogue Sport (le formulaire d'édition conserve le temps de récupération), Stock, Dates. → CA18
- [ ] **V6** — 👤 Sécurité avec un second compte ou le Rules Playground : aucun accès aux séances ni aux exercices du premier compte. → CA16
- [x] **V7** — Revue de code finale (conventions `AGENTS.md` §6) et consignation des résultats ci-dessous.

### Résultats de validation

**2026-12-20 — validation agent**

| Étape | Résultat |
|---|---|
| V1 | ✅ `npm test` : 99 tests passent (8 fichiers, dont 4 nouveaux : `session-logic`, `active-session.store`, `rest-timer.component`, `session-run.component`). `npm run typecheck` OK. `npm run build` OK, sans avertissement ni dépassement de budget. `@angular/cdk` présent uniquement dans le chunk `session-prepare-component` (73 kB brut / 18 kB transféré) ; bundle initial 996 kB (budget 1 Mo en avertissement). |
| V2 | ⏳ Action utilisateur : publier `firestore.rules` dans la console. |
| V3 | ⏳ Partiel. Couvert automatiquement : exemple de référence complet (ordre, zones, chronomètre 1:00 et 1:30 mémorisé, écriture seulement si modifiée, charge 32,5 kg refusée, récapitulatif « 30–35 kg → 35–40 kg ▲ », statuts passé / non fait, enregistrement puis effacement local, échec d'enregistrement conservé), écran de séance en DOM simulé. Reste à vérifier avec un compte réel : écritures Firestore, journal, détail, suppression, affichage réel des écrans (aucune capture possible sans données). |
| V4 | ⏳ Action utilisateur sur Android. Testé en simulation : vibration unique en fin de chronomètre, pas de vibration en retard au retour dans l'application, temps juste après 30 s « en arrière-plan », reprise après rechargement, rejeu des écritures non confirmées. |
| V5 | ⏳ Code de Stock et Dates non modifié ; test dédié : le formulaire d'édition conserve `restSeconds`. À confirmer dans l'application. |
| V6 | ⏳ Action utilisateur : second compte ou Rules Playground. |
| V7 | ✅ Revue : conventions §6 respectées (OnPush, `inject`, `styleUrl`, control flow moderne, aucun `any`, `type="button"` partout, textes en français, `takeUntilDestroyed`). Corrections au passage : rechargement en double de la séance évité quand le guard l'a déjà chargée ; « Réessayer » / « Ne pas enregistrer » si l'enregistrement est refusé ; « Abandonner » toujours disponible. |

Écarts au plan : consignés dans [plan.md §7](./plan.md) (réécriture identique autorisée pour le rejeu, `createdAt` = fin de séance, chargement par le guard).

## Notes

- Fichiers sensibles touchés : `package.json` / `package-lock.json` (T8) et `firestore.rules` (T12). Je te demanderai ton accord pour chacun au moment de l'action.
- Tant que les règles (V2) ne sont pas publiées, le déroulé de la séance fonctionne, mais l'enregistrement de la performance, du temps de récupération et des séances est refusé avec un message explicite.
- Commit proposé à la fin : `feat(sport): séance du jour avec chronomètre et journal des séances (specs/002)`.
