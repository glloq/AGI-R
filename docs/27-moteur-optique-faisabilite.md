# Moteur optique et mécanismes photographiques — faisabilité et roadmap

Date : 2026-12-01. Base auditée : `a2bc44f`. Le cahier des charges citait `ee424fa`. Deux commits sont arrivés depuis : la vue robot (obturateur, zoom, tête penchée, mémoire photo rouge) et la projection réglable (trapèze, miroirs). Ligne de base vérifiée sur `a2bc44f` : `npm run typecheck`, `npm run lint` et `npx vitest run` passent (77 fichiers, 462 tests).

Ce document répond à la demande « Extension du moteur optique et des mécanismes photographiques ». Il ne la recopie pas : il vérifie ce qui est faisable dans l'architecture actuelle et signale ce qui contredit les règles du projet (AGENTS.md, docs/03, ADR 0007 et 0010). Il propose ensuite un découpage en lots **O0 à O7**. Ces noms évitent la confusion avec les lots P0–P9 de la [roadmap](08-roadmap.md).

## État au 2026-12-01

Les lots O0 à O7 sont implémentés et testés (détails, preuves et limites : [STATUS](STATUS.md) ; guide auteur : [docs/28](28-guide-enigmes-optiques.md)).

Écarts assumés par rapport à ce plan :
- **Pas de flou de mise au point** : un sténopé suivi d'une lentille reste net partout (ADR 0029).
- **Diaphragme rendu par son maillage percé**, sans spot de plus (ADR 0030).
- **Non réalisés** : écran translucide, socket « support », reflet planaire pour photographier dans un miroir, photo d'une disquette affichée sur la console.

Rien n'est qualifié sur anciens PC : la mesure B04 sur matériel reste à faire.

**Depuis le 2026-12-03** : le projecteur indépendant à disquette (`photo-projector`, schéma v22) projette la photo d'une disquette insérée, avec le même calcul que le robot. Le plafond de 3 projections devient un plafond **par salle**, partagé entre le robot et deux projecteurs fixes au plus ([docs/engine/20](engine/20-projecteur-a-disquette.md), [ADR 0054](adr/0054-projecteur-a-disquette.md)).

## 1. Verdict

**Réalisable en grande partie, à quatre conditions** :

1. **Pas de simulation physique de la lumière.** On trace un **rayon principal** par chemin. On y ajoute un **état paraxial par axe** (matrices ABCD 2 × 2) et des **sources virtuelles** :
   - un miroir plan ou courbe, ou une lentille mince, transforme un projecteur sténopé en un autre projecteur sténopé ;
   - Three.js sait déjà rendre un tel projecteur (`SpotLight.map`, déjà utilisé par le robot).
2. **Le projecteur du robot devient un état du `World`** : allumage, rapport de projection, corrections, photo choisie. Aujourd'hui cet état vit dans `session.ts`. Les capteurs, le rejeu et les instantanés l'ignorent donc.
3. **Aucune décision logique ne lit de pixels capturés par le GPU** (ADR 0007, 0010). Un capteur qui « voit un motif » lit un **contenu logique** de la photo : images d'auteur captées, rectangles, transformations. Il ne lit jamais le framebuffer.
4. **Le plafond de projections photo rendues est fixé par salle et validé par le schéma.** Il est identique dans tous les profils. Le tableau « Eco 1 / Normal 2 / Fluide 3 réflexions » du cahier des charges est rejeté (§ 3).

**Ordre de grandeur** : huit lots, chacun livrable en une PR jouable et testée. Environ 60 % du cahier des charges est faisable tel quel. Environ 25 % l'est avec une reformulation (§ 3). Le reste est reporté ou abandonné : reflets visuels des miroirs, flou par surface, dispersion RGB d'une photo.

## 2. Audit : ce qui existe réellement

