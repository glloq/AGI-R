# 172 — Options, capteurs et branchements des machines (USINE-3)

Demande de greg (2026-12-23) : des machines de production pour les cubes, une armoire électrique fermée, des capteurs sur les pièces en mouvement, et des points précis pour brancher l'électricité, l'extraction, le gaz, l'eau, l'air. « L'objectif n'est pas de simuler tout ça mais de rendre le branchement global de tous les outils plus simple d'utilisation (…) sans gros coûts si on ne les utilise pas. » Décision : [ADR 0244](adr/0244-options-dans-le-mesh-des-machines.md).

## Options sur le mesh

- Champ facultatif `fittings` d'une machine (`part-station`, `part-source`) : `cabinet`, `power`, `extract`, `gas`, `water`, `air`, `drain`, `vacuum`, `oil`, `data`, `beacon`, `desk`, `guard`, chacun avec un côté (`back`, `front`, `top`). Pas de migration.
- Dessin : `rendering/kit/fittings.ts`, ajouté à la géométrie de la machine (`machine-rig.ts`). Aucun appel de dessin en plus, environ 330 triangles pour tout, rien si aucune option.
- L'armoire est fermée ; « S'ouvre » lui donne une porte et un intérieur (lot 38, plus bas). Elle arrête R-01 (`fitting-place.ts`, `fittingBodies`).
- Inspecteur, « Options et branchements » : une case et un côté par option, puis, pour chaque point, la liste des objets qui ont le même (le plus proche d'abord) et « Brancher » / « Débrancher ». Un choix « par le haut » ou « par le sol ».

## Branchements

- `content/fittings.ts`, pur : `portsOf` dit où sont les points d'un objet, `plug` pose un câble ou un tuyau ordinaire (les mêmes que l'outil Tracés, modifiables ensuite), en une étape d'annulation.
- Le tracé suit sa machine : déplacée, tournée, agrandie, ou point changé de côté (`followPlug`, appelé par `tube-follow.ts`). Une option retirée emporte son tracé.
- Sources : la **borne de branchement** (`utility-post`) a les neuf points. Le tableau de disjoncteurs, le compresseur, la bouteille de gaz, la cuve, la citerne, la pompe et le ventilateur centrifuge ont chacun le leur.
- Rien ne circule dedans : la marche des machines reste dans les fils d'Orchestrer.
- Un niveau peut avoir 128 tracés (64 avant le lot 31, 32 à l'origine) ; ils restent dessinés en un seul mesh.

## Tous les branchements prévus (lot 25)

Demande de greg (2026-12-23, 20 h 01) : « chercher à prévoir tous les branchements ».

- Quatre points de plus : **réseau** (`data`), **évacuation d'eau** (`drain`), **vide** (`vacuum`, les ventouses) et **huile hydraulique** (`oil`). Chacun a sa couleur, son tuyau et sa hauteur ; l'évacuation passe toujours par le sol.
- Une machine posée, seule ou avec une ligne prête, a tout de suite les points qu'elle utilise d'habitude (table `content/fitting-usual.ts`, une ligne par machine). Rien n'est branché : un point seul ne coûte que ses triangles, dans le même dessin, et n'agit sur rien.

| Machines | Points |
|---|---|
| Lavage | électricité, extraction, eau, évacuation |
| Perceuse | électricité, air, eau, évacuation |
| Refroidissement | électricité, eau, évacuation |
| Broyeur, arrondisseuse | électricité, extraction, huile |
| Presse | électricité, air, huile |
| Peinture | électricité, extraction, air |
| Four, soudure | électricité, extraction, gaz |
| Marqueur laser | électricité, extraction, réseau |
| Étiqueteuse, assemblage | électricité, air, réseau |
| Scie à cubes | électricité, extraction, eau, évacuation |
| Marqueuse de dés | électricité, air, huile |
| Presse à injecter | électricité, eau, évacuation, huile |
| Portique de contrôle, balance | électricité, réseau |
| Mise en carton | électricité, air, vide |
| Déballeuse | électricité, extraction, vide |
| Bras de palettisation / à fourches | électricité, réseau, vide / huile |
| Cercleuse ; polissage | électricité, air ; électricité, extraction |
| Filmeuse, élévateur | électricité |
| Pousseur, butée | air |

- La borne a les neuf points : quatre devant, quatre sur ses côtés, l'extraction dessus. La baie serveur, la baie de calcul et le panneau de brassage donnent le réseau ; le transformateur et l'onduleur, l'électricité ; la grille de caniveau, l'évacuation.
- Presse, élévateur et pousseur n'ont rien derrière leurs points : une petite plaque les porte (`open` du modèle).
- Dans la fiche, les points habituels de la machine sont en tête, les autres repliés sous « Autres branchements ».
- Un niveau déjà fait garde ses machines telles quelles. Depuis le lot 31, un niveau peut avoir 128 tracés, assez pour tout brancher : l'Usine en utilise 56, l'atelier des cubes 60 une fois tout relié. La fiche dit combien de points sont branchés, sur la machine et dans le niveau.

## Tapis, station de charge et terminal (lot 26)

- Un **tapis plat** peut avoir un **moteur** sur le côté, près de son arrivée, avec deux points : électricité et réseau. Il se coche dans la fiche du tapis, « Options et branchements ». Les tapis des lignes prêtes l'ont déjà ; un tapis posé seul n'en a pas, car un niveau peut en avoir beaucoup, et « Toutes les machines » n'en ajoute pas.
- Le moteur suit la longueur, la largeur et le sens du tapis, et son tuyau avec lui. Il est dans le modèle du tapis : aucun appel de dessin en plus. Sur un tapis en pente, il est du côté haut, sous la bande (lot 34). Un tronçon d'un tapis tracé par points garde le sien quand la ligne est modifiée ; un tapis incliné à la main n'en a pas.
- **Station de charge d'AGV** (`agv-dock`) : un meuble devant lequel un véhicule s'arrête ; l'attente est une étape de son trajet. Avec le **terminal de ligne**, elle se branche comme une machine (électricité, réseau).
- La fiche d'une borne ou d'une autre source montre maintenant ses points, et ce qui est branché sur chacun.

## Une borne en un clic (lot 27)

Quand un point de la machine n'a aucune source dans le niveau, « + Borne, et tout brancher » en pose une près d'elle (`content/post-place.ts`) : sur le même sol, à l'écart des objets, du même côté des murs, ses points tournés vers la machine, qui est reliée dans la même étape d'annulation. S'il n'y a pas de place, la fiche le dit. La borne sert ensuite aux machines voisines avec « Tout brancher ».

## Centrales (lot 28)

Trois meubles donnent ce qui manquait en amont : **centrale hydraulique** (`hydraulic-unit`, huile), **centrale de vide** (`vacuum-unit`) et **dépoussiéreur** (`dust-collector`, extraction). Chacune prend son électricité ailleurs. Elles se relient à une borne, qui sert les machines, ou directement à une machine. « Tout brancher » ne prend à un objet que ce qu'il donne (`gives`). Dans l'atelier des cubes, elles alimentent la borne du mur sud.

## Marqueuse de dés (lot 29)

`dice-stamper` : trois tampons se ferment sur le cube et y laissent les points d'un dé (trace `pips`, sept en tout sur les faces opposées de côté ; un seul point sur une pièce ronde). Ligne prête « Fabrique de dés » (`prefab:dice-line`) : des billes, pressées en cubes, puis marquées.

## Scie à cubes (lot 30)

`cube-saw` : une lame descend sur le cube, il en sort deux moitiés (`shape: 'prism'`, `spread: 2`). Ligne prête « Scier et souder » (`prefab:saw-line`) : le poste de soudure réunit ensuite deux moitiés en un cube, avec son cordon. Aucun mécanisme nouveau.

## Capteurs de pièces

- Une zone de détection peut surveiller les pièces de la ligne : champ `part` (`any` ou une forme) et `partColor` (à peu près cette couleur). Elle est active tant qu'une telle pièce est dans son volume, même en partie.
- `part-sensor` : deux têtes de part et d'autre d'un tapis et leur faisceau, qui s'allument quand une pièce passe. Visible en jeu, contrairement à une zone nue.
- Sur une machine, « + Capteur à l'entrée » et « à la sortie » le posent à sa place (`content/part-sensors.ts`). Orchestrer l'affiche dans « Zones et portes », avec ce qu'il commande ou qu'il ne commande encore rien.

## Machines nouvelles (lots 2 et 3)

Toutes à cheval sur un tapis de 60 cm dont le dessus est à 50 cm, le long de x (`kit/assets-decor-39.ts`), et ouvertes en pièces mobiles dans Meshs.

| Machine | Ce qu'elle fait |
|---|---|
| Perceuse (`part-drill`) | arrête la pièce, la serre entre deux mâchoires, la perce |
| Marqueur laser (`laser-marker`) | arrête la pièce, sa tête écrit trois lignes dessus |
| Étiqueteuse (`part-labeller`) | la pièce la traverse sans s'arrêter |
| Mise en carton (`carton-packer`) | une cloche descend sur la pièce, elle ressort en carton |
| Pousseur de tri (`part-pusher`) | pousse les pièces choisies hors du tapis, vers son dos |
| Élévateur (`part-lift`) | prend la pièce en bas, la monte et la pose devant, sur un tapis plus haut |
| Butée de retenue (`part-gate`) | à l'arrêt, retient la pièce ; en marche, la laisse passer |
| Poste de soudure (`part-welder`) | arrête la pièce, deux torches suivent ses bords |
| Balance de contrôle (`part-scale`) | arrête la pièce, l'aiguille de son cadran monte |

- **Pousser** est un quatrième passage de `part-station` (`passage: 'push'`), avec les pièces concernées (`part`, `partColor` : une forme, une couleur, ou toutes). Un second tapis derrière lui les reçoit ; s'il est plein, le pousseur attend. Son entrée le met en marche : un capteur peut donc le commander.
- **Monter** en est un cinquième (`passage: 'lift'`) : la pièce part vers l'avant de la machine (+x sans rotation), à 73 % de sa hauteur (1,90 m pour 2,60 m). Si le tapis du haut est plein, elle attend dans l'élévateur.
- Devant un pousseur ou un élévateur occupé, la pièce suivante attend sur son tapis.
- **La butée n'est pas un mécanisme de plus** : une machine qui arrête les pièces les retient tant que son entrée est inactive. Un capteur plus loin, une minuterie ou un bouton la commande.
- Lavage, polissage et portique de contrôle : ceux qu'on pose maintenant laissent la pièce avancer pendant leur travail. Ceux des niveaux existants ne changent pas.
- Orchestrer suit les deux sorties d'un pousseur et prévient s'il n'y a pas de tapis derrière lui.
- « Ligne de tri et d'emballage » (`content/line-prefabs.ts`) : arrivée, perceuse, laser, pousseur des cubes rouges, étiqueteuse, mise en carton, capteur et voyant « carton prêt », avec un bouton de marche. À poser puis à couper ou allonger.
- Le trou et la gravure ne se voient pas sur la pièce une fois repartie : seules sa forme et sa couleur changent.

## Poser une ligne (lot 4)

- Une machine visée sur un tapis se pose **à cheval** dessus : pieds au sol, tournée dans son sens, à sa hauteur et à sa largeur (`runtime/on-belt.ts`). Visée sur une machine, elle se range à la suite sur le même tapis.
- Un tapis ou une machine choisi, puis un clic dans Outils → Industrie : la machine va à la première place libre dans le sens du tapis, et devient l'objet choisi. Une ligne se monte donc clic après clic, sans viser. L'enlèvement va au bout du tapis.
- Plus de place : le message le dit et demande d'allonger le tapis.
- Les tapis en pente gardent la pose ordinaire. Au-delà de 90 cm de haut, la machine garde sa taille et ses pieds ne touchent plus le sol.

- Quand il ne reste plus de place après la dernière machine, le tapis **s'allonge** dans le même geste (4 m au plus), et l'enlèvement posé à son bout suit (`content/belt-length.ts`) ; un tapis tracé par points déplace son dernier point. Rien ne se pose si un mur ou un meuble barre la suite.

## Atelier des cubes (lot 5)

Carte `?scene=cubes` (`content/maps/cubes.ts`) : la ligne de tri et d'emballage au fond ; devant, une butée espace les pièces (elle s'ouvre quand la zone avant la soudure est vide et que la soudure ne travaille pas), puis soudure, balance et élévateur vers un tapis haut. Vue large : 69 appels, 22 000 triangles. Pour qu'une butée ne laisse pas passer deux pièces collées, sa durée (1 s) dépasse le temps qu'une pièce met à atteindre la zone qui la commande.

