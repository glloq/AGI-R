# ADR 0013 — Escaliers : une primitive de terrain, sans physique

Date : 2026-11-30. Statut : accepté.

## Contexte

Pour monter de 1,2 m, une rampe (30 cm par mètre au plus) prend 4 m de long. Les salles ont besoin de niveaux plus compacts : mezzanines, passerelles, salle « Hauteurs ». Le robot franchit déjà des seuils de 7 cm au plus.

## Décision

1. **`shape: "stairs"`** reprend la boîte et la pente (`slope`) d’une rampe. La surface de marche est quantifiée en marches de 6 cm au plus (`stairSteps`) : une contremarche au pied, la dernière marche au niveau du palier.
2. La montée réutilise la règle des seuils. Un pas de simulation avance de moins d’un giron (10 cm au plus avec une pente de 0,6), donc le robot ne franchit qu’une contremarche à la fois. Il n’y a ni physique ni cas particulier dans le déplacement.
3. Le schéma limite la pente à 0,6, refuse un escalier solide, avec mécanisme ou couché, et exige un sens de montée. Le visuel dessine une marche par contremarche (jusqu’à 48), dans le budget de triangles du kit.

## Conséquences

Les niveaux deviennent compacts (1,2 m sur 2 m de long). Restent à faire : les escaliers tournants (un escalier se tourne par quarts de tour) et un réglage de caméra dédié entre étages.
