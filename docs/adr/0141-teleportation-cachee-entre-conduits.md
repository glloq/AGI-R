# ADR 0141 — Téléportation cachée entre deux conduits : mécanisme `teleport`, endroit choisi par le plan

Date : 2026-12-08. Statut : appliqué avec le lot PL-11 ([docs/57](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/57-refonte-plan-2d.md) § 2.3). Documents : ADR 0139 (conduits), `content/floor-plan-ducts.ts`, `runtime/world.ts`.

## Contexte

Le concepteur veut des téléportations invisibles qui reposent sur des conduits qui se ressemblent, montrées sur le plan par une flèche, et un endroit **choisi automatiquement**, le moins coûteux, sans fermer la porte à des labyrinthes plus tard (réponses du 2026-12-08).

## Décision

1. **Plan** : `floorPlan.portals` (schéma v64, migration identité) : `{ id, from, to, both }`, deux identifiants de conduits, 8 au plus. L'auteur relie deux conduits ; il ne place rien.
2. **Endroit** (`portalPlacement`, pur) : le milieu d'un côté de chaque conduit, ni le premier ni le dernier, de même longueur, entre deux coudes qui tournent dans les mêmes sens. Les paires dont les côtés voisins sont aussi de même longueur passent d'abord (après un coude, R-01 voit un peu du côté suivant), puis les côtés les plus courts. Le quart de tour entre les deux sens est calculé.
3. **Validation** (`checkFloorPlan`) : une paire sans endroit commun est refusée avec sa raison ; les pièces autour des deux endroits doivent avoir **le même sol et les mêmes murs** (le conduit n'a pas de sol, et la pièce se voit au bout des coudes).
4. **Monde** : une entité `trigger` non solide de mécanisme `teleport` `{ axis, direction, target, turn }` au milieu du côté. Quand R-01 franchit son plan médian dans le bon sens, il est posé au même endroit relatif de l'autre conduit, tourné de `turn` quarts de tour, avec son glissement. Déterministe, rejouable, aucun calcul sans téléportation dans la salle. « Dans les deux sens » ajoute la porte de retour.
5. **Rendu** : le volume est invisible en jeu, violet dans l'éditeur, comme les zones.

## Conséquences

- Pas de coût par image ; quelques centaines d'octets dans le jeu (411,5 ko gz mesurés, sous le plafond 412 de l'ADR 0139).
- La ressemblance reste à la charge de l'auteur pour ce que le plan ne voit pas (objets posés près d'un conduit, lampes différentes). La scène « conduits jumeaux » montre le cas idéal, mesuré par comparaison d'images.
- Labyrinthes : rien n'empêche plusieurs téléportations par conduit ; le choix d'un endroit précis par l'auteur pourra s'ajouter (champ optionnel) sans changer le mécanisme.


## Révision du 2026-12-08 (PL-10c)

À la demande du concepteur, la règle « mêmes sol et murs des pièces » est retirée : un conduit au sol a maintenant son propre fond métallique, et les deux conduits d'une téléportation doivent avoir le même habillage et la même lumière (en plus de la même hauteur et de la même hauteur de pose). La téléportation pourra s'étendre ailleurs que dans les conduits plus tard.
