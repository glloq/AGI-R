# 2026-12-30 · Un solide qui penche porte R-01, une caisse est poussée

Demande de greg du 2026-12-30 (point 13 de sa liste). [docs/224](../224-obstacles-qui-tournent.md), ADR 0319. Branche `claude/project-thread-3fyary`, partie de la tête de la PR 681. Aucune question posée (plage 3960-3979).

## Fait

- R-01 suit le solide qui penche, couché sur la pente ; passé 40° il glisse, passé 55° c'est un mur.
- Un solide qui tourne pousse les caisses, emmène celles posées dessus avec leur pile, et s'arrête si elles ne peuvent pas partir.
- Complexe : une caisse devant la pale du local perché, une dalle qui se lève à l'étage de ZIA (2 objets et 1 animation de plus, 255 objets).

## Tests

- `tests/turned-obstacles.test.ts`, `tests/complexe-obstacles-tournants.test.ts`, e2e `obstacles-tournants`.
- « Une caisse arrête l'obstacle qui tourne » est remplacé : elle est poussée, et l'arrête seulement contre un mur ou contre R-01.

## Limites

- Une caisse reste droite sur la pente.
- Un solide qui se déplace sans tourner s'arrête encore devant une caisse.
- Non mesuré sur le PC de greg.
