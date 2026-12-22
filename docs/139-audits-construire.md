# Audits d'usage de Construire et de l'inspecteur

Demande de greg (2026-12-22) : continuer les audits d'usage du Lab, retirer l'inutile et optimiser, surtout la logique d'affichage de l'inspecteur, en se concentrant sur Construire. Pas de gros changement, aucune fonction perdue. La norme reste docs/103.

## Méthode
Dans Complexe, à 1366 × 768, chaque ligne de l'arborescence est choisie une à une ; on relève la hauteur de l'inspecteur, les volets, les aides, les champs et les débordements. Les mêmes 227 lignes sont comparées avant et après un lot.

## INSPECTEUR-4 (2026-12-22)

| Constat | Correction |
| --- | --- |
| Mur, sol, plafond : le revêtement de la pièce, puis dessous toute la grille des matériaux ouverte | « Apparence » (cet élément seul) repliée quand le niveau a un plan ; ouverte sans plan |
| Aide « Élément du plan d'étage… » sous la carte qui le dit déjà | Gardée seulement sans carte |
| Coût sur deux lignes | Une ligne (« Coût : 5 % · matériaux différents »), la phrase entière en info-bulle |
| « Interrupteur » écrit sous le nom, puis en titre | Titre retiré quand il répète la sorte |
| Affichages : « Liens » toujours ouvert | Replié ; le titre dit combien de liens (« Liens · 3 ») |
| Plateforme : 11 modèles de rambarde même sans rambarde ; « Aucun » coché avec une rambarde posée | Modèles offerts après « Rambarde » ; « Rambarde » coché quand il y en a une, « Aucun » l'enlève |
| Cases à cocher au-dessus de leur texte, liste des 18 jeux en colonne | Case et texte sur une ligne, jeux en grille |
| Champs de texte et de nombre gris du navigateur | Même habillage que les listes |
| Aides qui renvoient à « Connexions » | « Liens », le nom du volet |
| « Pour commencer » dans un niveau déjà meublé | Seulement sous 6 objets posés |
| Arborescence : noms coupés à deux lettres par la sorte | Le nom d'abord, la sorte cède sa place (info-bulle entière) |
| Arborescence : 6 lignes d'outils et d'aide | Recherche et boutons sur une ligne, une ligne d'aide |
| Barre de la vue : 4 à 6 boutons hors cadre à 1366 px | Boutons resserrés quand la vue est étroite |
| Deux fois la même icône en haut à droite | Engrenage pour les réglages du Lab |

Hauteur moyenne de l'inspecteur : 1 235 → 914 px (−26 %). Mur : 1 441 → 640. Sol : 1 363 → 599. Plateforme : 1 563 → 1 126. Borne d’arcade : 2 871 → 1 934.

## INSPECTEUR-5 (2026-12-22)

| Constat | Correction |
| --- | --- |
| Convoyeur tracé : sens et vitesse demandés pour la ligne, puis encore pour le tronçon ; ce second réglage se perdait au changement suivant de la ligne | Demandés une fois, pour la ligne |
| Liens : « reverse », « speed » en anglais, toutes les entrées ouvertes | Noms français ; « Autres entrées (2) » repliées tant que rien ne les commande |
| Borne d'arcade : la fenêtre du jeu réglée à deux endroits (thème et taille, puis type et couleurs) | Un volet « Fenêtre du jeu · thème » |
| Borne d'arcade : les 18 cases du choix de jeux ouvertes | Repliées, leur nombre reste dans le titre |
| R-01 : neuf capacités ouvertes | Repliées, « Capacités (6 réglées) » |
| R-01 : jusqu'à six lignes d'aide sous chaque volet | Une ligne au plus ; le texte entier en info-bulle du titre |
| R-01 : l'état d'une capacité attendait que la liste perde le focus | Mis à jour aussitôt |

Hauteur : R-01 2 629 → 1 056 px, borne d'arcade 1 934 → 1 546, convoyeur 1 593 → 1 411, convoyeur tracé 1 526 → 1 284.

