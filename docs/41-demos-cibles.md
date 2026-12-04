# 41 — Démos cibles : couvrir toutes les capacités du Lab

**Statut : proposition, à valider par le concepteur.** Rédigé le 2026-12-04 sur la base `6941117` (schéma de salle v30). Rien n’est construit.

## 1. Constat

Le Lab compte 39 entrées et 46 stations (`src/content/lab-catalog.ts`), construites lot par lot. Chacune montre une capacité isolée, souvent dans une cellule fermée avec sa porte. Aucune ne montre ce que fait un vrai niveau : plusieurs capacités enchaînées dans une même énigme, dans une pièce crédible, avec le décor du catalogue.

Le but de ce document : définir un petit ensemble de démos qui utilise **chaque capacité au moins une fois, là où elle sert**, et lister proprement tout ce qu’elles doivent couvrir.

## 2. Trois sortes de salles, trois rôles

| Sorte | Rôle | Règle |
|---|---|---|
| **Fixtures** (stations SB, salles JSON v1, ANIM-06 banc de charge, salles de mesure) | Non-régression : mécanique, migration, performance | Figées. On les migre si le moteur change, on ne les « modernise » pas. Les clés de docs/15 § Catalogue de qualification restent. |
| **Démos** (ce document) | Montrer le jeu tel qu’un auteur le construit : énigmes combinées, décor, lisibilité | Construites au Studio, refaites quand le moteur change de sens. |
| **Galeries** (kit low poly, catalogue) | Voir les modèles | Une seule galerie suffit. |

Les galeries de lot (portes 1 et 2, surveillance, haut-parleurs, objets de base) sont absorbées par les démos puis retirées (§ 8).

## 3. Ce qu’une démo doit viser

1. **Chaque capacité a un usage fonctionnel.** Elle fait avancer une énigme, elle n’est pas posée pour être cochée. Le décor animé compte comme décor.
2. **Des chaînes de 2 à 4 mécanismes.** Une sortie de l’un est l’entrée du suivant : signal, objet, lumière, photo ou nombre.
3. **Une salle = un lieu et un thème**, avec le décor de la « pièce » correspondante du catalogue (docs/engine/31).
4. **Lisible sans debug.** Panneaux, voyants et indices suffisent à la résoudre ; elle reste résoluble dans le profil Eco (pas d’indice retiré par LOD, ombre ou compression).
5. **Objectifs renseignés** (`room.objectives`) : le Lab sait dire si la salle est résolue.
6. **Construite au Studio** avec le catalogue, les prefabs et l’atelier d’animation. Pas de code propre à une salle. Un manque du Studio rencontré en construisant est noté et devient une tâche.
7. **Dans les budgets Eco** (docs/03) : 30k triangles, 50 appels principaux, 2 lumières dynamiques, 1 ombre demandée, 3 spots photo, 5 corps dynamiques. Mesuré, pas estimé.
8. **Durée de 5 à 10 minutes par salle** pour un joueur qui découvre.
9. **Testée** : un parcours e2e par salle (solution au clavier), la vérification des objectifs, et une mesure par profil.

## 4. Format proposé : une campagne de démonstration en 7 salles

Un site industriel et de recherche abandonné, une pièce par étage. Les salles sont reliées (`exit`, objets transportés d’une salle à l’autre, sauvegarde de campagne). Chaque salle peut aussi s’ouvrir seule depuis le Lab.

| # | Salle | Pièce du catalogue | Familles principales |
|---|---|---|---|
| 1 | Accueil | Accueil et réunion, Bureau | Prise en main, portes, terminal, console AGI-R, haut-parleur |
| 2 | Atelier de production | Atelier et outillage, Électricité et machines, Robotique | Animation, convoyeur, bras, imprimante, logique temporelle |
| 3 | Poste de sécurité | Sécurité et contrôle | Caméra, capteurs, sas, nombres et codes, passage bas |
| 4 | Laboratoire optique | Laboratoire | Laser, miroirs, lentilles, séparateur, prisme, filtres, pince |
| 5 | Chambre noire et archives | Archives et courrier, Abandon | Salle sombre, ombres, photo, projection, secrets visuels |
| 6 | Entrepôt vertical | Construction, Toit et extérieur | Niveaux, escaliers, ascenseurs, saut, batterie, portes à charnière horizontale |
| 7 | Cœur AGI-R | Électricité et machines, Robotique | Console finale, disquettes, cinématique, fin de campagne |

