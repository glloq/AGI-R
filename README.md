# AGI-R — Artificial General Intelligence Research

**L'IA sait penser, mais ne peut pas agir. Le robot peut agir, mais doit apprendre à penser.**

AGI-R (à lire « agir ») est un jeu solo d'énigmes et de chasse au trésor en 3D, dans le navigateur. Un petit robot à chenilles de 38 cm, le R‑01, se réveille dans un complexe inconnu. Il a des jumelles, une lampe, un appareil photo qui projette ses images et une pince. Une IA lui parle par les terminaux : elle pense, mais ne peut rien toucher. Le joueur explore des salles fermées, manipule des mécanismes, relie des indices parfois éloignés et ouvre les portes une à une.

## ▶ Essayer

**[Ouvrir AGI-R Lab](https://glloq.github.io/AGI-R/?page=studio&edit=1)** : l’éditeur s’ouvre sur la **vitrine**, prêt à construire. **Tester** lance la salle éditée, **Éditer** y revient.

### Jouer aux niveaux de démo

Version joueur : la salle seule, avec les boutons du jeu (Carnet, Recommencer, Aide, Réglages) et aucun outil du Lab. Ctrl+clic (ou clic molette) ouvre le niveau dans un nouvel onglet.

- [Campagne « Complexe R‑01 »](https://glloq.github.io/AGI-R/#/play) — sept salles enchaînées, carnet et sauvegarde locale.
- [Vitrine](https://glloq.github.io/AGI-R/?page=jouer&scene=showcase) — une station par mécanique : poids, clé, coffre à code, photo, levier, rampe, lumière, passage bas, rayon et miroir, console AGI-R.
- [Bureau à taille humaine](https://glloq.github.io/AGI-R/?page=jouer&scene=demo) — un robot de 38 cm sous un bureau de 2,50 m.
- [Portes et commandes](https://glloq.github.io/AGI-R/?page=jouer&scene=portes) · [Mémoire, séquences et capteurs](https://glloq.github.io/AGI-R/?page=jouer&scene=logique) · [Objets, modules et console](https://glloq.github.io/AGI-R/?page=jouer&scene=objets)
- [Rayons, miroirs et filtres](https://glloq.github.io/AGI-R/?page=jouer&scene=optique) · [Photo et secrets visuels](https://glloq.github.io/AGI-R/?page=jouer&scene=photo) · [Lumières et marquages](https://glloq.github.io/AGI-R/?page=jouer&scene=lumieres)
- [Hauteurs et passerelles](https://glloq.github.io/AGI-R/?page=jouer&scene=hauteurs) · [Plateformes et ascenseurs](https://glloq.github.io/AGI-R/?page=jouer&scene=plateformes) · [Terrain accidenté](https://glloq.github.io/AGI-R/?page=jouer&scene=accidente)
- [Une seule lampe](https://glloq.github.io/AGI-R/?page=jouer&scene=lampe) · [Batterie limitée](https://glloq.github.io/AGI-R/?page=jouer&scene=battery) · [Modules du robot](https://glloq.github.io/AGI-R/?page=jouer&scene=modules) · [Humeurs de R-01](https://glloq.github.io/AGI-R/?page=jouer&scene=humeurs)

Le même écran sert à jouer, à construire une salle et à la tester aussitôt (Player, Studio et Lab partagent un seul moteur).

| En jeu | En édition |
|---|---|
| **Z/Q/S/D** ou flèches : conduire · **Espace** : petit saut (maintenu 3 s : saut chargé jusqu’à 45 cm) · **A** : vue du robot (obturateur et anneau de zoom, projecteur, réglages de projection à l’écran) · **C/V** : pencher la tête · glisser : tourner la caméra (±90°, la tête suit) · molette : distance · **E** : interagir (ouvre le panneau de l’objet s’il a un réglage) · **Tab** : cible suivante · **G** : saisir · **F** : lampe · **P** : projeter la photo · **&/é** : tête · **N** : carnet · **B** : jumelles | outils en haut à droite : **Sélection**, **Déplacer** (flèches X/Y/Z), **Tourner** (anneaux, quarts de tour), **Vue**, avec les curseurs Grille et Rotation · clic : un objet et sa face (Maj+clic : plusieurs) · **R** : quart de tour · **Suppr** · **Ctrl+Z/Y** · cube de vue en bas à droite (clic : Dessus, Face, côtés ; glisser : tourner) · molette : zoom |

Les touches sont lues par position : sur un clavier QWERTY, **WASD** conduit.

## AGI-R Lab : jouer, construire, tester

L’en-tête contient, dans l’ordre ([étude des ateliers](docs/41-etude-ateliers-du-studio.md)) :
- **AGI-R Lab** ;
- le **bloc fichier** : nom de la scène, Annuler et Rétablir (en édition), puis en icônes **Charger** (scène, station, fichier JSON), **Exporter** (salle JSON, ou salle et ses images en un seul fichier) et **Nouvelle scène** (modèle en vignettes ou plan d’étage), puis **Éditer / Tester** ;
- les **ateliers** (en édition seulement) : **Construire** (l’éditeur), **Animer** (animations, convoyeurs, séquences et cinématiques, sans code ; un diagnostic qui dit ce qui ne partira jamais ou ce qui reste un obstacle, avec le geste qui le règle — [guide](docs/40-guide-animations.md)) et **Automatiser** (des **réactions** « Quand… seulement si… faire… » — ouvrir, attendre, fermer, répéter, si… sinon, mémoires, messages, son et texte au joueur, une seule fois — écrites dans une fiche, avec désignation dans la vue, modèles d’énigmes, réaction en cours et journal pendant l’essai ; puis, dans le câblage avancé, le câblage de la salle en graphe : ce qui déclenche quoi, règles « Quand… et… alors ouvrir, allumer, lancer une animation… sinon… », avec seuil, « au moins 2 de ces 3 », durée, mémoire et valeur, une suite d’actions (« allumer, attendre 2 s, ouvrir », répétée au besoin) écrite depuis la phrase, relues en phrases dans la vue « Règles » — où une règle se modifie ou se supprime depuis sa phrase —, palette de blocs — conditions, mémoire, temps, nombres, jeu — à cliquer ou à glisser sur le graphe, zoom, recherche d’un nœud, amont et aval au survol, sélection de plusieurs nœuds et duplication d’un montage avec ses fils, graphe utilisable au clavier (flèches, fil tiré avec L, F2 pour renommer), menu du clic droit, commandes du jeu et « Pourquoi ce nœud ? » pendant le test — [guide](docs/42-guide-automatiser.md)) ; on passe de l’un à l’autre sur le même sujet : du contrôleur d’une animation à sa timeline, de l’onglet « Logique » d’une animation — qui relit ses règles en phrases — au graphe ;
- en icônes : **Plan** (atelier « Construire »), **Réglages niveau** ; en jeu, **Pourquoi ?** ;
- **Aide** (?) et **Réglages** (⚙).

Guide complet : [AGI-R Studio](docs/20-agir-studio.md).

- **Gauche : choisir et ajouter.** L’**arborescence** est groupée par pièce : l’œil d’une pièce cache tout ce qu’elle contient. Elle montre les liaisons parent/enfant. Le **catalogue** est rangé par familles et s’utilise par glisser-déposer dans la vue.
- **Droite : régler.** L’**inspecteur** s’adapte à la sélection : apparence de la face cliquée (matériau, rugosité, émission, texture), lumière, interaction, capteur, affichage, console, signaux. Sans sélection, il règle la salle (dimensions, style, départ du robot).
- **Plan d’étage**, un bouton par chose à créer :
  - **Pièce rectangle** : glisser dans le vide trace une pièce, depuis un mur une pièce accolée. De l’intérieur vers l’extérieur, la pièce s’agrandit ; de l’extérieur vers l’intérieur, elle est entaillée.
  - **Murs** : un clic par angle trace une pièce de toute forme à murs droits (L, T, U…), et un trait d’un mur à l’autre pose une cloison.
  - **Pilier** : un clic dans une pièce.
  - **Portes et ouvertures** : passage, porte, coulissante, arche, passage bas. Les portes s’ouvrent à l’approche du robot, ou attendent un signal.
  - **Main** : déplace pièces, murs, ouvertures et piliers. Supprimer un mur fusionne les deux pièces.

  Trois volets : **Styles** (thème d’une pièce ou de toutes, avec des lumières adaptées à sa taille), **Lumière** (ambiance, ombres projetées) et **Paramètres**. Cinq modèles sont proposés dans l’en-tête : pièce simple, étage de bureau, appartement, laboratoire, hall à piliers. La structure générée est verrouillée dans la vue 3D. L’arborescence peut débloquer un élément, par exemple un plafond à relever.
- **Éclairage** : une ambiance douce de trois soleils sans ombre, éclairés à 120° et coûtant moins que trois lumières. Un seul soleil orientable porte les ombres. Les lampes ont six styles, s’allument par commande et ont des ombres par créneaux selon le profil. Tout se règle dans un panneau, avec aperçu immédiat.
- **Tester** relance la salle éditée depuis le début. **Éditer** met la simulation en pause et rend la salle modifiable, et chaque modification est annulable.

### Salles de présentation, par famille

Chaque salle est fermée (plafond, murs jusqu’au plafond, portes encadrées) et regroupe les exemples d’une même famille, chacun avec sa baie et son panneau d’instructions. « Charger → Station » place le robot devant le montage choisi.

- [Vitrine](https://glloq.github.io/AGI-R/?page=studio&scene=showcase) — la salle d’accueil.
- [Portes et commandes](https://glloq.github.io/AGI-R/?page=studio&scene=portes) — interrupteur, double commande temporisée, plaque et compteur, terminal et indice, coulisse et sélecteur.
- [Mémoire, séquences et capteurs](https://glloq.github.io/AGI-R/?page=studio&scene=logique) — mémoire, séquence, minuterie et bascule, alignement du robot, levier et transmission.
- [Objets, modules et console](https://glloq.github.io/AGI-R/?page=studio&scene=objets) — module et socle, deux modules, bloc et plaque de poids, console AGI-R et disquettes.
- [Rayons, miroirs et filtres](https://glloq.github.io/AGI-R/?page=studio&scene=optique) — réflexion, manivelle et miroir, obturateur, miroir mobile, filtre rouge.
- [Photo et secrets visuels](https://glloq.github.io/AGI-R/?page=studio&scene=photo) — indice photographique, moiré en deux trames, secret en deux images.
- [Lumières et marquages](https://glloq.github.io/AGI-R/?page=studio&scene=lumieres) — lampes, ombre-indice et capteur de lumière, marquages révélés par une lampe.
- [Hauteurs et passerelles](https://glloq.github.io/AGI-R/?page=studio&scene=hauteurs) — trois niveaux sous 4 m, escaliers, mezzanine, ascenseurs, blocs qui tombent et s’empilent.
- [Plateformes et ascenseurs](https://glloq.github.io/AGI-R/?page=studio&scene=plateformes) — rampes, plateforme, passage bas, trois ascenseurs.
- [Terrain accidenté](https://glloq.github.io/AGI-R/?page=studio&scene=accidente) — dévers, bosses, lattes, marche de 12 cm à sauter ; chaque chenille suit son sol.
- [Une seule lampe](https://glloq.github.io/AGI-R/?page=studio&scene=lampe) — salle noire, une lampe centrale et ses ombres.
- [Interactions focalisées](https://glloq.github.io/AGI-R/?page=studio&scene=focus) — manivelle, levier à crans, terminal, console et plaque à lire dans leur panneau.
- Robot et échelle : [batterie limitée](https://glloq.github.io/AGI-R/?page=studio&scene=battery) · [bureau à taille humaine](https://glloq.github.io/AGI-R/?page=studio&scene=demo) · [galerie du kit low poly](https://glloq.github.io/AGI-R/?page=studio&scene=kit).

La [campagne « Complexe R‑01 »](https://glloq.github.io/AGI-R/#/play) enchaîne sept salles. Elle garde le carnet et les objets transportés d’une salle à l’autre, et sa sauvegarde est locale.

## Où en est le projet

Le moteur et l’éditeur sont jouables et testés : 428 tests unitaires et 102 scénarios navigateur, dont la campagne terminée au clavier. **Aucune performance n’est qualifiée sur matériel réel** : les mesures viennent du rendu logiciel de la CI.

| | État |
|---|---|
| Moteur (rendu, robot, collisions, mécanismes, optique, sauvegarde) | ✅ jouable ; 🔬 mesures B01–B06 sur anciens PC à faire |
| AGI-R Lab (édition 3D, inspecteur, éclairage, plan d’étage) | ✅ utilisable ; plan d’étage : cotes, sélection multiple et niveaux à venir |
| Contenu | 🟡 12 salles de présentation et une campagne de 7 salles ; playtests humains à faire |
| Pipeline Blender | 🟡 allers-retours GLB de salle, de kit et de textures ; proxys de collision, pivots et animations à faire |

Détails, preuves et mesures : [suivi d’avancement](docs/17-suivi-avancement.md) et [état du moteur](docs/STATUS.md).

## Objectifs

**Avant la bêta** (ordre de priorité, détail dans le [suivi](docs/17-suivi-avancement.md#5-avant-la-bêta--ce-qui-reste-par-priorité)) :
1. **Qualifier les performances sur anciens PC** : passer les scénarios B01–B06 du Benchmark sur les machines cibles, puis ajuster les profils.
2. **Contenu** : une salle qui combine ascenseurs, lumières, batterie et secrets visuels, et une énigme composée sur plusieurs salles.
3. **Lisibilité** : mesurer l’ombre-indice comme les marquages (contraste sur la photo, en économique et en normal).
4. **Playtests humains** de la campagne, puis corrections.

**Pour ouvrir la bêta aux créateurs** :
- **Plan d’étage** : cotes et guides, sélection multiple, puis pièces composées et niveaux reliés par escaliers et ascenseurs ([conception](docs/23-plan-etage-et-niveaux.md), [outils](docs/24-outils-plan-2d.md)).
- **Règles « quand… alors… »** sans code.
- **Pivots et composants** ajoutables à un objet.
- **Collisions orientées** (OBB), pour tourner librement les mécanismes aussi (le décor tourne déjà à tout angle).

**Ensuite**, selon les retours :
- proxys, pivots et animations depuis Blender ;
- empilement des objets portés ;
- ambiances sonores par salle.

## Principes

- **Le moteur avant le contenu.** Le moteur est générique, piloté par des données JSON versionnées et validées, sans logique propre à une salle. Une nouvelle salle combine des composants existants.
- **Les effets 3D sont des mécanismes.** Ombres, reflets, filtres, moiré, projections et perspective servent les énigmes.
- **Un indice nécessaire ne disparaît jamais**, ni en mode économique, ni par LOD, ni par réglage d’ombres.
- **Contrat de performance** : rendu à 20 FPS et 30 FPS au plus, sur tous les profils. La simulation tourne à 30 Hz, indépendante du rendu. Le DPR est plafonné à 1, en 1080p au plus. Les cibles sont les anciens PC à GPU intégré avec 4 à 8 Go de RAM. Voir [performances](docs/03-performance.md).
- **Pile technique** : Three.js direct sur WebGL 2, TypeScript strict, Vite, glTF/GLB, IndexedDB. Pas de backend ni de LLM. Le site est statique sur GitHub Pages.

## Démarrage

Avec Node.js 24 LTS et npm :

```sh
npm ci
```

```sh
npm run dev
```

L’adresse affichée ouvre AGI-R Lab (`?page=studio&scene=<clé>` ouvre une salle précise, `&edit=1` directement en édition). `?page=jouer&scene=<clé>` joue une salle ou une station seule, sans outils du Lab. `#/play` lance la campagne. `#/benchmark` mesure le rendu en direct et exporte les scénarios B01–B06.

Vérifications (les mêmes qu’en CI) :

```sh
npm run lint
```

```sh
npm run typecheck
```

```sh
npm test
```

```sh
npm run build
```

```sh
npx playwright install chromium
```

```sh
npm run test:e2e
```

La CI lance lint, typecheck, tests unitaires et build dans un job, et répartit les tests navigateur sur six machines : environ 10 min. Le site est publié sur GitHub Pages quand la CI de `main` passe ([détails](docs/18-github-pages.md)).

## Documentation

- [AGENTS.md](AGENTS.md) : règles permanentes de développement.
- Projet :
  - [vision et game design](docs/01-vision.md) ;
  - [roadmap et critères](docs/08-roadmap.md) ;
  - [suivi d’avancement](docs/17-suivi-avancement.md) ;
  - [état du moteur](docs/STATUS.md) ;
  - [guide de la bêta](docs/11-beta.md) ;
  - [décisions (ADR)](docs/adr/).
- Moteur :
  - [architecture](docs/02-architecture.md) ;
  - [performances](docs/03-performance.md) ;
  - [mécanismes](docs/04-mechanisms.md) et [guide des signaux](docs/10-mecanismes.md) ;
  - [format des salles](docs/06-content.md) ;
  - [chargement adaptatif](docs/14-adaptive-loading.md).
- Création :
  - [AGI-R Studio](docs/20-agir-studio.md) ;
  - [inspecteur, apparence et UV](docs/25-inspecteur-apparence.md) ;
  - [atelier d’animation](docs/39-atelier-animation.md) et [guide des animations](docs/40-guide-animations.md) ;
  - [atelier « Automatiser »](docs/42-guide-automatiser.md) : les réactions « Quand… faire… », puis le câblage en graphe ;
  - [étude des blocs et de la palette](docs/43-etude-blocs-et-palette.md) : quels blocs entre l’action et la réaction, à valider ;
  - [audit et refonte d’« Automatiser »](docs/45-audit-et-refonte-automatiser.md) : des réactions « Quand / Si / Faire » stockées à la place de la phrase qui câble (implémentées en partie, [ADR 0078](docs/adr/0078-les-reactions-sont-stockees-et-jouees.md)) ;
  - [terminaux programmables](docs/46-terminaux-programmables.md) : dialogues, commandes, indices et réactions d’une console en données, page « Terminaux » du Lab, simulateur, scénarios, validateur, guide de création ([ADR 0079](docs/adr/0079-terminaux-programmables.md)) ;
  - [plan d’étage et niveaux](docs/23-plan-etage-et-niveaux.md) ;
  - [outils du plan 2D](docs/24-outils-plan-2d.md) ;
  - [vue du robot, tête, saut chargé, projection](docs/26-vue-robot.md) ;
  - [interactions focalisées](docs/22-interactions-focalisees.md) ;
  - [console AGI-R](docs/19-terminal-interactif.md) ;
  - [Blender](docs/05-blender.md) ;
  - [assets à prévoir](docs/21-assets-a-prevoir.md).
- Sandbox :
  - [objectifs et qualification](docs/15-sandbox-objectives.md) ;
  - [validation technique](docs/16-validation-sandbox.md).
