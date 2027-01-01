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

## Les murs et l'ouverture sont ceux du plan

Retour de greg le même jour : la première version mettait ses propres murs, percés d'une entrée fixe, contre ceux de la pièce. La porte ne bougeait pas et les polygones étaient en double.

- La cage n'a plus de murs à elle : ceux de sa pièce suffisent. Il lui reste ses volées, ses paliers, son noyau et un garde-corps en haut. Un mur n'est ajouté que là où la pièce est plus grande que les marches (un étage plus bas que les autres).
- L'entrée est une ouverture du plan : elle se glisse, s'élargit, prend une porte ou un encadrement, comme les autres.
- **L'escalier se tourne vers elle.** Glissée au-delà du palier, sur le même mur ou un autre, elle fait tourner toute la cage (`settledCores`, appelé par `rebuiltByPlan`), et les ouvertures des autres étages vont au même endroit quand une pièce est derrière. Un escalier autour d'un noyau s'ouvre dans ses angles, un escalier à paliers à ses deux bouts.
- Une ouverture ajoutée devant les marches est refusée, et le message le dit.
- Une pièce tracée à un autre étage s'ouvre là où l'auteur a mis l'ouverture.
- En jeu, l'étage du dessus se dessine quand R-01 est dans la cage ou dans la pièce qui y donne (`viewTops`) : avant, on voyait du vide en levant la tête.

L'ascenseur garde son dessin et ses propres règles.

## Monter sur plusieurs étages

« Monte jusqu'à » se règle avant la pose, puis à tout moment : dans la liste des cages de l'outil, ou en cliquant la cage ou un de ses murs. Les étages qui manquent sont ajoutés ; l'ouverture se place au même endroit quand une pièce est derrière. Baisser le réglage retire le haut de la cage et les étages restés vides (`setCoreTop`). Refusé, avec la raison, si une pièce occupe la place au-dessus ou si l'étage est trop haut pour la cage. Les cages posées avant docs/252, le grand escalier droit et l'ascenseur gardent leurs étages.

## Données

Champs optionnels, sans migration : `stairs[].shaft` (cage dans sa propre gaine), `stairs[].twoWay`, et `twoWay` du mécanisme `conveyor`. Sans eux, rien ne change : les cages déjà posées gardent leur dessin et leur sens.

Code : `settledCores`, `seatedCage`, `firstWay` (`src/content/core-doors.ts`), `coreSpot`, `wayInto`, `coreWays` (`src/content/stair-cores.ts`), `linkWay` (`src/content/rooms-in-view.ts`), `shaftFrame` (`src/content/floor-plan-cages.ts`), sens des bandes dans `src/runtime/animation/conveyors.ts`.
