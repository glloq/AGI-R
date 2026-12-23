# ADR 0242 — Lampes de pièce douces, calculées aux sommets

Date : 2026-12-23. Statut : accepté. Testé et mesuré en rendu logiciel, **non qualifié matériel**. Détail : [docs/170](../170-lumieres-par-piece.md). Remplace en partie les ADR 0135 (aplats sur murs et sols) et 0149 (lampes par pixel en Normal), pour les lampes de pièce.

## Décision

1. Une seule loi de lumière pour toutes les lampes ponctuelles (`lampFalloff`), identique par pixel et aux sommets.
2. Une lampe ponctuelle sans ombre passe par le chemin fixe dans tous les profils ; la table passe de 8 à 16 lampes.
3. Les surfaces (murs, sols, plafonds) ne portent plus les aplats BD.

## Pourquoi

La loi douce varie lentement : interpolée sur la grille de 50 cm, elle ne se distingue pas du calcul par pixel, ce qui n'était pas vrai du point lumineux. Le calcul le plus cher devient alors inutile. Les anneaux venaient des aplats : les adoucir encore les aurait gardés visibles.

## Conséquences

Plus de reflet ponctuel des lampes sans ombre. Le nombre de lumières par pixel ne dépend plus du nombre de lampes d'un niveau. La décroissance (`decay`) d'un `PointLight` porte la part de lumière vers le haut, la loi n'en ayant plus besoin.

## Retour arrière

`patchTones` dans `surfaces/library.ts` pour les aplats ; `!item.point` dans `planLights` pour le calcul par pixel.
