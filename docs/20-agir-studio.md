# AGI-R Studio — interface unique de construction, de configuration et de test

Mis à jour le 2026-11-30. AGI-R Studio réunit le Lab (Sandbox), l’éditeur de salles et les outils de validation dans une seule vue : on construit, on configure les énigmes et on teste les mécaniques sans changer d’écran. Le laboratoire devient l’environnement de référence dans lequel on construit les niveaux du jeu.

L’inspiration vient des éditeurs Hammer, UnrealEd ou Radiant : une interface légère, une bibliothèque d’objets modulaires, des outils de manipulation précis et un passage immédiat de l’édition au jeu. Leur complexité n’est pas reprise.

## Principes

- **Pas de troisième éditeur.** Le Studio assemble les modules existants : moteur (`session.ts`), édition 3D (`sandbox-editor.ts`), champs communs (`entity-fields.ts`), palette (`content/pieces.ts`), prefabs, scènes de référence (`lab-catalog.ts`), textures (`studio-textures.ts`).
- **Une seule source de vérité** : le document de salle JSON (v6), validé par `roomSchema` à chaque modification. Toute édition est annulable.
- **Ne jamais permettre ce que le moteur ne reproduit pas.** Les collisions sont des boîtes alignées sur les axes (AABB), plus des boîtes composées pour le mobilier. La rotation est donc limitée aux quarts de tour. Les autres pas de rotation apparaissent désactivés, avec leur raison, jusqu’à l’arrivée de collisions orientées testées (OBB).
- **Indices garantis.** Le mode économique ne réduit jamais un indice : un marquage `clue` reste lisible, la lampe à ombre fonctionnelle est conservée.

## Organisation de l’interface

**En-tête**, de gauche à droite :

| Élément | Rôle |
|---|---|
| AGI-R Lab | Nom de l’outil |
| **Bloc fichier** (encadré) | Tout ce qui concerne le fichier de la salle, juste après « AGI-R Lab » : |
| · Nom de la scène, ↶ ↷ | Scène ou fichier ouvert ; en édition, Annuler et Rétablir à côté du nom (<kbd>Ctrl</kbd>+<kbd>Z</kbd>/<kbd>Y</kbd>). Le bouton « Réinitialiser la scène » est retiré : recharger la page relance la scène |
| · Charger (icône dossier) | Fenêtre : choix court et trié (ADR 0096) — « Niveaux de démonstration » (6) et « Démos techniques » (9), station d’une salle de présentation ; « Ouvrir un fichier de niveau » (un seul fichier, `.agir` binaire qui contient ses textures et modèles importés, ou `.json` pour une salle seule ; les anciens paquets JSON restent lus, ADR 0100) ; « Plan 2D et fichiers ». Les autres scènes s’ouvrent par leur lien (`?scene=<clé>`). |
| Catalogue › « Textures et modèles importés… » | Fenêtre « Ressources » : textures importées et pack de textures, **modèles importés** (importateur, réglages, remplacement, version précédente, export pour Blender, [docs/37](37-modeles-importes.md)) ; ceux qu’un niveau utilise partent dans son fichier |
| · Exporter (icône flèche vers le bas) | Fenêtre : « Exporter le niveau » (un seul fichier : la salle seule en `.json`, ou `.agir` binaire avec les textures et modèles importés qu’elle utilise, sans base64, ADR 0100), « Exporter pour le jeu » (seulement ce que le niveau utilise, ADR 0097 et 0098 : ni données d’édition, ni mémoire, mouvement, clip, caméra, réaction désactivée ou piste muette que rien ne nomme, ni nom que le joueur ne voit pas, ni plan d’étage au-delà des pièces, ni valeur par défaut), « Assembler le jeu… » (les niveaux du jeu, la salle de départ, où mène chaque sortie et la fin ; vérifié comme le jeu le démarre, exporté en un `.zip` à décompresser dans `game/` du site, ADR 0104), kit low poly et échanges Blender (GLB de la salle, pack de kit) |
| · Nouvelle scène (icône +) | Fenêtre : modèle de salle en vignettes et dimensions, ou « Plan d’étage… » |
| · Éditer / Tester | Dernier bouton du bloc fichier, le seul à garder son mot : passe en édition (crayon), ou joue la salle éditée (▶ Tester, en couleur) |
| · Statut | Une ligne sous le bloc après une ouverture ou un export (erreur de schéma, images importées) |
| **Ateliers** (sélecteur à trois segments, en édition seulement) | « Construire » est l’éditeur décrit ici ; « Animer » ouvre l’atelier d’animation ; « Automatiser » ouvre le câblage en graphe. Un seul atelier ouvert à la fois. Sous 1 100 px de large, seul l’atelier ouvert garde son nom. L’atelier à venir (mettre en scène) est étudié dans [docs/41](41-etude-ateliers-du-studio.md) |
| · Construire | Revient à l’éditeur depuis « Animer » ou « Automatiser » |
| · Animer | Ouvre l’atelier d’animation sur la même salle, et réorganise la fenêtre pour lui : animations par usage à gauche, aperçu réduit et réglages de l’animation en haut, lecture, timeline et volet « Robot » en bas ; le catalogue et l’inspecteur d’objet sont retirés tant que le mode est ouvert ([docs/39](39-atelier-animation.md), [guide](40-guide-animations.md)) |
| · Automatiser | Ouvre, sur la même salle, le câblage en graphe : ce qui émet à gauche, ce qui réagit à droite, une bande par énigme. Relier par une phrase (« Quand [quoi] [est actif, est terminée…] alors [ouvrir, allumer, lancer une animation…] ») ou en tirant un fil, poser un bloc depuis la palette (conditions, mémoire, temps, nombres, jeu) — il s’insère sur le fil sélectionné —, couper un fil. La phrase prend jusqu’à quatre conditions (« et », « ou », « ou — 2 au moins ») réunies dans une seule porte, un seuil (« vaut au moins 3 ») ou un autre nombre (« vaut au moins autant que… »), « N fois », une durée (« depuis 3 s », « pendant 5 s »), une mémoire (« et le garder », « en l’inversant à chaque fois »), une valeur (« à 0,8, sinon 0,2 »), plusieurs actions et un « sinon » ; « alors une suite d’actions… » enchaîne des actions, des attentes et des sons, répétés au besoin (une séquence d’« Animer » écrite d’ici) ; le Studio pose en coulisses les blocs qu’il lui faut. Chaque nœud dit son réglage (« ≥ 3 », « pendant 4 s »). « Règles » relit toute la salle en phrases, avec ce qui semble inachevé en tête ; « Graphe en grand » réduit la vue 3D à une vignette ; le graphe se zoome (Ctrl + molette, touches + − 0), fait ressortir l’amont et l’aval du nœud survolé, et se cherche (Ctrl+F) ; un bloc se glisse de la palette sur un fil ou sur un nœud ; un bloc sélectionné se retire en recousant son fil. Dans « Règles », le crayon d’une phrase l’ouvre pour changer ses durées, ses seuils, ses valeurs et ce qu’elle commande, ou pour la supprimer avec les blocs qui ne servaient qu’à elle. Plusieurs nœuds se sélectionnent (Maj+clic, Maj+glisser pour un cadre) et se dupliquent avec leurs fils (« Dupliquer », Ctrl+D, ou Ctrl+C puis Ctrl+V sur le graphe). En test : fils allumés, pause, pas à pas, vitesse, animation lancée à la main, signal tenu sur le nœud choisi, « Pourquoi ce nœud ? » expliqué à côté du graphe. Le catalogue et le plan sont retirés tant que l’atelier est ouvert ; l’arborescence et l’inspecteur restent. Écrit les mêmes liaisons que l’inspecteur ([guide](42-guide-automatiser.md), [ADR 0071](adr/0071-atelier-automatiser.md), [ADR 0072](adr/0072-blocs-de-temps-de-memoire-et-de-nombres.md), [ADR 0073](adr/0073-la-phrase-ecrit-des-blocs.md), [ADR 0074](adr/0074-portes-larges-et-comparaison-de-deux-nombres.md), [ADR 0075](adr/0075-retoucher-une-regle-c-est-modifier-le-bloc-lu.md), [ADR 0077](adr/0077-une-suite-d-actions-est-une-sequence.md)) |
| Plan (icône) | En édition, atelier « Construire » seulement. Fenêtre du plan d’étage : modifie celui de la salle en cours, ou en crée un nouveau. Suite prévue : [docs/23](23-plan-etage-et-niveaux.md) |
| Réglages niveau (icône curseurs) | En édition seulement. Modal à onglets des réglages du niveau (voir « Réglages niveau » plus bas). Le panneau flottant des lumières s'ouvre depuis son onglet Ambiance ; le bouton « Éclairage » a été retiré (2026-12-02) |
| ? | Aide (commandes, objectif) |
| ⚙ | Réglages (profil, chargement, modèle du robot, mesures, sons) |

