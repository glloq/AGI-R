# 2026-12-28 · OUVERTURES-MURS · Portillon, fente et passage bas dans un mur (question 3192)

Branche `claude/project-thread-zf3u7g`, docs/206.

## Ce qui change dans le Lab

Un muret (outil Murets) ou une cloison (outil Pièces) choisi montre « Ouvertures » dans l'inspecteur : portillon, passage, fente, passage bas. Place, largeur, bas et haut se règlent ; au plus 12 par mur. Un portillon est une porte comme une autre (aspect, commande). Il glisse dans le mur, ou s'enfonce si le mur est trop court. Il suit le mur et part avec son ouverture. Pas de portillon dans un mur en biais.

## Ce qui change au niveau 2

Le circuit du test 06, ses portillons, la porte temporisée, le passage compact et la cabine du test 04 sont des murets percés (37 boîtes de moins). Mêmes passages, mêmes temps.

## Schéma

`routes[].openings` (muret) et `floorPlan.partitions[].openings`, champs facultatifs ; pas de changement de version. Un mur sans ouverture est dessiné comme avant.

## Code

`wall-openings.ts` (calcul), `wall-gates.ts` (portillons), `wall-openings-panel.ts` (réglages), `low-wall-mesh.ts`, `tube-solid.ts`, `partitionPanels` dans `floor-plan.ts`.

## Où regarder

Complexe, étage de ZIA : muret de brique avec une fente et un passage bas.

## Tests

`wall-openings`, `niveau-2`, `complexe-murets`, e2e `ouvertures-murs`.
