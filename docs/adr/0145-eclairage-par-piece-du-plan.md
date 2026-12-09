# ADR 0145 · Éclairage par pièce du plan

Date : 2026-12-09 · État : accepté · Chantier EX (docs/63)

## Contexte

La lumière d'un niveau est réglée pour tout le niveau (`lighting`), et une pièce du plan n'a que
deux états : éclairée (ses lampes) ou sombre (ADR 0137, ambiance × 0,3). Les nouvelles cartes
d'exemple demandent des salles d'éclairages différents (néons froids, chaud, secours rouge,
pénombre, noir complet). Les lampes du plan sont des « traces » : ce sont les soleils d'ambiance qui
éclairent une pièce, si bien qu'une lampe rouge seule ne rend pas une pièce rouge.

## Décision

- Champ optionnel `rooms[].light` (`cold`, `warm`, `emergency`, `dim`, `dark`), schéma de salle
  suivant, migration sans donnée.
- Données des modes dans `content/room-light-modes.ts`, à part des thèmes : le rendu du jeu lit les
  teintes sans charger les données du plan.
- Le masque des pièces (`rendering/room-mask.ts`) passe d'une part d'ambiance (`float`) à une teinte
  (`vec3`) par rectangle : `agiDarkTints`. Le test reste au sommet (cellules du décor découpé), la
  première pièce trouvée donne sa teinte ; `agiRoomDim` devient la force de l'effet (1 en jeu, 0 sous
  la lumière de travail de l'éditeur). Une pièce sombre sans mode garde la teinte grise `DARK_PART`.
- Les modes `emergency`, `dim` et `dark` comptent comme pièces sombres (`darkRooms`) pour l'ombre
  de la lampe du robot.

## Conséquences

- Coût en jeu inchangé en nombre d'opérations : la même boucle par sommet, un `mix` sur trois
  composantes. Plafond de 16 rectangles teintés par plan, comme avant.
- La limite entre deux pièces reste nette, à la porte (cellules entières).
