# ADR 0336 : une fenêtre est une ouverture du plan avec une allège

- **Date** : 2027-01-02. **Lot** : FENETRES-1, [docs/259](../259-fenetres.md).

## Contexte

greg demande un outil pour poser des fenêtres, avec la lumière et la vue entre les pièces, et quelque chose à voir
quand rien n'est derrière. La seule fenêtre du Lab était un meuble de décor collé au mur : il ne perce rien.

## Décision

- Une fenêtre est une ouverture de `floorPlan.doors[]`, de genre `window`, avec trois champs optionnels : `sill`
  (hauteur du bas), `pane` (modèle) et `view` (vue sans pièce derrière). Pas de montée de schéma.
- Le mur sous la fenêtre (l'allège) et au-dessus (le linteau) sont des morceaux de mur ordinaires.
- Aucune pièce derrière : la vue est calculée dans le matériau selon la direction du regard, sans image à charger
  ni décor à dessiner dehors.
- R-01 ne passe jamais par une fenêtre : elle ne compte ni comme passage, ni comme porte.

## Conséquences

- L'outil, la fiche, le glissé, la copie, l'annulation et l'export des portes servent tels quels.
- Toutes les fenêtres d'un niveau se dessinent en trois appels au plus (cadres, vitres, vues), et un niveau sans
  fenêtre ne charge pas ce code.
- Un mur intérieur (`partitions`) ne reçoit pas encore de fenêtre.

## Écarté

- **Une seconde caméra pour le dehors** : une passe de plus par image.
- **Une image par vue** : du poids à charger pour chaque niveau, et une vue figée quand on se déplace.
