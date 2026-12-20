# Spec 002 — Séance du jour : programme, déroulé guidé et journal des séances

- **Statut** : ✅ Validée (v2, 2026-12-20)
- **Date** : 2026-12-20
- **Historique** : v1 (20/12) → v2 (20/12) : pas de suivi des séries (simple bouton « Chronomètre »), fin de chrono par vibrations uniquement (pas de son), pas de maintien de l'écran allumé, questions ouvertes tranchées.
- **Étape du workflow** : 1. Specs (cf. `AGENTS.md` §9)
- **Dépend de** : [spec 001](../001-sport/spec.md) (catalogue d'exercices personnel, historique des performances)

## 1. Contexte

L'onglet Sport (spec 001) liste les exercices de l'utilisateur avec leur charge, leurs séries × répétitions et les réglages de la machine. À la salle, l'utilisateur veut aller plus loin : préparer sa séance avant de partir, puis être **guidé exercice par exercice** sur son téléphone, sans chercher dans la liste.

Pendant la séance, il veut retrouver ce qu'il a fait la dernière fois, ajuster sa charge s'il progresse (ou recule), chronométrer ses temps de récupération entre les séries, et garder une trace de chaque séance.

## 2. Objectifs

1. **Composer** le programme du jour en choisissant quelques exercices parmi les siens, et en fixant leur **ordre**.
2. **Dérouler** la séance exercice par exercice : performance de la dernière fois, réglages, ajustement possible.
3. **Mettre à jour l'historique** d'un exercice automatiquement quand sa performance a changé pendant la séance.
4. **Chronométrer la récupération** entre les séries, avec une durée propre à chaque exercice et mémorisée.
5. **Récapituler** la séance à la fin et l'**enregistrer** dans un journal des séances consultable.

## 3. Glossaire

| Terme | Définition |
|---|---|
| **Programme du jour** | Liste ordonnée d'exercices choisis pour une séance. |
| **Séance** | Déroulé d'un programme du jour, du lancement jusqu'au récapitulatif. |
| **Séance en cours** | Séance lancée et pas encore terminée ni abandonnée. Une seule à la fois. |
| **Exercice en cours** | Exercice de la séance affiché à l'écran. |
| **Temps de récupération** | Durée de repos entre deux séries, propre à chaque exercice, **1 min par défaut**. |
| **Chronomètre de récupération** | Compte à rebours lancé à la demande (bouton « Chronomètre »), typiquement entre deux séries. |
| **Récapitulatif** | Bilan affiché en fin de séance, avant enregistrement. |
| **Journal des séances** | Liste des séances enregistrées, de la plus récente à la plus ancienne. |

## 4. User stories

### US1 — Composer mon programme du jour
> Avant d'aller à la salle, je coche quelques exercices parmi les miens (ex. : 7). Je vois en direct les **zones musculaires** que ma sélection fait travailler, pour équilibrer ma séance.

### US2 — Choisir l'ordre
> Je fixe l'ordre dans lequel je vais faire les exercices, puis je lance la séance.

### US3 — Être guidé exercice par exercice
> Je vois l'exercice en cours (« 3 / 7 »), avec la performance de la dernière fois (charge, séries × répétitions ou étapes cardio), les réglages (position du siège, boudin…) et mes notes. Je vois aussi quel est l'exercice suivant.

### US4 — Ajuster ma performance en cours de séance
> Si j'augmente ou baisse la charge (ou change les séries, les répétitions, les étapes cardio), je la modifie directement depuis l'écran de séance, sans repasser par le formulaire complet.

### US5 — Chronométrer ma récupération
> Quand je veux me reposer, je touche « Chronomètre » pour lancer le compte à rebours. Sa durée est celle que j'avais réglée la dernière fois pour cet exercice (1 min par défaut). Si je la modifie, la nouvelle durée est retenue pour les prochaines fois. Je suis prévenu quand la récupération est terminée.

### US6 — Passer à l'exercice suivant
> Une fois mes séries terminées, je touche « Exercice suivant ». Si ma performance a changé, elle est enregistrée et une entrée datée est ajoutée à l'historique de l'exercice. Sinon, rien ne change.

### US7 — Terminer la séance et voir le récapitulatif
> Après le dernier exercice, la séance se termine et j'obtiens un récapitulatif : date, durée, exercices réalisés, progressions, zones travaillées. Je l'enregistre (ou non), puis je reviens à l'accueil Sport.

### US8 — Consulter mes dernières séances
> Je consulte le journal de mes séances passées et le détail de chacune.

### US9 — Ne rien perdre en cours de route
> Si mon téléphone se met en veille, si je change d'application ou si la page se recharge, je retrouve ma séance là où je l'avais laissée.

## 5. Parcours

```text
Accueil Sport ──« Préparer ma séance »──▶ 1. Sélection ──▶ 2. Ordre ──« Lancer »──▶ 3. Exercice 1/N
                                                                                      │  ajustements + chrono
                                                                                      ▼
                                                                              « Exercice suivant »
                                                                                      │  (× N)
                                                                                      ▼
Accueil Sport ◀──« Enregistrer » / « Ne pas enregistrer »── 4. Récapitulatif ◀── fin du dernier exercice

Accueil Sport ──« Mes séances »──▶ Journal ──▶ Détail d'une séance
```

## 6. Règles métier

### Composition

- **R1 — Sélection** : l'utilisateur coche au moins 1 exercice parmi les siens. La recherche et les filtres (type, zone) de la spec 001 restent disponibles pour trouver les exercices. Le nombre d'exercices sélectionnés est affiché.
- **R2 — Zones travaillées** : la sélection affiche en direct les zones **principales** et **secondaires** couvertes, regroupées par région (Haut du corps / Tronc / Bas du corps).
- **R3 — Ordre** : l'ordre initial est l'**ordre dans lequel les exercices ont été cochés** (chaque case affiche son numéro : 1, 2, 3…). Un écran « Ordre de la séance » permet ensuite de le modifier par **glisser-déposer** de la ligne entière, et de retirer un exercice (v2.1 : boutons ↑ / ↓ retirés à la demande de l'utilisateur). Cf. §10.

### Déroulé

- **R4 — Une seule séance en cours** : tant qu'une séance est en cours, l'accueil Sport propose de la **reprendre** ou de l'**abandonner** (avec confirmation) au lieu d'en préparer une nouvelle.
- **R5 — Écran d'exercice** : affiche la position (« 3 / 7 »), le nom, le type, la performance de référence (celle de l'exercice au lancement de la séance), les réglages, les notes, et le nom de l'exercice suivant.
- **R6 — Pas de suivi des séries** : l'application n'enregistre pas les séries réellement effectuées. L'écran d'exercice propose un bouton **« Chronomètre »** qui lance le temps de récupération, autant de fois que voulu ; on peut passer à l'exercice suivant à tout moment.
- **R7 — Ajustement de la performance** : depuis l'écran d'exercice, l'utilisateur peut modifier la charge (min, max), les séries, les répétitions et, pour le cardio, les étapes. Les règles de validation de la spec 001 (R3 à R6) s'appliquent à l'identique. Le nom, le type, les zones, les réglages et les notes ne sont pas modifiables depuis la séance (formulaire habituel).
- **R8 — Enregistrement à l'exercice suivant** : au toucher de « Exercice suivant » (ou « Terminer » sur le dernier) :
  - si la performance a changé par rapport à la référence, l'exercice est mis à jour **immédiatement** et une entrée datée du jour est ajoutée à son historique, selon les règles R7 et R8 de la spec 001 (au plus une entrée par jour) ;
  - sinon, l'exercice n'est pas modifié.
- **R9 — Passer un exercice** : un bouton « Passer » permet de sauter l'exercice en cours sans enregistrer de modification ; il apparaît comme « passé » dans le récapitulatif.
- **R10 — Navigation** : un bouton « Précédent » permet de revenir sur un exercice déjà vu (pour corriger une saisie) ; une modification y est enregistrée de la même façon en repartant vers l'avant.
- **R11 — Terminer plus tôt** : un bouton « Terminer la séance » (avec confirmation) mène directement au récapitulatif ; les exercices non atteints y apparaissent comme « non faits ».
- **R12 — Reprise** : l'état de la séance en cours (programme, exercice en cours, saisies non encore enregistrées, heure de début, chronomètre) est conservé sur l'appareil et restauré après une mise en veille, un changement d'application ou un rechargement de la page.
- **R13 — Veille de l'écran** : l'application ne modifie pas le comportement de mise en veille du téléphone.

### Chronomètre de récupération

- **R14 — Durée** : chaque exercice possède son temps de récupération, **60 s par défaut**. Il est réglable depuis l'écran de séance par pas de 15 s (boutons − / +), entre 15 s et 10 min.
- **R15 — Mémorisation** : toute modification du temps de récupération est **enregistrée sur l'exercice** (immédiatement) et réutilisée aux séances suivantes. Elle ne crée **pas** d'entrée d'historique de performance.
- **R16 — Fonctionnement** : le bouton « Chronomètre » lance le compte à rebours, qui affiche le temps restant en grand (« 0:45 »). On peut le mettre en pause, le relancer, ajouter 15 s ou l'arrêter. Il reste juste si l'écran se verrouille ou si l'application passe en arrière-plan (le temps restant est recalculé au retour).
- **R17 — Fin de récupération** : à 0, l'application prévient par **quelques vibrations** (lorsque le téléphone le permet) et un message visuel « C'est reparti ! ». **Aucun son**, pour ne pas gêner les autres personnes de la salle.
  - Limite connue : une application web ne peut pas faire vibrer le téléphone quand l'écran est verrouillé ou l'application en arrière-plan. Dans ce cas, le chronomètre est simplement affiché comme terminé au retour dans l'application (cf. R16).
- **R18 — Cardio** : pas de chronomètre de récupération pour un exercice de cardio ; l'écran affiche les étapes et leurs totaux (durée, distance estimée).

### Récapitulatif et journal

- **R19 — Contenu du récapitulatif** :
  - date, heure de début, **durée totale** de la séance ;
  - nombre d'exercices faits / prévus ;
  - pour chaque exercice, dans l'ordre : statut (fait, passé, non fait), performance réalisée, et la progression s'il y a eu un changement (ex. : « Chest press : 30–35 kg → 35–40 kg ▲ ») ;
  - zones musculaires travaillées (principales et secondaires) ;
  - un champ **note** facultatif sur la séance (ex. : « fatigué, mauvaise nuit »).
- **R20 — Enregistrement** : « Enregistrer la séance » l'ajoute au journal puis ramène à l'accueil Sport. « Ne pas enregistrer » (avec confirmation) ramène à l'accueil sans l'ajouter au journal. **Dans les deux cas, les mises à jour de performance déjà faites à l'étape R8 sont conservées** (elles reflètent la réalité de la charge soulevée).
- **R21 — Journal des séances** : accessible depuis l'accueil Sport (« Mes séances »). Liste des séances enregistrées, de la plus récente à la plus ancienne : date, durée, nombre d'exercices, zones principales. Le détail d'une séance réaffiche son récapitulatif. Une séance peut être **supprimée** (avec confirmation) ; cela ne modifie ni les exercices ni leur historique.
- **R22 — Indépendance du journal** : une séance enregistrée conserve le nom et la performance des exercices **tels qu'ils étaient ce jour-là**. Modifier ou supprimer un exercice ensuite ne modifie pas les séances passées.
- **R23 — Confidentialité** : comme pour les exercices (spec 001, R11), le journal des séances et le temps de récupération sont propres au compte connecté et protégés côté serveur.

## 7. Critères d'acceptation

- [ ] **CA1** — Depuis l'accueil Sport, « Préparer ma séance » permet de cocher des exercices ; le compteur et les zones travaillées se mettent à jour en direct.
- [ ] **CA2** — En cochant Leg extension, puis Chest press, puis Biceps curl, l'ordre proposé est 1. Leg extension, 2. Chest press, 3. Biceps curl ; je peux le modifier (glisser-déposer) et retirer un exercice avant de lancer.
- [ ] **CA3** — L'écran de séance affiche « 1 / 3 », la performance de la dernière fois (« 25–30 kg · 4 × 10 · 40 reps »), les réglages (« siège 3, boudin 5 ») et l'exercice suivant.
- [ ] **CA4** — Le bouton « Chronomètre » lance un compte à rebours de 1:00 pour un exercice jamais chronométré ; il peut être relancé autant de fois que voulu.
- [ ] **CA5** — Je règle la récupération du chest press à 1:30 ; à la séance suivante, le chest press propose 1:30, et les autres exercices gardent leur propre durée.
- [ ] **CA6** — À la fin du compte à rebours (application au premier plan), le téléphone vibre quelques fois, sans aucun son ; le temps affiché reste juste après un verrouillage de l'écran de 30 s.
- [ ] **CA7** — Passer le chest press de 30–35 kg à 35–40 kg puis « Exercice suivant » : l'exercice affiche 35–40 kg dans l'onglet Sport et son historique a une entrée du jour.
- [ ] **CA8** — « Exercice suivant » sans modification ne crée aucune entrée d'historique et ne modifie pas l'exercice.
- [ ] **CA9** — Une charge invalide saisie en séance (ex. : 32,5 kg sur une machine guidée sans « par côté ») est refusée avec le même message que dans le formulaire d'exercice.
- [ ] **CA10** — Après le dernier exercice, le récapitulatif affiche la durée, les exercices faits / passés, la progression « 30–35 kg → 35–40 kg ▲ » et les zones travaillées.
- [ ] **CA11** — « Enregistrer la séance » ajoute la séance en tête de « Mes séances » et ramène à l'accueil Sport ; « Ne pas enregistrer » ne l'ajoute pas mais conserve la nouvelle charge du chest press.
- [ ] **CA12** — En rechargeant la page au milieu de la séance (exercice 2), je retrouve la séance au même exercice, avec mes saisies et le chronomètre en cours.
- [ ] **CA13** — Tant qu'une séance est en cours, l'accueil Sport propose « Reprendre la séance » et « Abandonner ».
- [ ] **CA14** — « Passer » et « Terminer la séance » plus tôt marquent les exercices comme « passé » / « non fait » dans le récapitulatif.
- [ ] **CA15** — Modifier le nom d'un exercice après coup ne change pas son nom dans une séance déjà enregistrée ; supprimer une séance ne touche pas aux exercices.
- [ ] **CA16** — Un second compte ne voit ni les séances ni les temps de récupération du premier, même par une requête directe à la base.
- [ ] **CA17** — Tout le parcours est utilisable d'une main sur smartphone, sans défilement horizontal, avec des boutons principaux larges (« Chronomètre », « Exercice suivant »).
- [ ] **CA18** — Le catalogue d'exercices (spec 001), Stock et Dates fonctionnent toujours à l'identique (non-régression).

## 8. Hors périmètre (V1)

- **Programmes enregistrés / modèles** réutilisables (ex. « Séance jambes ») et « refaire une séance passée ». → piste pour une spec 003 (cf. §10).
- Suivi des séries : compteur de séries, saisie série par série de la charge et des répétitions réellement effectuées.
- Maintien de l'écran allumé pendant la séance, son en fin de chronomètre.
- Notification ou vibration quand l'écran est verrouillé ou l'application fermée.
- Chronomètre de l'effort (durée d'une série) et chronomètre des étapes cardio.
- Statistiques et graphiques (fréquence des séances, volume soulevé, zones négligées).
- Suggestion automatique d'exercices ou de charges.
- Modification d'une séance déjà enregistrée (seule la suppression est possible).