## INSPECTEUR-6 (2026-12-22)

| Constat | Correction |
| --- | --- |
| Porte du plan : son ouverture réglée dans « Portes et ouvertures », puis encore dans « Porte » ; ce second réglage (sens, distance, gonds) et le « Modèle » se perdaient au changement suivant du plan | Seuls les onglets du plan restent pour une porte du plan ; une porte du catalogue garde sa fiche |
| Trois lignes d'aide avant les images, « tous ses réglages ici » | Retirées ; l'aide reste quand aucune pièce n'est derrière |
| Largeur et hauteur sur deux lignes | Côte à côte |
| Linteau, encadrement : la grille des matériaux ouverte | « Apparence » repliée, comme pour un mur |
| Outils : un tiers de la largeur perdu sous les familles | L'outil ouvert prend toute la largeur du volet |
| Pièces, Portes : quatre à six lignes d'aide | Une phrase, le texte entier en info-bulle |
| Liste des portes : « porte-rougePorte · co… » | Le nom, puis son type |

Hauteur : porte à deux vantaux 2 113 → 1 575 px, linteau 2 112 → 1 269. Volet de gauche : Pièces 897 → 723, Portes et trappes 1 203 → 1 076.

## INSPECTEUR-7 (2026-12-22) : les 21 outils à 1366 px

