# ADR 0289 — Un robot qui contourne quitte son trajet, dont le temps s'arrête, puis le reprend plus loin

Date : 28 décembre 2026. Statut : accepté. Lot ROBOTS-2 ([docs/217](../217-robots-qui-contournent.md)).

## Contexte

Un robot mobile joue un trajet calculé d'avance (ADR 0205). Devant R-01, il attendait tant que R-01 ne bougeait pas.

## Décision

Le trajet reste le même. Arrêté, le robot en sort : son temps s'arrête, une famille à part le conduit le long d'un chemin trouvé, puis lui rend son trajet au point où il l'a rejoint, jamais au-delà d'un point où il attend.

## Raisons

- Le trajet dessiné reste ce que l'auteur voit et règle ; le détour ne change ni les attentes ni les feux verts.
- La recherche des slimes sert telle quelle, avec R-01 en plus.
- Le jeu ne charge ce code que si un robot a le réglage.
- Écarté : recalculer tout le trajet comme une navigation libre. Horaires, feux verts et chaînes de production n'auraient plus été prévisibles.

## Conséquences

Pendant un détour, la place du robot ne se déduit plus de son trajet : elle est sauvegardée.
