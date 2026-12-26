# ADR 0269 — CLERK : un guichet qui ouvre par des fils

Date : 2026-12-26. Lot CLERK-1 (docs/197).

## Décision

- `clerk` est un mécanisme de plus, avec des champs facultatifs : sans montée de schéma ni migration.
- Ses sorties sont des liens du niveau (`links`), dans l'ordre A à D. Le mécanisme ne garde que les conditions (`exits: [{ door, when }]`).
- Une sortie à condition reçoit une source à elle (`Clerks.wires`), calculée au chargement et jamais enregistrée.
- La logique (`runtime/clerks.ts`) décide et l'image suit : l'animation lit la phase, elle n'ouvre rien.
- Le modèle est un objet du kit (`clerk-station`, lot 40), un seul appel de dessin, posé sur le processeur comme les robots du kit.
- Budget nommé de 2 000 triangles (`ENSEMBLE_BUDGETS`) au lieu de 600.

## Pourquoi

- Des fils ordinaires se voient dans Liens et Orchestrer, et marchent avec toutes les portes déjà là.
- Le guichet remplace un robot, un bureau, un clavier, un écran et une bibliothèque : cinq objets du kit au plafond feraient 3 000 triangles. Il en fait 1 738, faces cachées retirées.
- Un niveau sans CLERK ne charge ni son modèle ni ses animations.

## Limites

- Quatre sorties, douze caractères.
- Une porte déjà commandée par autre chose n'est pas proposée comme sortie.