- **Panneaux** : un bouton au bord gauche de la vue ouvre ou ferme le panneau de gauche (catalogue et arborescence). Un bouton au bord droit fait de même pour l’inspecteur. Les largeurs se règlent avec les séparateurs, et le choix est retenu par le navigateur. La vue 3D occupe toute la hauteur sous l’en-tête : il n’y a plus de panneau « Tests » en dessous ([ADR 0039](adr/0039-editeur-barre-de-reglages-et-outils.md)).
- **Barre de réglages** (fine barre en haut de la vue, en édition) :
  - « Grille » : pas des déplacements, des flèches, de l’échelle et des poses : libre, 1 cm, 5 cm (par défaut), 10 cm, 25 cm, 50 cm ou 1 m ;
  - « Rotation » : pas de l’anneau vertical et de <kbd>R</kbd> (<kbd>Maj</kbd>+<kbd>R</kbd> : sens inverse) : 1°, 5°, 10° (par défaut), 15°, 30°, 45° ou 90°. Décor, mobilier et blocs tournent librement ; leurs collisions suivent l’empreinte tournée, découpée en tranches de 10 cm alignées sur les axes ([ADR 0023](adr/0023-rotation-libre-par-tranches.md)). Les mécanismes, rampes et objets couchés gardent les quarts de tour (leurs directions suivent les axes) : avec un pas plus fin, ils tournent d’un quart de tour et l’éditeur le dit ;
  - les actions sur la sélection, grisées sans sélection : Copier (<kbd>Ctrl</kbd>+<kbd>C</kbd>), Coller (<kbd>Ctrl</kbd>+<kbd>V</kbd>, la copie décalée de 25 cm, puis 50 cm…), Supprimer (<kbd>Suppr</kbd>) | Lier (<kbd>K</kbd>), Libérer (<kbd>Maj</kbd>+<kbd>K</kbd>) | Cacher (<kbd>Ctrl</kbd>+<kbd>H</kbd>), Tout montrer (<kbd>Alt</kbd>+<kbd>H</kbd>), Bloquer le déplacement (bascule : la sélection ne bouge plus aux flèches, au glissé, à la rotation ni à l’échelle, et sa place est en lecture seule ; propre à l’éditeur, jamais enregistré). Restent au clavier : <kbd>R</kbd> tourner, <kbd>F</kbd> cadrer la sélection, <kbd>I</kbd> isoler, <kbd>L</kbd> rendre non sélectionnable dans la vue. L’alignement (liste « Aligner… »), « Coucher ¼ X/Z » (les anneaux X et Z de l’outil Tourner le font) et le menu « ⋯ » sont retirés de l’interface.
- **Outils de la vue** (en haut à droite, en colonne, de haut en bas) : Vue (main, choisie par défaut : glisser tourne la vue, rien n’est choisi), Sélection (pointeur), Déplacer (flèches), Tourner (anneaux), Échelle (poignées à cube : glisser une poignée étire ou réduit la sélection sur son axe, au pas de la grille ; la face opposée reste en place, et le dessous en hauteur). Juste sous Échelle, « Garder les proportions » (carré à diagonale fléchée, visible seulement avec l’outil Échelle) se coche ou se décoche d’un clic : l’échelle change alors les trois axes ensemble, et l’inspecteur aussi (ses trois boutons d’axes suivent). Ce sont des icônes, avec leur nom en info-bulle et pour les lecteurs d’écran.
- **Outils qui visent dans la vue**, placés là où ils s’appliquent :
  - « Viser une cible » dans la section d’un spot ou d’un projecteur ;
  - « Relier dans la vue » dans la section Signaux ;
  - « Placer le départ du robot » dans le panneau de la salle (rien de sélectionné).
- **Navigation** (en bas à droite) :
  - un cube suit l’orientation de la caméra. Un clic sur une face donne la vue de ce côté : Dessus, Sud (« Face »), Est, Nord, Ouest. Glisser le cube fait tourner la vue autour du point regardé ;
  - à gauche du cube, le curseur vertical du zoom : vers le haut, la caméra se rapproche (jusqu’à 0,4 m ; en bas, 60 m pour les grands plans d’étage) ;
  - à droite du cube, le curseur vertical de la hauteur de la caméra (sol → plafond).
  Les six boutons qui étaient sous le cube (tourner de 45°, incliner, vue d’ensemble, robot) sont retirés : le cube, la souris et le clavier font la même chose.
- **Mesures en option** : le compteur (images par seconde, appels de rendu) n’apparaît que si « Afficher les mesures » est coché dans Réglages. En édition, il passe en haut à gauche, sous la barre de réglages.
- **En jeu**, seule la vue du jeu reste, sur toute la largeur. L’objectif de la scène apparaît quelques secondes en bandeau. Une salle créée dans le Studio garde son propre message.
- **Icônes** : SVG en ligne (`apps/icons.ts`), sans police ni fichier à charger. Elles prennent la couleur du bouton.

Le **plan 2D** n’est plus un onglet séparé : « Plan 2D et fichiers » (fenêtre « Charger ») ouvre la salle en cours dans le plan 2D (GLB, packs Blender) et « Revenir au Studio 3D » la rapporte dans l’éditeur 3D. Les deux outils travaillent sur le même monde.

## Responsabilités des panneaux

Audit du 2026-12-01. Chaque panneau a une seule responsabilité.

| Panneau | Rôle | Contenu |
|---|---|---|
| Gauche | **Choisir et ajouter** | Onglet Catalogue : ajouter un élément, en le glissant dans la vue ou d’un clic (posé au centre ou à la place libre la plus proche). Onglet Arborescence : choisir un objet, le lier, régler la Lumière globale, rechercher dans la salle, masquer. On choisit aussi un objet d’un clic dans la vue |
| Droite | **Régler** la sélection, ou la salle si rien n’est choisi | Pour un objet, dans l’ordre : Nom et type en clair, Apparence, Fonctionnement (réglages du type, connexions de l’objet), Lecture (E, repliée), Place et taille (repliée). Une section sans rien pour l’objet n’apparaît pas. Pour la salle : son résumé, « Réglages niveau… » et « Câblage de la salle » (replié). Annuler/rétablir sont dans l’en-tête, à côté du nom de la scène ; les actions sur la sélection et les pas Grille et Rotation dans la barre en haut de la vue ([docs/25](25-inspecteur-apparence.md), [docs/34](34-inspecteur-contextuel.md)) |

