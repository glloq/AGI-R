# ADR 0301 — Un robot qui suit ou porte est conduit hors de son trajet ; la caisse reste une caisse

Date : 28 décembre 2026. Statut : accepté. Lot ROBOTS-3 ([docs/229](../229-robots-qui-suivent-et-portent.md)).

## Contexte

Un robot mobile joue un trajet calculé d'avance et peut en sortir pour un détour (ADR 0205, 0289). Il ne pouvait ni aller vers R-01, ni prendre une caisse.

## Décision

- Un champ à part, `courier`, avec ou sans trajet. Hors de son trajet, le robot est conduit pas à pas par une famille chargée à la demande ; son trajet attend et reprend au même point. Un robot sans trajet a une place, tenue par un clip d'un seul point.
- La caisse portée reste le même objet poussable, « assis » sur le robot, qui la place à chaque pas.
- Tout ordre est une action d'Orchestrer. La fiche ne dit que ce que le robot fait au début.

## Raisons

- Plaques, réactions, sauvegarde et dessin connaissent déjà les caisses : rien à refaire une fois la caisse posée.
- La recherche de chemin des slimes et la sortie de trajet des détours servent telles quelles.
- Écarté : attacher la caisse au robot dans la hiérarchie du niveau. Les objets d'un parent mobile sont fixés à l'ouverture.
- Écarté : un robot qui choisit seul quoi porter. L'auteur ne verrait plus d'où vient le comportement.

## Conséquences

La place du robot et celle de sa caisse ne se déduisent plus du temps : elles sont sauvegardées. Tout ce qui pousse, prend ou tourne une caisse doit d'abord demander si elle est assise (`PushBlocks.seated`).
