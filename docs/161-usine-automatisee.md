# 161 — La carte Usine et la ligne de production (lot USINE-1)

Date : 2026-12-22. Demande de greg : une carte d'usine automatisée, sans toucher à Complexe. ADR 0233.

## La carte « Usine »

Une seule halle de 34 × 11 m, haute de 5,5 m, lue dans la longueur (`src/content/maps/usine.ts`).

- **Mur nord, la ligne** : huit arrivées au plafond, une par forme de base du Lab, chacune avec sa forme en relief et son tapis. Tout rejoint un tapis unique : lavage, broyage, presse à cubes, four, peinture blanche, polissage.
- **À l'est** : un bras empile huit cubes sur une palette posée au sol ; juste à côté, un gros bras à fourches porte la palette sur le camion. Le camion part plein (six palettes) par la porte nord, passe par un tunnel fermé à R-01 et revient vide. Un AGV apporte les palettes vides depuis une réserve derrière le mur nord, juste après le polissage, quand la pile est basse.
- **Au sol** : bleu pour les robots, vert pour les humains, jaune pour le camion, bandes de danger, usure.
- **Mur sud, l'atelier de production** : outils, armoires, réparation, point debout avec TV et tableau, entre six portes fermées. Les pièces derrière ces portes sont un chantier à part.
- **L'histoire** : le hall de revalorisation des déchets de Zindustriel ; son enseigne et son affiche écolo sont au mur ouest.
- **Mur ouest** : une petite et une grande ouverture pour les robots, sans rien derrière.
- **Sécurité** : sorties de secours, extincteurs, plan d'évacuation, sprinklers.

Le pupitre met la ligne en marche ; la première palette posée sur le camion ouvre la sortie. Les liens et les réactions se lisent dans Orchestrer ; rien n'est propre à cette carte dans le moteur.

## Ce que le Lab y gagne (Outils › Industrie)

| Outil | Ce que l'auteur règle |
|---|---|
| Arrivée de pièces | forme, couleurs tirées au sort, nombre, rythme, taille |
| Machine de ligne (lavage, presse, four…) | durée, forme rendue, couleur rendue |
| Priorité de jonction | chacun son tour, premier arrivé, tapis droit d'abord |
| Bras de palettisation, bras à fourches | où il pose, où il prend, qui lui apporte des palettes vides, pile de palettes, rangées et couches |
| Pile de palettes | nombre, seuil bas (signal) |
| Enlèvement | où les pièces repartent, pile à regarnir |
| Zone | réagit à un véhicule chargé, plein ou vide, plus seulement à R-01 |
| Trajet d'un véhicule | « attend » un signal à chaque point |

« Petite ligne prête » pose un ensemble complet qui marche. Les écrans ont une animation de plus : « Résultats de l'usine (diaporama) ».

Les pièces tournent en rond : un nombre fixe, au plus 120 par niveau. Celle qui sort repart à son arrivée ; rien n'est créé ni détruit.

## Coût

- Poids du jeu : +2,8 ko (`tools/budget-notes/usine-1.md`). Le déroulement de la ligne, le dessin des pièces et les modèles ne se chargent que dans un niveau qui en a.
- Toutes les pièces et les palettes : un appel de dessin, deux avec le contour.
- Les convoyeurs posés dans le jeu rejoignent le décor fusionné et les bandes de même aspect ne font plus qu'un appel, à chacun sa vitesse. Vue la plus large d'Usine : 140 appels avant, 101 après. Complexe en profite aussi.
- Usine : environ 255 objets, 50 000 à 62 000 triangles dans la halle (le repère « PC modeste » est à 50 000), 50 à 87 appels à côté de la ligne.

### Allègement du 23 décembre

greg mesurait 17 images/s pour un réglage à 20 à côté de la ligne, en marche ou à l'arrêt. Deux causes générales, corrigées dans le moteur :

- **Pièces mobiles des robots et des machines** (`rendering/kit/posed.ts`) : tous les sommets étaient recalculés et renvoyés à chaque image, avec des vecteurs intermédiaires lents. Seules les pièces qui ont bougé le sont désormais. Préparation d'une image dans la halle : 13 → 2 à 3 ms en marche, 5,5 → 2 ms à l'arrêt (machine de test). Complexe, qui a des robots, en profite aussi.
- **Murs, sol et plafond** (`acrossDark`, `rendering/room-mask.ts`) : une grande face proche d'une ouverture sur une pièce sombre était découpée en carreaux de 50 cm, même du côté éclairé où cette lumière ne tombe pas. Environ 16 000 triangles de moins dans la halle, image identique aux arêtes près.

## Vérifié

Simulation de 15 minutes : aucun bourrage, première palette sur le camion à 84 s, un tour de camion toutes les quatre minutes environ.

## Limites

- Les pièces de la ligne ne se poussent pas et ne se portent pas : elles suivent les tapis.
- Un convoyeur va selon X ou Z ; une jonction en biais n'existe pas.
- Dans l'éditeur, les convoyeurs restent des objets séparés : la vue y coûte plus d'appels qu'en jeu.
