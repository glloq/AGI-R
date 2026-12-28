# 2026-12-28 · Tapis roulants courbes et virages relevés

Demande de greg du 2026-12-28 (point 5 de sa liste, et les virages relevés des conduits hauts). [docs/223](../223-tapis-courbes-et-releves.md), ADR 0295. Branche `claude/project-thread-btiirp`. Aucune question posée (plage 3480-3499).

## Fait

- Tapis tracés : virages à angle droit, courbes ou courbes relevées, rayon et inclinaison réglables, vitesse de tenue affichée.
- Conduits : les mêmes virages pour le tapis, relevés à partir de 60 cm de haut.
- R-01, les caisses, les pièces de production et les objets posés suivent la courbe. À plat et trop vite, R-01 glisse vers l'extérieur.
- Complexe : tapis à 3 m/s dans le grand hall (3 objets de plus).
- Corrigé au passage : dans Construire, la coupe des murs cachait aussi les tapis en pente posés dans l'emprise d'un conduit.

## Tests

- `tests/belt-curve.test.ts`, `tests/duct-belt-curve.test.ts`, `tests/complexe-tapis-courbe.test.ts`, et des cas ajoutés à `part-flow` et `conveyor-line-kit`.
- `tests/e2e/tapis-courbes.spec.ts` (nouveau) ; `conduit-tapis` et `convoyeurs-traces` suivent le nouveau défaut.

## Limites

- Non mesuré sur le PC de greg.
- Les motifs de la bande ne se raccordaient pas entre un tronçon et son virage : fait le soir même ([tapis-raccords](2026-12-28-tapis-raccords.md)).
