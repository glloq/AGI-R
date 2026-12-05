# 45 — Démos cibles : couvrir toutes les capacités du Lab

**Statut : proposition ; salle 1 construite (pilote).** Rédigé le 2026-12-04 sur la base `6941117` (schéma v30), mis à jour le 2026-12-05 sur `main` `ba4d4e4` (schéma v32). La salle 1 existe (§ 9) ; les salles 2 à 7 restent à construire.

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

## 4. Format proposé : une campagne de démonstration en 7 salles (8 avec la salle 2 coupée)

Un site industriel et de recherche abandonné, une pièce par étage. Les salles sont reliées (`exit`, objets transportés d’une salle à l’autre, sauvegarde de campagne). Chaque salle peut aussi s’ouvrir seule depuis le Lab.

| # | Salle | Pièce du catalogue | Familles principales |
|---|---|---|---|
| 1 | Accueil | Accueil et réunion, Bureau | Prise en main, portes, terminal, console AGI-R, haut-parleur |
| 2a | Ligne de production | Atelier et outillage, Électricité et machines | Animation, survol, convoyeur, manivelle, carter, arrêt d’urgence |
| 2b | Cellule robotisée | Robotique, Électricité et machines | Bras importé, cycle animé, compteur, imprimante |
| 3 | Poste de sécurité | Sécurité et contrôle | Caméra, capteurs, sas, nombres et codes, passage bas |
| 4 | Laboratoire optique | Laboratoire | Laser, miroirs, lentilles, séparateur, prisme, filtres, pince |
| 5 | Chambre noire et archives | Archives et courrier, Abandon | Salle sombre, ombres, photo, projection, secrets visuels |
| 6 | Entrepôt vertical | Construction, Toit et extérieur | Niveaux, escaliers, ascenseurs, saut, batterie, portes à charnière horizontale |
| 7 | Cœur AGI-R | Électricité et machines, Robotique | Console finale, disquettes, cinématique, fin de campagne |

### Salle 1 — Accueil (prise en main) — construite

Plan : un hall au sud, et derrière une cloison deux pièces au nord, le bureau (ouest) et le couloir de service (est).

- **Hall :** en quittant le paillasson, le haut-parleur de plafond accueille R-01 (`zone` → `speaker`). L’interphone (`speaker`) donne le code 4091. Le digicode (`terminal` sur le modèle `digicode`) ouvre la porte battante du bureau (`door` + `swing`). La porte reste ouverte une fois le code donné.
- **Bureau :** la disquette « Module lampe » (`item` + `disk.kind: capability`, `grants: lamp` ; réglage de niveau `capabilities.lamp: disk`) est au sol. Il faut allumer la console AGI-R (`ai-console`, `greeting`, visages) et l’y insérer : la lampe [F] est installée. Un interrupteur commande le plafonnier du bureau (`switch` → `light`).
- **Mot de passe :** peint au ras du sol sur le mur ouest (`decal`, `reveal: robot-lamp`, `clue`), il n’apparaît que sous la lampe du robot, même plafonnier allumé.
- **Terminal :** près de la porte vitrée, il demande le mot de passe (`terminal`, `hint`). La note de service de 1998, au mur du hall, donne l’ancien mot de passe : le Ghost Protocol le refuse avec son message, sans rien ouvrir.
- **Porte vitrée :** elle coulisse quand R-01 est devant **et** que le mot de passe est donné (`zone` + `terminal` → `and` → `door`).
- **Couloir de service :** sombre. L’interrupteur « Alimentation du couloir » allume le plafonnier, déverrouille le monte-charge (`exit`, `locked`) et fait parler le haut-parleur du couloir.
- **Aussi :** panneau des commandes (`decal` `document` `panel`), écran de chargement propre au niveau (titre et deux transmissions), réactions à l’arrêt, lueur de nuit des commandes, carnet (annonces), objectifs du Lab en `sequence`.
- **Écart avec la proposition :** le digicode est un `terminal` (modèle du kit), pas un `keypad`. Le `keypad` passe à la salle 3.

