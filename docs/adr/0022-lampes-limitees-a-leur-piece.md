# ADR 0022 — Les lampes n’éclairent que leur pièce

Date : 2026-12-01. Statut : accepté. Complète l’[ADR 0016](0016-ombres-par-creneaux.md) (créneaux d’ombre) et l’[ADR 0019](0019-plan-d-etage.md) (plan d’étage).

## Contexte

Dans une salle de plusieurs pièces construite avec le plan d’étage, la lumière d’une lampe traversait les murs. Une lumière Three.js éclaire toutes les surfaces à sa portée : seul un créneau d’ombre l’arrête aux murs. Ces créneaux sont limités par profil pour les anciens PC (ADR 0016), et une lampe ponctuelle à ombre coûte six rendus de profondeur. Donner une ombre à chaque lampe n’est donc pas possible.

## Décision

Pour une salle qui a un plan d’étage, chaque lampe (ponctuelle ou spot) n’éclaire que la pièce où elle se trouve (`src/rendering/room-mask.ts`).

- **Carte des pièces** : une texture d’un octet par case, à 5 cm par case et 1 024 cases au plus par côté, donne le numéro de pièce de chaque point du sol. Elle tient compte des pièces composées.
- **Matériaux** : les matériaux éclairés (standard, Lambert, Phong) reçoivent un test dans leur shader, une fois, par `onBeforeCompile`. Chaque fragment lit la pièce située 6 cm devant sa face, si bien qu’un mur est éclairé par la pièce qu’il regarde. Après le calcul de chaque lampe ponctuelle et de chaque spot, la contribution d’une lampe d’une autre pièce est annulée.
- **Lampes** : avant chaque rendu (`scene.onBeforeRender`, matrices à jour), chaque lampe reçoit le numéro de la pièce où elle se trouve, dans l’ordre où le moteur de rendu remplit ses tableaux de lumières (parcours visible, puis les lampes à ombre en premier). La lampe du robot suit ainsi la pièce où il se trouve.
- **Sans restriction** : une lampe ou une surface hors de toute pièce, le soleil, l’ambiance et les soleils d’ambiance éclairent partout. Une salle sans plan d’étage ne change pas : ses matériaux ne sont pas modifiés.

## Mesure

Sur la salle d’essai `tests/e2e/fixtures/lampe-et-mur.json` (deux pièces de 4 × 4 m sans porte, plafonnier à 60 cm du mur), en rendu logiciel, vue de dessus :
- avant : les deux moitiés sont éclairées de la même façon ;
- après : luminance moyenne de 0,61 côté lampe et de 0,10 de l’autre côté du mur (e2e « lampes et murs »).

Le coût est d’une lecture de texture par fragment et d’une comparaison par lampe. Il n’y a ni passe ni ombre supplémentaire, ni appel de rendu en plus. Les shaders sont recompilés une seule fois à l’ouverture d’une salle à plan. Aucune qualification matérielle n’est revendiquée.

## Conséquences

- La lumière ne passe pas non plus par une ouverture : l’embrasure côté voisin reste dans l’ombre de sa propre pièce. Pour éclairer les deux côtés, on met une lampe dans chaque pièce.
- Un indice éclairé par une lampe reste éclairé dans sa pièce : rien n’est retiré dans la pièce de la lampe. Une ombre-indice garde son créneau d’ombre (ADR 0016).
- Le test dépend de l’ordre interne des lumières de Three.js et du texte du fragment `lights_fragment_begin`. Si ce texte change, `room-mask.ts` lève une erreur explicite au lieu d’éclairer à tort, et un test unitaire vérifie le patch.