### Salle 1 — Accueil (prise en main)

- **Chaîne :** le robot entre par l’`exit`. L’interphone (`speaker`) donne un code à quatre chiffres. Le digicode (`keypad`) ouvre la porte battante du bureau (`door` + `swing`).
- Dans le bureau, la console AGI-R est éteinte (`ai-console`, `greeting`, visages). La disquette « Module lampe » (`item` + `disk.kind: capability`, `grants: lamp` ; réglage de niveau `capabilities.lamp: disk`) installe la lampe une fois insérée.
- La lampe révèle une consigne peinte (`decal` + `reveal: robot-lamp`). Elle donne la réponse du terminal (`terminal`, `hint`). Le Ghost Protocol est actif : d’anciens codes notés au mur donnent un message sans rien ouvrir.
- Le terminal ouvre la porte vitrée coulissante (`door` sans `swing`, détecteur de présence = `zone`).
- **Aussi :** interrupteur et plafonnier (`switch`, `light`, `lamp` voyant), panneau de commandes (`decal` document `panel`), carnet (N), écran de chargement propre au niveau, humeurs du robot à l’arrêt, objectifs en `sequence`.

### Salle 2 — Atelier de production (automatismes)

- **Chaîne :** « Départ cycle » (`switch`) lance la montée en puissance des néons (`animation` en `trigger`, préréglages « Montée en puissance », « Chenillard »). Le clip attend « Carter fermé » (événement `wait` sur signal ; carter = `latch`).
- Le convoyeur (`conveyor`) amène une caisse sur la plaque (`weight-plate`). Le tapis s’arrête quand le clip est fini (`animation-state` `done`, `wait-clip`).
- Le bras robotique (`articulated`, modèle importé) fait son cycle de prise et dépose ; le sélecteur de poses (`selector`) le règle.
- Trois caisses comptées : `animation-value` `loops` puis `compare` `at-least`. L’imprimante (`printer`) sort alors la feuille du code de sortie.
- La manivelle (`crank`) règle la vitesse du tapis par une transmission (`gear` : nombre × rapport). Le bouton d’arrêt d’urgence est temporisé (`timed-button`) ; la balise clignote pendant une minuterie (`signal-timer`).
- Le robot peut monter sur le tapis et se faire porter.
- **Aussi :** décor animé (ventilateur, engrenages, gyrophare, vibration), pistes `keys`, `behaviour`, `signal`, `events` (sons, `play`/`stop`), `sub`. Groupe exclusif (`exclusive`, politique `interrupt`). Survol de caméra à l’entrée (`camera`, `cinematic.skippable`, `lock: move`).

### Salle 3 — Poste de sécurité (capteurs et codes)

- **Chaîne :** une caméra balaie l’entrée (`security-camera`). Vu, R-01 déclenche la sirène et la porte reste fermée. Couper la caméra au disjoncteur : le fusible (`item`) va dans la boîte à fusibles (`socket`).
- Le sas interverrouillé : deux portes qui ne s’ouvrent jamais ensemble (`not`, `and`, `latch`).
- Un scanner frontal (`facing-sensor`) : s’arrêter face à la caméra.
- Une porte à cellule photoélectrique (`light-sensor` avec `robotLamp`). Une chatière à hauteur de robot (porte de plan `crawl`, tête baissée).
- Trois boutons dans l’ordre annoncé par l’enceinte (`sequence` + `speaker` avec `tones`).
- Un coffre à code fait de commandes à crans : bouton à crans (`step-button`) + levier (`lever`) additionnés (`sum`), comparés (`compare` `equal`). Le mode d’alarme choisit quel code compte (`boolean-select`, `number-select`, `to-number`).
- Un front montant (`tick-delay` + `not` + `and`) réarme l’alarme ; la porte d’alarme combine `or`/`xor`.
- **Aussi :** journal fictif dans la console du navigateur (Browser Protocol, F12), carte d’accès transportée, panneau « Pourquoi cette porte est fermée ? ».

