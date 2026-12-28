# ADR 0285 — Les zones de réseau appartiennent à leur pièce

Date : 28 décembre 2026. Statut : accepté. Lot RESEAU-1 ([docs/213](../213-reseau-et-haut-parleurs.md)).

## Contexte

Le réseau des IA se réglait par pièce entière. Il faut pouvoir couper un coin d'un hall ou placer un relais dans une pièce sans réseau.

## Décision

Une zone est un rectangle rangé dans sa pièce (`rooms[].ziaZones`), en coordonnées du niveau comme `parts`. La règle cherche d'abord la pièce de R-01, puis ses zones ; la dernière de la liste l'emporte.

## Raisons

- L'étage, l'export selon la portée, la copie et la suppression d'une pièce suivent sans code de plus.
- Une zone ne déborde jamais sur la pièce voisine ni sur l'étage du dessus.
- Écarté : une liste de zones du plan (il aurait fallu gérer les étages et les zones orphelines) ; un objet invisible à poser en 3D (un objet de plus compté dans le niveau, et un réglage loin de l'onglet ZIA).

## Conséquences

Une zone à cheval sur deux pièces se dessine deux fois. Seul le déplacement d'une pièce a dû apprendre à emmener ses zones.