Ce qui a changé :

- **Matériaux et textures importées** : ils ne sont plus dans le catalogue, qui ne contient que des éléments à ajouter. Le matériau se règle sur la sélection, dans l’inspecteur, à la face cliquée ou sur toutes les faces, avec texture en vignettes, teinte, motif, rotation, rugosité, émission et métal. Une texture importée rejoint aussitôt les choix de l’inspecteur. Un PNG importé est gardé en WebP sans perte quand c’est plus léger (mêmes pixels, vérifiés) ; dans le fichier pour le jeu, une image de plus de 1024 px est réduite à 1024 px, proportions gardées, et le message d’export la nomme pour vérifier sa lisibilité ([ADR 0099](adr/0099-textures-webp-sans-perte-et-taille-jeu.md)).
- **Ajout** : la liste « Élément / Ajouter au centre de la vue » a quitté l’inspecteur. Un clic dans le catalogue fait la même chose, avec la recherche et les vignettes. Si le centre est occupé, l’élément est posé à la place libre la plus proche.
- **Choix de l’objet** : d’un clic dans la vue, ou dans l’arborescence (avec « Rechercher dans la salle »). La liste déroulante « Entité » est retirée.
- **Inspecteur adapté à l’objet** (`content/inspector-profile.ts`, pur et testé) :

| Objet | Apparence | Connexions |
|---|---|---|
| Mur, sol, plafond, bloc, plaque | Matériau texturé par face (le champ Couleur disparaît une fois le matériau posé) ; finition repliée | non |
| Meuble ou décor du kit | Couleur seulement ; l’info-bulle d’« Apparence » explique que le modèle du kit est gardé (un matériau le remplacerait par une boîte) | non |
| Mécanisme (interrupteur, porte, levier…) | Couleur seulement | oui, celles de l’objet |
| Rampe, escalier | Couleur (les marches du kit restent) | non |
| Affichage (texte, symbole, image, œuvre, document) | Contenu de l’affichage ; couleur pour un texte ou un symbole | oui (sortie « visible ») |
| Lampe, spot | Aucune : la section Éclairage règle couleur et intensité | oui |
| Rien | Résumé de la salle, câblage de la salle replié ; pas de champs d’objet | — |

- **Défaut corrigé** : la case « Plateau et pieds : le robot passe dessous » s’affichait pour tous les objets. Une règle CSS plus spécifique annulait l’attribut `hidden`.

## Plan d’étage

« Plan » (en-tête), « Plan d’étage… » (dans « Nouvelle scène ») ou le panneau de la salle en édition ouvrent une fenêtre avec un plan 2D sur une grille de 10 cm à 1 m. Décision : [ADR 0019](adr/0019-plan-d-etage.md).

Un bouton par chose à créer, la Main pour modifier ([étude](24-outils-plan-2d.md) § 3) ; ce qui se règle apparaît dans une **barre contextuelle** à côté de la sélection. Les gestes sont lus par `content/floor-plan-ops.ts` (`interpretStroke`), chaque outil ne garde que les siens.

| Outil | Touche | Geste | Résultat |
|---|---|---|---|
| **Pièce rectangle** | <kbd>R</kbd> | Glisser dans le vide | Une pièce (1 à 100 m de côté), calée sur la grille |
| | | Glisser en partant d’un mur vers l’extérieur | Une pièce collée à ce mur (mur partagé) |
| | | Glisser de l’intérieur d’une pièce vers l’extérieur | La pièce s’agrandit de ce rectangle |
| | | Glisser de l’extérieur (ou d’un mur) vers l’intérieur | Le rectangle est retiré de la pièce : une entaille. Refusée si la pièce était coupée en deux |
| **Murs** | <kbd>M</kbd> | Clic dans le vide, puis un clic à chaque angle | Une pièce de toute forme à murs droits (L, T, U…). Les côtés suivent X ou Z ; le premier point, un double-clic ou <kbd>Entrée</kbd> ferment la pièce ; <kbd>Échap</kbd> retire le dernier angle |
| | | Tracer d’un mur à l’autre à travers une pièce | Une cloison : la pièce est divisée en deux |
| **Pilier** | <kbd>I</kbd> | Clic dans une pièce | Un pilier du sol au plafond (côté réglable de 10 cm à 2 m), refusé contre un mur ou hors pièce. Aperçu vert ou rouge sous le pointeur |
| **Portes et ouvertures** | <kbd>O</kbd> | Clic sur un mur entre deux pièces | Une ouverture du type et de la largeur choisis |
| | | Glisser le long d’un mur | Une ouverture aussi large que le geste |

Une pièce de forme est faite de plusieurs rectangles (`parts`) : aucun mur entre eux, un sol et un plafond par rectangle. Les murs restent droits et suivent X ou Z, car le moteur n’a que des collisions alignées sur les axes : les murs en biais attendent les boîtes orientées (S6).

Avec « Portes et ouvertures », l’ouverture suit le pointeur sur les murs avant le clic. Pendant un geste, l’aperçu est vert s’il est possible, rouge sinon, avec la raison écrite à côté. Les touches <kbd>1</kbd> à <kbd>5</kbd> changent le type d’ouverture :

| Type | Largeur × hauteur par défaut | En 3D |
|---|---|---|
| Passage | 0,9 × 2,1 m | ouverture et linteau |
| Porte (monte) | 0,9 × 2,1 m | battant qui monte à l’approche du robot (ou sur un signal) |
| Porte coulissante | 1,2 × 2,1 m | battant qui glisse le long du mur, à l’approche du robot (ou sur un signal) |
| Arche | 2 m, jusqu’au plafond | sans linteau |
| Passage bas | 0,6 × 0,55 m | le robot (38 cm) passe dessous |

**Portes automatiques** : « S’ouvre à l’approche du robot » est coché par défaut. Le plan pose devant la porte un volume de déclenchement (`plan-zone-<ouverture>`, 0,9 m de chaque côté) relié au battant. Décochée (dans la barre de l’outil ou dans la barre contextuelle de la porte), la porte attend un signal à câbler dans l’éditeur.

- **Main** (<kbd>V</kbd>) :
  - clic sur une pièce, un mur, une ouverture ou un pilier ;
  - glisser un pilier : il se déplace dans sa pièce (refusé contre un mur) ;
  - glisser une pièce : ses ouvertures et ses piliers la suivent ;
  - glisser un mur : la surface qu’il balaie passe d’une pièce à l’autre (1 m au moins), et ses ouvertures restent dessus. Sur une pièce de forme, seul ce mur bouge ;
  - glisser une ouverture : elle glisse le long de son mur ;
  - <kbd>Suppr</kbd> supprime la sélection. Supprimer un mur réunit ses deux pièces, quelle que soit leur forme ; les ouvertures entre elles disparaissent.
- **Barre contextuelle** :
  - pièce : nom, thème, lumières, « Plus… » (matériau et teinte du sol, du plafond et des murs), supprimer ;
  - ouverture : type, largeur, hauteur, « S’ouvre à l’approche » (portes à battant), supprimer ;
  - pilier : côté, supprimer ;
  - mur : position au centimètre, supprimer (réunit les pièces).

  Les thèmes sont Bureau, Couloir, Salle de réunion, Pause et cuisine, Local technique, Laboratoire, Réserve et Salon.