### Salle 4 — Laboratoire optique (laser)

Trois bancs dans une même pièce, séparés par des cloisons pleine hauteur.

- **Banc A :** un laser (`projector`, `controlled`) allumé par interrupteur. Un miroir plan tourné à la manivelle (`mirror`, `positions`). Un séparateur (`splitter`) envoie deux faisceaux sur deux détecteurs (`receiver`) combinés par `and`.
- **Banc B :** un prisme (`prism`, `dispersion`) sépare le rouge et le bleu sur deux détecteurs à spectre. Un filtre rouge à poser dans son support (`optical-filter`, objet `grippable`). Un obturateur coulissant (`slider` + `blocksLight`).
- **Banc C :** un miroir à cardan (`gimbal`, `tilt`) envoie le faisceau à l’étagère. Une lentille convergente sur chariot (`lens`) concentre le faisceau sur un détecteur à seuil (`threshold`). Un miroir concave ou convexe (`curvature`). Un diaphragme (`aperture`).
- Le miroir mobile se saisit à la pince (G, T, G).
- **Aussi :** capteur de lumière éclairé par le projecteur du robot (`light-sensor` + `projector`). Plafond de 8 branches par source respecté.

### Salle 5 — Chambre noire et archives (lumière, ombre, photo)

- **Ambiance :** salle sans soleil (`lighting.sun: false`, ambiante faible). Les commandes gardent une lueur de nuit (`lightLanguage`).
- **Ombre :** une seule lampe à ombre (`light` `spot`, `shadows`). Une forme tournée par une transmission (`gear` + `positions`) projette une flèche lisible sur le mur, lue par un `light-sensor`.
- **Révélation :** une lampe UV (`light` + `decal` `reveal: light`) révèle le code d’un cadenas.
- **Photo :** l’appareil photo est donné par disquette (`capabilities.camera: disk`). Une plaque indice (`photo-clue`), puis son lecteur (`photo-reader`).
- **Disquettes photo :** la disquette ARCHIVE protégée (`writeProtected`) va dans le projecteur fixe (`photo-projector`). Une disquette vierge garde une photo (`photoMemory`).
- **Secrets visuels :** un moiré et une image en deux parties (`decal` `match`, `snap`).
- **Projections modifiées :** une projection renvoyée par un miroir (`match.through`), filtrée sur une moitié, étirée par une lentille cylindrique (`lens` `cylindrical`), lue par une matrice photosensible (`photo-matrix`) à travers un diaphragme.
- **Aussi :** zoom, tableaux et documents (`decal` `artwork`, `document`). Au plus 2 projecteurs à disquette par salle, 3 projections en tout.

### Salle 6 — Entrepôt vertical (déplacements)

- **Plan :** un plan d’étage à plusieurs niveaux (`floorPlan`, `structure`), un escalier à marches de 6 cm (`shape: stairs`), une rampe (`ramp`), une mezzanine.
- **Ascenseurs :** trois modes (`elevator` `signal` sur bouton d’appel, `cycle`, `auto`). Une caisse poussée (`push-block`) sur l’ascenseur cyclique monte avec lui jusqu’à la plaque du sommet (`weight-plate`).
- **Saut :** installé par disquette. Terrain accidenté (suspension des chenilles), batterie limitée (`battery`).
- **Portes à charnière horizontale :** pont-levis au levier, herse au volant (`crank`, quatre crans), rideau métallique, trappe de sol qui contient une clé, barrière levante (`animation` en `follow`). Une plaque simple (`plate`).
- La clé de la trappe est transportée à la salle 7 (`item.carry`, `home: false` dans la salle 7).

### Salle 7 — Cœur AGI-R (finale)