### Salle 2 — Atelier de production (automatismes) — construite, coupée en 2a et 2b

Construite d’abord en une salle : 70 appels de rendu au pire en Éco, pour un budget de 50 (§ 10). Coupée en deux, comme le prévoit le § 7, sur décision du concepteur. Chaque moitié tient le budget.

#### Salle 2a — Ligne de production

Plan : le pupitre au sud, le convoyeur au milieu (d’ouest en est), la plaque de prise au bout, la trappe vers la cellule au nord-est.

- **Arrivée :** un survol de caméra (`camera`, quatre plans) présente la ligne ; [Entrée] le passe (`cinematic.skippable`, `lock: all`).
- **Mise en route :** « Départ cycle » (`switch`) lance le clip « Mise en route de la ligne » (`animation`) : les trois néons s’allument en décalé (piste `keys` sur `light.on`, `stagger`), puis le clip attend « Carter fermé » (événement `wait` sur signal). Le carter est une mémoire (`latch`) basculée par un bouton (`timed-button` → entrée `toggle`), avec son voyant (`lamp`). Carter fermé : un clic, le gyrophare tourne (`play` d’un clip `behaviour` en boucle) et le canal « marche » du clip passe à vrai (`animation-state` en lecture de canal).
- **Tapis :** il roule quand la ligne marche, que le bac n’est pas arrivé et qu’il n’y a pas d’arrêt d’urgence (`and` à trois entrées, deux `not`). La manivelle (`crank`, 4 crans) donne sa vitesse par une transmission (`gear` : cran × 0,3 − 0,3, soit 0 à 0,9 m/s). Le bac (`push-block`) arrive sur la plaque de prise (`weight-plate`), ce qui arrête le tapis.
- **Sortie :** bac livré et ligne en marche (`and`), la trappe vers la cellule (`exit`, `locked`) s’ouvre.
- **Arrêt d’urgence :** bouton temporisé 5 s (`timed-button`) ; il fige le tapis et fait clignoter le plafonnier (`signal-timer` en mode `repeat`, puis `not` → `light`).
- **Aussi :** mode d’emploi au mur (`decal` `document` `panel`), écran de chargement propre, réactions à l’arrêt, lueur de nuit, sons de clip (`sound`), objectifs du Lab en `sequence`.

#### Salle 2b — Cellule robotisée

Plan : la cellule du bras au nord, l’imprimante, le digicode et la sortie au sud. Les deux groupes ne sont jamais dans le même cadre : c’est ce qui tient le budget.

- **Bac :** R-01 pousse le bac (`push-block`, [E], 0,25 m par poussée) sur la plaque de prise (`weight-plate`) devant la cellule.
- **Cycle :** bac en place, le clip « Cycle du bras » tourne en boucle (`animation`, entrées `start` et `enable`). Son canal numérique « pose » mène le bras importé (`animation-value` → `articulated`, entrée `value`, poses 1 à 4). Son canal « validation » le montre sur le bouton de la cellule (`lamp`) et compte une pièce (`count`, entrée `up`). Le sélecteur de la cellule (`selector`) règle la cadence par une transmission (`gear` → entrée `speed` du clip : ×1, ×1,5, ×2).
- **Code :** trois voyants « pièce produite » au-dessus de la cellule (`compare` `at-least` 1, 2, 3). À trois pièces, l’imprimante (`printer`) sort la feuille « LOT N° 3 / CODE 5308 » après trois secondes. Le code se tape au digicode de la sortie (`terminal` sur le modèle `digicode`), qui déverrouille la trappe (`exit`, `locked`).
- **Aussi :** consignes au mur (`decal` `document`), écran de chargement propre, sons de clip.

#### Écarts avec la proposition

