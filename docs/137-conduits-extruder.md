# 137 — Conduits : tirer une face pour allonger ou brancher (EXTRUDE)

Demande de greg (2026-12-22, 3 h 16) : « gérer l'ajout d'une branche ou l'allongement de façon
beaucoup plus graphique : se mettre sur une face et "extruder" la face pour créer un autre conduit ».
Les points 3D et le plan 2D des conduits restent tels quels.

## 1. Le geste (EXTRUDE-1)

Dans Outils › Conduits, vue 3D :

- **Survol** : la face d'un conduit sous la souris s'allume en orange (cadre hachuré et flèche
  vers l'extérieur). Faces prises en compte :
  - l'**ouverture d'un bout**, ouvert ou fermé, si ce bout n'est pas raccordé à un autre conduit ;
  - un **côté plat** (paroi), sur la largeur de la future branche.
- **Appuyer puis tirer** (plus de 6 px) : le tronçon suit la souris le long de la flèche, en
  fantôme, sur la grille. Au lâcher :
  - un bout tiré **allonge** le conduit (même id, mêmes bouts, mêmes équipements, `extendDuct`) ;
  - un côté tiré pose une **branche droite** de même style (hauteur, largeur, habillage, lumière).
    Elle est raccordée à ce côté comme un tracé fini sur un conduit (CONDUITS-4), et le mur du
    conduit s'ouvre seul (embranchement PL-14c).
- **Appuyer et lâcher sur place** : le clic d'avant (le conduit choisi, l'endroit cliqué). Un clic
  sur l'ouverture d'un bout choisit ce bout.
- Le conduit choisi se trouve même derrière un mur coupé par la vue : ses faces sont calculées sur
  son tracé, comme son contour dessiné par-dessus tout. Pour les autres conduits, ce qui est devant
  (un mur, un autre conduit) cache la face.

Refus avec leur raison : tirer moins de 60 cm d'un bout ; une branche qui ne sort pas du mur
(`OUTER + largeur`) ; toute
règle du plan (croiser un autre conduit, sortir des pièces…). Depuis CONDUITS-17, une branche tirée
près d'un point, d'un coin ou d'un bout se pose au plus près (docs/117 § 18).

## 2. Laissé de côté

- **Dessus et dessous** : une gaine droite se tire de la boule orange d'un endroit cliqué, pas d'une
  face (docs/117 § 19, demande de greg du 2026-12-28 ; avant : pas de gaine, réponse du 2026-12-10).
- **Côté en pente** : la branche part d'un palier à plat creusé dans la pente avec elle (docs/117 § 20).
- Tirer une branche qui tourne ensuite : la prolonger en tirant son bout, ou cliquer au sol depuis
  son bout (CONDUITS-3).

## 3. Code

- `src/content/duct-extrude.ts` : `ductFaceAt` (face visée), `pullLength` (longueur tirée le long
  de la normale), `pullTarget`, `branchPoints`, `branchReach`.
- `src/apps/duct-tool.ts` : `faceHover`, `pull`, `faceGuides`, `pulled` ; la poignée d'un point
  reste prioritaire. Diagnostics : `data-duct-face` (`<id>:end|side:<index>`), `data-duct-pull`.
- ADR 0209.

## 4. Où l'essayer dans Complexe

Rez-de-chaussée, accueil : le conduit `conduit-sombre` (vers la pièce sombre). Dans Outils ›
Conduits, son ouverture d'entrée (la trappe automatique, côté ouest) se tire pour l'allonger ; son
côté se tire en branche entre x 8,2 et 8,6, près du mur est de l'accueil (plus près de la trappe,
la branche serait trop près du bout). Vérifié par le calcul : vers l'accueil, branche de 1,5 m
valide.