- **Console :** la console accepte plusieurs disquettes (`accepts`), une par type : `memory` (texte et image), `system`, `access` (ouvre le cœur), `corrupt` (visage d’erreur) et `blank`.
- **Fin :** la clé apportée de la salle 6 ouvre la dernière porte. L’entité de fin de campagne (`goal` du manifeste de campagne) clôt la visite.
- **Cinématique finale :** pistes `robot` (`goto`, `turn`, `look`, `head`, `lamp`, `react` « victoire ») et caméra virtuelle. Réactions de la console.
- **Aussi :** sauvegarde et reprise de campagne (`checkpoint`), carnet récapitulatif, objectifs en `any`.

## 5. Inventaire de ce qu’il faut couvrir

Liste de contrôle. Chaque ligne doit apparaître au moins une fois dans une démo, à l’usage indiqué. Colonne « Salle » : la salle de la proposition § 4.

### A. Commandes du joueur

| Capacité | Schéma | Salle |
|---|---|---|
| Interrupteur | `switch` | 1, 2, 4 |
| Bouton temporisé | `timed-button` | 2 |
| Bouton à compteur | `counter` | 3 (appuis répétés sur la sonnette du sas) |
| Bouton à crans, sélecteur | `step-button`, `selector` | 3, 2 |
| Manivelle, levier, volant | `crank`, `lever` | 2, 3, 4, 6 |
| Digicode, clavier | `keypad` | 1, 3 |
| Terminal (indice, Ghost Protocol) | `terminal` (`hint`, `ghost`) | 1 |
| Plaque, zone invisible | `plate`, `zone` | 6, 1 |
| Interaction focalisée (panneau E) | runtime | toutes |

### B. Logique et signaux

| Capacité | Schéma | Salle |
|---|---|---|
| Portes logiques | `not`, `and`, `or`, `xor` | 3, 4 |
| Nombres | `sum`, `compare` (les 5 modes), `to-number`, `number-select`, `boolean-select` | 2, 3 |
| Transmission (nombre × rapport) | `gear` | 2, 5 |
| Mémoire, temps | `latch`, `signal-timer`, `tick-delay`, `sequence` | 2, 3 |
| « Pourquoi ? » (graphe lu à l’envers) | `runtime/explain.ts` | 3 (montré au Lab) |

`compare` a cinq modes (`equal`, `at-least`, `at-most`, `between`, `one-of`) : la démo en montre deux. Les trois autres restent couverts par les fixtures.

### C. Portes et passages

| Capacité | Schéma | Salle |
|---|---|---|
| Sortie, sortie verrouillée | `exit` (`locked`) | 1, 7 |
| Porte coulissante (latérale, vers le haut) | `door` `travel` | 1, 6 |
| Porte battante | `door` `swing` ±x/±z | 1, 3 |
| Charnière horizontale : trappe, pont-levis, barrière | `door` `swing` ±y (v28) | 6 |
| Coulisse, obturateur | `slider` (`blocksLight`) | 4 |
| Portes du plan d’étage : passage, porte, coulissante, arche, chatière | `floorPlan.doors.kind` | 3, 6 |
| Sas interverrouillé | assemblage | 3 |

### D. Objets et inventaire

| Capacité | Schéma | Salle |
|---|---|---|
| Objet à porter, socle | `item`, `socket` | 3, 6 |
| Objet transporté entre salles | `item.carry` (`home: false`) | 6 → 7 |
| Bloc à pousser, plaque de poids | `push-block`, `weight-plate` | 2, 6 |
| Objet saisi à la pince | `grippable` | 4 |
| Disquettes (7 sortes) | `disk.kind` : `memory`, `capability`, `system`, `access`, `blank`, `corrupt`, `photo` | 1, 5, 7 |
| Console AGI-R | `ai-console` (`faces`, `accepts`, `greeting`) | 1, 7 |

### E. Capteurs et appareils

| Capacité | Schéma | Salle |
|---|---|---|
| Capteur d’alignement | `facing-sensor` | 3 |
| Caméra de surveillance | `security-camera` | 3 |
| Capteur de lumière (lampe robot, projecteur, spectre) | `light-sensor` | 3, 4, 5 |
| Imprimante | `printer` | 2 |
| Haut-parleur, interphone, mélodie | `speaker` (`tones`) | 1, 3 |

### F. Lumière et indices visuels