- **Navigation** :
  - molette : zoomer autour du pointeur ;
  - clic droit, clic du milieu ou <kbd>Espace</kbd> + glisser : déplacer la vue ;
  - <kbd>F</kbd> ou « Tout voir » : cadrer tout le plan.
- **Annuler / Rétablir** : <kbd>Ctrl</kbd>+<kbd>Z</kbd> / <kbd>Ctrl</kbd>+<kbd>Y</kbd>, un geste par pas. <kbd>Échap</kbd> annule le geste en cours, puis la sélection.
- **Battants de porte** : un battant (`plan-door-<ouverture>`) se relie dans l’éditeur à un interrupteur ou un terminal (Signaux). Ses réglages et ses liaisons sont conservés quand le plan est réappliqué. Si l’ouverture redevient un passage, les liaisons qui le visaient sont retirées.
- **Volets** (boutons à droite de la barre d’outils, le volet s’ouvre à gauche du plan) :
  - **Styles** : les huit thèmes en vignettes (sol, murs, plafond, style de lumière). Ils s’appliquent à la pièce choisie, sinon à toutes. « Avec les lumières du style » ajoute des lumières au plafond, en plafonniers, ampoules ou réglettes selon le thème : une pour 9 m² environ, en grille complète, 1 à 6 par rectangle ;
  - **Lumière** : lumière ambiante du niveau (0 à 2), ombres projetées (une lumière par pièce les demande), éclairer toutes les pièces ou retirer les lumières ;
  - **Paramètres** : hauteur sous plafond (2 à 8 m), épaisseur des murs, grille.
- **Nom de la salle** : au pied de la fenêtre.
- **Modèles** (cinq dans l’en-tête, chacun valide, thématisé et éclairé) : Pièce simple 6 × 5 m ; Étage de bureau (couloir de 16 m, quatre bureaux, salle de réunion, salle de pause, réserve, sept ouvertures dont deux portes automatiques) ; Appartement (entrée, séjour, cuisine, chambre, salle d’eau) ; Laboratoire (sas, laboratoire, local technique, portes coulissantes) ; Hall à piliers (hall de 12 × 8 m à six piliers, réserve, bureau). Un modèle remplace le plan, en une étape d’annulation.
- **Contrôle** : les problèmes s’affichent en clair (chevauchement, porte vers l’extérieur ou dans un angle…), avec le nombre d’éléments de structure sur 110.
- **Créer la salle** construit une nouvelle salle et l’ouvre en édition. **Appliquer à la salle en cours** reconstruit murs, sols, plafonds, piliers, lumières et portes en gardant le contenu (Ctrl+Z pour revenir). Une porte que l’auteur a câblée à un signal le garde.

Le profil graphique n’allume que quelques lumières à la fois. Les lumières de l’auteur gardent leur place. Celles du plan vont à la pièce du robot (à celle de la caméra dans l’éditeur), puis aux plus proches, sans recompiler de shader ([ADR 0024](adr/0024-lumieres-du-plan-qui-suivent-le-robot.md)). Les autres gardent leur luminaire allumé.

Dans une salle construite avec le plan, chaque lampe n’éclaire que sa pièce : sa lumière ne traverse pas les murs, ni les ouvertures. Pour éclairer deux pièces, il faut une lampe dans chacune ([ADR 0022](adr/0022-lampes-limitees-a-leur-piece.md)).

Dans l’éditeur 3D, murs, sols, plafonds, linteaux, piliers, lumières et portes du plan sont verrouillés : pas de poignées, pas de glisser, et les champs de position, Supprimer et Dupliquer sont grisés. Leur apparence reste réglable. Dans l’arborescence, la croix de déplacement barrée et grisée, à côté de l’œil, signale un objet verrouillé : un clic le **débloque** (par exemple un plafond pour changer sa hauteur à la main), un autre le rebloque. Sur une pièce, elle débloque toute sa structure. Le déblocage dure le temps de la session d’édition ; réappliquer le plan reconstruit la structure. L’œil de chaque ligne masque un objet dans l’éditeur seulement, et « Masquer les plafonds » les masque tous, avec ce qui y est accroché.

## Modèles de salle

Salle vide, Laboratoire technique, Atelier industriel, Laboratoire optique, Bureau, Salle de pause, Salon, Réserve (`content/room-templates.ts`). Les modèles fermés ont une lumière principale zénithale douce (ombres portées mises en cache) et des ombres de contact ; le laboratoire optique reste sombre. Le modèle se choisit par sa vignette 3D (rendue avec le kit du jeu à l’ouverture du formulaire, sans plafond ni murs proches) ; la liste déroulante reste disponible au clavier. Ce sont des pièces fermées, sans fenêtres, indépendantes les unes des autres. Les dimensions vont de 2 à 6 m de côté et de 2 à 3 m de haut. Le mobilier est placé par rapport aux murs : un test vérifie que chaque modèle est valide et sans chevauchement de 3 à 6 m. Une fois créée, la salle reste entièrement modifiable : matériaux, cloisons, obstacles, portes, départ du robot, éclairages.

## Catalogue et placement

Le catalogue est **compact** ([docs/engine/31](engine/31-catalogue.md), [ADR 0069](adr/0069-catalogue-compact.md)). Son rangement est une donnée (`content/catalog-sections.ts`) : des **familles** en pastilles, des **sections repliées** avec leur compteur, une vignette par **groupe de variantes**.

| Famille | Sections |
|---|---|
| Construction | volumes et sols, structure, tuyaux, gaines et câbles |
| Portes | battantes, coulissantes, qui montent, trappes et barrières, encadrements et passages |
| Commandes | boutons, leviers et manivelles, claviers et terminaux, plaques et zones, caméras et capteurs, haut-parleurs, objets à prendre et socles |
| Logique | portes logiques, mémoire et temps, nombres, voyants |
| Lumière, optique | éclairage, miroirs, lentilles et filtres, banc optique, rayons et détecteurs |
| Indices | indices, signalétique, tableaux et calendriers |
| Décor | par pièce : partout, bureau, archives, accueil, cuisine et pause, laboratoire, infirmerie, sanitaires, dortoir, atelier, électricité et machines, robotique, serre, sécurité, extérieur, abandon |
| Assemblages | portes prêtes, énigmes de porte, optique, ateliers et parcours |
| Mes modèles | modèles importés de Blender, avec la vignette de l’importateur ([docs/37](37-modeles-importes.md)) ; pastille absente sans modèle |

Fonctionnement du panneau :

- **Décor** : une seconde rangée de pastilles filtre par fonction (meubles, rangement, appareils, petits objets, plantes, au mur, au plafond, au sol). Les sections qui ont des résultats s’ouvrent seules.
- **Vignettes** : 48 px, nom court dessous, nom complet en info-bulle.
- **Variantes** : un badge « +N » déplie les variantes d’une vignette.
- **Recherche** : elle porte sur toutes les familles et montre chaque variante qui correspond.

Les portes, commandes, claviers et haut-parleurs du kit **fonctionnent dès l’ajout**. Leur apparence se change ensuite dans l’inspecteur (« Modèle » : variantes, puis modèles compatibles), et une porte y règle ses gonds ou sa course. Les matériaux ne sont pas des éléments à ajouter : ils se règlent dans l’inspecteur.