## Bras, traces et machines ouvertes (lot 6)

- **Traces sur les pièces** : `mark` d'un `part-station` (« Trace laissée » dans l'inspecteur) : trou, gravure, étiquette ou cordon de soudure. Elles s'ajoutent de machine en machine, se voient sur les cubes, cylindres et polygones, et partent quand une machine refait la pièce (`shape`). Dessinées dans le lot unique des pièces (`rendering/parts/lot.ts`) : aucun appel de plus, et aucune place réservée si aucune machine n'en laisse.
- **Options des bras** : armoire, électricité et air, au pied du bras, devant ou derrière (`footed` dans `fitting-place.ts`) ; leurs câbles passent par le sol.
- **Lavage et polissage** refaits, ouverts : deux brosses et des buses, deux meules et leurs étincelles, on voit la pièce travaillée.
- Corrigé : « Par le sol » était toujours refusé dans une pièce du plan, à cause de ses plinthes comptées comme un bloc plein. Un câble de 24 mm à plat au sol ne compte plus comme un obstacle.

## Réunir et transférer (lot 7)

- **Plusieurs pièces en une** : `gather` (2 à 12) d'un `part-station` qui arrête les pièces (« Prend » dans l'inspecteur). Les premières montent dans la machine et repartent à leur source ; la dernière est travaillée et sort à la place de toutes. Sa sortie ne s'active que pour celle-là : un compteur relié compte les cartons. La mise en carton en prend trois.
- **D'un tapis à l'autre** : « Charge » d'un `part-arm` accepte des convoyeurs à sa portée. Il pose au point le plus proche du milieu du tapis (`beltSpot`), attend si la place est prise, prend le tapis suivant de la liste s'il y a la place. Les palettes passent avant les tapis.
- **Fin de tapis** : à la portée d'un bras, une pièce s'arrête d'elle-même au bout de son tapis ; plus besoin d'y poser une butée.
- Ligne prête « Deux tapis et un bras » (`prefab:transfer-line`), aussi au sud de l'atelier des cubes.

