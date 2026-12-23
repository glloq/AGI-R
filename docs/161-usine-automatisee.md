# 161 — La carte Usine et la ligne de production (lot USINE-1)

Date : 2026-12-22. Demande de greg : une carte d'usine automatisée, sans toucher à Complexe. ADR 0233.

## La carte « Usine »

Une seule halle de 34 × 11 m, haute de 5,5 m, lue dans la longueur (`src/content/maps/usine.ts`).

- **Mur nord, la ligne** (refaite, USINE-2 ci-dessous) : cinq arrivées au plafond, une par forme facile à reconnaître, chacune avec sa forme en relief et son tapis. Tout rejoint un tapis qui monte et tombe dans la broyeuse ; puis presse à cubes, peinture blanche, four, refroidissement.
- **À l'est** : un bras empile huit cubes sur une palette posée au sol ; juste à côté, un gros bras à fourches porte la palette sur le camion. Le camion part plein (six palettes) par la porte nord, passe par un tunnel fermé à R-01 et revient vide. Un AGV apporte les palettes vides depuis une réserve derrière le mur nord, juste après le refroidissement, quand la pile est basse.
- **Au sol** : bleu pour les robots, vert pour les humains, jaune pour le camion, bandes de danger, usure.
- **Mur sud, l'atelier de production** : outils, armoires, réparation, point debout avec TV et tableau, entre six portes fermées. Les pièces derrière ces portes sont un chantier à part.
- **L'histoire** : le hall de revalorisation des déchets de Zindustriel ; son enseigne et son affiche écolo sont au mur ouest.
- **Mur ouest** : une petite et une grande ouverture pour les robots, sans rien derrière.
- **Sécurité** : sorties de secours, extincteurs, plan d'évacuation, sprinklers.

Le terminal met la ligne en marche ; la première palette posée sur le camion ouvre la sortie. Les liens et les réactions se lisent dans Orchestrer ; rien n'est propre à cette carte dans le moteur.

## Ce que le Lab y gagne (Outils › Industrie)

| Outil | Ce que l'auteur règle |
|---|---|
| Arrivée de pièces | forme, couleurs tirées au sort, nombre, rythme, taille |
| Machine de ligne (broyeur, presse, four…) | durée, passage des pièces, forme rendue, couleur rendue |
| Priorité de jonction | chacun son tour, premier arrivé, tapis droit d'abord |
| Bras de palettisation, bras à fourches | où il pose, où il prend, qui lui apporte des palettes vides, pile de palettes, rangées et couches |
| Pile de palettes | nombre, seuil bas (signal) |
| Enlèvement | où les pièces repartent, pile à regarnir |
| Zone | réagit à un véhicule chargé, plein ou vide, plus seulement à R-01 |
| Trajet d'un véhicule | « attend » un signal à chaque point |

« Petite ligne prête » pose un ensemble complet qui marche. Les écrans ont une animation de plus : « Résultats de l'usine (diaporama) ».

Les pièces tournent en rond : un nombre fixe, au plus 120 par niveau. Celle qui sort repart à son arrivée ; rien n'est créé ni détruit.

## USINE-2 : une ligne dont la mécanique se lit

greg (2026-12-23) : plus de lavage, les pièces tombent dans la broyeuse par le dessus, la presse serre aussi les côtés, deux ou trois bras peignent, le four est deux à trois fois plus long, puis ventilation et palettes ; moins d'arrivées ; un vrai terminal pour toute la ligne.

| Étape | Ce qu'on voit |
|---|---|
| 1 Arrivées | cubes, cylindres, prismes, icosphères, polygones (cône, cône coupé et pyramide retirés) |
| 2 Broyage | le tapis monte à 2,5 m ; la pièce tombe dans l'entonnoir, traverse deux tambours, ressort en granulés sur le tapis du bas |
| 3 Presse | les portes descendent, les mâchoires se ferment, le vérin frappe, tout s'ouvre et le cube repart |
| 4 Peinture | deux bras au sol et un au plafond ; la couleur change peu à peu |
| 5 Four | 3,2 m, traversé sans arrêt par plusieurs cubes, qui en sortent orange |
| 6 Refroidissement | trois ventilateurs ; le cube redevient blanc |
| 7 et 8 | palettes, puis camion, inchangés |

**Réglage nouveau** : « Passage des pièces » d'une machine (`passage`, facultatif). *S'arrêtent au milieu* (défaut) ; *tombent dedans par le dessus* : une à la fois, la suivante attend au bout du tapis du haut, la sortie attend que la place du bas soit libre ; *traversent sans s'arrêter* : plusieurs à la fois, la durée est un minimum. Orchestrer, Animer et le panneau de la machine le disent en mots.

**Terminal de ligne** : le meuble dessine la ligne et ses numéros. Ses commandes et ses voyants sont des objets ordinaires, reliés par des fils visibles dans Orchestrer : « La ligne tourne » = marche ET pas d'arrêt d'urgence ; « Les arrivées tournent » = la ligne ET arrivées ouvertes, ce qui permet de vider la ligne. Un voyant par étape s'allume quand sa machine travaille.

**Outils** : deux nouveaux modèles de ligne (tunnel de refroidissement, terminal de ligne) et un voyant de pupitre, dessiné en un seul appel. Lavage et polissage restent dans la bibliothèque. Dans Meshs, la presse a cinq liaisons, la cabine huit, le tunnel de refroidissement trois.

**Coût** : à côté de la ligne, 48 000 à 61 000 triangles, 1 à 5 % de moins qu'avant ; 41 à 74 appels de dessin, soit 9 de plus devant le terminal et quelques-uns de moins ailleurs.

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

Simulation de 15 minutes sur la ligne USINE-2 : aucun bourrage, aucune pièce au sol, un camion plein toutes les quatre minutes environ (le premier part à 5 min 7 s).

## Limites

- Les pièces de la ligne ne se poussent pas et ne se portent pas : elles suivent les tapis.
- Un convoyeur va selon X ou Z ; une jonction en biais n'existe pas.
- Dans l'éditeur, les convoyeurs restent des objets séparés : la vue y coûte plus d'appels qu'en jeu.
