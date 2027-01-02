# 253 — La fiche du mur, et l'outil « Pièces » plus simple

Demande de greg (2027-01-01) : une étude d'usage de l'outil qui construit les pièces et leurs murs. Il a validé les cinq améliorations, dans l'ordre proposé (PIECES-27 à 31).

## Ce qui gênait

- Le même mur avait deux fiches : sa position dans l'outil « Pièces », son revêtement et ses plinthes en dehors. Aucune ne l'ouvrait.
- Un mur du plan est toute sa ligne droite : le long d'un couloir, glisser le mur d'un bureau déplaçait celui des cinq.
- La fiche d'une pièce et l'outil montraient tout à la fois.

## Ce qu'on a

- **Une seule fiche du mur** (`src/apps/wall-card.ts`), la même dans l'outil et dans l'inspecteur : « Mur plein / Passage / Porte », ses ouvertures, le revêtement de chaque côté, plinthes, bas de mur, position, suppression. Dans l'outil, un « + » sur le mur choisi y ouvre un passage là où on a cliqué.
- **Ce pan seul** : un pan est la partie du mur entre les deux mêmes pièces (`src/content/wall-pans.ts`). Il s'ouvre, se glisse et se retire seul. « Toute la ligne », ou Maj pendant le glissé, déplace tout le mur droit.
- **Gestes** : double-clic cadre la pièce ; Ctrl+D la duplique à côté, murs pleins, avec piliers, cloisons et lampes, sans ses meubles ; Suppr retire la pièce, le mur, la cloison, le pilier ou l'ouverture choisis ; les mètres s'affichent près du pointeur.
- **Fiche de pièce** : nom, taille et style d'abord ; le reste est replié, et chaque ligne repliée dit sa valeur.
- **Outil trié** : « Choisir et modifier », « Tracer », « Dans le sol » ; les options d'un tracé n'apparaissent que pendant ce tracé.

Les plinthes et le bas de mur valent pour tous les murs de la pièce, et la fiche le dit.

## Un revêtement pour un seul mur (PIECES-32)

Demande de greg (2027-01-02). Dans la fiche du mur, « Revêtement pour » : **Toute la pièce** (comme avant) ou **Ce mur seul**.

- Un mur a deux côtés, un par pièce : chaque côté garde le sien. « Ce mur » est tout le mur vu de la pièce choisie, d'un angle à l'autre, même s'il longe plusieurs pièces de l'autre côté.
- Le revêtement couvre aussi le dessus et les côtés des ouvertures. Il suit le mur déplacé, la pièce copiée, empilée ou haute. Une pièce coupée en deux : le mur neuf prend le revêtement de la pièce.
- Changer les murs ou le style de la pièce ne touche pas les murs qui ont le leur. La fiche de la pièce les compte, et « Tous comme la pièce » les y ramène.
- Exemple : Complexe, accueil, mur nord en brique (à gauche au départ).

## Données

PIECES-27 à 31 : aucun champ de niveau ne change. PIECES-32 : `rooms[].wallFinishes`, facultatif (`side`, `rank`, `finish`, `src/content/wall-finishes.ts`) ; un niveau sans lui est construit comme avant. `side` est le mur vu de l'intérieur ; `rank` distingue les murs d'un même côté dans une pièce en L (0 : le plus à l'ouest ou au nord). Un pan déplacé seul donne à sa pièce une autre taille, comme le plan l'écrivait déjà.
