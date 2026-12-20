# Spec 001 — Onglet « Sport » : catalogue d'exercices

- **Statut** : ✅ Validée (v3.1, 2026-12-20)
- **Date** : 2026-12-20
- **Étape du workflow** : 1. Specs (cf. `AGENTS.md` §9)
- **Historique** : v1 (20/12) → v2 (20/12) : charges entières, charge par côté avec total, séries × répétitions avec total, classement par type **et** par zones musculaires, vision « programme du jour ». v3 (20/12) : décimales autorisées hors machines guidées, poids de la barre inclus dans le total, catalogue d'exercices types pré-rempli. v3.1 (20/12) : décimales autorisées sur une machine guidée « par côté » ; date d'historique non modifiable.

## 1. Contexte

L'utilisateur va régulièrement à la salle de sport. Aujourd'hui, il doit retenir de tête, pour chaque exercice, la charge qu'il soulève, les réglages de la machine et sa séance de cardio. Il veut consulter et mettre à jour ces informations depuis son smartphone, directement à la salle, et voir sa progression dans le temps.

Cette spec couvre une **première étape : le catalogue d'exercices**. Une étape suivante (spec 002, cf. §10) permettra de composer un programme du jour à partir de ce catalogue. Les données définies ici doivent donc déjà permettre de savoir quelles parties du corps chaque exercice fait travailler.

## 2. Objectifs

1. Ajouter un onglet **« Sport »** dans la navigation, sur ordinateur comme sur mobile.
2. Lister ses exercices, avec la charge actuelle, les séries × répétitions et les réglages.
3. Classer chaque exercice selon **deux axes indépendants** : son **type** (guidée, libre, poids du corps, cardio) et les **zones musculaires** qu'il fait travailler. Pouvoir grouper et filtrer selon l'un ou l'autre.
4. Décrire les séances de cardio en étapes structurées (durée, vitesse, inclinaison), avec des totaux calculés.
5. Garder un **historique daté** des évolutions pour suivre sa progression.
6. Rendre les données **personnelles** : chaque compte ne voit que ses propres exercices.

## 3. Glossaire

| Terme | Définition |
|---|---|
| **Exercice** | Un mouvement réalisé à la salle (ex. : Chest press, Biceps curl, Tapis de course). |
| **Type** | Façon dont l'exercice est réalisé, parmi une liste fixe : *Guidée*, *Libre*, *Poids du corps*, *Cardio* (cf. R1). |
| **Zone musculaire** | Partie du corps travaillée, parmi une liste fixe (cf. R2). Un exercice a une **zone principale** et, éventuellement, des **zones secondaires**. |
| **Charge** | Poids soulevé, en kg : entiers pour les machines guidées, décimales autorisées sinon (cf. R3). Peut être une valeur unique (8 kg) ou une fourchette (30–35 kg). |
| **Charge par côté** | Pour les exercices à deux bras ou deux côtés (haltères, barre), la charge saisie est celle **d'un côté** ; l'application affiche aussi le **total** (× 2, plus le poids de la barre le cas échéant). |
| **Poids de la barre** | Pour les exercices à la barre, poids de la barre à vide (ex. : 20 kg), ajouté au total et mis en évidence. |
| **Catalogue d'exercices types** | Liste d'exercices courants fournie par l'application, avec leur type et leurs zones déjà renseignés, servant de point de départ à la saisie (cf. R12). |
| **Séries × répétitions** | Nombre de séries et nombre de répétitions par série (ex. : 4 × 10), avec le total de répétitions (40). |
| **Réglages** | Texte libre décrivant la configuration de la machine (ex. : « siège 3, boudin 5 »). |
| **Étape cardio** | Segment d'une séance de cardio : durée (min), vitesse (km/h), inclinaison (%). |
| **Historique** | Liste datée des performances successives d'un exercice. |

## 4. User stories

### US1 — Consulter mes exercices
> En tant qu'utilisateur connecté, je veux voir la liste de mes exercices, groupés par zone musculaire ou par type selon mon choix, afin de retrouver d'un coup d'œil la charge et les réglages pendant ma séance, et de varier facilement entre machine guidée et poids libres pour une même zone.

### US2 — Ajouter un exercice de musculation
> Je veux ajouter un exercice avec son nom, son type, sa zone principale, ses zones secondaires, sa charge (valeur ou fourchette, par côté si besoin, avec le poids de la barre le cas échéant), ses séries × répétitions, ses réglages et des notes.

