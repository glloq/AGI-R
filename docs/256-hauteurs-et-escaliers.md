# 256 — Changer la hauteur d'une pièce ou d'un étage : ce qui relie les étages suit

Demande de greg (2027-01-01) : « il faut aussi gérer les cas où on change la hauteur des pièces avec les escaliers etc ».

Un étage plus haut demande des marches plus longues. Avant ce lot, presque toute hausse était refusée dès qu'une cage ou un escalier droit montait de cet étage.

| Ce qui relie | Quand la hauteur change |
| --- | --- |
| Cage d'escalier, cage à tapis (docs/252) | Elle s'allonge du côté opposé à son entrée, à tous les étages. Si une pièce occupe la place, elle fait des tours de plus dans la même emprise, tant que R-01 (ou un humain) passe dessous. Elle revient à sa taille quand l'étage redescend. |
| Grand escalier droit | Sa pièce s'allonge au bout laissé libre, chaque volée garde sa distance au mur. |
| Escalier droit dans une pièce | Il recule pour arriver dans la pièce du dessus, avec de la place devant et derrière. |
| Cage du tank dans une pièce | Elle glisse dans la pièce, ou fait des tours de plus. |
| Ascenseur, trémie, trappe | Ils suivaient déjà. |
| Pièce sur plusieurs étages, conduit qui monte | Leur plafond et leurs points hauts suivent l'étage du dessus, quel que soit le réglage changé (avant : seulement la hauteur de l'étage). |

Refusé, avec la raison, quand rien ne tient : le message donne la longueur de marches qu'il faudrait.

Un escalier que l'auteur sort lui-même d'une pièce reste refusé : seul un changement de hauteur le déplace.

Corrigé au passage : les marches pour humains dépassaient la pente permise à certaines hauteurs.

Code : `fittedStairs` (`src/content/stairs-fit.ts`), appelé par `checkFloorPlan`, `rebuiltByPlan` et `accepted` ; `carried` (`src/content/room-levels.ts`). Tests : `tests/cages-facade.test.ts` (R-01 monte et redescend après le changement), `tests/e2e/escaliers-cages.spec.ts`. Pas de changement de schéma.

## Bouger un mur ou une pièce (ETAGES-ESSAI-1)

- Une pièce déplacée emmène ses escaliers, ses cages et son ascenseur. Une cage qui sert aussi une autre pièce reste en place.
- Un mur déplacé emmène la cage ou l'ascenseur collés derrière lui, sans changer leur taille. Si une autre pièce occupe la place, la cage reste et le mur la rejoint, comme avant.
- Un escalier droit que le mur traverserait glisse dans la pièce, au plus près, en laissant si possible les portes et les autres escaliers libres. S'il ne tient plus, le changement est refusé et le message donne sa taille.
- Sol surélevé : les cages et l'ascenseur restent au niveau de l'étage ; l'outil prévient que R-01 ne pourra pas remonter dans la pièce.

Code : `stairsInRooms`, `withCarried` (`src/content/stairs-rooms.ts`), appelés par `src/content/room-pile.ts`. Tests : `tests/etages-essai.test.ts`.