Le placement (`runtime/placement.ts`) détecte la face visée et sa normale, en utilisant les boîtes de collision : le dessus d’une table compte comme une surface. Chaque élément suit une règle de pose :

| Règle | Éléments | Comportement |
|---|---|---|
| Sol | caisses, mobilier, objets, mécanismes au sol | posé sur une face horizontale, aligné sur la grille |
| Mur | grille de ventilation, clavier, panneau, ventilateur, échelle, vanne | collé à la paroi, quart de tour pour faire face à la pièce |
| Plafond | plafonnier, chemin de câbles, poutrelle | sous une face tournée vers le bas |
| Partout | interrupteur, voyant, marquage, spot, capteur de lumière | suit la face visée ; un marquage prend son orientation |
| Prefab | assemblages câblés | posé sur une face horizontale |

L’aperçu est vert quand la pose est valide, rouge en cas de chevauchement d’un solide ou de surface interdite. Un clic sur un élément du catalogue le pose au centre de la vue, ou à la place libre la plus proche (anneaux de 40 px autour du centre).

## Apparence d’une face

**Panneau du joueur et lecture** : l’inspecteur d’une manivelle ou d’un levier montre son panneau tel que le joueur l’ouvrira avec E (cadran ou arc de crans). Les crans du levier s’y éditent en degrés (« −40 ; 0 ; 40 »). La section repliée « Lecture (E) » règle le titre, le texte et l’image que le joueur lit en gros plan (champ `inspect`, schéma v6) ; elle s’ouvre d’elle-même pour un objet qui a déjà une fiche, et n’existe pas pour la structure du plan ni pour les lumières. Chaque champ s’applique en le quittant. Voir [Interactions focalisées](22-interactions-focalisees.md).

Un clic sur un objet dans la vue choisit aussi la **face cliquée** : la section « Apparence » de l’inspecteur l’affiche (Faces = cette face), et la face est entourée en vert dans la vue. Matériau (vignettes), couleur du matériau (la teinte ; sans matériau, seule la couleur du corps s’affiche), placement « Motif répété » (taille du motif, rotation) ou « Image ajustée à la face » (exclusifs), rugosité, émission, métal, couleur du corps et marquages s’appliquent **dès le changement**, sans bouton (une étape d’annulation chacun). « Toutes les faces » règle l’objet entier. « Placer la texture… » ouvre la fenêtre de placement : la face vue de l’extérieur avec sa texture, une image qui remplit la face ou un motif répété, décalage (glisser), échelle (molette, deux axes), angle libre, miroir, et « Remplir la face », « Ajuster sans déformer », « Centrer », « Pavage du matériau » ; « Appliquer » fait une étape d’annulation (`uv`, schéma v8). Vingt-quatre matériaux procéduraux, dont linoléum, terrazzo, tôle ondulée, métal rouillé, sol caoutchouc, pierre de taille, tissu acoustique et tôle perforée. Rugosité, émission et métal sont des curseurs repliés sous « Finition », qui montrent la valeur réelle (celle du matériau, notée « (matériau) », ou la vôtre), avec leur explication en info-bulle ; « Valeurs du matériau » les rétablit. Le nom (en tête de l’inspecteur), l’emplacement et la taille s’appliquent en quittant le champ ou avec Entrée ; « Place et taille » est repliée et résume la taille sur sa ligne de titre ; « Garder les proportions » relie deux ou trois axes. L’état replié ou ouvert de « Finition », « Place et taille » et « Câblage de la salle » est retenu par le navigateur.

## Panneau droit contextuel

Le panneau droit regroupe, de haut en bas ([docs/34](34-inspecteur-contextuel.md)) : le nom et le type en clair (« Interrupteur », « Affichage · document », « Décor du kit · Table »), l’apparence, puis dans « Fonctionnement » les **réglages de la sélection adaptés à son type** (`apps/object-panel.ts`) et ses **connexions**, la lecture (E) et la place et la taille :

| Type sélectionné | Fonctionnement |
|---|---|
| Rien | Résumé de la salle (taille, nombre d’objets), « Réglages niveau… », « Câblage de la salle » replié : chaque liaison par le nom de ses deux objets, supprimable (×), un nom choisit l’objet |
| Affichage (texte, symbole, image, œuvre, document) | Visibilité (toujours, lampe du robot, lampe de la salle), indice nécessaire, écran de superposition (image attendue, calage, à travers les miroirs). Le contenu (liste Contenu ; texte sur 4 lignes de 40 caractères avec styles prêts Peint, Panneau, Danger, Étiquette, Plaque gravée, Écran, puis police, alignement, gras, taille et plaque de fond, schéma v15 ; œuvres et cadres en vignettes ; document et son style Note ou Panneau ; côté affiché) est dans « Apparence », avec la couleur du texte ou du symbole |
| Lampe, spot | Éclairage : intensité, portée, angle, température en vignettes, allumée au départ, ombres fonctionnelles (aperçu immédiat), type (ponctuelle ou spot), luminaire, direction et inclinaison du spot (réglages fins), viser |
| Console AGI-R | Allumée au départ, visage de repos, accueil, visages possibles en vignettes (compteur sur 16), disquettes acceptées |
| Disquette | Étiquette, type, puis les champs du type (capacité, photo, texte, image), réaction de la console, emportée d’une salle à l’autre |
| Terminal | Question, réponses acceptées (une ligne chacune, ×, « + Ajouter »), indice, « Tester une réponse » (verdict du jeu : acceptée, ancien code Ghost Protocol, refusée) ; Ghost Protocol replié |
| Porte, sortie, interrupteur, bouton temporisé, objet à collecter, socle, bloc, plaque de poids | Fiches typées ; « S’ouvre quand : … » (porte), « Se déverrouille quand : … » (sortie verrouillée) |
| Levier, manivelle | Champs du type et panneau du joueur : aperçu ; pour le levier, un cran choisi dans l’aperçu se règle au curseur, « + Cran après celui-ci », « Retirer ce cran », ou tous les crans saisis en degrés |
| Capteurs, optique, logique, ascenseur, coulisse, compteur… | Champs décrits par `content/mechanism-fields.ts` : libellés français, angles en degrés, parts en %, réglages fins repliés ; ouverture d’une coulisse comme une porte, ordre d’une séquence (+ A, + B, + C), grille cliquable d’une matrice photosensible. Rien pour ET, OU, NON, XOR, voyant et plaque de présence, que leurs connexions suffisent à régler |
| Mur, sol, décor | Pas de section Fonctionnement |

**Connexions** (seulement pour ce qui a une entrée ou une sortie ; la fiche reprend la ligne utile : « S’ouvre quand », « S’allume quand », « Monte quand », « Suit l’angle de »…) : chaque entrée avec sa source ou une liste « commandée par » des sorties du même type ; la sortie avec ses destinations et une liste « Relier la sortie à » des entrées libres compatibles ; « Relier dans la vue ». Les liaisons portent des oui/non ou des nombres (un levier ou une manivelle envoie son cran, [docs/35](35-signaux-crans-et-nombres.md)) ; une entrée oui/non propose aussi « *Levier* au cran… », qui ajoute et relie un comparateur. Une pièce qui bouge (miroir, lentille, coulisse, diaphragme, transmission) a sa fiche « Positions » : régulières ou une valeur par cran, ou « Suivre les crans du levier ». Les autres objets sont nommés, jamais par leur identifiant ; un nom choisit l’objet.

