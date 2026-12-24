# 162 — La base Zindustriel et la limite de travail des niveaux (lot BASE-1)

Date : 2026-12-22. Demande de greg : construire toute la base du plan 3 autour de la halle, y passer des conduits d'aération, chercher ce qui coûte, puis en tirer une limite de travail pour les niveaux. ADR 0234.

## La base

Quatorze pièces s'ajoutent à la halle de la carte « Usine » (`src/content/maps/usine/base.ts`) : local serveurs, WC femmes et hommes, open space, RH, direction, deux couloirs reliés, vestiaires et douches femmes et hommes, pause, réunion. Les cinq places libres au sud sont cinq portes fermées, sans rien derrière. Huit conduits d'aération passent à 2 m : R-01 replié monte par le local serveurs, longe les deux couloirs et peut descendre dans la halle ou dans les pièces.

Le niveau compte 740 objets, 80 fils et 30 tracés.

## Ce qui coûtait : tout était dessiné

Le décor fixe était fusionné pour tout le niveau : depuis un bureau fermé, la carte graphique dessinait aussi la halle, ses pièces en mouvement et les douches. Maintenant, seules les pièces en vue sont dessinées (`src/content/room-sight.ts`) :

- la pièce de la caméra et celle de R-01, puis tout ce que montrent leurs ouvertures ;
- une porte pleine dessinée fermée cache ce qu'il y a derrière ; dès que son vantail bouge, la pièce suivante revient ;
- un vantail vitré, une grille, une arche ou un passage ne cachent jamais rien ;
- dans un conduit, ce que montrent ses bouches ; hors des pièces ou au-dessus des murs, tout.

La règle vaut pour un plan d'au moins 6 pièces sur un seul étage. Les autres niveaux ne chargent pas ce module et sont dessinés comme avant. L'éditeur montre toujours tout. Rien n'est à régler.

| Vue (jeu, profil Normal) | Tout dessiné | Pièces en vue |
|---|---|---|
| Open space | 166 dessins, 139 660 triangles, 121 à 133 ms | 46 dessins, 32 827 triangles, 60 à 83 ms |
| Halle, au départ | 149 dessins, 141 041 triangles, 83 à 99 ms | 61 dessins, 69 947 triangles, 58 à 59 ms |

Temps d'une image en rendu logiciel (SwiftShader) : ils comparent deux versions sur une machine, ils ne disent rien d'un vrai PC. La même vue rendue des deux façons dans seize endroits donne les mêmes pixels, sauf quelques traits de contour, qui étaient perdus et sont maintenant dessinés.

La simulation de tout le niveau prend environ 0,5 ms par tick de 33 ms (Node, même machine).

## Le démarrage

