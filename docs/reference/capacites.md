# Ce que le Lab et le moteur savent faire

Partir du **besoin**, trouver l'outil. Avant de proposer une nouveauté, vérifier ici qu'elle n'existe pas déjà. Les noms sont ceux des boutons du Lab.

## Le lieu

| Je veux | Où | Détail |
|---|---|---|
| des pièces, murs, piliers, étages, pièces très hautes ou surélevées | Construire › Outils › Architecture › **Pièces**, en 3D ou sur le plan 2D | [205](../205-pieces-hautes-et-surelevees.md) |
| aligner, répartir ou remplacer des objets sans perdre leurs liens | Construire : Maj + glisser autour d'eux, puis la barre au bas de la vue ; « Remplacer… » dans l'inspecteur pour un seul | [233](../233-ranger-et-remplacer.md) |
| un muret | **Murets** | [54](../54-lignes-au-sol.md) |
| un portillon, une fente ou un passage bas dans un muret ou une cloison | le mur choisi, puis « Ouvertures » dans l'inspecteur | [206](../206-objets-des-niveaux-1-et-2.md) |
| un tapis, une piste, une pelouse sur une partie du sol | **Pièces** › Zone de sol | [206](../206-objets-des-niveaux-1-et-2.md) |
| une matière ou une couleur en bas des murs | **Pièces** › Bas de mur, ou le mur choisi | [206](../206-objets-des-niveaux-1-et-2.md) |
| un cercle, un contour de porte ou un tour de pièce lumineux | **Lampes** › Tracés lumineux | [206](../206-objets-des-niveaux-1-et-2.md) |
| une fenêtre, un hublot, des barreaux ; la pièce derrière ou une vue | **Fenêtres** | [259](../259-fenetres.md) |
| une porte, un passage, une trappe | **Portes et trappes** | [129](../129-portes-en-onglets.md), [engine/28](../engine/28-portes-animees.md) |
| un conduit : coudes, pentes, gaine droite vers le haut ou le bas (d'un étage à l'autre aussi), branche partout même depuis une pente, tapis dedans (virages courbes ou relevés), même hauteur intérieure à tous les angles, trappes à niveau d'accès où l'on veut, bout aimanté aux murs, grille piège, cul-de-sac, montée jusqu'à 20 m vers une pièce d'étage ou posée en hauteur | **Conduits** | [117](../117-conduits-en-pente.md) (limites et raccords possibles au § 25, carte « Conduits »), [212](../212-conduits-hauts.md), [137](../137-conduits-extruder.md), [122](../122-conduit-a-tapis-virage-releve.md), [223](../223-tapis-courbes-et-releves.md) |
| un escalier, un ascenseur à plusieurs étages | **Escaliers et ascenseurs** | [252](../252-cages-comme-un-ascenseur.md), [256](../256-hauteurs-et-escaliers.md), [255](../255-placard-sous-un-escalier.md) (placard dessous), [74](../74-escaliers-compacts.md), [118](../118-ascenseur-a-etages.md), [130](../130-ascenseur-ferme.md) |
| changer sol, murs, plafond | la surface choisie, puis l'inspecteur | [78](../78-presets-sol-murs-plafond.md) |
| éclairer | **Lampes**, **Tracés lumineux** (dans le panneau de Lampes) | [170](../170-lumieres-par-piece.md) |
| meubler toute une pièce d'un clic, sol, murs et nom assortis, jamais deux fois pareil | Outils › **Pièces**, choisir la pièce, « Meubler » (Bureau, Salle de pause, Réserve, Vestiaire, Atelier, Salle technique, Salle de réunion, Laboratoire, Robotique, Infirmerie, Archives, Sanitaires) | [241](../241-meubler-une-piece.md) |
| meubler, garnir une étagère | **Garniture**, Catalogue › Décor et Assemblages | [134](../134-meubles-parametriques.md), [116](../116-assets-3d-prets-pour-le-jeu.md) |
| câbles, tuyaux, rambardes, marquage, usure du sol | Outils › Déco et construction | [55](../55-cables-et-tuyaux.md), [54](../54-lignes-au-sol.md), [149](../149-usure-au-sol.md) |
| de la vapeur, de la fumée, des gouttes, des étincelles | l'objet choisi › **Particules** | [175](../175-particules.md) |
| un objet qui n'arrête R-01 qu'à certains endroits (barreaux, guichet), ou sous lequel il passe et qu'il pousse quand même (table) | l'objet choisi › Physique et collisions › **Dessiner les boîtes** | [208](../208-dessiner-les-boites-de-collision.md) |
| un objet qui n'existe pas | **Meshs**, ou un GLB de Blender importé | [106](../106-meshs-par-type-de-travail.md), [37](../37-modeles-importes.md) |