## Colonne lumineuse (lot 13)

Une option de plus, `beacon` : trois lampes sur un mât, derrière ou devant la machine. Vert : elle travaille. Orange : elle attend une pièce, ou de la place pour la sienne. Rouge : elle est arrêtée. Elle ne se règle pas et ne commande rien : elle montre l'état de la machine, sans fil. Dessinée dans le mesh de la machine (`beaconLamps`), sans lumière réelle ni appel de dessin en plus. Les bras n'en ont pas.

## Panne à réparer (lot 16)

« + Panne à réparer » : la machine s'arrête après dix pièces, sa colonne lumineuse passe au rouge, et R-01 la relance avec le bouton vert posé dessus (`content/line-fault.ts`). Rien de nouveau dans le moteur : le capteur de sortie, un compteur, un comparateur vers « marche », et un bouton qui remet le compteur à zéro. Tout se lit et se change dans Orchestrer, le nombre de pièces compris. Montré sur le lavage de l'atelier des cubes.

## Contrôle et rebuts (lot 24)

Une machine qui arrête les pièces une à une peut en refuser une sur N (champ `reject`, 2 à 20) : la pièce porte une croix rouge (trace `reject`). Un pousseur et un capteur peuvent ne retenir que les pièces qui portent une trace (champ `partMark`) : la croix, mais aussi un trou, une étiquette, un bouchon… Le refus est régulier, sans hasard, pour que l'auteur puisse compter dessus. Ligne prête : « Contrôle et rebuts ».

