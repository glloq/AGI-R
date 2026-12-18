# 2026-12-18 — Inspecteur dans l'ordre de la norme (INSPECTEUR-1)

Demande de greg (2026-12-18 12 h 28) : fixer la norme d'utilisation du Lab et optimiser l'inspecteur
selon l'objet choisi. Réponse 1100 : ordre 0-8 pour tous les objets. Norme : docs/103.

## Fait

- **Ordre des volets** (`studio-markup.ts`) : Fonctionnement, Apparence, Ambiance, Lecture (E),
  **Physique et collisions** (ex-« Config Mesh », replié par défaut), Place et taille. Avant, la
  physique ouvrait l'inspecteur : l'écran de ZIA, une lampe ou un mur montraient 1 à 2 écrans de
  collisions avant leur vrai réglage.
- **Volets retenus par sorte d'objet** (`rememberFolds`/`applyFolds` de `sandbox-editor.ts`,
  `foldKind` de `inspector-profile.ts`) : ouvrir « Physique et collisions » sur une chaise l'ouvre
  pour toutes les chaises, pas pour les murs. Clés `agi-r.inspector.<volet>.<sorte>` (les anciennes
  clés globales sont ignorées).
- **Plus de débordement en largeur** (`style.css`) : la grille du formulaire prenait la largeur
  minimale de son plus large contenu (348 px dans 294 px pour une chaise, 332 pour une lampe) ;
  colonne `minmax(0, 1fr)` et enfants `min-width: 0`.
- **Textes** : « Config Mesh » → « Physique et collisions » dans les messages de contrôle ;
  « Plan d'étage… » remplacé par l'outil « Pièces » (aide des éléments du plan, message de
  déplacement refusé, « Pour commencer »).

## Où regarder dans Complexe

Construire › Arborescence : choisir l'écran de ZIA (vert), une chaise de l'accueil, un mur, la lampe
de la salle rouge : le réglage propre à l'objet vient en premier, la physique est repliée en bas.
Ouvrir « Physique et collisions » sur une chaise, puis choisir un mur (replié) et une autre chaise
(ouvert).

## Tests

- typecheck, lint, `npm test` en entier : 438 fichiers, 4 453 tests verts.
- Navigateur, ciblés (parties qui touchent l'inspecteur et ses volets) : `inspecteur-ordre.spec.ts`
  (nouveau, 2 tests : ordre et absence de débordement sur 7 sortes d'objets de Complexe ; volets par
  sorte), `mesh-config.spec.ts`, `physics.spec.ts` (adaptés : le volet est replié par défaut),
  `construire-collisions`, `construire-inspecteur`, `ambiances`, `meshs-panneaux`. La suite complète
  passe sur la PR prête.
- Poids du jeu : aucun changement côté jeu (code du Lab seulement).

## Limites

- « Fonctionnement » mêle encore réglages, contenu et liens : séparation en INSPECTEUR-2.
- R-01 garde ses volets tous ouverts et le câblage du niveau : INSPECTEUR-3.
