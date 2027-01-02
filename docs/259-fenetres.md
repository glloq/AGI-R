# 259. Fenêtres

Demande de greg (2027-01-02) : un outil pour ajouter des fenêtres dans le Lab, la lumière et la vue entre les pièces,
un affichage quand la fenêtre donne sur le vide, plusieurs types. Décision : [ADR 0336](adr/0336-fenetre-ouverture-avec-allege.md).

## Poser une fenêtre

Outils › Architecture › **Fenêtres** : choisir un modèle (et, si l'on veut, la vue et la couleur de la vitre), puis
cliquer sur un mur dans la vue, à la hauteur voulue. Le contour montre la place avant le clic. Le bas s'aligne tout
seul sur la hauteur du modèle et sur les fenêtres voisines. Une fenêtre se glisse le long du mur, vers le haut et
vers le bas, sur un autre mur ou un autre étage.

Dans l'inspecteur : largeur, hauteur, hauteur du bas, cadre, modèle, vue, vitre, « Appliquer ce style aux N
fenêtres », supprimer.

| Modèle | Ce qu'il fait |
| --- | --- |
| Simple, Atelier, Baie vitrée, Bandeau, Hublot | on voit à travers |
| Barreaux | pas de vitre : la vue et le son passent |
| Stores | on voit entre les lames |
| Verre dépoli | la lumière passe, pas la vue |

## Entre deux pièces

- On voit la pièce d'à côté : elle reste dessinée tant qu'une fenêtre claire y mène (`room-sight.ts`). Un verre
  dépoli la cache, elle n'est alors pas dessinée.
- La pièce claire éclaire la pièce sombre, comme par une porte ouverte ([ADR 0234](adr/README.md), `spills` et
  `door-spill.ts`), à la hauteur de la fenêtre et dans la couleur de sa vitre.
- R-01 ne passe pas. Une fenêtre ne compte pas comme une entrée de la pièce.

## Rien derrière

La fenêtre montre une vue au choix : jour, crépuscule, nuit, mur d'en face, brouillard, noir. Elle glisse quand on se
déplace, comme un vrai lointain. Dans une pièce sombre, la vue éclaire un peu (le jour beaucoup, la nuit peu, le noir
pas du tout). Une pièce ajoutée derrière remplace la vue toute seule ; la vue choisie revient si on la retire.

## Coût

Trois appels de dessin au plus pour toutes les fenêtres d'un niveau. Aucune image à charger. Le code est à part : un
niveau sans fenêtre ne le charge pas.

## Limites

- Les murs intérieurs d'une pièce (`partitions`) ne reçoivent pas de fenêtre.
- Le plan 2D montre les fenêtres, on les pose dans la vue 3D.
- Le décor « Fenêtre industrielle » du Catalogue reste un objet collé au mur : il ne perce rien.

## Dans Complexe

Deux dans l'accueil (le jour sur le mur extérieur, le grand hall à travers les carreaux), une à l'étage de ZIA (la
ville la nuit). Test : `tests/complexe-fenetres.test.ts`.
