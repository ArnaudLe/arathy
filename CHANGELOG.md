# Changelog

Toutes les modifications notables d'Arathy sont consignées dans ce fichier.

- Format inspiré de [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/).
- **Versions datées** : une version par jour de mise en production (push sur `master`), au format `AAAAMMJJ`. C'est le préfixe du numéro affiché en bas du site (`v20261220-abc1234` : date du build + commit).
- Les changements pas encore en production sont listés dans **[Non publié]**.
- Catégories : **Ajouté**, **Modifié**, **Corrigé**, **Supprimé**, **Sécurité**, **Technique** (outillage, dépendances, documentation interne).

## [Non publié]

### Modifié
- Sport : badges de type colorés (Guidée en bleu, Libre en orange, Poids du corps en vert, Cardio en rose) pour repérer d'un coup d'œil les alternatives.

## [20261220] - 2026-12-20

### Ajouté
- **Onglet « 💪 Sport »** ([spec 001](specs/001-sport/spec.md)) : catalogue personnel d'exercices de salle.
  - Exercices classés par **type** (guidée, libre, poids du corps, cardio) et par **zones musculaires** (principale + secondaires), avec affichage groupé « Par zone » ou « Par type », filtres et recherche.
  - Charge en valeur ou fourchette, **charge par côté avec total**, **poids de la barre** inclus et mis en évidence, séries × répétitions avec total, réglages de la machine, notes.
  - Cardio en **étapes** (durée, vitesse, inclinaison) avec durée totale et distance estimée.
  - **Catalogue de 42 exercices types** proposés pendant la saisie, qui pré-remplissent type, zones et options.
  - **Historique daté** de la progression (une entrée par jour), consultable et modifiable (suppression d'entrée).
- **Application installable sur mobile (PWA)** : icônes Arathy, manifeste en français, ouverture en plein écran, mise en cache pour un démarrage rapide.
- Bandeau **« Nouvelle version disponible »** après chaque déploiement.
- **Numéro de version** discret en bas de page (`vAAAAMMJJ-commit`).

### Corrigé
- Déploiement Netlify bloqué par le plugin `@netlify/angular-runtime` (`ERR_INVALID_ARG_TYPE`) : `outputPath` simplifié et dossier publié `dist/arathy/browser`.
- Favicon manquante.

### Sécurité
- Règles Firestore versionnées dans `firestore.rules` : exercices du Sport **réservés à leur propriétaire** (`users/{uid}/exercises`) avec validation du contenu, chemins non listés refusés. Stock et Dates inchangés. ⚠️ À publier manuellement dans la console Firebase.

### Technique
- Nouveau dossier `src/app/domain/` pour la logique métier pure et testée ; formulaires en Signal Forms (`@angular/forms/signals`).
- 53 tests unitaires (dont 5 tests du formulaire Sport en DOM simulé).
- `AGENTS.md` : workflow de développement **Specs → Plan → Tasks → Implement → Validate** pour les features significatives (dossier `specs/`), mode d'autonomie **« smart approve »**, tenue de ce changelog.
- Node.js 26 sur Netlify (aligné sur l'environnement local), suppression du `npm install` redondant au build.

## [20261216] - 2026-12-16

### Technique
- Montée de version vers **Angular 22**, TypeScript 6, Firebase 13 et Vitest 4.
- Modernisation des composants et services : Signals, control flow `@if` / `@for`, `inject()`, `OnPush`.
- Premiers tests unitaires (`DateService`), agents `tech-lead` et `senior-architect`, `AGENTS.md`.

## [20260216] - 2026-02-16

### Technique
- Mise à jour du README.

## [20260215] - 2026-02-15

### Modifié
- Header en **menu burger** sur mobile.
- Écran de chargement en attendant la connexion Firebase.

## [20260214] - 2026-02-14

### Ajouté
- Première version : **Stock** (articles, quantités +/-, alertes de stock faible, filtres) et **Dates** (temps écoulé, 1 ou 2 périodes) avec synchronisation temps réel Firestore.
- **Authentification** par email et mot de passe.
- Stock : catégorie « Hygiène », notes et focus automatique du formulaire.
- Dates : date du **prochain anniversaire**, focus automatique du formulaire.

### Modifié
- Mobile : le header se masque lors du défilement vers le bas.
- Dates : suppression de l'animation des cartes.

### Corrigé
- Sauvegarde des dates.
- Calcul du prochain anniversaire : prise en compte des années bissextiles, de la longueur des mois et des événements à 2 périodes.
