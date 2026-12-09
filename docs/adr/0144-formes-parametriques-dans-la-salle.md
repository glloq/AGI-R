# ADR 0144 — Formes paramétriques posées dans la salle, construites à la demande

Date : 2026-12-09. Statut : appliqué avec le lot FP-1 ([docs/61](../61-formes-parametriques.md)). Documents : docs/53 § 7.1 (primitives de Meshs), ADR 0139 (plafond du jeu), `content/forms.ts`, `rendering/form-models.ts`.

## Contexte

Le concepteur veut une interface simple pour les assets paramétriques dans Construire, et a choisi le 2026-12-09 des « formes réglables à tout moment » : cubes, tubes, profilés, poutres, engrenages… posés depuis le catalogue, dont les cotes (longueur, rayon, nombre de dents) restent modifiables dans l'inspecteur. Jusqu'ici, les paramètres d'une primitive n'existaient que dans Meshs, avant l'ajout (docs/53), et le Player ne chargeait jamais la géométrie éditable (règle de `import-graph.mjs`).

## Décision

1. **Données** : `entities[].form = { shape, axis?, params }` (schéma v74, migration identité). La boîte (`size`) suit les cotes de la forme ; l'auteur peut encore l'étirer. Les collisions restent la boîte de l'objet. `importedModel` passe avant `form`, `form` avant le kit (`model: 'block'` sert de repli).
2. **Rendu** : une forme est dessinée comme un modèle importé, par la même bibliothèque (`ImportedModels.addForm`) et le même habillage après la première image. Sa clé (`form:` + forme et couleur) réunit les objets identiques en une seule géométrie ; un seul mesh, donc un appel de dessin par objet, comme un objet du kit.
3. **Chargement** : `rendering/form-models.ts` construit la forme avec les générateurs purs de `geometry/` (`primitives`, `mesh`, `compile`, `triangulate`). Il n'est chargé que si la salle montre une forme. La règle « Player sans code d'édition » garde dehors l'atelier Meshs, son historique et les autres opérations de `geometry/` (biseau, booléens, décimation…).
4. **Studio** : groupe « Formes » du catalogue (3 sections), section « Forme » de l'inspecteur (curseurs, orientation, couleur, « Retirer l'étirement »).

## Conséquences

- Premier chargement du jeu : +127 octets gz (schéma, clé) ; 412,1 ko mesurés. Le plafond passe de 412 à 412,2 ko (choix de greg du 2026-12-09), le temps que le moteur des terminaux quitte le premier chargement (PR 31, plafond 405). Le module des formes (~10 ko gz) reste à la demande.
- Une forme inconnue d'une version plus ancienne garde la boîte du kit : la salle reste jouable.
- Pas encore : formes à pièces mobiles, matériaux texturés sur une forme, ouverture d'une forme dans Meshs pour la retoucher (copie éditable).