| Capacité | Schéma | Salle |
|---|---|---|
| Lumière ponctuelle et spot, 6 styles | `light` (`kind`, `style`) | 1, 5 |
| Ombre demandée par l’auteur | `light.shadows` | 5 |
| Voyant | `lamp` | toutes |
| Marquages : texte, symbole, texture, tableau, document, panneau | `decal.content` | 1, 5 |
| Révélé par la lampe du robot ou une lumière | `decal.reveal` | 1, 5 |
| Éclairage de salle (ambiante, soleil, appoint, reflets) | `room.lighting` | 5 |
| Langage lumineux (lueur de nuit, clignotement) | `settings.lightLanguage` | 5 |

### G. Optique laser

| Capacité | Schéma | Salle |
|---|---|---|
| Laser, projecteur commandé | `projector` (`controlled`) | 4 |
| Détecteur (spectre, seuil) | `receiver` | 4 |
| Miroir plan, concave, convexe, à cardan | `mirror` (`curvature`, `gimbal`) | 4 |
| Lentille sphérique, cylindrique | `lens` (`form`) | 4, 5 |
| Séparateur, prisme | `splitter`, `prism` | 4 |
| Filtre, diaphragme | `optical-filter`, `aperture` | 4, 5 |
| Plafond : 8 branches par source | moteur | 4 |

### H. Photo et projection

| Capacité | Schéma | Salle |
|---|---|---|
| Appareil photo, zoom, vue robot | capacités `camera`, `zoom` | 5 |
| Indice photographique, lecteur | `photo-clue`, `photo-reader` | 5 |
| Projecteur à disquette | `photo-projector` (2 par salle au plus) | 5 |
| Disquette photo protégée, vierge, mémoire photo | `disk.photo`, `writeProtected`, `photoMemory` | 5 |
| Secrets visuels (moiré, deux images) | `decal.match` (`snap`, `through`) | 5 |
| Matrice photosensible | `photo-matrix` | 5 |
| Plafond : 3 projections | moteur | 5 |

### I. Déplacements et terrain

| Capacité | Schéma | Salle |
|---|---|---|
| Rampe, escalier | `shape: ramp`, `stairs` | 6 |
| Niveaux, mezzanine, plan d’étage | `floorPlan`, `structure` | 6 |
| Ascenseur (appel, cyclique, automatique) | `elevator.mode` | 6 |
| Saut, tête baissée | capacité `jump`, runtime | 6, 3 |
| Terrain accidenté, suspension | runtime | 6 |
| Batterie limitée | `room.battery` | 6 |

### J. Animation et automatismes

| Capacité | Schéma | Salle |
|---|---|---|
| Contrôleur de clip (`trigger`, `follow`) | `animation` | 2, 6 |
| Lecture d’un clip (état, valeur) | `animation-state`, `animation-value` | 2 |
| Convoyeur | `conveyor` | 2 |
| Modèle importé articulé | `articulated` | 2 |
| Pistes : clés, comportement, signal, événements, caméra, robot, sous-séquence | `track.type` | 2, 7 |
| Événements : son, contrôle de clip, réaction, attente de signal, attente de clip | `events.do` | 2 |
| Exclusion, cinématique passable | `exclusive`, `cinematic` | 2, 7 |
| Préréglages : éclairage, rotation, translation, mécanismes, matière | `animation/presets.ts` | 2, 6 |

### K. Robot

| Capacité | Où | Salle |
|---|---|---|
| Conduite, tête, lampe, pince | runtime | toutes |
| Capacités : départ, disquette, désactivée | `settings.capabilities` (`start`, `disk`, `off`) | 1, 5, 6 |
| Humeurs et réactions à l’arrêt | `settings.idleReactions`, `react` | 1, 7 |
| Carnet | capacité `notebook` | 1, 7 |

### L. Niveau et campagne

| Capacité | Où | Salle |
|---|---|---|
| Écran de chargement propre au niveau | `settings.loading` | 1 |
| Ghost Protocol, Browser Protocol | `settings.ghostProtocol`, `settings.browserProtocol` | 1, 3 |
| Réglages moteur par niveau | `settings.engine` | 5 (salle sombre) |
| Objectifs (`sequence`, `any`) | `room.objectives` | toutes |
| Campagne, fin, sauvegarde | manifeste (`goal`, `capabilities`), `checkpoint` | 1 → 7 |
| Rejeu | `runtime/replay.ts` | Lab (outil, pas gameplay) |