- Le tapis s’arrête sur la plaque (`not`), pas en fin de clip.
- Les pièces sont comptées par `count`, pas par les tours d’`animation-value`.
- Le sélecteur règle la cadence du bras, pas ses poses.
- Pas de groupe exclusif, de piste `sub` ni de préréglage nommé. Un seul décor animé : le gyrophare.
- Le digicode de sortie est un `terminal`, comme en salle 1.
- Le robot porté par le tapis n’est pas essayé.
- L’alarme est le plafonnier qui clignote, pas une balise : une lampe ne peut pas tourner (« ce mécanisme oriente déjà son visuel »), et le gyrophare reste un décor animé.
- Le bac ne passe pas d’une salle à l’autre : chaque salle a le sien.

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
| Digicode (terminal), clavier à mélodie | `terminal` (modèle `digicode`), `keypad` | 1, 3 |
| Terminal (indice, Ghost Protocol) | `terminal` (`hint`, `ghost`) | 1 |
| Plaque, zone invisible | `plate`, `zone` | 6, 1 |
| Interaction focalisée (panneau E) | runtime | toutes |

### B. Logique et signaux

| Capacité | Schéma | Salle |
|---|---|---|
| Portes logiques, jusqu’à 4 entrées et « au moins N » (v32) | `not`, `and`, `or`, `xor` | 1, 3, 4 |
| Nombres | `sum`, `compare` (les 5 modes), `to-number`, `number-select`, `boolean-select` | 2, 3 |
| Transmission (nombre × rapport) | `gear` | 2, 5 |
| Mémoire, temps | `latch` (bascule v31), `signal-timer` (modes v31), `tick-delay`, `sequence` | 2, 3 |
| Compteur qui monte et descend (v31) | `count` | 2 |
| État du niveau : démarré, objectif, terminé (v31) | `game-state` | 7 |
| « Pourquoi ? » (graphe lu à l’envers) | `runtime/explain.ts` | 3 (montré au Lab) |

`compare` a cinq modes (`equal`, `at-least`, `at-most`, `between`, `one-of`) et compare deux nombres depuis v32 : la démo en montre deux. Les autres restent couverts par les fixtures. `sum` calcule aussi une différence, un produit, un minimum ou un maximum (v31).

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

## 6. Matrice des 61 mécanismes

Vérifiée sur la liste de `mechanisms` dans `src/content/room.ts` (schéma v32).

| Salle | Mécanismes |
|---|---|
| 1 Accueil (construite) | `exit`, `switch`, `light`, `decal`, `speaker`, `door`, `zone`, `terminal`, `item`, `ai-console` |
| 2a Ligne (construite) | `animation`, `animation-state`, `conveyor`, `weight-plate`, `crank`, `gear`, `timed-button`, `signal-timer`, `latch`, `lamp` |
| 2b Cellule (construite) | `animation`, `animation-state`, `animation-value`, `articulated`, `selector`, `printer`, `weight-plate`, `compare`, `gear`, `count`, `lamp` |
| 3 Sécurité | `security-camera`, `keypad`, `socket`, `not`, `and`, `or`, `xor`, `tick-delay`, `facing-sensor`, `light-sensor`, `sequence`, `counter`, `step-button`, `lever`, `sum`, `boolean-select`, `number-select`, `to-number` |
| 4 Optique | `projector`, `receiver`, `mirror`, `splitter`, `prism`, `optical-filter`, `slider`, `lens`, `aperture` |
| 5 Chambre noire | `photo-clue`, `photo-reader`, `photo-projector`, `photo-matrix` |
| 6 Entrepôt | `elevator`, `push-block`, `plate` |
| 7 Cœur | `game-state` (console, disquettes, cinématique) |

61 types, chacun placé au moins une fois. Les salles reprennent les types des autres salles quand l’énigme le demande.

## 7. Points à trancher

