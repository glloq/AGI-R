# 2026-12-28 · Raccord des bandes de tapis

Suite de [docs/223](../223-tapis-courbes-et-releves.md), accord de greg du 2026-12-28 (point 2 de la liste du soir). Aucune question posée.

## Fait

- Les motifs passent d'une ligne droite à un virage, et d'un plat à une pente, sans saut ; plus de tambour au milieu d'une ligne (`src/rendering/animation/belt-joins.ts`).
- En conduit, la bande d'une pente était 1 à 2 cm plus haute que les tapis plats à ses deux bouts : ramenée à leur hauteur.
- Coin de conduit avant ou après une montée : il tournait déjà en courbe, contrairement à ce que disait docs/223. Vérifié en jeu dans les deux sens, à plat et relevé, et couvert par des tests ; la page est corrigée.

## Tests

`tests/belt-joins.test.ts` (nouveau : écart du motif et hauteur à chaque raccord), `tests/duct-belt-curve.test.ts`.

## Limites

- Un coin de conduit percé d'un trou ou d'où part un autre conduit reste à angle droit.