## 9. Exemple de référence

Programme du 20/12 : 1. Leg extension (25–30 kg · 4 × 10 · siège 3, boudin 5) — 2. Chest press (30–35 kg · position 5) — 3. Biceps curl (8 kg / côté) — 4. Tapis de course (10 min · 5 km/h · 10 %, puis 10 min · 5 km/h · 12,5 %).

Déroulé : leg extension avec chronomètre de 1:00 entre les séries ; chest press monté à 35–40 kg, récupération réglée à 1:30 ; biceps curl passé ; tapis inchangé.

Récapitulatif attendu : durée ≈ 50 min · 3 / 4 exercices faits · Chest press 30–35 kg → 35–40 kg ▲ · Biceps curl passé · zones : Quadriceps, Pectoraux (+ Triceps, Épaules en secondaire).

## 10. Questions tranchées (2026-12-20)

1. **Choix de l'ordre** (R3) → ✅ ordre des coches comme ordre initial (numéros visibles), puis écran « Ordre de la séance » avec glisser-déposer de la ligne entière (↑ / ↓ retirés en v2.1).
2. **Déclencheur d'historique** (R8) → ✅ tout changement de performance au sens de la spec 001 (charge, séries, répétitions, étapes cardio).
3. **Suivi des séries** (R6) → ✅ non : simple bouton « Chronomètre ».
4. **Alerte de fin de chrono** (R17) → ✅ quelques vibrations, sans son ; pas de maintien de l'écran allumé ni de notification système.
5. **Chrono entre deux exercices** → ✅ sans objet : le bouton « Chronomètre » est disponible à tout moment ; « Exercice suivant » arrête un chronomètre en cours.
6. **Programmes réutilisables** → ✅ hors V1 (spec 003) ; le journal conserve l'ordre des exercices pour le permettre plus tard.
7. **Conservation du journal** → ✅ toutes les séances sont conservées ; la liste affiche les 20 plus récentes, avec « Afficher plus ».