1. **Format des démos.** Documents JSON au schéma courant (v32), édités au Studio (recommandé : c’est le format d’un auteur, ils passent par `migrateRoom` comme les autres) ou constructeurs TypeScript comme les salles actuelles du Lab.
2. **Capacités encore en développement.** Elles entrent dans les démos une fois stables. La salle qui les accueillera est à choisir au cas par cas. En attendant, une station de fixture suffit (AGENTS.md demande une scène reproductible, pas une salle).
3. **Budgets.** Les salles 2 (animations, bras, convoyeur) et 5 (ombre, 3 projections) sont les plus chargées. Elles se mesurent en Eco dès la première version. Si une salle dépasse, on la coupe en deux plutôt que de retirer un indice.
4. **Le banc de charge ANIM-06** reste une fixture de mesure, hors démo.
5. **Ce qui ne se joue pas** : rejeu, « Pourquoi ? », objectifs du Lab, Browser Protocol. Ils se montrent par un parcours guidé du Lab sur une salle de démo, pas par une énigme.
6. **Nom et thème** de la campagne : à choisir par le concepteur.

## 8. Ordre de réalisation proposé

1. Valider ce document (périmètre, 7 salles, format).
2. **Salle 1 en pilote** : faite (§ 9).
3. Salles 2 et 3 : la logique et les automatismes, les plus exposés aux évolutions en cours. Salle 2 faite et coupée en 2a et 2b (§ 10), chacune dans le budget Éco.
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

## 9. Salle 1 construite : comment, et ce qu’elle a appris

- **Fichier :** `src/content/demos/accueil.json`, document de niveau au schéma v32 (60 entités, 11 liens). Il s’ouvre au Lab (`?page=lab&scene=demo-accueil`), chargé à part (son propre morceau au build), et s’édite au Studio comme tout niveau.
- **Fabrication :** assemblée avec les fonctions du Studio, une seule fois, par un script jetable : `createClosedRoom` (pièce), `insertPrefab` (`intercom-code`, `door-auto-glass`), `createPiece` (décor du catalogue : pièces Accueil et réunion, Bureau, Archives, Partout). Le document produit est validé par `roomSchema`. Le script n’est pas gardé : le JSON est la source, il se modifie au Studio.
- **Écart avec « construite au Studio » :** la salle n’a pas été posée à la souris. Le temps de construction d’un auteur n’est donc pas mesuré, et les manques de l’outil ne sont pas encore relevés. À faire : une reconstruction à la main par un auteur, chronométrée.
- **Ce qu’elle a appris :**
  - une porte battante ouverte à 90° barre le passage le long de la cloison : on la contourne. À garder en tête pour placer les objets derrière une porte ;
  - les prefabs ne se tournent que d’un demi-tour (`turnedPrefab`) : les cloisons sont donc toutes est-ouest ;
  - le digicode du kit est un `terminal` ; le `keypad` sert aux mélodies.
- **Tests :**
  - `tests/demo-accueil.test.ts` (5) : schéma courant et aucune erreur de niveau ; modèles adaptés à leur mécanisme ; parcours complet dans la simulation ; porte du bureau qui reste ouverte ; lampe refusée sans disquette ;
  - `tests/e2e/demo-accueil.spec.ts` : la salle jouée au clavier dans le navigateur, de l’accueil au monte-charge ;
  - objectifs du Lab : `demo-accueil` dans `sandbox-objectives.ts` (interphone et digicode, console, mot de passe lu, terminal, alimentation du couloir).
- **Mesuré** (une série, rendu logiciel, depuis le départ, 4 directions) : au pire 47 appels de rendu et 8 046 triangles en Éco, pour un budget de 50 et 30 000. La salle tient, mais à 3 appels de la limite Éco : les salles 2 et 5, plus chargées, devront regrouper le décor ou se couper en deux.
- **Non mesuré :** l’intérieur du bureau et du couloir, le temps d’image. Rien n’est qualifié sur matériel.
- **Test navigateur :** 3 passages sur 3.