## Ce qui bouge

| Je veux | Où | Détail |
|---|---|---|
| une plateforme qui se déplace, un tapis (virages droits, courbes ou relevés), un robot mobile | Interactions › **Plateformes** (trois onglets) | [168](../168-plateformes-tapis-robots.md), [132](../132-convoyeurs-par-points.md), [223](../223-tapis-courbes-et-releves.md), [133](../133-robots-mobiles.md) |
| une plateforme à vérins | même outil | [195](../195-plateforme-a-verins.md) |
| animer un objet, une machine, une articulation | **Animer** | [248](../248-animer-par-etapes.md), [127](../127-animer-ux.md), [105](../105-liaisons-des-assemblages.md) |
| donner du poids ou du rebond à un mouvement | Animer › Timeline, une clé, « Arrivée à cette clé » › Dessinée | [227](../227-sons-et-courbes-dans-animer.md) |
| entendre une ligne qui tourne sans lancer un test | Animer › Cycles › Voir tourner | [227](../227-sons-et-courbes-dans-animer.md) |
| une barrière qui se lève, un tourniquet, une pale, un pont-levis, une bascule : l'obstacle tourne avec l'objet, porte R-01 en penchant et pousse les caisses | Animer › « Rotation » d'un objet solide | [224](../224-obstacles-qui-tournent.md) |
| une cinématique, un plan de caméra | Animer › Séquences et Cinématiques | [144](../144-camera-de-cinematique.md) |
| un geste de R-01 | Animer › Robot | [36](../36-animations-robot.md), [202](../202-bras-mains-jambes-dans-les-gestes.md) |
| changer ce que R-01 fait de lui-même, en humanoïde seulement | Personnages › R-01 › Ses formes › **Humanoïde** | [245](../245-humanoide-anime.md) |
| une ligne de production | Déco et construction › **Industrie** | [161](../161-usine-automatisee.md), [172](../172-options-des-machines.md) |
| un objet qu'on pousse, traîne ou porte | l'objet choisi › **Porter, traîner, pousser** | [193](../193-porter-trainer-pousser.md) |

## Jouer, réfléchir

| Je veux | Où | Détail |
|---|---|---|
| un bouton, un levier, un code, une plaque, un capteur | Interactions › **Actionneurs** | [mécanismes](../10-mecanismes.md), [93](../93-onglet-actionneurs.md) |
| « quand ceci, si cela, faire ceci » | **Orchestrer** | [logique](logique.md) |
| voir l'ordre des pièces et ce qui ouvre chaque porte | Orchestrer › onglet **Parcours du joueur** | [230](../230-parcours-du-joueur.md) |
| « quand tous les leviers sont baissés », « seulement si l'un d'eux l'est », tout allumer d'un coup | Orchestrer › **Groupes** : un nom pour plusieurs objets | [215](../215-groupes-objets.md) |
| une énigme déjà câblée | Orchestrer › « + Énigme, autre… » : Simon, course, trois boutons dans l'ordre, deux plaques, alarme, nombre secret… | [200](../200-lab-refaire-les-niveaux.md) |
| une borne d'arcade | Interactions › **Mini-jeux** : 28 jeux, du plus simple au plus dur | [86](../86-mini-jeux-fenetre-commune.md), [115](../115-fiche-des-mini-jeux.md), [94](../94-borne-arcade-parametrique.md) |
| un puzzle de plaques captives sur axes fixes, avec interférences réelles et ordre de résolution | Interactions › **Mini-jeux** › génération G2 › INTERLOCK (six difficultés, 8 à 44 rotations optimales) | [86](../86-mini-jeux-fenetre-commune.md) |
| une table d'énigme (optique, relais, engrenages, Grafcet, neurones…) | Mini-jeux, Catalogue › Assemblages | [194](../194-tables-d-enigme.md), [164](../164-table-a-composants.md) |
| des lasers, miroirs, prismes, photos projetées | Catalogue › Lumière, optique | [28](../28-guide-enigmes-optiques.md) |
| déplacer R-01 sans qu'il le voie | Interactions › **Pièges de téléportation** | [117](../117-conduits-en-pente.md) |
| un départ, un point de reprise, une fin | Interactions › **Départ et sortie** | [66](../66-capsule-de-depart.md) |
| un nombre du jeu dans un message ou sur une affiche (« Il reste 3 cartons ») | « + valeur » à côté du texte, aussi dans ce que dit une IA (onglet ZIA) ; en gros chiffres dans le décor : Catalogue › **Compteur de production** | [214](../214-valeur-dans-un-texte.md) |
| relire et corriger tous les textes du niveau, remplacer un mot partout | Réglages du niveau › **Textes** ; ZIA › « Relire tous ses textes › » | [231](../231-textes-du-niveau.md) |
| des objectifs, un tableau de scores | Réglages du niveau › Objectifs ; action « tableau de scores » | [engine/19](../engine/19-objectifs-de-niveau.md) |
| un compteur ou un compte à rebours à l'écran | une mémoire d'Orchestrer, montrée au joueur | [logique](logique.md) |