**Config Mesh** ([ADR 0079](adr/0079-config-mesh.md), `apps/mesh-panel.ts`) : section repliable juste avant « Apparence ». Elle dit ce qu'est l'objet pour chaque sous-système et n'affiche que les réglages de son type :
- **Type de mesh** : visuel uniquement (gris), collision simplifiée (vert), collision géométrique (bleu), volume déclencheur (jaune).
- **Collision LOD** : primitive, primitives combinées, enveloppe convexe, mesh simplifié, mesh précis ou automatique. Les trois derniers sont cuits en 12 boîtes au plus depuis le maillage du kit.
- **Verrouillage du LOD** (cadenas) pour un objet critique d'une énigme.
- **Poussable par R-01** (case du groupe Interaction, POUSSE-1) : le décor devient un bloc poussé, et revient décor décoché. Proposée aussi pour un petit objet du kit posé sans collision (cône, extincteur, pots, chaises… : `src/content/push-presets.ts`), qui devient solide avec sa matière et sa masse réelles et tombe d'un rebord. Sinon, **Comportement physique** est lu seulement : statique, dynamique ou cinématique (quand un mécanisme ou une animation le déplace).
- **Collisions** avec le robot et avec la caméra.
- **Interaction** : saisissable par la pince, ce que le robot en fait.
- **Lasers et projecteur** : « Arrête la lumière ».
- **Éclairage et ombres** : projette, reçoit.
- **Mesh visible en jeu**.
- **« Voir les collisions »** : boîtes testées par le moteur dans la vue.

Avec plusieurs objets choisis (Maj+clic, ou la flèche d'une salle dans l'arborescence), un réglage s'applique à tous ceux qui l'acceptent, en une seule étape d'annulation. Un LOD verrouillé n'est jamais changé. Scène : `?page=studio&scene=config-mesh`.

Chaque changement s’applique seul (au changement, ou en quittant un champ de texte), passe par la validation du schéma et crée une étape d’annulation : il n’y a plus de bouton « Appliquer ». Un contrôle en cours d’utilisation garde son panneau.

## Arborescence et liaisons (assemblage)

**Robot en tête** : la première ligne est « Robot R‑01 · Départ », avant la lumière globale. Un clic arme l’outil « Placer le départ du robot » : le clic suivant dans la vue pose son point de départ.

**Tout est rangé par salle**, sous le robot et la lumière globale. Une salle sans plan d'étage est un seul groupe, ouvert par défaut et repliable. Avec un plan d'étage, voir ci-dessous ; ce qui est hors des pièces va dans « Hors des pièces ». Devant chaque nom, une **marque du type de mesh** (gris, vert, bleu, jaune, voir « Config Mesh ») suit chaque changement. La **flèche** d'une salle sélectionne tout ce qu'elle contient.

**Par pièces** (salle construite avec le plan d’étage, `content/room-groups.ts`) :
- chaque pièce est un nœud qui regroupe son sol, son plafond, les murs qui ne donnent que sur elle et tout ce qui s’y trouve (rattaché à son support, sinon selon sa position) ;
- les murs et linteaux entre deux pièces sont dans « Murs partagés » ;
- l’**œil** d’une pièce la masque entière dans l’éditeur (le jeu la garde), et l’œil d’un objet masque aussi ce qu’il porte ;
- un clic sur le nom d’une pièce choisit son sol ;
- « Rechercher dans la salle » filtre par nom ou identifiant.


L’onglet « Arborescence » du panneau de gauche présente la salle comme l’arbre d’un logiciel de CAO : chaque objet sous ce qui le porte (Sol → Bureau → Note, Mur nord → Affiche, Plafond → Plafonnier), branches **repliées par défaut** ; la branche de l’objet actif s’ouvre d’elle-même. Clic : choisir ; Maj+clic : ajouter à la sélection (le dernier choisi devient l’objet actif).

- **Lier** : choisir l’objet à attacher, Maj+clic sur son support, puis **K** (ou « Lier (K) » dans l’inspecteur) : la sélection est attachée à l’objet actif. **Maj+K** (ou « Délier ») la détache.
- **Liaisons automatiques** : un élément déposé depuis le catalogue est lié à la surface où il est posé (table, mur, plafond) ; un prefab est lié par contact ; une salle sans liaison reçoit à l’entrée en édition l’arbre déduit des contacts (« Lier par contact » le refait pour les objets libres). Murs et dalles restent à la racine.
- **Effet** : déplacer ou tourner un parent (glisser, flèches, axes, alignement, inspecteur, quart de tour) emporte ses enfants autour de son centre ; dupliquer, masquer ou isoler un parent agit aussi sur ses enfants ; supprimer un parent libère ses enfants. Une rotation sur X/Z est refusée si un enfant est un mécanisme.
- Données : champ `parent` (identifiant), validé (parent existant, pas de boucle). Le jeu l’ignore : les positions restent dans le monde.

## Salles de présentation et stations

Le menu « Scène » propose d’abord les quatre démos joueur (ADR 0080), puis les salles de présentation fermées (une par famille de mécanismes), les bancs du Lab et la galerie du kit. Dans une salle de présentation, le menu « Station » place le robot devant un montage. Chaque porte s’ouvre dans une cellule aux murs pleine hauteur, surmontée d’un linteau. Les montages sans porte occupent une baie entre deux murs pleine hauteur. Chaque montage a son panneau d’instructions. Les anciens liens par mécanique ouvrent directement la bonne station.

## Couches de débogage

Retirées de l’interface le 2026-12-02 avec le panneau Tests ([ADR 0039](adr/0039-editeur-barre-de-reglages-et-outils.md)). Le moteur garde les couches (boîtes de collision, cônes des lumières, zones, optique : `session.setDebug`, chargées à la demande). Depuis le 2026-12-05, « Config Mesh » → « Voir les collisions » active les boîtes de collision (vertes ou bleues selon le type) et les zones (jaunes). De même, la pause et le pas à pas, la vérification et l’export du rejeu, les signaux en direct et la matrice de validation du Sandbox n’ont plus d’interface : leurs modules (`runtime/replay.ts`, `core/sandbox-check.ts`) restent testés en unitaire. La trace des signaux reste dans la page sans être affichée (`[data-trace]`, diagnostic des tests).

## Style de salle

Dans le panneau de la salle (aucun objet sélectionné), « Style de salle » propose cinq habillages : atelier industriel, laboratoire propre, chaufferie, archives et veille de nuit. « Appliquer le style » change en une étape le sol, les murs, le plafond, l’ambiance, la lumière principale et la couleur des lampes. Ctrl+Z annule. Le style ne touche ni aux mécanismes, ni aux liaisons, ni aux marquages, ni aux faces qui portent une image. La solution de la salle reste la même.

## Secret visuel en deux images

La fenêtre « Secret visuel… » est retirée du Studio : un secret visuel se monte maintenant avec les textures des objets. On importe les images A et B (fenêtre « Charger », « Textures importées »), puis on les pose comme matériau d’une face dans l’inspecteur. Le générateur (`content/visual-secret.ts`, partage aléatoire et moiré) et les scènes d’optique qui l’utilisent restent en place.

En jeu : photographier A en vue robot, se placer face à B à peu près à la même distance, puis projeter (P). La projection se cale sur l’écran et le code apparaît. Une image de la bibliothèque livrée (`img-…`) se choisit comme une texture dans « Apparence ».

## Outils de la vue et transformations sur trois axes

Une barre en haut à gauche de la vue choisit ce que fait le clic :

