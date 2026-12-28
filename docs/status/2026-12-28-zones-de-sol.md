# 2026-12-28 · ZONES-DE-SOL · Tapis, pistes et pelouses (question 3193)

Branche `claude/project-thread-zf3u7g`, docs/206.

## Ce qui change dans le Lab

Outil Pièces, « Zone de sol » : glisser un rectangle sur le sol d'une pièce. La zone a sa matière, sa couleur, sa taille, sa place et une bordure au choix, dans la fiche de la pièce ou dans l'inspecteur du sol choisi (« Zones de sol »). Au plus 16 par pièce. Elle suit sa pièce, s'arrête aux murs, et la dernière passe sur les autres. R-01 roule dessus sans rien heurter.

## Ce qui change dans les niveaux

Niveau 1 : sol du stand et tapis de la direction. Niveau 2 : sas, couloir de lecture, tapis, piste, pelouses et ligne d'arrivée. Ce sont des zones de leur pièce, plus des dalles posées. Complexe : le tapis des fauteuils de l'accueil prend la place de la deuxième grande affiche (limite d'objets).

## Schéma

`floorPlan.rooms[].floorZones`, champ facultatif ; pas de changement de version.

## Code

`floor-zones.ts` (calcul), `floorZoneEntities` dans `floor-plan.ts`, `floor-zone-fields.ts` (réglages), mode `zone` de `room-tool.ts`.

## Tests

`floor-zones`, `niveau-1`, `niveau-2`, `complexe*`, e2e `zones-de-sol`.