| Domaine | État réel (fichiers) | Écart avec ce que suppose le cahier des charges |
|---|---|---|
| Rayons | `runtime/optics.ts` `traceBeams` :<br>• un rayon fin par source ;<br>• spectre en **masque 3 bits**, sans intensité ;<br>• au plus 4 réflexions ;<br>• miroirs plans rectangulaires tournant sur **un seul axe** (x, y ou z) ;<br>• filtres et récepteurs en boîtes ;<br>• recalcul seulement quand une sortie change (`World.refreshSignals`). | Pas d'intensité, d'ouverture ni de divergence, donc aucun point focal possible. **Attention aux noms** : le mécanisme `projector` est un *laser*, et le « projecteur » du robot est autre chose. |
| Photo | `rendering/robot-photo.ts` :<br>• capture par `readPixels` vers un canvas 2D de 768 px au plus ;<br>• exposition auto `autoLevels` ;<br>• deux emplacements (dernière photo, photo gardée). | Conforme. La capture récursive fonctionne déjà mécaniquement : photo et diapositive sont deux canvas 2D distincts, sans boucle GPU (voir O1). |
| Projection | `PhotoProjection` :<br>• un `SpotLight` à carte 512² et ombre 512/1024, **hors du budget d'ombres** des profils ;<br>• trapèze et miroirs peints en grille affine 8 × 8 ;<br>• calage `snapProjection` sur écrans verticaux seulement, **sans roulis**. | Il n'y a ni réflexion, ni filtre, ni masque appliqué à la photo. Le calage refuse le sol et le plafond. |
| Lecteur photo | `photo-reader` compare un **code**. Ce code vient du `photo-clue` visé au centre au moment de la prise. La lecture est déclenchée par `session.ts` quand l'axe de la tête touche le lecteur. | Le lecteur ne voit ni miroir, ni filtre, ni masque, ni trapèze. C'est exactement le contournement que le cahier des charges veut interdire. |
| Capteurs | `receiver` : rayons seulement. `light-sensor` : lampes et lampe du robot (`runtime/lighting.ts`). | **Le projecteur du robot n'est l'émetteur d'aucun capteur.** |
| Disquette photo | `disk.kind: 'photo'` (schéma v10) est une **capacité** : la porter autorise « Garder ». La photo vit dans `RobotPhoto.kept`, pas dans la disquette. | La photo n'est pas attachée au support. Elle reste projetable après qu'on a posé la disquette. Il n'existe ni disquette préenregistrée ni protection en écriture. |
| Sauvegarde | Checkpoint v2 dans IndexedDB (`agi-r`, un seul store). `photoMemory` y est une **data URL JPEG** d'au plus 500 ko, à l'intérieur du JSON. | Pas de stockage binaire. Pas de lien entre photo et support. |
| Signaux | Ports **statiques** par type (`content/room.ts` `ports`). `latch`, `signal-timer`, `tick-delay` et `threshold` existent (v16 : `threshold` et la fenêtre d'angle deviennent le comparateur `compare`, et les signaux portent des crans et des nombres, [docs/35](35-signaux-crans-et-nombres.md)). Le validateur ajoute les dépendances optiques (récepteur ← commandes optiques) pour refuser les cycles. | Une matrice 5 × 5 ne peut pas avoir 25 sorties sans changer le modèle des ports. Hystérésis, durée et mémorisation existent déjà en briques. |
| Manipulation | Pince : accessoires non solides de 24 cm au plus, et seuls les **miroirs d'axe Y**. Un `socket` **cache** l'objet inséré. `slider` (chariot piloté par angle ; v16 : par cran, selon ses positions en %), `crank`, `lever` à crans et `gear` existent. | Le banc optique est presque entièrement composable avec l'existant. Il manque un socket « support » qui laisse l'objet actif optiquement. |
| Orientation | Les mécanismes gardent les quarts de tour (OBB non testées, ADR 0023). | L'orientation optique doit vivre dans les paramètres du mécanisme, pas dans la boîte de collision. C'est déjà le cas du miroir. |
| Rendu des miroirs | Matériau `gloss`. Les reflets d'environnement n'existent qu'en profil Qualité. **Aucun reflet planaire.** | « Photographier une image visible dans un miroir » est impossible aujourd'hui (§ 3, point 8). |
| Assets | Existent : `mirror`, `projector`, `receiver`, `filter-frame`, `laser-emitter`, `lens-mount` (décor associé à `optical-filter`), `optical-table`, `floppy`. Kit procédural, 600 triangles au plus, matériau unique à couleurs par sommet. | **Aucune branche d'optimisation d'assets n'existe** : le dépôt n'a que `main` et la branche de travail. |
| Studio et Lab | Scènes `optics-lab`, `alignment-lab`, `angle-lab`, `memory-lab`, `shutter-lab`… L'inspecteur `entity-fields.ts` est généré par type. | Le cadre est prêt à recevoir les nouveaux types. |

## 3. Ce qu'il ne faut pas suivre tel quel

1. **Budgets par profil des réflexions photo (1/2/3), des échantillons (9/25/81) et de la texture intermédiaire (256²).**
   - Ces budgets contredisent la règle « ne jamais retirer un indice » et « logique identique dans tous les profils » : une énigme à deux réflexions deviendrait illisible en Eco.
   - Une diapositive de 256² détruit les sous-pixels 2 × 2 du partage de Naor–Shamir (ADR 0010).
   - **Remplacement** :
     - un plafond **par salle**, validé par le schéma comme « un seul spot à ombre par salle » : au plus 3 projections photo rendues (directe et 2 dérivées) ;
     - une diapositive fixe de 512² ;
     - les profils ne font varier que la taille des cartes d'ombre ;
     - le nombre d'échantillons logiques est fixe.
2. **« Validation par échantillonnage de l'image réellement projetée ».**
   - Les pixels capturés dépendent du profil, du pilote, des ombres, de la résolution et de l'exposition automatique : ils ne sont ni déterministes ni rejouables.
   - **Remplacement** : un `PhotoContent` logique. Il contient les images d'auteur captées (`img-`, `tex-`) avec leur rectangle, les transformations (miroirs, filtres, masques, trapèze) et la révision.
   - L'échantillonnage se fait sur le CPU, sur les images d'auteur décodées une fois. Les photos de campagne sont des PNG versionnés.
   - Une photo de « rien d'identifié » éclaire, mais ne porte aucun motif logique.
3. **Mise au point et netteté.**
   - Un spot Three.js est un projecteur sténopé, toujours net. Un flou qui dépend de chaque surface demanderait un shader par fragment.
   - **Remplacement** :
     - une mise au point *logique* : l'image est nette si la distance écran–lentille est dans la tolérance de l'image conjuguée ;
     - un flou *visuel* unique de la diapositive, calculé à la distance du point visé et repeint seulement quand il change.
4. **Déformations dépendant de la distance, aberrations, « vraie » réfraction.**
   - Le modèle paraxial suffit aux énigmes et reste prévisible pour le joueur.
   - Pas d'aberrations. Pas de loi de Snell sur des surfaces quelconques. Une plaque transparente se réduit à une transmission.
5. **Prisme séparateur RGB appliqué à une photo.** Il faudrait trois spots à ombre, hors budget. La dispersion RGB est réservée aux lasers. Pour une photo, le prisme ne fait que dévier.
6. **Séparateur sur une photo.** Il produit deux projections rendues, qui comptent dans le plafond par salle. Pour les lasers, les branches restent bornées : 8 par source.
7. **Écran translucide.** Il faut éclairer la face arrière : un correctif de shader limité aux matériaux marqués `translucent`. Faisable, mais reporté au lot O4. Ce n'est pas une option de rendu gratuite.
8. **Photographier une image vue dans un miroir.**
   - Il faut un rendu de reflet planaire, soit une passe de scène de plus par miroir et par image.
   - **Proposition** : seulement pour les miroirs marqués `reflective`, un seul actif, à résolution réduite, uniquement en vue robot quand il est dans le cadre.
   - Le lot reste soumis à une mesure B04. Il est en option (O7), pas un prérequis.
9. **Matrice photosensible avec une sortie par cellule.**
   - Les ports sont statiques. La matrice expose **une** sortie booléenne « motif reconnu ». Le motif (cellules allumées et éteintes) est une donnée.
   - L'hystérésis est intégrée au seuil d'intensité. La durée minimale et la mémorisation se composent avec `signal-timer` et `latch`, sans être recodées dans le capteur.
   - Les durées sont comptées en ticks de 30 Hz, jamais en images.
10. **Phases « P0–P3 » du cahier des charges.** Ces noms entrent en collision avec les lots du projet. Ils deviennent O0–O7.
11. **17 nouveaux assets.**
    - Les lentilles (convergente, divergente, cylindrique) et les miroirs courbes forment **un constructeur paramétrique par famille** : courbure, diamètre, épaisseur. Pas 17 maillages figés.
    - `photo-reader` et `floppy-reader` existent déjà en partie : le bloc et la console AGI-R.
    - On ne crée un asset que quand un mécanisme jouable l'utilise.
12. **« Conservation après fermeture du navigateur ».** Seul le Player de campagne a un checkpoint. Lab et Studio ne sauvegardent pas l'état de jeu. Le périmètre doit être explicite.
13. **« Ne pas recalculer à chaque image ».** C'est déjà le cas pour les rayons. La seule source de recalcul par tick sera la pose de la tête quand le projecteur est allumé. Elle est quantifiée et mise en cache.
14. **Calage automatique et composants.** Pour ne jamais contourner une énigme, le calage ne s'applique par défaut qu'à un **chemin direct**. L'écran déclare `snap: 'direct' | 'any' | false`. La migration traduit `true` en `'direct'`.

## 4. Architecture proposée

### 4.1 Couche optique commune (`src/runtime/optics/`)

- **Éléments analytiques**, dérivés des entités et indépendants du maillage :
  - miroir plan ou courbe (rayon signé, diamètre, réflectance) ;
  - lentille mince (focale signée, diamètre, transmission, sphérique ou cylindrique avec axe) ;
  - filtre (RGB en flottants, neutre) ;
  - masque ou diaphragme (polygone ou image d'auteur, rayon piloté par signal) ;
  - séparateur (partage R/T), prisme (déviation, dispersion pour les lasers) ;
  - écran, capteur, matrice.
- **Chemin optique** :
  - rayon principal : origine, direction, haut de l'image ;
  - état ABCD par axe, qui donne la position de la source virtuelle et le grossissement ;
  - spectre RGB et intensité ;
  - distance parcourue et portée restante ;
  - polygone d'ouverture dans l'espace de la diapositive ;
  - transformation d'image (3 × 3) et inversion ;
  - liste des éléments traversés (diagnostics, règles de calage) ;
  - profondeur de branche.
- **Sortie unique** `OpticalResult`, consommée par le rendu et par la logique. Il n'y a pas de géométrie dupliquée. Elle contient :
  - les segments des lasers ;
  - les **projecteurs virtuels** : position, cible, haut, angle, transformation et découpe de la diapositive, plan de coupe ;
  - les impacts sur les capteurs ;
  - les raisons d'échec (« hors ouverture », « occulté », « intensité 0,12 < 0,3 », « couleur »…).
- **Chemin rapide** : un laser sans lentille, sans miroir courbe ni séparateur suit l'algorithme actuel. `traceBeams` reste la référence d'un test de parité sur toutes les scènes existantes.
- **Garde-fous** :
  - 8 interactions par chemin, 8 branches par source ;
  - ordre de parcours déterministe, calcul en float64 ;
  - près d'un foyer (|1/s − 1/f| < ε), la source virtuelle est bornée à 50 m et l'intensité plafonnée ;
  - quand une limite est atteinte, le tracé s'arrête et un diagnostic est émis.

### 4.2 Rendu des projections photo : sources virtuelles

- **Miroir plan** :
  - le projecteur virtuel est le symétrique du projecteur par le plan du miroir ;
  - la diapositive est retournée et découpée par le contour du miroir, projeté dans l'espace de la diapositive (chemin canvas 2D) ;
  - la partie de l'image qui manque le miroir continue tout droit avec le spot direct. Le miroir porte son ombre derrière lui grâce à la carte d'ombre.
- **Lentille ou miroir courbe** : la source virtuelle est l'image conjuguée du projecteur (1/s + 1/s′ = 1/f). Le cône est recalculé et l'image retournée au-delà du point de convergence.
  - **Limite** : entre la lentille et le point de convergence, l'image est rendue exacte seulement à la distance visée, avec une diapositive mise à l'échelle.
- **Lentille cylindrique** : étirement anamorphique de la diapositive, évalué à la distance du point visé. C'est une approximation documentée, exacte en logique.
- **Éclairage parasite derrière un miroir** :
  - les objets situés entre la source virtuelle et le miroir ne doivent pas être éclairés ;
  - correctif **unique** de `ShaderChunk` (boucle des spots) : un plan de coupe par spot virtuel, sous forme d'uniforme ;
  - ces objets sont aussi exclus des ombres du spot virtuel par les calques de la caméra d'ombre.
- **Coût maîtrisé** :
  - un pool fixe de 3 spots photo, préchauffés comme aujourd'hui (`warmShaders`) pour éviter les recompilations ;
  - les cartes d'ombre ne sont recalculées qu'au déplacement ;
  - intensité du spot virtuel = 28 × réflectance × transmission, avec une décroissance en 1/d² depuis la source virtuelle, ce qui est physiquement cohérent.

### 4.3 Projecteur, photo et disquette dans le `World`

- Nouvelle action `projector` : allumage, rapport de projection, trapèze, miroirs, support choisi. Elle entre dans l'instantané et le rejeu.
- `read-photo` n'est plus poussée par `session.ts` : le `World` la déduit de l'extrémité du chemin optique.
- `PhotoContent` logique (contenu, révision, images, code, rapport, aspect, origine `capture` ou `authored`) dans le monde. Les pixels restent dans le rendu.
- **Disquette photo = support réel** :
  - identité stable : `carry.key`, sinon salle et entité ;
  - photo d'auteur facultative `disk.photo: { image, writeProtected }` ;
  - la photo n'est projetable que si le robot porte le support ;
  - « Garder » écrit sur le support choisi, sauf s'il est protégé ;
  - la console AGI-R affiche la photo d'un support inséré.
- **Persistance** :
  - base `agi-r` en version 2 avec un store `photos`, qui contient des Blobs PNG ou JPEG sous la clé `campagne/support/révision` ;
  - checkpoint v3 avec `photos: [{ support, révision, largeur, hauteur, méta }]` ;
  - checkpoint et Blob écrits dans **une seule transaction** ;
  - les révisions non référencées sont supprimées : au plus 2 par support, pour la reprise d'essai ;
  - migration v2 → v3 : `photoMemory` passe sur le premier support photo porté, ou reste en attente jusqu'au prochain ramassage.

## 5. Faisabilité par section du cahier des charges

| § | Sujet | Verdict | Lot |
|---|---|---|---|
| 3 | Consolidation de l'existant | Faisable : tests de caractérisation d'abord | O0 |
| 4 | Couche optique commune | Faisable avec chemin principal, ABCD et sources virtuelles (§ 4.1) | O0, O2 |
| 5 | Miroirs plans pour lasers et photos, ouverture, multi-réflexions, atténuation, 2 axes, pince, manivelle | Faisable. Les 2 axes demandent une seconde entrée angulaire et une migration. | O2, O6 |
| 5 | Photographier dans un miroir | Coûteux : reflet planaire en option, sous mesure | O7 |
| 6 | Miroirs concaves et convexes | Faisable en paraxial. Pas de « déformation dépendant de la distance ». | O3 |
| 7 | Lentilles convergentes, divergentes, combinaisons | Faisable : ABCD, foyers bornés | O3 |
| 7 | Lentille cylindrique | Logique exacte. Rendu approché à la distance visée. | O3 |
| 7 | Mise au point | Révisé en O3 : un sténopé suivi d'une lentille reste net partout, donc pas de flou ; la concentration d'un laser au foyer est simulée ([ADR 0029](adr/0029-lentilles-et-miroirs-courbes.md)) | O3 |
| 8 | Filtres RGB, CMJ, neutre, personnalisés, successifs, sur photo | Faisable : spectre flottant, diapositive teintée sur le CPU | O4 |
| 8 | Filtrage partiel de l'image | Faisable : polygone d'ouverture | O4 |
| 8 | Masques, masque perforé, diaphragme, plaques | Faisable : masque = image d'auteur ou forme | O4 |
| 8 | Prisme (déviation), séparateur | Faisable, dans le plafond par salle | O5 |
| 8 | Dispersion RGB d'une photo | **Abandonnée** : lasers seulement | O5 |
| 9 | Projection réfléchie, réfractée, filtrée, masquée | Faisable : sources virtuelles | O2–O4 |
| 9 | Surfaces inclinées, courbes, sol, plafond | Rendu déjà correct (lumière projetée). Calage étendu au sol, au plafond et au roulis. | O2 |
| 9 | Écrans translucides | Faisable avec un correctif de shader ciblé | O4 |
| 10 | Photo récursive | Déjà possible mécaniquement. À ajouter : exposition fixe facultative, photo précédente gardée jusqu'à confirmation, contenu logique composé. | O1 |
| 11 | Disquette photo complète et persistance binaire | Faisable (§ 4.3) | O1 |
| 12 | Capteurs : laser, lampe, pièce, projecteur, couleur, intensité, durée | Faisable. Durée et mémoire par composition de `signal-timer` et `latch`. | O2, O4 |
| 12 | Matrice photosensible | Faisable : une sortie « motif reconnu », contenu logique | O4 |
| 13 | Banc optique | Faisable avec `slider`, `crank`, `lever` et un socket « support » | O6 |
| 14 | Assets | Faisable : constructeurs paramétriques, 600 triangles au plus, axe optique déclaré dans `asset-kit` | dans chaque lot |
| 15 | Studio : catalogue, inspecteur, couches de débogage, raisons d'échec | Faisable dans l'interface existante | dans chaque lot, puis O7 |
| 16 | Performances | Faisable avec cache et plafonds. Qualification matérielle B04 à faire. | O7 |
| 17–18 | Scènes et tests | Faisable : une scène par lot | dans chaque lot |

## 6. Roadmap

Chaque lot livre :
- le runtime, le schéma et sa migration ;
- le Studio (catalogue, inspecteur, aperçu) ;
- une scène du Lab avec son objectif Sandbox ;
- des tests unitaires et e2e ;
- les mises à jour de STATUS et d'un ADR si une décision structurante est prise.

Un lot n'est terminé que s'il est jouable, configurable, sauvegardable et testé (AGENTS.md).

| Lot | Contenu | Dépend de | Scènes de qualification | Critère de sortie |
|---|---|---|---|---|
| **O0 — Socle** | • Tests de caractérisation de `traceBeams`, du calage et des lecteurs sur toutes les scènes<br>• Projecteur du robot dans le `World` (action, instantané, rejeu)<br>• `read-photo` déduit par le monde<br>• Couche `runtime/optics/` à parité (miroirs plans, filtres, récepteurs), spectre RGB flottant rétrocompatible<br>• Renommage d'affichage « laser » pour le mécanisme `projector`, identifiant inchangé | — | Scènes optiques existantes inchangées | Parité bit à bit des récepteurs, rejeu du projecteur, 462 tests et plus verts, aucune migration de salle cassée |
| **O1 — Support photo** | • Disquette photo comme support réel (identité, accès, écriture, protection, photo d'auteur)<br>• Affichage sur console<br>• Store `photos` dans IndexedDB, checkpoint v3 et migration<br>• Nettoyage des révisions<br>• Exposition auto ou fixe, photo précédente gardée jusqu'à confirmation | O0 | `photo-floppy`, `photo-persistence`, `photo-recursive` | Écrire, remplacer, éjecter, réinsérer, changer de salle, recharger le navigateur. Une ancienne sauvegarde v2 est reprise. Pas de croissance du store sur 50 remplacements. |
| **O2 — Photo et miroirs plans** | • Projecteurs virtuels, découpe par le contour du miroir, inversion, atténuation<br>• Plan de coupe par spot<br>• Pool de 3 spots, plafond par salle dans le schéma<br>• Capteurs éclairés par le projecteur (géométrie)<br>• Calage étendu (sol, plafond, roulis, `snap: 'direct'`)<br>• Lecteurs en bout de chemin | O0 | `photo-mirror`, `photo-double-mirror` | Logique et rendu cohérents (attributs `data-*` comparés au calcul), aucune recompilation au premier P, 3 spots mesurés en logiciel |
| **O3 — Lentilles et miroirs courbes** | • Mécanisme `lens` (sphérique ou cylindrique, focale signée, diamètre, transmission)<br>• `mirror.curvature`<br>• Lasers avec largeur et divergence, foyer, récepteur à seuil d'irradiance<br>• Photos par source virtuelle, mise au point logique et flou visuel unique | O2 | `lens-convergent`, `lens-divergent`, `lens-combination`, `lens-cylinder`, `mirror-concave`, `mirror-convex` | Formules vérifiées par tests (foyers, grossissement, signes), pas de NaN au foyer, réglages tolérants (crans) |
| **O4 — Filtres, masques, capteurs** | • Filtres photo (RGB, CMJ, neutre, personnalisés), filtrage partiel<br>• Masques et diaphragme piloté<br>• Écran translucide<br>• `light-sensor` étendu (lasers, projecteur, couleur, intensité, hystérésis)<br>• Matrice N × N à motif sur contenu logique | O2 | `photo-filter`, `photo-mask`, `photo-matrix` | Un motif masqué n'est jamais validé, profil Eco identique, durée en ticks |
| **O5 — Branches** | • Séparateur (partage R/T)<br>• Prisme : déviation, dispersion pour les lasers<br>• Plaque | O3 | `beam-splitter`, `optical-prism` | Deux récepteurs activés simultanément, plafonds de branches testés, pas de boucle infinie |
| **O6 — Banc optique** | • Socket « support » (l'objet reste optique)<br>• Pince étendue aux lentilles et filtres de 24 cm au plus<br>• Miroir à 2 axes (seconde entrée, migration)<br>• Rail à crans (`slider` et `lever`)<br>• Table, chariot et supports en assets paramétriques | O3, O4 | `optical-bench` | Tout le banc se règle à la pince, à la manivelle et au levier, avec sauvegarde et rejeu |
| **O7 — Intégration et qualification** | • Couches de débogage complètes (foyers, normales, cônes, raisons d'échec), masquées en jeu<br>• Guide auteur des énigmes optiques<br>• Option de reflet planaire « photographier dans un miroir » sous mesure<br>• Scène combinée<br>• B04 complet | O1–O6 | `optical-combination` | B04 mesuré sur la scène combinée. Sans mesure sur matériel cible, le statut reste « NON QUALIFIÉ ». |

**Parallélisme possible** :
- O1 peut avancer en parallèle d'O2, car seule l'action `projector` d'O0 leur est commune.
- O4 peut commencer dès O2, sans attendre O3.
- O5 et O6 viennent après O3.

## 7. Risques principaux

| Risque | Mitigation |
|---|---|
| Recompilation des shaders quand le nombre de spots change (gel au premier usage) | Pool fixe de 3 spots, préchauffé comme `warmShaders` |
| Coût GPU : jusqu'à 3 cartes d'ombre de plus pendant une projection | Plafond par salle, recalcul seulement au déplacement, 512² en Eco. Mesure B04 obligatoire avant qualification. |
| Correctif global de `ShaderChunk` fragile aux mises à jour de Three.js | Un seul point de correction, test de rendu dédié, version de Three.js épinglée |
| Énigmes trop exigeantes en précision (focale, alignement) | Crans, tolérances par écran, raisons d'échec visibles dans le Lab |
| Incohérence logique et rendu | Une seule sortie `OpticalResult` pour les deux. L'e2e compare les attributs `data-*` du rendu au calcul. |
| Écriture du checkpoint et des Blobs non atomique, retour à un essai précédent | Une seule transaction IndexedDB sur les deux stores, révisions conservées (2 par support) |
| Exposition auto répétée qui détruit l'information (récursion) | Mode d'exposition fixe par capture, choisi par l'auteur ou par le joueur |