| Outil | Clic sur un objet | Glisser |
|---|---|---|
| Sélection | choisit l’objet et la face | dans le vide : tourne la vue |
| Déplacer (par défaut) | choisit | sur une flèche X (rouge), Y (vert) ou Z (bleu) : déplace la sélection le long de cet axe, sur la grille ; sur l’objet : le déplace au sol |
| Tourner | sur un anneau : quart de tour autour de son axe (Maj : sens inverse) | dans le vide : tourne la vue |
| Vue | rien n’est choisi | tourne la vue (Maj+clic choisit quand même) |

Les poignées gardent la même taille à l’écran et s’éclairent au survol. Les rotations restent des quarts de tour, que le moteur reproduit exactement (boîtes de collision alignées) : autour de la verticale pour tout objet ; autour de X ou Z (« Coucher ¼ X / Z ») pour le décor et les blocs sans mécanisme, dont la boîte, les matériaux par face et les boîtes de collision (tables) suivent. Un mécanisme reste debout : ses directions (porte, lumière, axe) ne tournent qu’autour de la verticale. Champ de salle : `tilt` [X, Z] en quarts de tour, appliqué après `yaw` (orientation Rz·Rx·Ry).

## Caméra d’édition

En mode Édition, la caméra n’est plus bornée par la pièce : elle tourne autour d’un point regardé, peut sortir de la salle, et les grands volumes situés entre elle et ce point (murs, plafond, grandes cloisons) sont masqués, avec ce qui y est accroché (vue « maison de poupée »). L’entrée en édition montre toute la salle en trois-quarts.

| Action | Souris / clavier | Barre de vue |
|---|---|---|
| Tourner autour | glisser (clic gauche) dans le vide | Angle (0 à 89°) |
| Déplacer la vue | clic droit ou milieu glissé, Maj+glisser, Z/Q/S/D (flèches sans sélection) | — |
| Rapprocher, éloigner | molette (pas proportionnel à la distance) | Distance (0,4 à 18 m) |
| Monter, descendre le point regardé | — | Hauteur (du sol au plafond) |
| Vues prêtes | — | Dessus (plan), ¾, Face, Robot (autour du départ) |

Les objets masqués par la coupe ne se sélectionnent pas et ne reçoivent pas les dépôts : le clic atteint ce qui est derrière. « Jouer » rétablit la caméra à la troisième personne derrière le R‑01.

**Repère de rotation** (`rendering/editor-pivot.ts`) : il marque le point autour duquel la caméra tourne.
- Il est formé d'une petite croix aux couleurs des axes avec un point clair. Quand le point est en hauteur, un pointillé descend jusqu'à ce qui est dessous et finit sur un petit anneau au sol.
- Il garde la même taille à l'écran et reste visible derrière les objets, en transparence.
- Il apparaît pendant que la caméra bouge (glisser, déplacement, molette, clavier, barre de vue, cube, cadrage) et disparaît environ 1 s après le dernier mouvement.
- Le premier bouton de la barre au-dessus de la vue (« Pivot de la caméra ») le masque ou le remet. Ce choix est gardé par le navigateur.
- Il ne demande aucune image de plus pendant le mouvement, et une seule pour disparaître. Le joueur ne le voit jamais.

## Signaux dans la vue

En mode Édition, chaque liaison est dessinée comme un fil, orange à la source et cyan à la destination, visible à travers les objets ; masquer un objet masque ses fils. « Relier dans la vue » part de l’objet sélectionné (il doit émettre un signal) : le clic suivant sur un récepteur crée la liaison vers sa première entrée libre du même type (tout-ou-rien ou angle). Les refus sont expliqués : objet sans sortie, récepteur sans entrée, type incompatible, entrées toutes reliées, objets déjà reliés (`content/room-edit.ts`, `proposeLink`). La liste « Signaux » de l’inspecteur reste disponible pour choisir une entrée précise.

## Alignement

`arrange` (moteur ; plus de commande dans la barre depuis l’ADR 0039) déplace la sélection sans la tourner (`runtime/placement.ts`, `arrange`) : côtés ou centres alignés en X ou en Z sur l’objet actif (le dernier sélectionné), centres répartis régulièrement (trois objets ou plus), pose sur la surface située dessous (sol, dessus de table, pile : le plus bas d’abord), et collage contre la paroi la plus proche. Les boîtes utilisées sont les boîtes de collision. Le résultat est refusé s’il fait chevaucher un solide ; la sélection multiple est conservée pour enchaîner les alignements. Une seule étape d’annulation.

## Sélection par images

L’inspecteur double chaque liste visuelle d’une grille de vignettes (`apps/image-picker.ts`) : matériaux de face, symboles de marquage, œuvres et cadres. Un clic choisit l’option et l’applique aussitôt (une étape d’annulation) ; la liste reste la référence pour le clavier et les tests. Les modèles de salle, les visages de la console, les œuvres, les cadres et les températures de lampe de la fenêtre de réglages utilisent le même principe.

Matériaux par face (schéma v4, champs facultatifs) : `rotation` 0/90/180/270° (rotation des UV), `roughness` 0–1 (vide : valeur du matériau), `emission` 0–2 (la texture devient lumineuse : écrans, panneaux rétroéclairés), `metalness` 0–1 (métal : reflète l’environnement quand la salle active les reflets). Les faces de même réglage partagent un matériau et restent fusionnées ; la texture est partagée par tous les réglages d’un même matériau. Matériaux procéduraux : 16, dont moquette, papier peint rayé, plâtre lisse, damier, dalles de faux plafond et marbre.

## Manipulation

| Réglage | État |
|---|---|
| Grille de position | 1 cm, 5 cm, 10 cm, 25 cm, 50 cm, 1 m, libre |
| Grille de rotation | 90° ; 1°, 5°, 15° et 45° désactivés tant que les collisions orientées n’existent pas |
| Hauteur | champ Y, <kbd>Page↑</kbd>/<kbd>Page↓</kbd> d’un pas de grille ; la pose depuis le catalogue suit la surface |
| Cible | « Viser une cible » : spot ou projecteur sélectionné, puis clic sur un point de la vue |
| Départ du robot | « Placer le départ du robot », puis clic sur une surface horizontale |
| Sélection | simple (clic, liste), multiple (<kbd>Maj</kbd>+clic) : le groupe se déplace, tourne, se duplique et se supprime en une seule commande annulable |
| Visibilité | Masquer (<kbd>H</kbd>), Verrouiller (<kbd>L</kbd>), Isoler (<kbd>I</kbd>), Tout afficher : états d’édition, jamais enregistrés dans la salle ; un objet masqué ou verrouillé ne se sélectionne plus dans la vue |
| Référentiel, pivot | global, centre de la boîte de collision ; local et pivots d’ancrage : phase S2 |

## Composants proposés et contrats du moteur

| Famille proposée | Contrat existant | État |
|---|---|---|
| Transform | `position`, `size`, `yaw` (quarts de tour) | ✅ |
| Collider | `solid`, `colliders` (boîtes composées) | ✅ AABB ; OBB à faire |
| Grabbable | `grippable` (pince du R‑01) | ✅ |
| Pushable | mécanisme `push-block` | ✅ |
| Rotatable | `crank`, `lever`, `gear`, `mirror` (axe X/Y/Z) | ✅ |
| Switch | `switch`, `counter`, `timed-button` | ✅ |
| Receiver | `receiver`, `light-sensor`, `photo-reader`, `facing-sensor` | ✅ |
| Emitter | `projector`, `light` | ✅ |
| Reflector | `mirror` | ✅ |
| Projector | `projector` (faisceau), projecteur photo du R‑01 | ✅ |
| Trigger | `plate`, `weight-plate`, `facing-sensor` | ✅ (zones libres à faire) |
| Timer | `signal-timer`, `tick-delay`, `timed-button` | ✅ |
| Animation | `door`, `slider`, `elevator` | ✅ mouvements prédéfinis ; trajectoires libres à faire |
| Collectible | `item` (dont disquettes) | ✅ |
| Audio | sons synthétisés par type de mécanisme (commandes, portes, sorties, plaques, socles, terminaux, détecteurs, ascenseurs, photo) | ✅ automatiques ; sons et ambiances propres à une salle à faire |
| Terminal | `terminal` (questions), `ai-console` (console AGI-R) | ✅ |