### US2 bis — Partir d'un exercice type
> En commençant à taper le nom d'un exercice, l'application me propose des exercices courants (ex. : « Chest press », « Curl biceps haltères »). En choisissant l'un d'eux, le type, les zones travaillées et les options de charge sont pré-remplis ; je peux tout ajuster. Je peux aussi créer un exercice qui n'est pas dans le catalogue et renseigner ses zones moi-même.

### US3 — Ajouter un exercice de cardio
> Je veux décrire une séance de cardio comme une suite d'étapes (durée, vitesse, inclinaison), et voir automatiquement la durée totale et la distance estimée.

### US4 — Modifier / supprimer un exercice
> Je veux corriger ou supprimer un exercice. Une confirmation m'est demandée avant toute suppression.

### US5 — Mettre à jour ma performance et garder l'historique
> Quand je progresse (ex. : chest press de 30–35 kg à 35–40 kg), je mets à jour l'exercice et l'ancienne valeur est conservée dans un historique daté.

### US6 — Consulter ma progression
> Pour chaque exercice, je veux voir l'historique de mes performances (date + valeur), de la plus récente à la plus ancienne, et pouvoir supprimer une entrée saisie par erreur.

### US7 — Rechercher / filtrer
> Je veux filtrer par type et par zone musculaire, et rechercher un exercice par son nom.

### US8 — Confidentialité
> Mes exercices et mon historique ne sont visibles et modifiables que par mon compte. Les autres membres de la famille ont leur propre liste, indépendante.

## 5. Données d'un exercice

| Champ | Obligatoire | Concerne | Exemple |
|---|---|---|---|
| Nom | ✅ | Tous | « Leg extension » |
| Type | ✅ | Tous | Guidée |
| Zone principale | ✅ hors cardio | Tous | Quadriceps |
| Zones secondaires | — (0 à n) | Tous | Fessiers |
| Charge min (kg) | ✅ pour Guidée / Libre | Muscu | 25 |
| Charge max (kg) | — | Muscu | 30 (fourchette 25–30 kg) |
| Charge par côté | — (cf. R4 pour la valeur par défaut) | Muscu | ✔ pour le biceps curl |
| Poids de la barre (kg) | — | Libre | 20 |
| Nombre de séries | — | Muscu | 4 |
| Répétitions par série | — | Muscu | 10 |
| Réglages | — | Muscu | placeholder : « position siège, position boudin, … » |
| Étapes cardio | ✅ au moins 1 pour le cardio | Cardio | 10 min · 5 km/h · 10 % |
| Notes | — | Tous | texte libre |

**Valeurs calculées** :
- **Charge totale** (si par côté) : charge × 2 + poids de la barre éventuel (ex. : « 8 kg / côté · 16 kg au total » ; « 10 kg / côté + barre 20 kg · 40 kg au total »).
- **Total de répétitions** : séries × répétitions (ex. : « 4 × 10 · 40 reps »).
- **Cardio** : durée totale (somme des durées) et distance estimée (somme de durée × vitesse), en km avec 2 décimales.

## 6. Règles métier

- **R1 — Types (liste fixe)** :
  - *Guidée* : machine à charge guidée (chest press, leg extension…).
  - *Libre* : haltères, barre, kettlebell…
  - *Poids du corps* : pompes, tractions, gainage… La charge est facultative (lest éventuel).
  - *Cardio* : tapis, vélo, rameur… Les champs « étapes » remplacent les champs charge, séries et répétitions.
- **R2 — Zones musculaires (liste fixe)**, présentées par grande région :
  - *Haut du corps* : Pectoraux, Dos, Épaules, Biceps, Triceps, Avant-bras.
  - *Tronc* : Abdominaux, Lombaires.
  - *Bas du corps* : Quadriceps, Ischio-jambiers, Fessiers, Mollets, Adducteurs / abducteurs.
  - Une zone secondaire ne peut pas être identique à la zone principale. Pour le cardio, la zone principale est facultative ; un exercice de cardio sans zone est classé dans un groupe « Cardio ».
