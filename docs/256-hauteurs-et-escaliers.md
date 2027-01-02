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

Code : `stairsInRooms`, `withCarried` (`src/content/stairs-rooms.ts`), appelés par `src/content/room-pile.ts`. Tests : `tests/etages-essai.test.ts`.

## Sol surélevé devant une cage ou un ascenseur (ETAGES-ESSAI-2)

Une cage et un ascenseur s'arrêtent au niveau de l'étage, et n'ont pas la place d'une marche. Sur demande, le passage est donc creusé dans le sol surélevé de la pièce : 60 cm de plat devant l'ouverture, puis une rampe (jusqu'à 30 cm) ou des marches. Le bouton d'appel est à hauteur de R-01 sur le sol surélevé.

- Rien par défaut, comme pour toute ouverture (PIECES-24) : « Marches jusqu'à l'ouverture », dans la fiche de la porte, l'ajoute ou l'enlève.
- Sans cette case, R-01 descend sans pouvoir remonter : l'outil Pièces le dit quand on monte le sol, et propose la case.
- Sans la place devant l'ouverture, le changement est refusé et le message donne la longueur.

Code : `sunkInto`, `doorClimbs` (`notch`) et `roomFloor` (`src/content/floor-plan.ts`).
