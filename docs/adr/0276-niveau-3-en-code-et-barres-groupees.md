# ADR 0276 : le niveau 3 en code, ses barres groupées

Date : 2026-12-27. Lot NIVEAU-3 (docs/204).

## Décision

- Le niveau 3 n'est plus un fichier JSON du Lab : il est écrit en TypeScript, un fichier par pièce, comme les niveaux 1 et 2. Son identifiant est `niveau-3-releve-de-nuit`.
- Les tiges, réflecteurs et portiques qui portent les lumières sont des objets de douze boîtes au plus (`colliders`), sans effet sur R-01, la caméra ni la lumière (`mesh`).
- Le niveau tient dans les seize lampes que le moteur éclaire à la fois.

## Pourquoi

- Le JSON comptait 313 objets dans la vue du hangar pour 250 conseillés ; les tiges et réflecteurs seuls en faisaient 102. Groupés, ils en font 9, sans déplacer une seule réglette.
- Les lampes posées par l'auteur gardent leur ordre : au-delà de seize, les dernières pièces du niveau restaient noires, courant rétabli ou non.
- Les aides communes (panneaux, voix des IA, portes de décor) et les contrôles des niveaux 1 et 2 s'appliquent sans copie.