greg (2026-12-23) : aucun lag en jeu, mais un chargement long et un léger ralentissement au début. Trois causes corrigées :
- pendant la préparation des programmes, tout le niveau était encore dessiné ; seules les pièces en vue le sont, dès la première image ;
- dans le Lab, le module des pièces en vue arrivait après la vue : le décor était construit deux fois, la seconde alors que le jeu tournait déjà (un arrêt d'environ une seconde sur la machine de mesure). Il est chargé avant ;
- la découpe des grandes faces recalculait chaque point jusqu'à quatre fois (`subdivide.ts`).

Construction du décor : 2,2 s → 1,2 s de calcul. Niveau jouable, en rendu logiciel, deux mesures chacun : 9,1 et 9,2 s → 8,6 et 8,2 s. La préparation des programmes qui suit (environ 17 s ici) n'a pas changé : elle dépend du pilote graphique et du nombre de matières, pas du nombre de pièces.

Après ce lot, greg mesure environ deux tiers de ralentissement en moins sur son PC. Le reste venait de travaux faits pendant les premières secondes de jeu, dans le Lab :
- les modules de dessin d'une salle (lignes au sol, capsule, pièces, décor) arrivaient après la vue, et chacun reconstruisait sa part d'image. Le Lab les charge avant, comme le jeu (`apps/room-lots.ts`) : les lignes au sol prenaient à elles seules 220 ms ;
- les ombres de contact cherchaient ce qui est sous chaque objet parmi tous les autres (110 ms) : la recherche se fait par bandes d'un mètre ;
- le moniteur de ressources refaisait son analyse (60 à 80 ms) à chaque texture envoyée au GPU : au plus une toutes les 1,5 s quand seule l'image change.

Restent la préparation des programmes graphiques, l'arrivée du modèle de R-01 (environ 80 ms) et l'ouverture du son.

greg mesure ensuite 19,8 et 29 images par seconde (réglages 20 et 30), avec quelques petits ralentissements. Faire apparaître une pièce n'en cause pas : quelques millisecondes la première fois. Deux autres causes sont corrigées :
- la caméra qui cherche une place près des murs essayait jusqu'à une centaine de directions, chacune contre tous les objets du niveau. Elle ne regarde plus que ce qui entoure R-01 (`World.obstructionAround`), avec le même résultat. Script d'une image dans l'open space, le bureau RH et le local serveurs : 19 → 5 ms ;
- le moniteur de ressources continuait d'analyser le niveau en jeu : l'attente double après chaque analyse, jusqu'à une minute, tant que le niveau ne change pas.

Dernier lot (2026-12-23, nuit) :
- le niveau de l'adresse, ses modules de dessin et R-01 se téléchargent en même temps que le Lab (`apps/lab-ahead.ts`), au lieu d'attendre la page. Médiane de cinq ouvertures à 20 Mb/s et 40 ms de latence : le niveau commence à s'afficher à 3,98 s au lieu de 4,45 s ;
- les faces cachées des objets du kit se calculent un tiers plus vite (182 → 120 ms pour les 409 objets différents de l'Usine) et la découpe des grandes faces un sixième plus vite, avec le même résultat ;
- les matières sans lumière jamais dessinées (batterie de R-01) sont préparées avec les autres : la première ne coupe plus le jeu ;
- la résolution adaptative, quand elle a baissé, réessayait plus haut toutes les 8 s, même si le palier se perdait à chaque passage devant la ligne : chaque essai coûte environ 1,5 s de cadence basse. Un palier perdu dans les 30 s compte maintenant comme un échec et l'attente double (`core/resolution-governor.ts`). Pas mesuré sur le PC de greg.

## La limite de travail

| | Avant | Maintenant |
|---|---|---|
| Objets par niveau | 500 | 800 |
| Fils par niveau | 150 | 200 |
| Structure du plan, par étage | 150 | 450 |

Ce sont les plafonds. Pour qu'un grand niveau reste léger, ce qui compte est ce qui se voit **à la fois** :

- fermer les pièces par des portes pleines : une arche ou un passage additionne deux pièces ;
- viser 100 dessins et 50 000 triangles par vue (« PC modeste »). La halle, 254 objets, est au-dessus : c'est le plus gros volume d'un seul tenant à prévoir ;
- mettre peu de lampes : une pour 20 m² suffit à ces pièces (34 au lieu de 63 dans le niveau).

La jauge « PC modeste » compte maintenant une pièce avec ses voisines ouvertes et une porte ouverte à la fois, sur les plans concernés. La carte passe de 396 % à 263 % : l'affichage à 207 % à cause de la halle, le calcul à 263 % à cause de la ligne de production. Le niveau reste donc au-dessus de la cible « PC modeste ».

### Le repère : ce que la caméra voit à la fois

> Remplacé par [docs/180](180-limites-d-un-niveau.md) (2026-12-24), qui affiche le repère dans le Lab. Les triangles ci-dessous sont ceux d'une seule direction de la caméra.

Mesures pièce par pièce sur la carte (2026-12-23, R-01 au milieu de la pièce, réglage Normal ; dessins et triangles d'une image, R-01 compris) :

| Vue | Objets de la pièce | Dessins | Triangles, avant | Triangles, maintenant |
|---|---|---|---|---|
| Halle, 374 m², côté ligne | 242 | 84 (77 avant) | 73 000 | 66 000 |
| Couloir | 92 | 97 (83 avant) | 41 000 | 39 000 |
| Bureau RH | 65 | 47 | 38 000 | 31 000 |
| Open space | 69 | 49 | 33 000 | 26 000 |
| Local serveurs | 39 | 69 (58 avant) | 30 000 | 28 000 |
| WC, vestiaires, douches | 17 à 35 | 40 à 55 | 28 000 à 30 000 | 16 000 à 24 000 |

Sur le PC de greg, la version « avant » tenait 19,8 et 29 images par seconde pour des réglages à 20 et 30, près de la ligne. La halle est donc un volume qui passe ; rien n'est mesuré au-delà. D'où la limite de travail proposée :

| | Pièce courante | Le plus gros volume du niveau |
|---|---|---|
| Objets visibles à la fois | 70 | 250 |
| Dessins par image | 50 | 80 |
| Triangles par image | 35 000 | 70 000 |
| Vraies lampes | 1 pour 20 m² | 4 dans la vue |

Une première version de ce tableau disait 60 dessins et 60 000 triangles : la halle avait été mesurée sans la ligne dans l'image.

Pour le niveau entier : 800 objets au plus. Le nombre total ne change presque rien à une image, puisque seules les pièces en vue sont dessinées ; il se paie au chargement (environ 1,3 s de construction pour les 740 objets de l'Usine) et dans le calcul des mécanismes.

Ce repère vaut pour un PC comme celui de greg. La jauge « PC modeste » vise une machine plus faible et n'est pas modifiée. Son 267 % vient du nombre de mécanismes surveillés (80 pour 30 conseillés), chacun compté pour un quel que soit son travail. Mesuré ligne en marche, le script d'une image prend environ 7 ms sur la machine de mesure, dont 0,9 ms pour toute la simulation : ce chiffre surestime le calcul de cette carte.

### Ce qui a été allégé ensuite

- Les conduits, les longs murs et ce qui touche plusieurs pièces étaient dessinés de partout (environ 11 000 triangles par image). Un conduit se dessine avec les pièces qu'il traverse et celles qui y donnent, et en entier quand R-01 est dans un conduit. Ces groupes sont réunis en 4 au plus : chacun coûte ses dessins.
- Sous des lampes calculées aux sommets, les grandes faces sont découpées en cases. Loin des lampes, où la lumière change lentement, les cases passent de 50 cm à 1 ou 2 m (`fixed-lights.ts`, écart sous 5 % de la lumière la plus forte). Les morceaux d'un même mur ou d'un même sol gardent la même taille : deux tailles côte à côte laissaient des points noirs.

Images comparées avant et après dans 20 puis 38 endroits : aucune différence de décor, de lumière ou de contour vue.

## Défaut corrigé

Un conduit coudé pouvait perdre une de ses parois d'un bout à l'autre (`floor-plan-ducts.ts`) : le coin coupait les parois en plus de deux morceaux, et seuls les deux premiers étaient gardés. On voyait à travers. Un niveau enregistré avec ce défaut le garde jusqu'à la prochaine modification de son plan.

## Limites connues

- Une pente raide de conduit bloquait R-01 au passage d'un mur : corrigé (2026-12-23), le mur laisse quelques centimètres de plus au-dessus du conduit quand la pente le demande (`tests/duct-slope-wall.test.ts`).
- Un plan à plusieurs étages est toujours dessiné en entier.
- Les tapis roulants, les lignes au sol et les câbles restent un dessin chacun pour tout le niveau.
