# 2026-12-28 · PIECES-24 · Deux étages ouverts sur une grande pièce

Retours de greg (2026-12-28) sur PIECES-23, docs/205. Branche `claude/project-thread-v65v60`. Aucune question posée (plage 3160-3179).

## Fait

- Une pièce tracée sur 2 à 4 étages d'un coup, ouvertures comprises ; « + Même pièce à l'étage du dessus ».
- Une ouverture se glisse d'un mur à l'autre et d'un étage à l'autre.
- Marches et escaliers d'une ouverture en option ; ceux des niveaux existants restent.
- Outil, inspecteur, arborescence et fiche du niveau mènent aux outils Pièces et Conduits de la vue, jamais au plan 2D.
- Corrigé au passage : les murs des étages n'étaient pas reconnus par l'inspecteur ; les téléporteurs de conduit vers un autre étage étaient refusés ; un niveau sans plan ne pouvait pas être modifié par l'outil.

## Tests

- `tests/room-stack.test.ts`, `tests/floor-plan.test.ts`, `tests/e2e/etages-grande-piece.spec.ts` (tout le parcours depuis la pièce vide).
- Adaptés, car ils passaient par le plan 2D : `plan-inspector`, `construire-conduits`, `construire-niveau`, `agir-studio`.

## Limites

- Quatre étages au plus d'un seul tracé (huit dans un niveau).
- Aucun changement de schéma, aucun changement des niveaux publiés.
