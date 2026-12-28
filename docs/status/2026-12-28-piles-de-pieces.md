# 2026-12-28 · PIECES-25 · Une pile réglée comme une seule pièce

Demande de greg (2026-12-28), maquette validée, docs/205. Branche `claude/project-thread-v65v60`. Une question posée, sur la maquette : « Oui, tout le parcours ».

## Fait

- « Étages − 3 + » et « + » verts dans la vue ; Volume et ouvertures étage par étage dans l'inspecteur ; « Mesures » repliées.
- Déplacer, tirer un mur, redimensionner, habiller et supprimer agissent sur toute la pile, ou sur un étage.
- Murs extérieurs d'une pièce haute d'un seul tenant.
- Un niveau tiré d'un modèle, ou ancien : ses murs deviennent une pièce dès que l'outil s'ouvre.

## Tests

- `tests/room-pile.test.ts`, `tests/room-stack.test.ts`, `tests/e2e/etages-grande-piece.spec.ts` (le parcours de la maquette).

## Limites

- La hauteur sous plafond se règle étage par étage.
- Les objets posés dans une pile supprimée restent, comme pour une pièce seule.
- 24 repères « + » au plus dans la vue.
