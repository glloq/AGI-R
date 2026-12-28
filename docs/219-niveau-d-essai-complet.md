# 219 — Un niveau d'essai construit en entier dans le Lab (NIVEAU-ESSAI)

Demande de greg (28 décembre 2026) : construire un niveau complet avec les nouveaux outils et corriger chaque gêne, pour qu'il ne tombe pas dessus en refaisant ses niveaux.

## Le niveau

Fait à la souris dans le Lab, puis joué du départ à la fin. Il n'est pas publié.

- **Départ**, puis un **hall** haut de trois étages, réseau coupé, avec un haut-parleur par lequel ZIA parle.
- **Local réseau** posé à 1,5 m, au bout de marches : son levier rétablit le réseau et ouvre la trappe d'un conduit.
- Le **conduit** monte du sol du hall à l'étage 1 d'une **pile de bureaux** de trois étages.
- Le bouton de l'étage 1 ouvre la porte du bas ; R-01 saute dans le hall par le passage de l'étage, entre et finit.

## Gênes corrigées

| Où | Avant | Maintenant |
|---|---|---|
| Pièces | poser une pièce en hauteur sous un étage était refusé, avec un faux motif | l'étage se rehausse tout seul, le contenu suit ; près du sol du dessus, la pièce va à cet étage |
| Pièces | une pièce tracée depuis un mur ignorait « Porte » et « La poser à » | elle se met contre ce mur avec les réglages choisis |
| Conduits | « Trop raide » alors que le conduit était assez long | la montée part du dernier point posé à plat |
| Portes | une porte qui monte bouchait le passage, ou sortait du sol de la pièce, à l'étage du dessus | elle descend dans le sol, ou coulisse dans son mur ; l'inspecteur le dit |
| Portes | une porte « Descend » laissait 10 cm qui arrêtaient R-01 | elle rentre entièrement dans le sol |
| Portes, sortie | « Rien ne l'ouvre encore » alors qu'une réaction l'ouvrait | la réaction est nommée |
| Inspecteur | un réglage refusé restait coché, avec un avis vert | le champ reprend sa valeur, l'avis est orange |
| Arborescence, Orchestrer, budget | un objet changé d'étage et les plafonds étaient comptés dans la mauvaise pièce | chacun est dans la pièce où il se trouve |
| Orchestrer | pour « R-01 entre dans une pièce », il fallait d'abord poser une zone | famille **Pièces** dans « Quand… » : la zone est posée avec le déclencheur, ou reprise si elle existe |
| Orchestrer | « Commander Fin du niveau » gardait ce nom en commandant une porte | le nom suit l'objet tant que l'auteur ne l'a pas écrit |
| Zones | « Couvrir la pièce » passait sous le sol d'une pièce surélevée | elle se pose sur ce sol |
| Sons | un point sonore d'une pièce surélevée se retrouvait au ras du sol | sa hauteur part du sol de la pièce |
| ZIA | un haut-parleur de l'étage du dessus pouvait parler à la place de celui de la pièce | seul celui de l'étage de R-01 parle |

## Code

- `src/content/room-levels.ts` (`setStoreyHeight`, `storeyAtHeight`), `rooms-in-view.ts` (`roomBeside`), `duct-floors.ts` (`climbAlong`).
- `src/content/door-rise.ts` : le débattement des portes sous un étage, calculé à la construction du plan.
- `src/content/room-groups.ts` (`heldWhereTheyStand`), `zone-room.ts` (`zoneWatching`), `reaction-names.ts`.

## Limites

- Un niveau déjà enregistré garde le débattement de ses portes jusqu'au prochain changement de son plan (une pièce, un mur, une porte).
- Une pièce en plusieurs rectangles est surveillée en entier (PIECE-ENTIERE, 2026-12-28) : la zone porte une boîte par morceau, jointives, à 30 cm des murs, sans sortie ni nouvelle entrée en passant de l'un à l'autre. Au-delà de 12 boîtes, les plus grandes sont gardées. Une zone posée avant ce lot garde sa taille : « ⛶ Couvrir toute la pièce » l'étend.
- Quand un étage se rehausse, les pièces basses gardent leur plafond : de l'extérieur, dans le Lab, on voit un vide entre les étages. Rien ne se voit en jeu.