## Personnages, voix, sons

| Je veux | Où | Détail |
|---|---|---|
| une IA qui parle, pose une question, change d'humeur | **ZIA** : un graphe par conversation, cinq IA | [108](../108-onglet-zia-en-noeuds-par-ia.md), [126](../126-onglet-zia-ux.md) |
| retrouver une réplique, déplacer ou retirer un bloc de nœuds | ZIA › Dialogues : « Chercher un mot… », Maj + clic ou ⬚ | [226](../226-chercher-et-choisir-des-noeuds.md) |
| qu'elle réponde à ce que le joueur écrit | ZIA › Quand le joueur écrit ; base de discussion commune, tolérante aux fautes | [192](../192-base-de-discussion-des-ia.md) |
| qu'une IA soit coupée ou captée dans une pièce ou un coin, choisir d'où elle parle | ZIA › **Réseau et haut-parleurs** | [213](../213-reseau-et-haut-parleurs.md) |
| qu'une IA s'affiche sur un écran, parle par un haut-parleur | Médias › **Écrans**, **Haut-parleurs** ; ZIA › Réseau et haut-parleurs | [108](../108-onglet-zia-en-noeuds-par-ia.md), [engine/30](../engine/30-haut-parleurs.md) |
| CLERK, Z-PET, le robot chien, un slime | Interactions › **Personnages** | [197](../197-clerk.md), [199](../199-z-pet.md), [201](../201-robot-chien-anime.md), [slimes](../slime-reactions.md) |
| une musique qui change avec l'avancement du joueur | **Sons** › Musique › « Évolue avec le joueur » | [243](../243-musique-qui-evolue.md) |
| un bruitage, une musique, une ambiance | **Sons**, Médias › Ambiances sonores | [148](../148-sons-bibliotheque-et-robot.md), [136](../136-musique-midi.md), [185](../185-musiques-pretes.md) |
| une remarque pour les auteurs, absente du jeu | Médias › Notes d'auteur, ou **J** pendant un test | [234](../234-notes-d-auteur.md) |
| une affiche, un papier à lire, un écran, une vidéo projetée | Affichage et médias | [77](../77-textes-et-affiches.md), [135](../135-projecteurs.md) |

## Limites d'un niveau

| | Valeur | Nature |
|---|---|---|
| Objets | 1200 | refus au-delà (`ROOM_LIMITS`) |
| Liens directs | 400 | refus au-delà |
| Réactions / mémoires | 128 / 64 | refus au-delà |
| Objets, triangles, vraies lampes par vue | 250, 70 000, 4 | repère de fluidité, affiché par la jauge ([180](../180-limites-d-un-niveau.md)) |
| Lampes de pièce sans ombre | sans limite ([209](../209-lampes-sans-limite.md)) | chaque pièce ne calcule que les siennes ; la vue d’édition n’en allume que quelques-unes, « Tester » les montre toutes |
| Projections photo / branches d'un laser | 3 par salle / 8 | plafond identique dans tous les profils |

## Ce qui n'existe pas

À dire à l'auteur plutôt que de le contourner en silence :

- la valeur d'une mémoire dans un document, un bouton de réponse ou le verso d'une affiche (elle va dans les messages, les affiches de texte et ce que dit une IA) ;
- des signaux de **texte** : un signal est oui/non ou un nombre ;
- un robot mobile qui choisit lui-même quoi faire : il fait son trajet, suit R-01 ou porte une caisse quand on le lui dit, par l'ascenseur, une rampe ou un escalier s'il le faut ([217](../217-robots-qui-contournent.md), [229](../229-robots-qui-suivent-et-portent.md), [232](../232-robots-qui-changent-d-etage.md)) ;
- un tapis à angle libre : ses côtés suivent X ou Z, ses virages font un quart de tour ;
- le dessin des boîtes de collision d'un mur, d'une rampe, d'un petit objet porté à une main ou d'un objet que R-01 actionne : leur boîte entière ou leur pente fait foi ([208](../208-dessiner-les-boites-de-collision.md)) ;
- plusieurs joueurs, un monde ouvert, un serveur, une IA générative ;
- une cadence garantie : seul le PC de l'auteur a été essayé, les autres mesures viennent d'un rendu logiciel.
