# Tasks 001 — Onglet « Sport » : catalogue d'exercices

- **Statut** : 🔨 Implémentée, validation en cours (actions utilisateur V2, V3, V5, V6 restantes)
- **Date** : 2026-12-20
- **Références** : [spec.md](./spec.md) (v3.1 validée) · [plan.md](./plan.md) (v3 validé)
- **Étape du workflow** : 3. Tasks (cf. `AGENTS.md` §9)

Légende : ⚠️ = fichier sensible (accord utilisateur requis au moment de l'action, `AGENTS.md` §7) · 👤 = action manuelle de l'utilisateur · CA = critère d'acceptation de la spec.

Chaque phase se termine par `npm test` et `npm run typecheck` au vert avant de passer à la suivante.

## Phase 1 — Domaine (logique pure, sans Angular ni Firebase)

- [x] **T1** — Créer `src/app/models/sport.models.ts` : types `ExerciseType`, `MuscleZone`, `BodyRegion`, `CardioStep`, `ExercisePerformance`, `HistoryEntry`, `Exercise`, `CatalogEntry`, et constantes ordonnées et libellées `EXERCISE_TYPES` (R1), `MUSCLE_ZONES` avec région (R2), `BODY_REGIONS`. → R1, R2
- [x] **T2** — Créer `src/app/domain/exercise-catalog.ts` : les 42 exercices du plan §6 (ids stables en kebab-case, alias, type, zones, « par côté », barre suggérée). → R12
- [x] **T3** — Créer `src/app/domain/exercise-catalog.spec.ts` : ids uniques, liste figée des ids (stabilité), zone principale absente des zones secondaires, zone principale présente hors cardio, pas de charge ni barre pour le cardio, barre uniquement en Libre, présence des 14 exercices ★. → R2, R12
- [x] **T4** — Créer `src/app/domain/sport-logic.ts`, partie **saisie et validation** : `parseDecimal`, `validateExercise` (R2–R6, R3 modifiée : décimales en guidée seulement si « par côté »), `defaultPerSide`, `moveStep`. → R2–R6, CA6, CA7
- [x] **T5** — Compléter `sport-logic.ts`, partie **calculs et affichage** : `formatNumber`, `formatKg`, `totalLoad`, `formatLoad`, `formatSetsReps`, `cardioTotals`. → R3–R6, CA3, CA4, CA5
- [x] **T6** — Compléter `sport-logic.ts`, partie **historique** : `isSamePerformance` (normalisée), `applyPerformanceChange` (ajout ou remplacement de l'entrée du jour, tri décroissant). → R7, R8, CA9–CA11
- [x] **T7** — Compléter `sport-logic.ts`, partie **liste** : `groupExercises` (zone / type, ordre R1/R2, groupe Cardio, tri `localeCompare('fr')`), `filterExercises` (recherche sans casse ni accents, zone principale ou secondaire), `searchCatalog` (nom + alias), `draftFromCatalog`, `loadGroupBy` / `saveGroupBy` (tolérants aux valeurs invalides, `Storage` injecté en paramètre pour les tests). → R10, R12, US7, CA8, CA14, CA7 bis
- [x] **T8** — Compléter `sport-logic.ts`, partie **conversions** : `toFirestoreExercise` (sans `id`, sans `undefined` ni chaîne vide, champs hors type retirés), `exerciseFromForm` / `formFromExercise` (modèle de formulaire sans propriété optionnelle, nombres en `string`). → D6, D8
- [x] **T9** — Créer `src/app/domain/sport-logic.spec.ts` : tests de toutes les fonctions de T4–T8, avec les 5 exemples de référence de la spec (§9) comme jeux de données, dont : « 30–35 kg », « 8 kg / côté · 16 kg au total », « 10 kg / côté + barre 20 kg · 40 kg au total », « 4 × 10 · 40 reps », 20 min / ≈ 1,67 km, 22,5 kg par côté accepté en guidée, 22,5 kg refusé en guidée sans « par côté », deux modifications le même jour → une seule entrée, modification des notes → pas d'entrée, passage Libre → Cardio → charges retirées. → CA2–CA11, CA14

## Phase 2 — Accès aux données

- [x] **T10** — Créer `src/app/services/sport.service.ts` (D9) : `exercises$` réactif à l'uid (`distinctUntilChanged`, `of([])` si déconnecté, `runInInjectionContext`, `catchError` → `loadError`), `addExercise` (historique initial du jour), `updateExercise` (performance + historique via `applyPerformanceChange`), `deleteExercise`, `deleteHistoryEntry` ; écritures via `toFirestoreExercise`, uid depuis `Auth.currentUser`, erreurs `FirebaseError` traduites en français (`permission-denied`). Date du jour via `DateService.formatLocalDate`. → R7–R9, R11, CA12
- [x] **T11** — ⚠️ Créer `firestore.rules` à la racine : règles complètes du plan D5 (Stock et Dates inchangés + `users/{uid}/exercises` avec validation de schéma), avec un en-tête rappelant que le fichier doit être copié dans la console Firebase pour être publié. → R11

## Phase 3 — Interface

- [x] **T12** — Créer `src/app/components/sport/exercise-card/` : affichage d'un exercice (nom, badge de type ou zone principale selon le regroupement, charge formatée en gros, badge barre 🏋️, séries × répétitions, réglages, zones secondaires, notes repliables) ; actions Modifier, Historique (n), Supprimer (confirmation) ; panneau d'historique (date « 20 déc. 2026 » + performance formatée, suppression d'une entrée avec confirmation). → US1, US4, US6, R9, R10, CA3, CA4, CA5, CA9, CA12
- [x] **T13** — Créer `src/app/components/sport/exercise-form/` (Signal Forms, `FormField`) : nom avec suggestions du catalogue (nom + alias) qui pré-remplissent les champs ; type ; zone principale ; zones secondaires en cases à cocher sans la zone principale ; champs conditionnels selon le type (charge min/max, « par côté » auto pour Libre et forcé par la barre, barre en Libre, séries × répétitions, ou étapes cardio avec ajout, suppression et boutons ↑ / ↓) ; réglages (placeholder « position siège, position boudin, … ») ; notes ; erreurs de `validateExercise` affichées en français. → US2, US2 bis, US3, R2–R6, R12, CA6, CA7, CA7 bis
- [x] **T14** — Créer `src/app/components/sport/sport.component.*` : barre d'outils (recherche, filtres type et zone, bascule « Par zone | Par type » mémorisée, bouton « ➕ Exercice »), liste groupée de cartes, formulaire d'ajout et d'édition, message d'erreur `loadError`, état vide. → US1, US7, R10, CA8, CA14, CA15
- [x] **T15** — Modifier `src/app/app.routes.ts` (route `/sport`, `loadComponent` + `authGuard`) et `src/app/app.component.html` (bouton « 💪 Sport » après Dates, dans le header desktop et le menu mobile). → CA1

## Phase 4 — Documentation

- [x] **T16** — Mettre à jour `README.md` : section « Sécuriser les données » avec les nouvelles règles (renvoi vers `firestore.rules`), description de l'onglet Sport.
- [x] **T17** — Mettre à jour `AGENTS.md` : arborescence (`domain/`, `components/sport/`, `firestore.rules`, `specs/`), collection `users/{uid}/exercises` et ses règles métier (§5), dossier `domain/` pour la logique pure.

## Phase 5 — Validation (étape 5 du workflow)

- [x] **V1** — `npm test`, `npm run typecheck`, `npm run build` au vert, sans dépassement de budget CSS.
- [ ] **V2** — 👤 Publier `firestore.rules` dans la console Firebase (Firestore → Règles → coller → Publier). Je fournirai le texte exact à copier.
- [ ] **V3** — Vérification dans l'application (`npm start`, compte réel) : saisie des 5 exemples de référence, affichage par zone et par type, historique, suppression, filtres, recherche, suggestions du catalogue. → CA1–CA12, CA14
- [ ] **V4** — Affichage mobile (fenêtre étroite ~375 px) : lisibilité, boutons, pas de défilement horizontal. → CA15
- [ ] **V5** — Non-régression des onglets Stock et Dates. → CA16
- [ ] **V6** — 👤 Sécurité avec un second compte (ou le Rules Playground de la console) : aucun accès aux exercices du premier compte, ni en lecture ni en écriture. → CA13
- [x] **V7** — Revue de code finale (conventions `AGENTS.md` §6) et consignation des résultats ci-dessous.

### Résultats de validation

**2026-12-20 — validation agent**

| Étape | Résultat |
|---|---|
| V1 | ✅ `npm test` : 53 tests passent (4 fichiers : `date.service`, `exercise-catalog`, `sport-logic`, `exercise-form.component`). `npm run typecheck` OK. `npm run build` OK, sans avertissement ni dépassement de budget (chunk `sport-component` : 88,8 kB brut / 22,7 kB transféré, chargé uniquement sur `/sport`). |
| V2 | ⏳ Action utilisateur : publier `firestore.rules` dans la console. |
| V3 | ⏳ Partiel. Couvert automatiquement : les 5 exemples de référence (validation, formats, totaux, historique, regroupements, filtres, conversions) et le formulaire en DOM simulé (suggestions du catalogue, erreurs en français, « par côté » auto et forcé par la barre, étapes cardio avec totaux, envoi). Reste à vérifier avec un compte réel (connexion impossible pour l'agent) : enregistrement Firestore, cartes, historique, suppression. |
| V4 | ⏳ Partiel. Formulaire et barre d'outils vérifiés en capture d'écran à 375 px (route temporairement ouverte en local, protection remise ensuite) : pas de défilement horizontal. Corrigés au passage : espacement de la case « par côté », exemples des champs préfixés par « ex. », libellés des filtres raccourcis. Reste à vérifier : cartes d'exercices avec de vraies données. |
| V5 | ⏳ Code de Stock et Dates non modifié (seuls le menu et les routes ont été complétés) ; tests existants verts. À confirmer dans l'application. |
| V6 | ⏳ Action utilisateur : test avec un second compte ou le Rules Playground. |
| V7 | ✅ Revue : conventions §6 respectées (OnPush, `inject`, `styleUrl`, control flow moderne, aucun `any` ni `$any`, `type` sur tous les boutons, textes en français). Correction : fermeture du formulaire si l'exercice en cours de modification est supprimé (évite de le recréer). |

Écart au plan : aucun sur le fond. Ajout d'un test de composant pour le formulaire (`exercise-form.component.spec.ts`), non prévu au §9 du plan, pour vérifier l'intégration Signal Forms sans compte réel.

## Notes

- Fichiers sensibles touchés : uniquement `firestore.rules` (T11, nouveau fichier). Aucune modification de `package.json`, `angular.json` ni des fichiers d'environnement n'est prévue ; aucune dépendance ajoutée.
- Données de test : les exemples saisis en V3 restent dans ton compte Firestore réel. Tu pourras les garder, puisque ce sont tes vrais exercices.
- Commit proposé à la fin : `feat(sport): onglet Sport avec catalogue d'exercices et historique (specs/001)`.
