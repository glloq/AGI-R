# 252 — Cages d'escalier posées comme un ascenseur

Demande de greg (2027-01-01) : la cage d'escalier doit se poser comme l'ascenseur, sa zone 2D vue à l'extérieur d'une pièce, avec une entrée du même côté pour monter et descendre d'étage en étage ; et la même chose pour la cage à tapis roulant.

## Ce qui gênait

La cage était une boîte posée au fond d'une pièce plus grande, toujours tournée vers l'est tant que la molette n'avait pas servi. Contre un autre mur, l'ouverture tombait au milieu du mur partagé, souvent devant un côté plein. La cage à tapis roulant n'existait que dans une pièce, sortait du côté opposé et ne faisait que monter.

## Ce qu'on a

- **Outils › Architecture › Escaliers et ascenseurs** : « Cage d'escalier » (à paliers ou autour d'un noyau, robot ou humain) et « Cage à tapis roulant ».
- Le pointeur près d'un mur, dedans ou dehors : la zone au sol se colle à l'extérieur, tournée seule vers la pièce, l'entrée en jaune. La molette choisit un autre mur proche. La zone est rouge si un étage traversé n'a pas la place.
- L'entrée est aussi la sortie, au même endroit sur tous les étages. R-01 continue dans la cage ou sort.
- Un étage sans pièce en face reste fermé, et le message le dit. Une pièce tracée ensuite contre la cage s'ouvre devant son entrée.
- La cage prend la hauteur réelle des étages : plus longue sous un étage plus haut.
- **Tapis dans les deux sens** : chaque bande s'éloigne du bout où se trouve R-01, donc elle monte s'il vient du bas et descend s'il vient du haut. Case « monte et descend » dans la liste des cages.
- Supprimer une volée supprime toute la cage.

Le « Grand escalier droit » reste tel quel : il arrive forcément au bout opposé à son départ, et l'outil le dit.

## Données

Champs optionnels, sans migration : `stairs[].shaft` (cage dans sa propre gaine), `stairs[].twoWay`, et `twoWay` du mécanisme `conveyor`. Sans eux, rien ne change : les cages déjà posées gardent leur dessin et leur sens.

Code : `coreSpot`, `wayInto`, `coreWays` (`src/content/stair-cores.ts`), `linkWay` (`src/content/rooms-in-view.ts`), `shaftFrame` (`src/content/floor-plan-cages.ts`), sens des bandes dans `src/runtime/animation/conveyors.ts`.
