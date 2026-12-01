# ADR 0024 — Les lumières générées par le plan suivent le robot

Date : 2026-12-01. Statut : accepté. Prolonge l’[ADR 0016](0016-ombres-par-creneaux.md) (créneaux par profil) et l’[ADR 0022](0022-lampes-limitees-a-leur-piece.md) (lampes limitées à leur pièce).

## Contexte

Le plan d’étage génère des lumières dans chaque pièce éclairée : une pour 9 m² environ, soit 20 pour l’étage de bureau. Le profil graphique n’en allume que quelques-unes (Économique 1, Normal 2, Fluidité 5, après la lampe du robot), attribuées dans l’ordre du document. Les pièces suivantes n’auraient donc jamais eu de vraie lumière, seulement des luminaires qui brillent.

Changer le nombre de lumières visibles recompile les shaders (Three.js compte les lumières par type et par ombre). Une recompilation fige un ancien PC plusieurs centaines de millisecondes.

## Décision

- Les créneaux sont toujours fixés par le profil, dans l’ordre du document (`planLights`).
- `followPlan` les redistribue dans chaque groupe de lumières que le moteur compte à part (ponctuelle ou spot, avec ou sans ombre). Le nombre de lumières allumées et ombrées par groupe reste le même : aucune recompilation.
- Priorité dans un groupe : les lumières de l’auteur d’abord, dans l’ordre du document (une énigme peut en dépendre) ; puis les lumières du plan allumées, de la pièce du robot, les plus proches.
- La redistribution se fait quand le robot (la caméra dans l’éditeur) change de pièce ou se déplace d’un demi-mètre, ou quand une lampe s’allume ou s’éteint. Jamais à chaque image.

## Conséquences

- Dans une salle construite au plan, la pièce où se trouve le robot est éclairée par de vraies lumières, quel que soit son rang dans le document.
- Les salles écrites à la main ne changent pas : leurs lumières gardent l’ordre du document (test de lisibilité inchangé, contraste mesuré identique).
- Une ombre ne passe qu’entre lumières du même groupe : la carte de la lumière qui la perd est libérée, celle qui la reçoit est créée au prochain rendu d’ombre.
- Tests : `followPlan` (nombres par groupe constants, priorités) en Vitest ; rendu sans erreur des cinq modèles en e2e. La qualification sur matériel ancien reste à faire.