### M. Assets

- **Catalogue :** chaque salle puise dans les pièces de décor du catalogue (§ 4). Les 36 modèles fonctionnels à l’ajout sont utilisés tels quels.
- **Modèle importé :** au moins un, articulé (le bras robotique).
- **Surfaces :** matériaux de surface et textures importées (`surface`, `texture`) dans au moins une salle.

## 6. Matrice des 59 mécanismes

Vérifiée sur la liste de `mechanisms` dans `src/content/room.ts` (schéma v30).

| Salle | Mécanismes |
|---|---|
| 1 Accueil | `exit`, `switch`, `light`, `lamp`, `decal`, `speaker`, `keypad`, `door`, `zone`, `terminal`, `item`, `ai-console` |
| 2 Atelier | `animation`, `animation-state`, `animation-value`, `conveyor`, `articulated`, `selector`, `printer`, `weight-plate`, `compare`, `crank`, `gear`, `timed-button`, `signal-timer`, `latch` |
| 3 Sécurité | `security-camera`, `socket`, `not`, `and`, `or`, `xor`, `tick-delay`, `facing-sensor`, `light-sensor`, `sequence`, `counter`, `step-button`, `lever`, `sum`, `boolean-select`, `number-select`, `to-number` |
| 4 Optique | `projector`, `receiver`, `mirror`, `splitter`, `prism`, `optical-filter`, `slider`, `lens`, `aperture` |
| 5 Chambre noire | `photo-clue`, `photo-reader`, `photo-projector`, `photo-matrix` |
| 6 Entrepôt | `elevator`, `push-block`, `plate` |
| 7 Cœur | (aucun nouveau type : console, disquettes, cinématique) |

59 types, chacun placé au moins une fois. Les salles reprennent les types des autres salles quand l’énigme le demande.

## 7. Points à trancher

1. **Format des démos.** Documents JSON v30 édités au Studio (recommandé : c’est le format d’un auteur, ils passent par `migrateRoom` comme les autres) ou constructeurs TypeScript comme les salles actuelles du Lab.
2. **Capacités encore en développement.** Elles entrent dans les démos une fois stables. La salle qui les accueillera est à choisir au cas par cas. En attendant, une station de fixture suffit (AGENTS.md demande une scène reproductible, pas une salle).
3. **Budgets.** Les salles 2 (animations, bras, convoyeur) et 5 (ombre, 3 projections) sont les plus chargées. Elles se mesurent en Eco dès la première version. Si une salle dépasse, on la coupe en deux plutôt que de retirer un indice.
4. **Le banc de charge ANIM-06** reste une fixture de mesure, hors démo.
5. **Ce qui ne se joue pas** : rejeu, « Pourquoi ? », objectifs du Lab, Browser Protocol. Ils se montrent par un parcours guidé du Lab sur une salle de démo, pas par une énigme.
6. **Nom et thème** de la campagne : à choisir par le concepteur.

## 8. Ordre de réalisation proposé

1. Valider ce document (périmètre, 7 salles, format).
2. **Salle 1 en pilote**, construite au Studio. Mesurer le temps de construction, noter chaque manque du Studio rencontré.
3. Salles 2 et 3 : la logique et les automatismes, les plus exposés aux évolutions en cours.
4. Salles 4 et 5 : optique et photo, avec la parité `tests/optics-parity.test.ts`.
5. Salles 6 et 7, puis la campagne complète en e2e.
6. Retrait des salles absorbées, une par une, avec leur test repris par la démo :
   - galerie des portes 1 et 2 → salles 1, 3, 6 ;
   - surveillance et impression → salles 2, 3 ;
   - haut-parleurs et interphone → salles 1, 3 ;
   - objets d’énigme de base → salles 3, 5 ;
   - démo bureau à taille humaine → salle 1 ;
   - vitrine actuelle → remplacée par l’entrée de la campagne.

   Les stations des salles de présentation restent des fixtures.