## 10. Salle 2 construite, puis coupée en deux

- **Fichiers :** `src/content/demos/ligne.json` (2a : 36 entités, 17 liens, 3 clips, 4 caméras) et `src/content/demos/cellule.json` (2b : 34 entités, 15 liens, 1 clip). Au Lab : `?page=lab&scene=demo-ligne` et `?page=lab&scene=demo-cellule`. Fabriquées comme la salle 1 : `createClosedRoom`, `insertPrefab` (`robot-arm-cell` en 2b), `createPiece` (décor), clips écrits en données, validés par `roomSchema`, scripts jetables non gardés.
- **Couverture :** les 16 types prévus pour la salle 2 (§ 6) sont répartis entre 2a et 2b. Il y a aussi `switch`, `push-block`, `not`, `and`, `terminal`, `exit`, `decal` et `light`.
- **Première version, une salle** (`atelier.json`, retirée) : 70 appels au pire en Éco, vue du départ au nord-est, après quatre retraits sans perte d’indice (78 au départ).
  - Répartition mesurée par variantes, un groupe d’objets sorti du cadre à la fois : cellule du bras ≈ 17 ; pupitre ≈ 17 ; porte et imprimante ≈ 9 ; ligne ≈ 6 ; décor, néons, cloisons ≈ 2 à 3 chacun ; salle et robot ≈ 17.
  - Chaque mécanisme visible coûte environ 2 appels (corps et voyant) ; seuls les décors statiques sont fusionnés.
  - Le rendu n’élimine que hors du cadre, pas derrière un mur : une cloison ne fait rien gagner. D’où la coupe, et en 2b la disposition qui met la cellule et l’imprimante dos à dos.
- **Mesuré après la coupe** (une série, rendu logiciel, Éco, 9 à 10 vues par salle : départ dans 4 directions, puis pupitre, plaque, centre et coins) :

  | Salle | Pire vue | Appels (budget 50) | Triangles (budget 30 000) |
  |---|---|---|---|
  | 2a Ligne | départ, nord-est | **39** | 4 736 |
  | 2b Cellule | coin sud-ouest, regard au nord-est | **46** | 5 832 |

  L’outil d’audit (`tools/engine-audit/draw-calls.mjs`, 6 s dès le chargement, survol compris en 2a) donne en Éco 10 à 39 appels pour 2a (20,6 en moyenne) et 16 à 47 pour 2b (28,9 en moyenne) ; Normal est identique à un appel près. Pour tenir en 2b, le plafonnier n’a pas de modèle du kit et un décor (cartons) a été retiré.
- **Tests :**
  - `tests/demo-ligne.test.ts` (5) : schéma et niveau ; modèles et solides ; parcours complet (carter, manivelle, bac livré, trappe) ; arrêt d’urgence (tapis figé, plafonnier qui clignote, reprise) ; sans carter, rien ne démarre et la trappe reste fermée ;
  - `tests/demo-cellule.test.ts` (5) : schéma, niveau et bras importé ; modèles et solides ; parcours complet (bac poussé, trois pièces, feuille, code, sortie) ; poses du bras et cadence ; sans bac, rien ne bouge ;
  - `tests/e2e/demo-ligne.spec.ts` et `tests/e2e/demo-cellule.spec.ts` : chaque salle jouée au clavier dans le navigateur ;
  - objectifs du Lab : `demo-ligne` (carter, ligne en marche, bac livré) et `demo-cellule` (bac sur la plaque, trois pièces, code tapé).
- **Appris :**
  - une feuille imprimée au sol prend le focus d’un digicode voisin : on les écarte de 2 m ;
  - avant le premier cycle, le canal « pose » lit 0, pas 1 (le bras reste au repos).
- **Non mesuré :** le temps d’image ; rien n’est qualifié sur matériel.
- **Test navigateur :** 3 passages sur 3 pour chaque salle.
