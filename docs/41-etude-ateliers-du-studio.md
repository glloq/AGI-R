# 41 — Étude : découper le Studio en ateliers (construire, animer, automatiser, mettre en scène)

Date : 2026-12-04. Statut : **étude, en cours de réalisation**. Faits : AT-1 (barre du haut), AT-3 et l'essentiel d'AT-4 (atelier « Automatiser », [guide](42-guide-automatiser.md), [ADR 0071](adr/0071-atelier-automatiser.md)), AT-7 (actions du jeu dans « Automatiser », § 5.2), AT-8 à AT-11 (palette et blocs de temps, de mémoire, de nombres, état du jeu : [docs/43](43-etude-blocs-et-palette.md), [ADR 0072](adr/0072-blocs-de-temps-de-memoire-et-de-nombres.md)), AT-13 à AT-15 (clarté, phrase à plusieurs conditions, vue « Règles » : [docs/44](44-critique-automatiser.md), [ADR 0073](adr/0073-la-phrase-ecrit-des-blocs.md)). Le concepteur a demandé de continuer sans répondre point par point au § 8 : les recommandations y sont prises comme hypothèses de travail, et restent réversibles. Contrats que cette étude respecte sans les modifier : [03 Performance](03-performance.md), [10 Mécanismes](10-mecanismes.md), [20 AGI-R Studio](20-agir-studio.md), [35 Signaux en crans et nombres](35-signaux-crans-et-nombres.md), [39 Atelier d'animation](39-atelier-animation.md), ADR [0062](adr/0062-atelier-animation.md), [0063](adr/0063-blocs-logiques-en-coulisses.md), [0070](adr/0070-espace-de-travail-animer.md).

Nature de la comparaison du § 2 : elle vient de la connaissance de ces logiciels, pas d'essais refaits pour cette étude ni d'une recherche en ligne datée. Elle décrit des principes d'organisation stables, pas des versions.

## 1. La demande

Propositions du concepteur :

- un onglet ou un modal pour les **cinématiques caméra**, un autre pour la **logique des mécanismes** (automatisation « dans le style de Node-RED ») ;
- donc une **barre du haut réorganisée** : boutons plus petits, des icônes plutôt que du texte, « Tester » rangé avec les fichiers ;
- quatre entrées de création : **construction** (pièces, objets, styles, textures), **animation** (déplacements, changements d'état ou de texture), **automatisme** (déclenchement des actionneurs), **cinématique** (caméra, histoire, mini-scènes de présentation).

Deux questions : comment font les meilleurs logiciels de ce genre, et comment découper les responsabilités pour que l'édition — surtout l'automatisme, l'animation et la cinématique — soit la plus simple possible.

## 2. Comment font les logiciels de référence

| Logiciel | Comment il découpe le travail | Logique de jeu | Animation et cinématique | Ce qu'on en retient |
|---|---|---|---|---|
| **Blender** | Des *espaces de travail* en onglets en haut (modélisation, animation, montage…) : le même fichier, une autre disposition de fenêtres | — | Timeline et éditeur de courbes dans l'espace « Animation » | **Un document, plusieurs dispositions.** Changer d'onglet ne charge rien et ne perd rien |
| **Unreal Engine** | Des *modes* d'édition dans la barre du niveau ; des éditeurs à part pour chaque type de ressource | Blueprints : un graphe de nœuds, fils d'exécution et fils de données ; un graphe par niveau et un par objet | Sequencer : pistes par objet, une piste « coupes caméra » qui dit quelle caméra filme à quel instant | La cinématique est une **liste de plans** posée sur une timeline ; la caméra est un objet de la scène qu'on regarde à travers |
| **Unity** | Fenêtres ancrables, vue « Scène » et vue « Jeu » ; bouton Lecture au centre, toujours visible | Événements réglés dans l'inspecteur (« quand ce bouton est pressé → cet objet, cette action ») ; graphes visuels en option | Timeline pour les séquences, caméras virtuelles à priorités et transitions automatiques | Pour les cas simples, **relier dans l'inspecteur** suffit ; le graphe n'est pas obligatoire |
| **Godot** | Espaces 2D, 3D, Script en haut au centre ; lecture en haut à droite ; panneaux du bas (animation, sortie, débogueur) | *Signaux* : la liste des signaux d'un objet, « connecter à… » | Un lecteur d'animation qui pose des clés sur **n'importe quelle propriété** depuis l'inspecteur | Le panneau du bas change selon ce qui est sélectionné ; une clé se pose depuis la propriété elle-même |
| **Hammer (Source)** | Vues 2D et 3D, inspecteur d'entité | Entrées/sorties : « sortie de A → entrée de B, avec délai » ; des entités logiques (relais, compteur, comparateur) posées dans la carte | Scènes chorégraphiées dans un outil séparé | C'est le modèle actuel d'AGI-R (blocs logiques dans la salle). Sa faiblesse connue : **aucune vue d'ensemble** du câblage |
| **Éditeur de salles de Portal 2** | Un seul écran, bascule immédiate entre construire et jouer | « Relier à… » d'un objet à un autre, rien d'autre ; plusieurs sources = toutes requises | — | Pour une salle d'énigme, **le lien direct capteur → actionneur couvre la plupart des cas** |
| **LittleBigPlanet 2, Dreams** | Outils en jeu | Composants logiques câblés, rangés sur des **cartes repliables** qui n'encombrent pas le décor | Séquenceur : des bandes posées sur une ligne de temps ; caméras posées comme des objets | La logique se range **hors du décor** (nos « coulisses ») mais reste attachée à ce qu'elle commande |
| **Game Builder Garage** | Deux écrans : le jeu, et l'écran de programmation ; un bouton passe de l'un à l'autre | Nœuds reliés, entrées à gauche, sorties à droite, valeurs visibles pendant que le jeu tourne | — | **Voir les valeurs circuler** pendant le test est ce qui rend un graphe compréhensible |
| **Node-RED** | Une palette à gauche, des *flux* en onglets, un panneau de débogage à droite | Nœuds reliés de gauche à droite ; un nœud « injecter » pour tester, un nœud « déboguer » pour lire ; état affiché sous chaque nœud | — | Lecture **de gauche à droite**, un onglet par sujet, test par injection, état sous le nœud |
| **Domotique à règles** (automatisations « déclencheur, condition, action ») | Une liste de règles | Une phrase : *quand* ceci, *si* cela, *alors* ceci | — | La forme la plus lisible pour qui ne programme pas ; elle ne montre pas les enchaînements |
| **RPG Maker** | Carte, base de données, événements | Un événement = des conditions et une liste d'actions dans l'ordre | La mise en scène est la même liste d'actions (déplacer, attendre, afficher un texte) | Une mini-scène d'histoire s'écrit bien comme une **liste d'actions dans l'ordre** |

Constantes de ces outils :

1. **Un seul document, plusieurs vues.** Aucun ne fait de la logique ou de la cinématique une application séparée avec sa propre copie du niveau.
2. **« Jouer » est toujours au même endroit**, à un clic, quel que soit l'outil ouvert.
3. **La caméra est un objet** : on la pose, on regarde à travers, on la coupe avec une autre.
4. **Deux niveaux de logique** : un lien direct pour le cas simple, un graphe pour le reste — et le graphe montre des valeurs vivantes pendant le test.
5. **Les mots pour les lieux, les icônes pour les gestes.** Les onglets d'espace de travail gardent leur nom ; les actions répétées (ouvrir, enregistrer, annuler) sont des icônes.

## 3. Principes pour AGI-R

1. **Un atelier répond à une question.** Construire : *qu'y a-t-il dans la salle ?* Animer : *comment ça bouge ?* Automatiser : *quand et pourquoi ça se déclenche ?* Mettre en scène : *que voit et que comprend le joueur ?*
2. **Un atelier est une disposition de la même fenêtre** (ADR 0070) : même salle, même moteur, même annuler/rétablir, même sélection, une seule vue 3D. Ni modal — il cacherait la vue dont on a besoin pour viser une caméra ou repérer l'objet qu'on câble — ni page à part.
3. **Chaque donnée a un atelier qui l'écrit** (§ 4.3). Les autres la montrent en lecture, avec un lien « ouvrir dans… ».
4. **La sélection suit l'auteur.** Sélectionner une porte dans « Construire », passer à « Automatiser » : le graphe est centré sur la porte.
5. **Le cas simple en un geste, le cas complexe possible.** Un préréglage avant une timeline ; un lien direct avant un graphe ; une liste de plans avant des courbes.
6. **Un seul câblage.** Le graphe de l'atelier « Automatiser » est une *vue* des entités et des liens qui existent (ADR 0063 a écarté un second système). Ce qu'on y fait s'écrit dans `links` et dans les blocs logiques, rien d'autre.
7. **On débogue là où l'on écrit.** Valeurs des signaux sur le graphe pendant le test, « Pourquoi ? » au même endroit, signaux forcés.
8. **Pas de code dans les contenus.** Pas de nœud « fonction » à la Node-RED : seulement les blocs du registre.
9. **Coût nul pour le joueur et pour l'ancien PC.** Graphe et timeline en Canvas 2D, chargés à la demande ; aucune seconde vue 3D ; cadence inchangée.

## 4. Proposition

### 4.1 Barre du haut

Aujourd'hui (édition) : `AGI-R Lab · [titre ↶ ↷ · Charger · Exporter · Nouvelle scène] ……… Plan · Tester · Animer · Réglages niveau · ? · ⚙` — huit boutons à texte, deux lignes à 1 366 px de large.

Proposé :

```
┌─────────┬──────────────────────────────────┬──────────────────────────────────────────────┬───────────────┐
│AGI-R Lab│ Titre ↶ ↷ │ 📁 ⬇ ＋ │ ▶ Tester    │ Construire │ Animer │ Automatiser │ Mettre en  │ ▦  ☰   ?  ⚙ │
│         │   fichier, historique, essai     │                                      scène   │ outils de     │
│         │                                  │            les ateliers (des mots)           │ l'atelier     │
└─────────┴──────────────────────────────────┴──────────────────────────────────────────────┴───────────────┘
```

Réalisé par le lot AT-1, puis complété du troisième atelier (fenêtre de 1 366 px, en édition puis en jeu) :

![Barre du haut en édition](assets/studio/entete-edition.png)

![Barre du haut en jeu](assets/studio/entete-jeu.png)

- **Bloc fichier** : titre, annuler, rétablir, puis Charger, Exporter, Nouvelle scène en **icônes** (nom en info-bulle et pour les lecteurs d'écran), puis **Tester**, qui garde son mot et sa couleur : c'est le geste le plus fréquent, il ne doit pas se chercher. En jeu, ce bouton devient « Éditer » et les ateliers disparaissent.
- **Ateliers** : un sélecteur à segments, icône et mot. Quatre notions abstraites ne se reconnaissent pas à une icône seule. Sous 1 100 px de large, seul l'atelier ouvert garde son mot ; les autres se réduisent à leur icône (nom en info-bulle et pour les lecteurs d'écran), pour que la barre tienne sur une ligne.
- **Outils de l'atelier** : en icônes, et seulement ceux de l'atelier ouvert (le plan d'étage n'apparaît que dans « Construire »). Puis Aide et Réglages, inchangés.

### 4.2 Les quatre ateliers

| | **Construire** | **Animer** | **Automatiser** | **Mettre en scène** |
|---|---|---|---|---|
| Question | Qu'y a-t-il dans la salle ? | Comment ça bouge ? | Quand et pourquoi ? | Que voit le joueur ? |
| À gauche | Catalogue, arborescence | Animations par usage (ambiance, mécanismes, séquences) | Palette : capteurs de la salle, blocs logiques, actionneurs ; liste des règles | Scènes (cinématiques, animations du robot), caméras |
| Au centre | Vue 3D pleine | Aperçu cadré sur l'animation | **Graphe** (Canvas 2D) en grand ; vue 3D réduite qui montre l'objet survolé | Vue 3D **par la caméra du plan** |
| À droite | Inspecteur d'objet | Réglages de la clé, de la piste, de l'animation | Réglages du bloc ou du lien ; « Pourquoi ? » | Réglages du plan, de la caméra |
| En bas | — | Comportements, timeline, diagnostic | Journal des signaux, signaux forcés | **Bande des plans**, puis timeline (caméra, robot, textes, sons) |
| Outils de la barre | Plan d'étage, réglages du niveau | Réglages du niveau | Objectifs du niveau | Réglages du niveau |
| Existe déjà | Tout | Tout (docs/39) | Liens dans l'inspecteur, « Relier dans la vue », blocs du catalogue, onglet « Logique », « Pourquoi ? », signaux forcés | Caméras virtuelles, piste « Caméra », piste « Robot », verrou et passage, vue « Caméra » |
| À créer | — | — | Le graphe, la palette, les règles en phrases, les valeurs en direct | La bande des plans, les textes d'histoire, les déclencheurs « au début » et « à la fin » |

### 4.3 Qui écrit quoi

| Donnée de la salle | Atelier qui l'écrit | Montrée en lecture dans |
|---|---|---|
| Pièces, murs, portes (`floorPlan`), objets, matières, textures, lumières | Construire | tous (vue 3D) |
| Réglage d'un mécanisme posé (course d'une porte, seuil d'une plaque) | Construire | Automatiser (résumé sur le nœud) |
| Animations : pistes, clés, comportements, boucle | Animer | Automatiser (un nœud « Animation »), Mettre en scène (comme sous-animation) |
| `links`, blocs logiques, « démarre avec le niveau », objectifs | **Automatiser** | Animer (« Démarrée par : … », lien vers le graphe), Construire (liens d'un objet dans l'inspecteur) |
| Caméras virtuelles, plans, verrou des commandes, passage, actions du robot, textes | **Mettre en scène** | Animer (la piste existe, repliée) |

Frontières tranchées par cette table :

- **Déclencher une animation** est de l'automatisme. L'onglet « Logique » de l'atelier « Animer » devient un résumé avec un bouton « Ouvrir dans Automatiser ».
- **Une séquence** (sons, attentes, lancements) reste dans « Animer » : c'est du temps, pas de la logique. Ce qu'elle *attend* ou *émet* se relie dans « Automatiser ».
- **Le robot qui agit seul** va avec la mise en scène : c'est ce que le joueur regarde sans jouer.

## 5. Automatiser : le détail

**Ce que c'est.** Une vue en graphe du câblage existant. Un nœud par entité qui a un port ; un fil par entrée de `links`. Lecture de gauche à droite : capteurs (bouton, plaque, lecteur, zone) → logique (les 16 blocs de `logicMechanisms`) → actionneurs (porte, lampe, convoyeur, animation).

**Ce qu'on reprend de Node-RED.** La palette à gauche ; le sens de lecture ; l'état sous chaque nœud ; l'injection pour tester (nos signaux forcés) ; des onglets par sujet — ici un onglet par *énigme*, c'est-à-dire par groupe de nœuds reliés entre eux, calculé, pas saisi.

**Ce qu'on n'en reprend pas.** Les nœuds à code libre (interdits par les règles du dépôt). Le modèle « messages qui passent » : nos signaux sont des **niveaux** réévalués à chaque pas (docs/10, docs/35) ; un fil affiche donc une valeur, pas un événement. Le bouton « déployer » : la salle est le document, « Tester » suffit.

**Deux niveaux d'écriture.**

1. *Règle en phrase*, pour le cas courant : « **Quand** [Plaque A] **et** [Interrupteur B] **alors** [Porte nord] ». Le Studio pose le lien direct, ou le bloc « ET » en coulisses s'il y a plusieurs sources. C'est une façon d'écrire dans le graphe, pas un second système : la règle se relit depuis les liens.
2. *Graphe*, pour le reste : tirer un fil d'une sortie à une entrée ; les entrées incompatibles (booléen, crans, nombre) se grisent pendant le geste ; un cycle est refusé avec le message de la validation existante.

**Disposition.** Calculée (colonnes par rang dans l'ordre d'évaluation des signaux, déjà connu du moteur), donc **aucun changement de schéma** pour la première version. Mémoriser des positions choisies à la main demanderait un champ d'éditeur dans la salle (schéma v31) : à décider après usage.

**En test.** Les fils portent leur valeur (éteint, allumé, cran, nombre), les nœuds qui viennent de changer sont marqués, « Pourquoi ? » s'ouvre sur un nœud. Rafraîchi au rythme du rendu, jamais plus.

**Lien avec la vue 3D.** Survoler un nœud surligne l'objet ; sélectionner un objet dans la vue centre le graphe sur lui. Un bloc créé ici naît en coulisses (ADR 0063) ; un interrupteur dit s'il est en scène ou en coulisses.

**Risques.** Lisibilité au-delà d'une cinquantaine de nœuds (d'où les onglets par énigme et le repli) ; croisements de fils avec une disposition automatique ; les dépendances optiques (un laser qui atteint un capteur) sont des liens que l'auteur ne tire pas : à montrer en pointillé, en lecture seule.

### 5.1 Ce qui est réalisé (lots AT-3 et AT-4)

Mode d'emploi : [docs/42](42-guide-automatiser.md). Décision : [ADR 0071](adr/0071-atelier-automatiser.md). Suite : [docs/43](43-etude-blocs-et-palette.md), étude du jeu de blocs et de la palette (lots AT-8 à AT-12). Critique de l'atelier et suite proposée (lots AT-13 à AT-16) : [docs/44](44-critique-automatiser.md).

| Prévu ci-dessus | État |
|---|---|
| Vue en graphe du câblage existant, lecture de gauche à droite | Fait. Modèle pur `content/wiring-graph.ts`, dessin Canvas 2D |
| Un onglet par énigme, calculé | Fait, sous la forme d'une bande par énigme et d'un menu « Énigme » qui n'en montre qu'une |
| Palette à gauche | Remplacée par une palette dans la barre du graphe (lot AT-8 ; d'abord un menu « + Bloc logique… ») : la colonne de gauche garde l'arborescence, qui sert à sélectionner |
| Règle en phrase, bloc ET posé en coulisses | Fait : « Quand… alors… », avec ET, OU ou « à la place » quand l'entrée est déjà prise |
| Tirer un fil ; entrées incompatibles grisées ; cycle refusé | Fait ; la raison du refus s'écrit dans la barre d'état pendant le geste |
| Couper un fil | Fait (bouton ou Suppr) |
| Disposition calculée, aucun changement de schéma | Fait (schéma v26 inchangé) |
| En test : valeurs sur les fils, injection | Fait : fils allumés, valeur par nœud, capteur oui/non forcé d'un clic ; étendu par AT-7 (§ 5.2) |
| En test : nœuds qui viennent de changer marqués ; « Pourquoi ? » sur un nœud | **Non fait** |
| Survoler un nœud surligne l'objet | **Non fait** : c'est le clic qui sélectionne (dans les deux sens) |
| Dépendances optiques en pointillé | **Non fait** |
| L'onglet « Logique » d'« Animer » devient un résumé | **Fait en partie (lot AT-20)** : l'onglet gagne un résumé — les règles de l'animation en phrases, les mêmes que dans « Règles », chacune ramenant à « Automatiser » — et **garde son édition**. Lui retirer ses cartes reste à décider après essai par un auteur : rien n'a été enlevé |

### 5.2 Actions du jeu (lot AT-7)

Demande du concepteur après AT-3 et AT-4 : faire évoluer l'atelier pour mieux contrôler le jeu et les actions ou animations à lancer. Deux manques de la première version y répondaient mal :

- la phrase parlait de **ports** (« Lampe », « Contrôle · X (démarrer) ») et ne connaissait que les objets déjà câblables : une animation sans contrôleur n'y figurait pas ;
- en test, on pouvait seulement inverser un signal oui/non d'un clic.

| Ajout | Détail |
|---|---|
| Actions nommées | « Ouvrir », « Allumer », « Faire tourner », « Déverrouiller », « Lancer », « Arrêter »… par type d'objet ; trois groupes dans les listes (objets, animations, blocs logiques) |
| Animations en action | Toute animation de la salle — mécanisme, séquence, cinématique, action du robot — se lance ou s'arrête par une règle ; son contrôleur naît en coulisses s'il manque |
| Animations en condition | « est terminée », « est en cours », et leurs négations ; le lecteur d'état naît en coulisses s'il manque |
| « est inactif » | Un inverseur par source, créé une fois, relu comme une négation |
| Contrôleurs repliés | « démarrer », « arrêter » et ce qui est relié ; bouton « Toutes les entrées » |
| Refus dits sur place | Un changement que la validation de la salle refuse s'écrit dans la barre de l'atelier |
| Commandes du jeu en test | Pause, un pas, vitesse ; « Lancer… » une animation ; nœud choisi : Actif / Inactif / Relâcher, valeur tenue pour un nombre, Lancer / Arrêter / Pause / Début pour un contrôleur |

Ce lot recoupe AT-2 sur un point : **déclencher** une cinématique ou une action du robot se fait désormais ici. « Mettre en scène » garde ce qui lui est propre : composer les plans, voir par la caméra, écrire l'histoire.

Non fait dans ce lot : les déclencheurs « au début du niveau » et « quand l'objectif est atteint » dans la phrase (§ 6) ; le choix du mode « suit le signal » depuis la phrase ; ouvrir une animation dans « Animer » depuis son nœud.

## 6. Mettre en scène : le détail

**Ce que c'est.** L'atelier « Animer » recentré sur ce que voit le joueur : cinématiques et animations du robot. Mêmes données (`animations.clips`, `animations.cameras`), même timeline, autre disposition.

**La bande des plans.** Une cinématique se lit d'abord comme une suite de plans : « 0 s Caméra d'entrée — 2,5 s travelling vers la porte — 6 s coupe sur le robot ». Chaque case : caméra, durée, transition. Cliquer une case place la vue *dans* cette caméra ; « + » ajoute un plan depuis la vue courante. C'est une autre présentation de la piste « Caméra » existante. Vignettes : une image par plan coûterait un rendu chacune ; à ne faire qu'à la demande, une fois, jamais en continu — ou s'en passer (texte seul).

**La vue.** Par défaut, celle de la caméra du plan sous la tête de lecture, avec un cadre au format de l'image du jeu. Une bascule « vue libre » pour placer les caméras, dessinées comme des objets.

**L'histoire.** Aujourd'hui une séquence sait jouer un son, faire réagir le robot, attendre. Elle ne sait pas **afficher un texte**. Une mini-scène de présentation en a besoin : nouveau type d'événement (texte, durée, emplacement), donc schéma v31, migration sans effet, rendu par l'interface du jeu (HTML, aucun coût 3D). À cadrer avec les messages existants du niveau (consigne, carnet) pour ne pas créer un troisième système de texte.

**Quand la scène joue.** Trois déclencheurs suffisent à la plupart des cas, proposés en clair : *au début du niveau*, *quand un signal passe à vrai*, *quand l'objectif est atteint*. Les deux premiers existent ; le troisième est un lien depuis la sortie des objectifs, à vérifier.

## 7. Lots

| Lot | Contenu | Dépend de | Taille | État |
|---|---|---|---|---|
| AT-1 | Barre du haut : icônes, « Tester » avec les fichiers, sélecteur d'ateliers (seuls ceux qui existent) | — | Petite | **Fait** (voir STATUS) |
| AT-2 | « Mettre en scène » : disposition, bibliothèque des scènes et des caméras, bande des plans, vue par la caméra | AT-1 | Moyenne | À valider |
| AT-3 | « Automatiser », lecture : graphe disposé automatiquement, sélection liée à la vue, valeurs en direct en test | AT-1 | Moyenne | **Fait** (§ 5.1, STATUS) |
| AT-4 | « Automatiser », écriture : tirer et couper un fil, poser un bloc, règles en phrases ; l'onglet « Logique » d'« Animer » devient un résumé | AT-3 | Grande | **Fait** ; pour l'onglet « Logique » : résumé ajouté par AT-20, édition gardée (§ 5.1) |
| AT-5 | Textes d'histoire (une version de schéma de plus) et déclencheur « objectif atteint » | AT-2 | Moyenne | À valider |
| AT-6 | Une adresse par atelier (voie B de l'ADR 0070) | AT-1 | Petite | À valider |
| AT-7 | « Automatiser », actions du jeu : actions nommées, animations en action et en condition, « est inactif », commandes du jeu pendant le test (§ 5.2) | AT-4 | Moyenne | **Fait** (STATUS) |
| AT-8 | « Automatiser », palette des blocs par familles ; un bloc s'insère sur le fil sélectionné ou se branche à la sortie du nœud ([docs/43](43-etude-blocs-et-palette.md)) | AT-4 | Petite | **Fait** (STATUS) |
| AT-9 | « Temps » : pendant N s, toutes les N s ; « Retenir » : inverser à chaque déclenchement ; « depuis » et « pendant » dans la phrase ; schéma v31 ([docs/43 § 10](43-etude-blocs-et-palette.md)) | AT-8 | Moyenne | **Fait** (STATUS) |
| AT-10 | « Valeur », « Calculer », « Compter » ; « à X (sinon Y) » dans la phrase | AT-9 | Moyenne | **Fait** (STATUS) |
| AT-11 | « État du jeu » : début du niveau, objectifs atteints | AT-9 | Petite | **Fait** (STATUS) |
| AT-12 | « Combiner » de deux à quatre entrées, « au moins N », comparer deux nombres ; la phrase à plusieurs conditions pose une seule porte ; schéma v32 ([ADR 0074](adr/0074-portes-larges-et-comparaison-de-deux-nombres.md)) | AT-14 | Moyenne | **Fait** (STATUS) |
| AT-13 | « Automatiser », clarté : réglage écrit sur le nœud, graphe en grand, mêmes noms dans la palette et sur les blocs, retirer un bloc en recousant le fil, verbes propres, unité et plage d'une valeur, liste des étapes d'objectifs, budget de la salle affiché ([docs/44 § 9](44-critique-automatiser.md)) | AT-11 | Petite | **Fait** (STATUS) ; les entrées libres des portes, du comparateur et du bloc « Ordre » sont repliées depuis AT-12 |
| AT-14 | « Automatiser », la phrase : seuil (« vaut », « au moins »…), « N fois », « et le garder », « en l'inversant », jusqu'à quatre conditions, plusieurs actions, « sinon » ([ADR 0073](adr/0073-la-phrase-ecrit-des-blocs.md)) | AT-13 | Moyenne | **Fait** (STATUS) |
| AT-15 | « Automatiser », relire et comprendre : vue « Règles » en phrases, points « À vérifier », « Pourquoi ce nœud ? » pendant le test | AT-14 | Moyenne | **Fait** (STATUS) |
| AT-16 | « Automatiser », gestes du graphe : zoom, glisser un bloc de la palette, amont/aval surlignés, recherche ([docs/44 § 15](44-critique-automatiser.md)) | AT-13 | Moyenne | **Fait** (STATUS) ; sélection multiple et copie : AT-18 |
| AT-17 | « Automatiser », retoucher une règle depuis sa phrase (A8) : durées, seuils, valeurs et cible modifiés dans « Règles », règle supprimée avec ses blocs ([ADR 0075](adr/0075-retoucher-une-regle-c-est-modifier-le-bloc-lu.md), [docs/44 § 16](44-critique-automatiser.md)) | AT-15 | Moyenne | **Fait** (STATUS) ; la structure d'une règle (source, « et »/« ou », conditions) ne se retouche pas |
| AT-18 | « Automatiser », plusieurs nœuds à la fois (B13) : Maj+clic et cadre, montage dupliqué avec ses fils (Ctrl+D, copier-coller), blocs retirés ensemble ; la barre garde sa hauteur ([docs/44 § 17](44-critique-automatiser.md)) | AT-16 | Moyenne | **Fait** (STATUS) ; pas de sélection multiple au clavier seul, un contrôleur d'animation ne se duplique pas d'ici |
| AT-19 | « Automatiser », le graphe sans souris et ses menus (B17, B16, B11, B6, B18, F2) : flèches de nœud en nœud, fil tiré au clavier, F2 pour renommer, clic droit, repère de famille sur les blocs, bulle d'aide ([docs/44 § 18](44-critique-automatiser.md)) | AT-18 | Moyenne | **Fait** (STATUS) ; pas de menu au doigt, on ne retire pas un nœud d'une sélection au clavier |
| AT-20 | Pont entre « Animer » et « Automatiser » (reste d'AT-4, F4) : d'un contrôleur à son animation par le menu du nœud, de l'animation à son câblage par l'onglet « Logique » (règles en phrases, « Voir dans « Automatiser » »), la palette dit où s'écrit un enchaînement, une remarque et un état dits avec les mêmes mots des deux côtés ([docs/44 § 19](44-critique-automatiser.md)) | AT-19, AN-17 | Petite | **Fait** (STATUS) ; pas pendant l'essai (ouvrir un atelier ramène à l'édition), l'onglet « Logique » garde ses cartes |
| AT-21 | « Automatiser », la suite d'actions (A13) : « alors une suite d'actions… » — actions, attentes, sons, autres animations, « répéter » — écrite en séquence d'« Animer » avec ses blocs de lecture, relue en étapes dans « Règles », rouverte et modifiée ([ADR 0077](adr/0077-une-suite-d-actions-est-une-sequence.md), [docs/44 § 20](44-critique-automatiser.md)) | AT-17, AT-20 | Grande | **Fait** (STATUS) ; oui/non seulement, pas de branche ni de répétition partielle, une suite retouchée à la main dans « Animer » redevient une séquence |
| AT-22 | Barre d'ateliers unifiée : noms des ateliers visibles jusqu'à 1 100 px, un seul Annuler / Rétablir (l'en-tête, aussi pour « Meshs »), plus de « Fermer » ni de flèches propres à « Terminaux » et « Meshs », « Sélection » par défaut dans « Construire » (glisser tourne toujours la vue), inspecteur qui résume le niveau sans sélection ([ADR 0134](adr/0134-barre-d-ateliers-unifiee.md)) | AT-1 | Petite | **Fait, à valider** (STATUS) ; hypothèses listées dans l'ADR |

Ordre suivi : AT-3 et AT-4 avant AT-2. La vue d'ensemble du câblage est ce qui manque le plus aujourd'hui (elle sert même sans écriture : comprendre et déboguer une salle existante), alors que les cinématiques se font déjà dans « Animer ».

## 8. Décisions à valider par le concepteur

Le concepteur a demandé de continuer (« un système plus découpé, simple, intuitif, léger ») sans trancher ces points un par un. Les lots AT-3 et AT-4 ont donc été faits avec les réponses proposées aux points 1, 2, 4, 5 et 7. Aucune n'engage de donnée : revenir dessus ne demande ni migration ni conversion de salle. Les points 3 et 6 restent entiers (ils concernent AT-2 et AT-5).

1. **Atelier plutôt qu'onglet ou modal** pour la cinématique et l'automatisme (§ 3, principe 2).
2. **Noms des ateliers** : des verbes (« Construire, Animer, Automatiser, Mettre en scène », alignés sur le bouton « Animer » existant) ou des noms (« Construction, Animation, Automatisme, Cinématique », ceux de la demande). AT-1 garde « Animer » et ajoute « Construire » ; changer est une ligne.
3. **Le robot qui agit seul** : avec la mise en scène (proposé) ou avec l'animation (actuel).
4. **Automatiser** : graphe *et* règles en phrases (proposé), ou graphe seul.
5. **Positions du graphe** : calculées (proposé pour commencer) ou mémorisées dans la salle (schéma v31).
6. **Textes d'histoire** : nouveau type d'événement (schéma v31), et où ils s'affichent en jeu.
7. **Ordre des lots** (§ 7).

## 9. Limites de cette étude

- Aucun essai avec un auteur ; la comparaison du § 2 n'a pas été revérifiée en ligne.
- Aucune maquette interactive de l'atelier « Mettre en scène ». « Automatiser » existe, mais aucun auteur ne l'a essayé.
- Les tailles de lots sont des ordres de grandeur, pas des mesures.
- La lisibilité d'un graphe de plus de cinquante nœuds n'est pas établie : la plus grande scène câblée du dépôt en compte 35. Le coût du dessin est mesuré en rendu logiciel (STATUS), pas sur un ancien PC.
