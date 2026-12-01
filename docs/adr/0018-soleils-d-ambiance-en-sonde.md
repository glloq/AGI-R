# ADR 0018 — Soleils d’ambiance en sonde de lumière

Date : 2026-12-01. Statut : accepté. Complète l’[ADR 0016](0016-ombres-par-creneaux.md).

## Contexte

L’ambiance d’une salle était une lumière hémisphérique : le ciel en haut, le sol en bas. Deux murs d’orientations différentes recevaient donc la même lumière, et une face hors du soleil restait d’une couleur unie. On veut l’éclairage d’ambiance « à la Blender » : trois soleils très faibles, à 120° les uns des autres, sans ombre, pour que chaque face se lise par son orientation. On veut aussi garder un seul soleil qui projette des ombres, et pouvoir l’orienter.

## Décision

1. **Schéma** : `lighting.fill` est facultatif, avec `intensity` (0 à 2, 0,25 par défaut), `color`, `azimuth` (rotation de l’ensemble) et `elevation` (5° à 85°, 35° par défaut). Sans `fill`, rien ne change : pas de migration.
2. **Une sonde de lumière, pas trois lumières** (`src/rendering/fill-light.ts`, pur et testé) :
   - Les trois soleils sont convertis en harmoniques sphériques d’ordre 2. Pour chaque soleil, on ajoute son intensité multipliée par la base dans sa direction.
   - Une `LightProbe` de three.js applique le résultat. Le coût est celui d’un terme d’ambiance par pixel, sans uniforme par lumière, sans ombre et sans reflet spéculaire.
   - L’ordre 2 donne un léger négatif sous les soleils, −0,12 par unité d’intensité vers le bas. Un terme uniforme le ramène à zéro : les dessous ne sont jamais assombris.
3. **Toujours présente** : la sonde reste dans la scène, avec des coefficients nuls quand la salle n’a pas de `fill`. L’allumer ou l’éteindre ne recompile aucun shader. Le canvas expose `data-fill-light` (intensité, ou `off`).
4. **Soleil à ombre portée** : c’est la lumière principale existante (`sun`, `key`). Elle est orientable par azimut et hauteur. Son créneau d’ombre suit l’ADR 0016. Les soleils d’ambiance ne prennent aucun créneau.
5. **Studio** :
   - L’arborescence commence par « Lumière globale » : ciel et sol, soleils d’ambiance, soleil à ombre portée, avec leur état (éteint ou allumé).
   - Un clic sur une ligne ouvre le panneau de la salle, avec la section correspondante de l’inspecteur encadrée.
   - Chaque section a ses réglages en aperçu direct, avec une étape d’annulation au relâchement. Les mêmes sections figurent dans le panneau « Éclairage ».
   - Le calque de débogage « Lumières » trace les rayons des soleils vers le milieu de la salle.
6. **Contenus** :
   - Les modèles de salle fermés du Studio allument les soleils d’ambiance (0,3) avec une ambiance réduite (0,7).
   - La salle « Terrain accidenté » les utilise pour que les pentes se lisent à leur teinte.
   - Un style de salle garde les soleils d’ambiance de l’auteur.
   - Les autres salles ne changent pas.

## Mesure

Rendu logiciel (SwiftShader) en 960 × 540, 300 boîtes en matériau standard, soleil à ombre, médiane de trois séries de 30 images, pendant que la suite e2e tournait (valeurs indicatives) :

| Variante | ms par image |
|---|---|
| Ambiance seule | 25,4 à 28,3 |
| + sonde des trois soleils | 26,8 à 28,9 |
| + trois lumières directionnelles | 28,5 à 29,6 |

La sonde coûte environ deux fois moins que trois vraies lumières directionnelles. Elle ne demande ni créneau d’ombre ni recompilation quand on l’allume.

## Conséquences

Les faces d’une même salle ont chacune leur teinte selon leur orientation, pour le prix d’une ambiance. Les soleils d’ambiance ne peuvent pas projeter d’ombre. Ils n’éclairent pas les capteurs de lumière de la logique, qui ne voient que les lampes. Les indices ne dépendent jamais d’eux, conformément à la règle de lisibilité.
