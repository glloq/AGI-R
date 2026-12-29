# 237 · Entendre R-01 : la carte de test et le plan des sons

Demande de greg (2026-12-29) : une carte pour tester tous les sons de R-01 au contact du décor (chocs et roulement), et un plan de l'onglet Sons qui montre ce qui est posé au sol.

## Ce que R-01 fait entendre en roulant

Une seule règle, `floorFamily` (`src/content/material-sounds.ts`), lue par le jeu, par le plan des sons et par l'inspecteur. Dans l'ordre :

1. ce qui est **posé sur le sol** sous R-01 : zone de sol, tapis, tapis d'entrée, caillebotis, grille de caniveau, plaque d'égout, passe-câbles, seuil, plaque au sol, plaque de poids, tapis de sécurité, piste d'essai (`content/floor-cover.ts`, le plus haut gagne, l'angle libre de l'objet compte) ;
2. sinon **ce qui le porte** : la face du dessus si elle a sa matière (le fond d'un conduit), sa surface, la bande d'un convoyeur (lattes : métal ; rouleaux : grille ; le reste : caoutchouc), puis sa matière physique ou la finition de son modèle.

Avant ce lot, seule la matière de la surface comptait : tapis, grilles, plaques, palettes, ascenseurs et convoyeurs s'entendaient comme du béton, et un conduit comme le mur de sa pièce. Un objet poussé et un atterrissage suivent la même règle.

Pour les chocs, les objets rembourrés (canapé, fauteuil, linge) cognent comme de la moquette, la céramique (WC, lavabo) comme du carrelage, le cône comme du caoutchouc.

## Le plan de l'onglet Sons

- Tout ce qui est au sol est dessiné sous les objets : zones, tapis, plaques, convoyeurs, rampes, lignes peintes. Une zone sans teinte prend la couleur de sa matière.
- **Clic** : choisir ce qui est dessous. D'abord l'objet (le plus petit), puis le mur ou la porte, puis ce qui est au sol, enfin le sol de la pièce.
- **Glisser**, bouton gauche ou droit : déplacer le plan. Sous 5 pixels, un appui gauche reste un clic. Le clic droit marche aussi depuis une source ou pendant une pose.
- **Molette** : zoomer là où est le pointeur.
- En bas à gauche, le nom de ce qui est sous le pointeur et le bruit que R-01 y fait.
- L'inspecteur a un bloc **Au contact de R-01** : quand il heurte, quand il roule dessus, quand un objet y est poussé ; écouter, ou « Changer » qui ouvre le réglage existant (`contact-panel.ts`).

## La carte « Sons de R-01 »

« Charger » › Sons de R-01 (`src/content/maps/sons-r01.ts`), que des pièces de la palette :

- **Roulement** : les treize sols côte à côte ; onze choses posées par terre ; quatre tapis roulants (arrêtés, un interrupteur les met en marche), palette, ascenseur, rampe en bois, palier en tôle, marches carrelées ; un conduit vers l'autre pièce.
- **Chocs** : un panneau par matière, douze objets à heurter, une caisse à pousser sur les sept matières et trois autres caisses, une marche, une vraie chute (70 cm, à moitié sur bois et sur métal), une ligne droite pour le boost.

Un nouveau sol dans `FLOOR_PRESETS` s'ajoute tout seul à la première rangée. Un nouvel objet à poser au sol : l'ajouter à `UNDERFOOT` et à `LAID`.

## Limites

- Flaque, éclats de verre, papiers, flèches et marquages ne changent pas le bruit : on entend le sol dessous, et l'inspecteur le dit.
- Vérifié dans la simulation, pas à l'oreille.
