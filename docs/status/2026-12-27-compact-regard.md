# 2026-12-27 · Tank compact : la tête descend à 45°

Demande de greg (2026-12-27). ADR 0150 révisé. Branche `claude/project-thread-1bzr2u`.

## Ce qui change

- Tank compact : la tête regarde jusqu'à 45° vers le bas (30° avant), à la souris comme au doigt. Haut (85°) et côtés (12°) inchangés.
- Départ en capsule « façade seule » : toujours 30° vers le bas, la scène ne bouge pas (`CAPSULE_LOOK_DOWN`).
- Pas de schéma changé ; les parties enregistrées restent valides.

## Tests

- `tests/robot-modes.test.ts` : limites du mode, visée bornée.
- `tests/duct-camera.test.ts` : œil et lampe restent dans tous les conduits d'essai, tête à 45° vers le bas comprise.
- `tests/capsule.test.ts` : départ inchangé.
