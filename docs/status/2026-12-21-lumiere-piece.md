# 2026-12-21 · LUMIERE-PIECE : lumière du niveau et lumière des pièces dans l'inspecteur

Demande de greg (2026-12-21, 8 h) : passe logique et design de l'inspecteur quand on choisit la
lumière globale ou la lumière d'une pièce ; configurer facilement l'ambiance d'une pièce ; sans
réglage, la pièce copie-t-elle la lumière globale ? Puis : les réglages du niveau ouverts depuis
l'arborescence doivent tenir proprement dans le volet inspecteur.

## Logique retenue

- La **lumière du niveau** reste utile : c'est la **base**. Le moteur n'a qu'un ciel, un trio de
  soleils d'ambiance et un seul soleil à ombre pour tout le niveau (ADR 0018, 0137).
- Une pièce **multiplie** cette base (`roomTint`, EX-1) : sans réglage, elle la copie telle quelle
  (« Comme le niveau »). Elle peut prendre une couleur (Néons froids, Chaude, Secours, Verte,
  Pénombre, Noir) et, nouveauté, une **force** de 20 à 200 % qui règle son ambiance et ses lampes
  du plafond ensemble. Aucun coût par image en plus : c'est le même multiplicateur par pièce.

## Ce qui change pour l'auteur

- Arborescence › « Lumière du niveau » (ex-« Lumière globale ») : l'inspecteur montre la base
  (Lumineux / Normal / Tamisé / Nuit en un clic, ciel et sol, « Soleils, ombres et reflets »
  replié), le choix « Voir dans la vue » (lumière de travail ou du jeu) et la liste des pièces avec
  leur ambiance ; un clic ouvre la pièce. Plus de fenêtre Réglages à onglets coincée à la place.
- Arborescence › une pièce › « Lumière » (dit la couleur de la pièce ou « comme le niveau ») :
  l'inspecteur montre l'ambiance en pastilles, la force, les lampes du plafond (MS-3) et les
  lampes de la pièce (un clic en règle une). Sans plan, la ligne choisit les lampes comme avant.
- Outil Pièces › Lumière : le même bloc d'ambiance (pastilles + force) à la place de la liste.
- Réglages du niveau ouverts depuis l'arborescence (ancrés dans l'inspecteur) : titre court,
  onglets en petites pastilles, une colonne, champs et tableaux à la largeur du volet ; « Tester »
  et « Exporter » retirés du pied (déjà dans la barre du haut). L'onglet Ambiance dit où régler
  chaque pièce.

## Schéma

- `floorPlan.rooms[].lightLevel` optionnel (0,2 à 2) : pas de montée de version (docs/80).
- Correctif : le jeu publié (`gameLevel`) perdait `light` et le plafond lumineux des pièces, donc
  leur teinte d'ambiance ; ils sont gardés avec `lightLevel`. `public/game` régénéré.

## Complexe

La salle rouge a sa lumière à 130 % (`commun.ts`) : Construire › Arborescence › Salle rouge ›
« Lumière », bouger la force, choisir « Lumière du jeu » dans « Voir dans la vue ».
`tests/complexe-lumiere-pieces.test.ts`.

## Tests

- Typecheck, lint des fichiers touchés : OK. Poids du jeu : 435,2 ko gz sans le boot (cible 450).
- Unitaires en entier : seuls échecs avant régénération = paquet de jeu (attendu) et
  `tests/sound-export.test.ts`, qui échoue aussi sur main (4a3dcb8) sans ce lot.
- Navigateur ciblés : `lumiere-pieces.spec.ts` (nouveau), `agir-studio` « lumière du niveau »
  (réécrit : réglée dans l'inspecteur), `construire-niveau`, `pieces-reglages`, `mesh-config`.
- Suite complète : par la CI sur la PR prête.