## Retirer un ajout (lots 22 et 23)

Dans la fiche, chaque ajout est un bouton à deux états : « + » l'ajoute, « ✓ » le retire (`content/machine-additions.ts`).

Supprimer un tapis de sécurité, un bouton d'arrêt, une panne ou une borne qui coupe retire aussi les blocs logiques posés pour lui (`content/line-removal.ts`), et la machine repart avec ce qui la commandait avant. Avant ce lot, sa porte « ET » l'attendait toujours et la ligne restait arrêtée. Seuls les blocs en coulisses qui ne servent qu'à une ligne sont concernés.

## Déballeuse (lot 21)

`carton-opener` fait plusieurs pièces d'une seule : champ `spread` (2 à 12), l'inverse de `gather`. Les pièces en plus viennent de celles qui attendent à l'arrivée, car leur nombre est fixe dans le niveau ; elles sortent une à une. S'il n'en attend plus, la machine en rend moins et la ligne ne se bloque pas. Ligne prête : « Déballer et assembler ».

## Poste d'assemblage (lot 20)

`part-assembler` prend un bouchon sur sa pile, l'apporte au-dessus de la pièce et le visse (trace `cap`, presque à fleur : les pièces s'empilent toujours à plat). Il ferme la ligne prête « Deux tapis et un bras ».

