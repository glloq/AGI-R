# 178 · Complexe : seulement ce qui reste à juger (COMPLEXE-3)

Demande de greg (2026-12-24) : vider un peu Complexe et n'y laisser que ce qu'il n'a pas encore validé, pour que ses tests aillent plus vite.

## Ce qui sort

greg a dit explicitement oui (2026-12-23) à : l'ascenseur (ASC-1 à 3), le film du drone (CAMERA-1), les bornes d'arcade G0 à G3 (BORNES), l'usure au sol (USURE-1), l'export selon la portée et sa réserve condamnée (PORTEE-1).

Rien n'est retiré du Lab ni du jeu : ces objets se posent toujours depuis les Outils.

## Ce qui reste malgré un oui

- La capsule : c'est le départ du niveau et la recharge de la batterie.
- Le slime : son réveil est validé, pas ses sauts ni ses canons (SLIME-3 et 4).
- Le boost : le tournis sur place est validé, pas la nouvelle perte de contrôle en virage (PR 504).
- Les projecteurs : greg veut valider PROJ-3 avant de les retirer.

## Ce qui bouge

- Les trois marches humaines (RIG-18) descendent de l'étage de ZIA à l'accueil, contre le mur sud : quelques secondes après la sortie de la capsule au lieu d'un détour par la cage du tank.
- L'AGV prend leur place à l'étage, avec un trajet plus court (1,6 m).
- Le panneau de l'accueil liste ce qui est à essayer au rez-de-chaussée.

## Mesures (Lab, moniteur « PC modeste »)

| | Avant (site, v766) | Après |
| --- | --- | --- |
| Objets | 241 | 174 |
| Jauge | 207 % | 149 % |
| Niveau exporté (JSON) | 123,3 ko | 100,4 ko |

Images par seconde sur le PC de greg : non mesurées. La ligne « Niveau exporté » compare la carte allégée à `complexe-valides` (242 objets).

## Quand greg valide autre chose

1. Déplacer la partie (`git mv`) de `src/content/maps/complexe/parties/` vers `tests/fixtures/maps/complexe-valides/`.
2. L'ajouter à `tests/fixtures/maps/complexe-valides.ts` : ce niveau pose les parties validées sur la carte courante. Leurs tests continuent d'y jouer (`directValides()` de `tests/complexe-kit.ts`).
3. Baisser le plafond d'objets de `tests/complexe.test.ts`.

## Corrigé au passage

Un niveau enregistré puis rouvert dans le Lab ne retirait plus ses pièces inaccessibles à l'export : à l'ouverture, le linteau est rangé sous sa porte dans l'arborescence, et l'export le croyait mobile (`src/content/level-reach.ts`).