| Constat | Correction |
| --- | --- |
| Quatre à six lignes d'aide en tête de chaque outil | Une phrase (`short`, equipment.ts), le texte entier en info-bulle |
| « Va et vient seul » sous un trou noir ou un point de reprise, « Tourne seul » sous un bras de décor ou un tapis arrêté | Dit seulement de ce qui bouge, et selon son réglage (« À l'arrêt, sans commande », « Part quand R-01 est dessus »…) |
| Volées d'escalier dans la liste « Industrie », tronçon de convoyeur en pente dans « Escaliers et ascenseurs » | Chaque liste ne montre que ses objets |
| Tracés : ceux des autres outils toujours étalés sous les siens | « Autres tracés (6) » replié, ouvert si le tracé choisi en fait partie |
| Colliers, Solide, Éviter : la case au-dessus de son texte | Sur une ligne |
| Convoyeur par points, ascenseurs : gros caractères, champs du navigateur | Taille et habillage des autres outils |
| Couleur d'une porte du plan perdue au changement suivant du plan | Gardée par le plan (`doors[].tint`), pour ses deux vantaux |

Hauteur du volet : Tuyaux 939 → 769 px, Électrique 1 112 → 959, Escaliers 1 275 → 1 092, Industrie 1 646 → 1 506.

## INSPECTEUR-8 (2026-12-22) : les ouvertures sans rien à cliquer

| Constat | Correction |
| --- | --- |
| Une arche ou un passage sans cadre ni linteau n'a aucune pièce dans la vue : absent de l'arborescence, et introuvable hors des outils Pièces et Portes | « Ouvertures sans cadre » dans l'arborescence, seulement s'il y en a ; un clic ouvre « Portes et trappes » sur l'ouverture |
| Portes et trappes : l'ouverture choisie n'était pas marquée dans la liste | Sa ligne est entourée |
| Une porte commandée changée en arche : refusée, mais l'arche restait affichée comme choisie | L'image de la porte réelle revient, et la raison est dite |
| Cabine et plaques d'appel d'un ascenseur, volume d'approche d'un conduit : la grille des matériaux ouverte, alors que le plan les reconstruit ou qu'on ne les voit pas en jeu | « Apparence » repliée |
| Messages des outils en gros caractères, coupés en bas du volet | Taille des autres textes de l'outil |

Un clic dans la vue, à travers le trou, choisit toujours ce qui est derrière : on y prend plus souvent un objet de la pièce voisine.

## INSPECTEUR-9 (2026-12-22) : l'outil Conduits

| Constat | Correction |
| --- | --- |
| Chaque réglage sur deux lignes, son nom au-dessus de sa liste ; boutons et textes plus gros que dans les autres outils | Une ligne par réglage, à la taille des autres outils |
| Un bout choisi : ses réglages loin sous les boutons Départ et Arrivée, après la hauteur, la pente et le tapis de tout le conduit | Juste sous ces boutons ; ce qui vaut pour tout le conduit vient après, et le dit |
| Le style complet étalé sous chaque conduit choisi | « Style 34 × 60 cm · alu brossé », une ligne qui s'ouvre et reste ouverte |
| Trappe : aspect, sens et couleur, treize boutons sans titre | « Aspect de la trappe panneau, monte », repliée |
| « R-01 replié » deux fois, la hauteur du point deux fois, six lignes d'aide avant de tracer | Dits une fois ; l'aide en une phrase, le reste en info-bulle et dans « Gestes » |
| Liste : « Conduit « conduit-sombre » · R… » | Le nom, puis son étage |

Hauteur : sans conduit choisi 762 → 578 px, conduit choisi 998 → 417, bout avec trappe 1 366 → 676, bout ouvert 1 187 → 614, endroit du conduit 1 079 → 518.

## INSPECTEUR-10 (2026-12-22) : les réglages de R-01

| Constat | Correction |
| --- | --- |
| Capacités : quatre lignes chacune (nom, liste, état, deux cases), neuf fois | Une ligne chacune : icône, nom, d'où elle vient, « ? » inconnue du joueur, « ! » en panne au départ ; l'état au départ dans l'info-bulle de l'icône |
| « Inconnue » et « En panne » cochables sur une capacité désactivée, sans effet | Grisées dans ce cas, sauf si déjà cochées |
| « Niveau par défaut (…) » trop long pour la liste | « Défaut », le détail en info-bulle |
| Départ et chute : une phrase sous chaque choix | En info-bulle |
| Batterie : champs hauts, noms sur plusieurs lignes | Un réglage par ligne |

Hauteur : « Capacités » 1 015 → 319 px, « Batterie » 417 → 360.

## INSPECTEUR-11 (2026-12-22) : nouveau passage après les lots MEUBLES, PROJ, ROBOTS et LIENS

| Constat | Correction |
| --- | --- |
| Meubles réglables : « Style (gris, lourd, bois, noir) » et « Pieds (…) » à choisir par un numéro, « Fond fermé » 0 ou 1 | Listes de mots (`paramChoices`), cases à cocher |
| Chaque cote écrite deux fois (à côté du curseur et dans son champ), le nom du meuble trois fois | Une fois |
| Projecteur d'images allumé sur commande : devenait « Voyant », « S'allume quand son entrée est active » en tête | Garde son nom ; seule la ligne qui dit ce qui l'allume reste |
| Porte palière ou de cabine : « Rien ne l'ouvre encore : reliez un interrupteur », alors que l'ascenseur l'ouvre | Dit quel ascenseur l'ouvre ; « Liens » repliés |
| Porte à deux vantaux : lien vers son « 2e vantail », avec une croix, que le plan refait à chaque changement | N'est plus montré comme un lien |
| Trajet d'un robot ou d'une plateforme : « 2.55 » coupé en « 2.5 », vitesse illisible | Champs assez larges |
| Un nom au-dessus de chaque liste, nombre ou curseur (affichages, caméras, projecteurs, convoyeurs, capteurs…) | Sur la même ligne |

Hauteur du volet : porte palière 1 793 → 1 431 px, projecteur à bobines 1 223 → 1 039, étagère 1 001 → 872, plaque de texte 1 312 → 1 216, affiche 1 223 → 1 133. En moyenne sur les 231 objets de Complexe : 855 → 821.

## INSPECTEUR-12 (2026-12-22) : les mêmes meubles dans Meshs

La fenêtre « Forme » de Meshs demandait encore des numéros pour le style, les pieds ou le fond fermé d'un meuble réglable : mêmes listes de mots et cases à cocher que dans Construire. « Style » n'y changeait presque rien, tout étant peint de la couleur courante : le meuble y prend maintenant les couleurs de son style.

## Reste à faire
- Rien de relevé sur les outils ; nouvel audit à chaque évolution.