## Tapis de sécurité (lot 19)

« + Tapis de sécurité » pose devant la machine un tapis (`safety-mat`, une zone qui se voit) : elle s'arrête tant que R-01 est dessus, et repart seule. Son bord s'éclaire. Un bras peut en avoir un aussi. Posé seul, c'est une zone à relier comme les autres. L'atelier des cubes en a un devant la soudure.

## Filmeuse (lot 18)

`pallet-wrapper`, un portique sur la voie d'un véhicule : sixième passage de `part-station`, `wrap`. Un véhicule chargé par un bras s'arrête dessous, son bras tourne autour, et tout le chargement est filmé (trace `film`). Sa sortie s'allume quand c'est fini, ou s'il n'y a rien à filmer : l'étape du trajet attend cette sortie (« repart quand »). Elle ferme la ligne « Palettisation et AGV » et celle des cartons de l'atelier des cubes. Orchestrer la montre après son véhicule, et prévient si aucun ne passe dessous.

## Fin de ligne qui tourne seule (lot 15)

Ligne prête « Palettisation et AGV » (`prefab:pallet-line`) : un bras empile les cubes par huit sur un AGV ; plein, il part, il est vidé dans la zone de déchargement et revient. Rien à régler : l'étape du trajet attend la zone « AGV plein ». Dans l'atelier des cubes, les cartons cerclés sont chargés par quatre de la même façon, au lieu de disparaître au bout du tapis. Vue la plus large de l'atelier : 96 appels, 36 000 triangles.

## Arrêt de la ligne (lot 14)

« + Arrêt de la ligne » pose un bouton rouge sur l'avant de la machine et le relie à « marche » de tous les tapis, arrivées, machines et bras de sa ligne (`content/line-stop.ts`, d'après `productionLines`). R-01 arrête tout, puis remet en marche. Une commande déjà là reste demandée : une seule porte ET par commande, partagée par ce qu'elle commandait. Plusieurs boutons le long d'une même ligne l'arrêtent chacun. Tout se lit dans Orchestrer.

## Tout brancher (lot 11)

« Tout brancher », en tête des options d'une machine, relie chacun de ses points à la source la plus proche ; si elle n'en a aucun, ceux qu'il lui faut d'habitude sont ajoutés (soudure : électricité, extraction, gaz). « Toutes les machines » fait de même pour tout le niveau. Une seule étape d'annulation, et une ligne dit ce qui a été posé et ce qui manque (`content/fitting-wiring.ts`). Les points choisis par l'auteur restent tels quels. Le passage choisi est essayé d'abord, l'autre s'il est barré.

## Cercleuse et arrondisseuse (lot 12)