Tous les mécanismes du moteur sont accessibles depuis le catalogue, avec des réglages par défaut valides : leviers, manivelles, engrenages, coulisses, boutons temporisés, compteurs, blocs poussables, plaques, sortie, portes logiques, mémoires, minuteries, séquences, miroirs, projecteurs, détecteurs, filtres, capteurs d’orientation, terminaux, modules, console AGI-R, disquettes.

Éléments demandés qui n’existent pas encore dans le moteur, et ne sont donc pas affichés : pistons, relais et connecteurs autonomes, lentilles réfractives, verre (transparence),  lumière directionnelle par salle.

## Phases

| Phase | Contenu | État |
|---|---|---|
| S1 | Interface unique, panneaux redimensionnables et masquables, catalogue en glisser-déposer avec aperçu, quatre modèles de salle, grilles fines, visée, départ du robot, matériau par face | ✅ livré |
| S2 | Réglages par type d’objet dans le panneau droit (affichages, lampes, console, disquettes, terminal, interactions, capteurs, optique, logique, salle, JSON), dimensions de la salle après création, catalogue en vignettes, affichages muraux, sélection multiple, masquer, isoler, verrouiller ✅ ; alignement, répartition, pose sur la surface dessous, collage à la paroi ✅ ; référentiel local et pivots ⬜ | 🟡 |
| S3 | Panneau Fichiers du Studio : ouvrir et exporter une salle JSON, seule ou avec ses images en un fichier (E7), textures importées et pack de textures, GLB de salle pour Blender, export du pack de kit, activation d’un pack de kit appliquée aussitôt et retour au kit procédural, import d’un GLB de salle remodelé dans Blender ✅ ; plan 2D dans le Studio, retrait de l’outil séparé ⬜ | 🟡 |
| S4 | Éclairage avec aperçu immédiat (intensité, portée, angle, température, ombres fonctionnelles) ✅ ; matériaux par face : rotation du motif par quart de tour, rugosité, émission, choix par vignettes appliqué au clic ✅ | ✅ livré |
| S5 | Composants ajoutables à une entité (Grabbable, Pushable, Trigger…) avec contrôle de compatibilité | ⬜ |
| S6 | Rotation libre du décor (angle quelconque, collisions en tranches) ✅ ; collisions orientées (OBB) pour les mécanismes et les objets couchés, éléments manquants du catalogue ⬜ | 🟡 |


## Extension proposée — Transmissions et énigmes méta (TR-01)

Statut : spécification uniquement, non implémentée. Contrat principal : [chargement adaptatif, extension TR-01](14-adaptive-loading.md#extension-proposée--transmissions-comme-support-dénigmes-tr-01-non-implémenté).

- Panneau dédié « Transmissions » : catalogue des textes, catégories, identifiants stables, groupes d'énigmes, index et identifiants d'archive visibles facultatifs, conditions de déblocage déclaratives, canaux de présentation (boot et archives), distinction fragments requis / optionnels.
- Association aux terminaux d'archives existants via des références de contenu et aux mécanismes via les ports/actions validés du runtime ; éviter toute logique spécifique à une salle dans le moteur.
- Aperçu du modal V5 avec sélection manuelle de message, simulation des conditions (avant/après déblocage), visualisation de l'ordre de reconstitution et test de l'accès à tous les fragments requis même avec un chargement instantané. Le mode test ne touche pas à la sauvegarde de campagne réelle.
- Catalogue de campagne partagé ; pour les salles autonomes, données locales exportables avec leurs dépendances. Export/import versionné, validation des références au chargement, édition annulable ; avertissement bloquant la publication si un fragment indispensable n'a pas de chemin d'accès garanti hors du chargement.
- Ne présenter ces capacités comme disponibles dans l'interface qu'après implémentation et qualification du moteur (TR-01a à TR-01d).

## Réglages niveau (2026-12-02)

Le bouton « Réglages niveau » de l'en-tête (édition) ouvre un modal d'au moins ¾ de la page, en onglets ([docs/33](33-modal-reglages-niveau.md), [ADR 0038](adr/0038-reglages-niveau-en-modal.md)) :

| Onglet | Contenu |
|---|---|
| Général | titre, identifiant, taille, plan d'étage, style de salle, résumé (objets, liaisons, lumières, textures). Le départ du robot se place dans la scène. |
| Ambiance | ciel et sol, soleils d'ambiance, soleil à ombre, ombres de contact, reflets ; vue en édition ; ombres par profil ; « Sources lumineuses de la salle… » (panneau flottant des lampes, qui remplace le bouton « Éclairage ») |
| Robot | capacités (Défaut, Dès le début, Par disquette, Désactivée) avec leur état au départ et les disquettes qui les accordent ; batterie et ses cinq consommations |
| Ghost Protocol | activation, message par défaut, terminaux de la salle, essai d'un code |
| Browser Protocol | messages de la console du navigateur et cookies « agi-r-… » à l'entrée ou sur un signal, en écriture seule ; « Émettre maintenant », cookies présents, effacement |
| Chargement | étiquette et messages du chargement de ce niveau, dès son premier chargement ; aperçu |
| Vérification | erreurs et avertissements, avec « Sélectionner » ou « Ouvrir l'onglet » |

Pied du modal : compteur de vérification, message de l'éditeur, « Aperçu dans la vue » (le modal devient un panneau latéral), « Tester le niveau », « Exporter… ». Ctrl+Z / Ctrl+Y annulent dans le modal. L'inspecteur sans sélection montre un résumé et « Réglages niveau… ».

### Historique : bouton « Niveau » (2026-12-01)

Le bouton « Niveau » de l'en-tête (édition) désélectionne tout et ouvre la section « Niveau » de l'inspecteur : taille, départ du robot, structure, style, ambiance, batterie, puis deux blocs.

- **Capacités du robot** : pour la lampe, le saut, l'appareil photo, le projecteur, le zoom, la pince, la mémoire photo et le carnet, « Défaut », « Dès le début », « Par disquette » ou « Désactivée ». « Par disquette » attend une disquette de type « Capacité » dont la « Capacité accordée » est réglée, insérée dans une console AGI-R qui l'accepte. Contrat : [docs/30 § 3 bis](30-parametres-niveau.md).
- **Ghost Protocol** : activation pour le niveau et message par défaut ; la liste des terminaux qui ont d'anciens codes. Les anciens codes se règlent dans l'inspecteur du terminal. Contrat : [docs/31](31-ghost-protocol.md).

Scènes Lab de référence : « Modules du robot : lampe et saut » et « Archives fictives : anciens codes ».

Proposition de regroupement de ces réglages dans un modal à onglets « Réglages niveau » (Général, Ambiance, Robot, Ghost Protocol, Browser Protocol, Chargement) : [docs/33](33-modal-reglages-niveau.md).
