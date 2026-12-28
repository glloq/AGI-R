# 2026-12-28 · Première vue à l'étage au-dessus de la capsule

Question de greg (2026-12-28). Branche `claude/project-thread-3toyu7`.

## Ce qui change

- La capsule de départ ouverte en façade tient la vue robot tant que R-01 est dedans. `insideCapsule` ne regardait que la position au sol : à l'étage, juste au-dessus, la vue passait en première personne. La hauteur compte maintenant aussi.
- Le départ (sortie, redressement, retour de la vue) ne change pas. Pas de schéma changé.

## Où regarder dans Complexe

Étage de ZIA, contre le mur ouest, au début de la ligne de la perceuse : la vue extérieure reste.

## Tests

- `tests/complexe.test.ts` : R-01 à l'étage de ZIA, au-dessus de la capsule.
- `tests/capsule.test.ts`, `tests/complexe-v1.test.ts`, `tests/robot-start-settings.test.ts` : départ inchangé.
- Typecheck, lint et tests unitaires en entier ; suite navigateur jouée par la CI.