| Machine | Ce qu'elle fait |
|---|---|
| Cercleuse (`carton-strapper`) | arrête le carton, serre deux feuillards autour ; ils restent dessus (trace `strap`) |
| Arrondisseuse (`part-rounder`) | une cloche de coupe descend autour du cube, il en sort un cylindre |

La première finit la ligne de tri et d'emballage, la seconde commence la ligne « Deux tapis et un bras ». Leurs montants avant sont fins : on voit la pièce travaillée.

## Compteur de production (lot 10)

« + Compteur » dans les options d'une machine pose un afficheur à trois chiffres dessus et le capteur de sa sortie s'il manque (`withCounter`). L'afficheur est un mécanisme `count` ordinaire avec le modèle `count-display` : il se pose aussi seul, compte n'importe quel signal, et son nombre sert dans Orchestrer. Un seul appel de dessin (deux avec le contour), sommets réécrits quand le nombre change.

## Couper une machine à sa borne (lot 8)

« S'arrête quand on la coupe », sous un point branché : la borne devient un interrupteur que R-01 actionne (poignée et voyants), et la machine ne marche que tant qu'elle est en marche. C'est un lien ordinaire de la borne vers « marche » (`content/fitting-supply.ts`), lu et changé dans Orchestrer ; s'il y a déjà une commande, les deux sont demandées (porte ET). Rien ne circule dans le câble : débrancher retire le lien.

## Presse à injecter (lot 33)

`cube-molder` : une arrivée (`part-source`) posée au sol, à cheval sur le tapis. Le moule se ferme, la vis pousse, le moule s'ouvre et la pièce tombe ; un cycle dure `every`. Sa place sur le tapis se choisit comme celle d'une machine.

`standing` et `mouthOf` (`content/parts.ts`) disent d'où tombe la pièce : dans la machine, à 65 % de sa hauteur, au lieu de dessous. Elle a ses points (électricité, eau, évacuation, huile) ; une bouche au plafond n'en a toujours pas d'office.

Ligne prête : `prefab:mold-line`, « Mouler et contrôler ».

## Pupitre et grille de protection (lot 35)

Deux options de plus : `desk`, un écran sur pied, et `guard`, une grille jaune sur toute la largeur. Devant par défaut, ou derrière. Ils sont dans le mesh de la machine et ne commandent rien ; R-01 contourne le pupitre, comme l'armoire. Une bouche au plafond n'en a pas. Dans l'atelier des cubes : une grille devant la perceuse et l'arrondisseuse, un pupitre devant le laser.

## Le reste de l'atelier (lot 36)

Vingt-deux objets du catalogue ont maintenant leurs points, sur le dessus : perceuse à colonne, imprimante 3D, armoire de commande robot, poste de diagnostic, compresseur, pompe, ventilateur, baies, chaudière (gaz, eau, électricité, conduit), refroidisseur, tour, autoclave, incubateur, photocopieur, fourneau, hotte, lave-vaisselle, lave-linge… (table `WORKSHOP` de `content/fittings.ts`, une ligne par objet).

La fiche de l'objet montre « Branchements » : « Tout brancher », ou une borne en un clic. Rien ne se dessine tant que rien n'est branché, et aucun point n'est ajouté sur le modèle. « Toutes les machines » et le compte du niveau les laissent de côté, car un niveau peut en avoir beaucoup. Un test vérifie que chaque point touche le modèle ; cinq sources avaient le leur un peu au-dessus de leur modèle (compresseur, pompe, transformateur, bouteille de gaz, cuve) et sont corrigées.

## Particules des machines (lot 39)

Question de greg (2026-12-24) : « un système de grosses particules, mais je ne vois pas où c'est réglé ». Elles étaient écrites en dur dans le mouvement de douze machines. Leur fiche a maintenant « Particules » : activer ou couper, taille (25 à 200 %), quantité (25 à 200 % ; pas pour la peinture, dont chaque jet tient à sa buse).