- **R3 — Charge** : nombre strictement positif, en kg. **Entier** pour le type *Guidée*, sauf si « Charge par côté » est cochée (machines chargées avec des disques, ex. : Iso-lateral low row à 22,5 kg par côté) ; **décimales autorisées** (2 au maximum, ex. : 6,25) pour les types *Libre* et *Poids du corps* (lest). Virgule ou point acceptés à la saisie ; affichage à la française, sans décimale quand la valeur est entière (« 8 kg », « 6,25 kg »). Si une charge max est saisie, elle doit être supérieure ou égale à la charge min.
- **R4 — Charge par côté** : case à cocher « Charge par côté (× 2) ». **Cochée par défaut pour le type Libre**, décochée sinon, et modifiable dans tous les cas. Lorsqu'elle est cochée, l'affichage indique la charge d'un côté et le total (pour une fourchette : « 8–10 kg / côté · 16–20 kg au total »).
- **R4 bis — Poids de la barre** : champ facultatif pour le type *Libre* (kg, décimales autorisées, > 0). Lorsqu'il est renseigné, la charge par côté est forcément cochée, le total vaut `2 × charge par côté + barre`, et la barre est **mise en évidence** à l'affichage (badge « 🏋️ barre 20 kg » à côté du total).
- **R5 — Séries × répétitions** : deux entiers strictement positifs, facultatifs. Si l'un est saisi, l'autre devient obligatoire. Le total est affiché.
- **R6 — Étapes cardio** : durée > 0 (minutes, entier), vitesse ≥ 0 (km/h, décimale autorisée, ex. : 5,5), inclinaison entre 0 et 30 % (décimale autorisée, ex. : 12,5 %). L'ordre des étapes est celui de la séance et peut être modifié.
- **R7 — Historique automatique** : une entrée d'historique (date du jour + performance) est créée à la création de l'exercice, puis à chaque modification de la **performance** : charge (min, max, par côté, poids de la barre), séries × répétitions, ou étapes cardio. Modifier uniquement le nom, le type, les zones, les réglages ou les notes ne crée pas d'entrée.
- **R8 — Une entrée par jour** : si la performance est modifiée plusieurs fois le même jour, seule la dernière valeur du jour est conservée, pour ne pas polluer l'historique avec des corrections de saisie.
- **R9 — Suppression** : supprimer un exercice supprime aussi son historique, après confirmation.
- **R10 — Regroupement et tri** :
  - **Grouper par zone** (par défaut) : un groupe par zone principale, dans l'ordre de R2, puis un groupe « Cardio » ; chaque carte affiche un badge de type (ex. : « Guidée », « Libre ») pour repérer les alternatives.
  - **Grouper par type** : un groupe par type, dans l'ordre de R1 ; chaque carte affiche sa zone principale.
  - Dans chaque groupe, tri alphabétique par nom.
  - Le dernier choix de regroupement est mémorisé sur l'appareil.
- **R11 — Confidentialité** : les données sont rattachées au compte connecté. Un autre compte ne doit pouvoir ni les lire ni les modifier, y compris en contournant l'interface (protection côté serveur).
- **R12 — Catalogue d'exercices types** : l'application fournit une liste fixe d'environ 30 à 40 exercices courants (machines guidées, haltères, barre, poids du corps, cardio), chacun avec son type, sa zone principale, ses zones secondaires et, le cas échéant, « par côté » et un poids de barre suggéré (20 kg pour une barre olympique).
  - Le catalogue est proposé en suggestion pendant la saisie du nom ; choisir une suggestion pré-remplit les champs, qui restent tous modifiables.
  - Un exercice saisi librement (absent du catalogue) est accepté ; l'utilisateur choisit alors lui-même le type et les zones.
  - Une fois créé, l'exercice de l'utilisateur est **indépendant** du catalogue : une évolution ultérieure du catalogue ne modifie pas les exercices existants.

## 7. Critères d'acceptation

