# ADR 0263 — Un point déplacé ne crée pas de point

Date : 2026-12-25. Lot POINTS-2 (docs/191).

## Décision

- `followedPoints` (`src/content/points-3d.ts`) est la seule règle de déplacement des tracés à angles droits : ce qui est aligné avec le point suit, `stays` retient ce qui est attaché. Conduits, tuyaux, tapis et marquages l'appellent.
- `pointArrows` (`src/apps/point-arrows.ts`) montre les flèches de la vue sur un point ; un seul outil les tient à la fois, et la sélection attend qu'il les rende.
- `src/apps/way-points.ts` porte les gestes des trajets ; `sandbox-editor.ts` ne fait que l'enregistrement.
- `followLinePieces` relie un tronçon déplacé à sa ligne, à chaque enregistrement de la salle.

## Pourquoi

- Remettre les angles droits après coup, en ajoutant des coins, créait les points en double et changeait le numéro du point choisi.
- Chaque outil avait ses gestes : un auteur devait les réapprendre.

Aucun champ de salle n'est ajouté ; les salles existantes se lisent sans changement.
