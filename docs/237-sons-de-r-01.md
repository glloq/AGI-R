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

## Une matière, un son (MATIERES-1)

Demande de greg (2026-12-29) : harmoniser le son des objets et du sol, et viser un son proche du réel au roulement et au choc. Une seule table, `MATTERS` (`src/audio/matter.ts`), décrit chaque matière : les notes graves sur lesquelles elle résonne, leur durée, le bruit du contact, sa dureté. Tout en découle, en synthèse :

| Son | Comment il est fait |
| --- | --- |
| Choc (`impacts.ts`) | Le contact, puis les résonances de l'objet. Un choc faible, ou une chute sur du mou, est plus sourd et pas seulement moins fort. Un petit objet sonne plus aigu qu'un gros. |
| Roulement (`rolling.ts`) | Le **relief** du sol (`floor-grain.ts` : grain, barreaux, joints à leur vraie distance) lu à la vitesse de R-01, qui fait résonner le sol. |
| Frottement (`scrape.ts`) | Le même relief, lu à la vitesse de l'objet, mais c'est l'**objet** qui résonne : une caisse en métal et une caisse en bois ne frottent plus pareil. |

- **Quatre métaux** pour les chocs (`METALS`), selon la forme de l'objet : plat, une tôle ; volumineux, un caisson creux ; long et fin, un tube ; petit et compact, une pièce pleine. Un mur ou un sol de métal est une tôle. La bibliothèque de Sons les propose un par un.
- Une grille n'a pas de note : ses barreaux cliquettent.
- Deux chocs de suite ne sont jamais identiques : l'endroit touché change la part de chaque résonance.
- Les défauts corrigés : un même quart de seconde de souffle tournait en boucle sous chaque sol ; le choc du carrelage était un souffle aigu jusqu'à 20 kHz ; entre la grille et la moquette, le roulement variait de 21 dB (environ 10 dB maintenant).
- Rien au-dessus de 2,5 kHz dans la table (goût de greg : rien d'aigu ni d'insistant).
- Le relief d'un sol est calculé au premier passage dessus (environ 220 Ko en mémoire), jamais téléchargé.
- Pour régler une matière : sa ligne de `MATTERS` change les trois sons à la fois ; `ROLL_RECIPES` et `SCRAPE_RECIPES` règlent la force et la clarté.
- Un son choisi par le niveau dans **Sons › Robot** remplace toujours celui du moteur. Un choc déjà copié dans un niveau garde son ancien son.

## Le moteur (MOTEUR-1)

Demande de greg (2026-12-29) : un moteur plus réaliste, à la hauteur des sols et des chocs. L'ancien était fait de deux notes presque pures. Trois caractères essayés à l'écoute, greg a choisi la petite mécanique fine.

- `src/audio/gear-train.ts` décrit un vrai motoréducteur (`GEARS`) : tours du rotor, coups du collecteur, dents de chaque roue, frottement des balais. Chaque dent a son usure, chaque roue est un peu décentrée.
- Ce relief est lu à la vitesse de la chenille, puis passe par la **coque** de R-01, dont les résonances ne bougent pas quand le régime change.
- En montée ou quand R-01 pousse un objet, le moteur force : un peu plus lent et plus fort. Les deux moteurs ne tournent jamais exactement pareil.
- Le cliquetis des chenilles et le claquement au changement de sens sont gardés.
- Moins de calcul qu'avant : une source et cinq filtres ou volumes par moteur, au lieu de cinq sources et leurs réglages.

## Limites

- Flaque, éclats de verre, papiers, flèches et marquages ne changent pas le bruit : on entend le sol dessous, et l'inspecteur le dit.
- Réglé d'après des mesures (volume perçu, spectres), pas à l'oreille.
- Un choc entre deux objets ne fait entendre que la matière de celui qui cogne ; le sol d'une chute ne fait que l'adoucir.