- [ ] **CA1** — Un onglet « 💪 Sport » est visible dans le header desktop et le menu burger mobile, et mène à une page protégée par la connexion.
- [ ] **CA2** — Je peux saisir les 5 exemples de référence (§9), et ils s'affichent correctement en mode « par zone » comme en mode « par type ».
- [ ] **CA3** — Une fourchette s'affiche « 30–35 kg », une valeur unique « 8 kg », une charge par côté « 8 kg / côté · 16 kg au total », une charge à la barre « 10 kg / côté + barre 20 kg · 40 kg au total » avec la barre mise en évidence.
- [ ] **CA4** — Les séries × répétitions s'affichent « 4 × 10 · 40 reps ».
- [ ] **CA5** — Pour le tapis de course de référence, l'app affiche **20 min** au total et **≈ 1,67 km**.
- [ ] **CA6** — Sont refusés avec un message clair en français : une charge nulle, une charge décimale sur une machine guidée sans « par côté », plus de 2 décimales sur une charge libre, une charge max inférieure à la charge min, des séries sans répétitions (ou l'inverse), une durée nulle, une inclinaison hors de 0–30 %.
- [ ] **CA7** — En choisissant le type Libre, la case « Charge par côté » se coche automatiquement ; elle reste modifiable.
- [ ] **CA7 bis** — En tapant « chest », le catalogue propose « Chest press » ; le choisir pré-remplit le type Guidée, la zone Pectoraux et les zones secondaires Triceps, Épaules. Un nom absent du catalogue reste accepté.
- [ ] **CA8** — En mode « par zone », le groupe Pectoraux affiche le chest press (Guidée) et le développé couché incliné (Libre), avec leur badge de type.
- [ ] **CA9** — Passer le chest press de 30–35 kg à 35–40 kg ajoute une entrée datée à l'historique ; l'ancienne valeur reste visible.
- [ ] **CA10** — Modifier deux fois la charge le même jour ne laisse qu'une entrée pour ce jour (R8).
- [ ] **CA11** — Modifier uniquement les réglages, les zones ou les notes ne crée pas d'entrée d'historique.
- [ ] **CA12** — Je peux supprimer une entrée d'historique (avec confirmation).
- [ ] **CA13** — Un second compte connecté ne voit aucun des exercices du premier, et ne peut pas y accéder même par une requête directe à la base.
- [ ] **CA14** — Filtres par type et par zone, recherche par nom, et bascule « Grouper par zone / type » fonctionnels ; le choix de regroupement est conservé après rechargement.
- [ ] **CA15** — L'écran est confortable sur smartphone : lecture rapide, boutons utilisables d'une main, pas de défilement horizontal.
- [ ] **CA16** — Les onglets Stock et Dates fonctionnent toujours à l'identique (non-régression).

## 8. Hors périmètre (V1)

- **Programme du jour** : sélection d'exercices et synthèse des zones travaillées → spec 002 (cf. §10).
- Journal de séances (« aujourd'hui j'ai fait 4 × 10 à 30 kg »).
- Graphiques de progression : l'historique est affiché sous forme de liste.
- Types ou zones musculaires personnalisables ; modification du catalogue d'exercices types par l'utilisateur.
- Partage d'exercices entre membres de la famille.
- Minuteur de repos, photos ou vidéos d'exercices.
- Unités autres que kg, km/h, %, minutes.

## 9. Exemples de référence

| Exercice | Type | Zone principale | Zones secondaires | Données |
|---|---|---|---|---|
| Chest press | Guidée | Pectoraux | Triceps, Épaules | 30–35 kg · réglages « position 5 » |
| Leg extension | Guidée | Quadriceps | — | 25–30 kg · 4 × 10 · réglages « siège 3, boudin 5 » |
| Biceps curl | Libre | Biceps | Avant-bras | 8 kg / côté (16 kg au total) |
| Développé couché incliné | Libre | Pectoraux | Épaules, Triceps | 6,25 kg / côté (12,5 kg au total) |
| Tapis de course | Cardio | — (ou Mollets / Fessiers) | — | Étape 1 : 10 min · 5 km/h · 10 % — Étape 2 : 10 min · 5 km/h · 12,5 % |

## 10. Vision : programme du jour (spec 002, à venir)

Non implémenté dans cette spec, mais les données de la spec 001 sont conçues pour le permettre :
- sélectionner plusieurs exercices du catalogue (cases à cocher) pour composer le programme du jour ;
- afficher la synthèse des **zones travaillées** par la sélection (principales et secondaires), et éventuellement les zones non travaillées ;
- suite possible : suggestion d'alternatives (guidée ↔ libre) pour une même zone, journal de séance.

## 11. Questions ouvertes

Des valeurs par défaut sont proposées ; elles s'appliquent si elles ne sont pas remises en cause à la validation.

1. **Ordre des onglets** : Stock · Dates · **Sport**. → *Par défaut : Sport en dernier.*
2. **Date d'une entrée d'historique** → ✅ *Tranché le 2026-12-20 : toujours la date du jour de la mise à jour, non modifiable en V1.*
3. **Mise à jour rapide depuis la liste** (boutons « +/- ») → *Par défaut : non en V1, mise à jour via le formulaire d'édition.*
4. **Liste des zones musculaires** (R2) : granularité adaptée, ou préférez-vous des zones plus larges (Bras, Dos, Pectoraux, Épaules, Abdos, Jambes) ? → *Par défaut : la liste détaillée de R2, regroupée par région à l'affichage ; plus utile pour le futur programme du jour.*
5. **Contenu du catalogue (R12)** : la liste précise des exercices types sera proposée dans le plan, pour relecture. → *Par défaut : exercices courants d'une salle classique, noms en français (avec le nom anglais usuel quand il est répandu, ex. « Chest press »).*