- Champ facultatif `particles` de `part-station` (`size`, `amount`) ; absent, la machine est dessinée comme avant. Noms et bornes : `content/machine-particles.ts`.
- Ce sont des pièces du mesh de la machine (`loose` dans son modèle) : aucun appel de dessin en plus. Coupées, elles ne sont plus dans le mesh. Au-delà de 100 %, la machine est posée une seconde fois, un peu en avance, pour placer celles qui s'ajoutent.
- Une nouvelle machine qui en a déclare `loose` et son nom dans `MACHINE_PARTICLES` ; un test vérifie les deux.

## Intérieur de l'armoire (lot 38)

Demande de greg (2026-12-24) : « Go armoire ». Dans la fiche d'une machine, sous « Armoire électrique », la case **S'ouvre** pose une porte, sa poignée et le disjoncteur général. Quatre appareils, chacun en un clic :

| Appareil | Ce que fait R-01 | Lien |
| --- | --- | --- |
| Disjoncteur général | coupe la machine, la remet en marche | « marche » de la machine |
| Fusible à remettre | rapporte le fusible posé au sol, que l'auteur déplace | « marche » de la machine |
| Relance de la panne | ouvre la porte pour atteindre le bouton vert de « Panne à réparer » | celui de la panne, inchangé |
| Disjoncteur libre | bascule un interrupteur que l'auteur relie à ce qu'il veut | aucun au départ |

- Ce sont des objets ordinaires, enfants de la machine, lus et changés dans « Orchestrer » (`content/cabinet-inside.ts`). Avec une autre commande sur la machine, les deux sont demandées.
- Porte fermée, rien de ce qui est derrière n'est dessiné en jeu ni à portée de R-01 (`content/cabinet-doors.ts`, `shutIn` dans `view.ts`). Le fond de l'armoire est dans le mesh de la machine.
- Changer l'armoire de côté emporte son contenu ; la décocher l'enlève, et le bouton de la panne revient sur la machine.
- Refusé sur une machine trop petite (armoire de moins de 36 × 44 cm) ou tournée d'un angle libre.
- Atelier des cubes : le lavage. Trois modèles : `cabinet-door`, `cabinet-latch`, `din-breaker`.
- Corrigé au passage : tourner une porte battante d'un quart de tour tourne aussi ses charnières et le côté où elle s'ouvre (`quarterTurn`).

## Lignes continues (lot 37)

Chaque ligne prête, l'atelier des cubes et l'Usine ont tourné dix minutes en simulation, pour y chercher ce qui bloque, tombe ou attend.

- Une machine que les pièces traversent (`passage: 'through'`), à l'arrêt, **garde celles qui sont dedans** ; les suivantes attendent derrière. Avant, elles passaient sans être travaillées : une panne, un tapis de sécurité ou une borne coupée n'arrêtait donc pas un tunnel. Dans l'atelier des cubes, la panne du lavage arrête maintenant sa ligne, toutes les 30 pièces.
- « Palettisation et AGV » : un cube toutes les 6 s au lieu de 3, l'AGV à 1 m/s. L'arrivée ne se bloque plus pendant que l'AGV est parti.
- AGV des cartons à 1 m/s, camion de l'Usine déchargé en 5 s : le bout des lignes attend moins.
- Usine : huile du broyeur et de la presse, évacuation du refroidissement, réseau du marqueur, moteurs du tapis d'arrivée et de sa montée.

## Usine

Un marqueur laser suit le refroidissement (étape 7 ; le terminal en montre neuf). Quatre bornes contre le mur nord, douze branchements, quatre armoires (broyeur, four et les deux bras), et un capteur à la sortie du marquage qui allume le voyant « Palettisation » du terminal et fait avancer un compteur.

Les deux tapis de la chaîne ont leur moteur, et le terminal, l'électricité et le réseau (lot 27). L'AGV des palettes a sa station de charge dans la réserve, avec sa borne (lot 32).

## Limites

- Les palettes et les véhicules n'ont pas d'options ; un véhicule se branche par sa station de charge.
- Une machine tournée d'un angle libre garde ses points, mais l'outil Tracés ne retrouve pas leur face si on modifie ensuite le tuyau à la main.
- Une source supprimée laisse son tuyau en place, comme pour les autres tracés.
