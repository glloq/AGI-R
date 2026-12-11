# Audit structurel du moteur (L00)

Date : 2026-12-02. Base : `dd2d13f` (`main` à `0ff6c45`, plus l'audit 38 et l'ADR 0045). Fondé sur la lecture du code, pas sur la documentation. Chiffres d'imports : `data/import-graph.md`, généré (hors du dépôt depuis docs/80) par `node tools/engine-audit/import-graph.mjs`.

**Limite.** Cet audit ne mesure rien : chaque coût cité est « NON MESURÉ » sauf mention d'une mesure déjà publiée (docs/32). Les lignes citées sont celles de la base ci-dessus.

## 1. Synthèse

- **Les couches sont saines.** 214 modules, 36 743 lignes, 504 imports statiques, **0 cycle**. `core`, `content` et `runtime` n'importent ni Three.js ni le DOM de rendu. Une seule frontière est franchie : `content/hierarchy.ts → runtime/collision-bodies.ts`.
- **Trois fichiers concentrent le moteur** : `runtime/world.ts` (1 439 lignes, 31 imports sortants), `rendering/view.ts` (1 327, 28), `apps/session.ts` (1 053, 35). Ils mêlent chacun cinq à dix responsabilités (§ 3).
- **Le moteur est déjà « sur changement » pour le rendu** (signature d'image, cartes d'ombre en cache, écrans repeints au changement), **mais pas pour la logique** : capteurs de lumière, marquages cachés, matrices et capteurs d'orientation sont réévalués à chaque tick, même quand rien n'a bougé (§ 4.4).
- **Le travail « de repos » existe** : à 20 Hz, sans image dessinée, la session reconstruit la signature, écrit ~25 diagnostics, cherche les cibles à portée et rafraîchit le HUD (§ 4.3).
- **Le Player ne charge aucun outil d'édition de `apps/`**, mais `View` embarque les outils de l'éditeur (gizmo, coupe des murs, fils, fantôme) et le Player garde **deux contextes WebGL** en vie après la première transition (§ 6, § 7).

## 2. Responsabilités par dossier

| Dossier | Modules · lignes | Rôle réel | Dépend de (statique) |
|---|---:|---|---|
| `core` | 7 · 480 | Horloge (`clock.ts`), bus de commandes et d'événements (`bus.ts`), file de chargement (`load-queue.ts`), régulateur de chargement (`loading.ts`), scénarios de banc (`benchmark-scenarios.ts`), suite d'objectifs (`sandbox-check.ts`), segment/boîte (`segment.ts`) | rien |
| `content` | 69 · 8 662 | Schéma de salle zod et migrations (`room.ts`, `signal-migration.ts`), plan d'étage, scènes du Lab, campagne, kit d'assets (données), réglages et besoins du niveau, budget de lumière (pur) | `core` (types), `runtime` (1 import, § 7.4) |
| `runtime` | 35 · 5 997 | État logique (`world.ts`), signaux, optique analytique (`optics/*`), terrain, pince, blocs, ascenseurs, consoles, projecteur logique, rejeu, visite (`journey.ts`), humeurs, caméra orbitale (maths) | `core`, `content` |
| `rendering` | 42 · 8 777 | Adaptateur Three.js : vue (`view.ts`), kit procédural (`kit/*`), surfaces et textures, lumières, masque de pièce, ombres de contact, projection photo, modèles importés, export GLB, pool de renderer | `core`, `content`, `runtime`, `loading` |
| `loading` | 10 · 650 | Écran de démarrage, préférences de chargement, IndexedDB des assets (textures, kit, modèles), images | `core` (types), `content` |
| `audio` | 2 · 179 | Sons synthétisés et correspondance mécanisme → son | `content` (types) |
| `apps` | 48 · 11 921 | Entrées (`play`, `lab`, `studio`, `benchmark`, `studio-test`), session de jeu, HUD, panneaux focalisés, éditeur du Lab, dialogues | tout |

`apps` pèse un tiers du code. `content/room.ts` est importé par 48 modules : c'est le contrat central, et il est stable.

## 3. Les trois fichiers concentrés

### 3.1 `src/apps/session.ts` — `startSession` (une fonction de 995 lignes)

| Lignes | Responsabilité |
|---|---|
| 72–106 | Écran de chargement du niveau, adoption des photos par le projecteur logique, chargement des photos d'auteur |
| 107–256 | État de la session (≈ 45 variables locales fermées) : horloge, caméra, visée, capacités, HUD robot, jauge de saut, cadre photo, sons, humeurs, Browser Protocol |
| 257–275 | Abonnement aux signaux : sons, humeurs, trace de diagnostic |
| 277–305 | Lecture des métriques (`readMetrics`) |
| 307–437 | Widgets DOM (bouton E, carnet, panneau focalisé), cibles, suspension, `expose()`, orbite et panoramique d'édition |
| 487–549 | **Tick de simulation** : entrées tenues → actions, visée lissée, `simulateTick`, retombées des actions (photo, disquette, sons, notices), journal de rejeu |
| 554–586 | Plan de préchauffage, humeurs |
| 588–779 | **Boucle `loop`** : première image, cadence, signature, dessin, capture photo, ~25 diagnostics, HUD, statut, bouton E, métriques toutes les 500 ms |
| 781–944 | Écouteurs clavier, pointeur, molette, perte et restauration du contexte |
| 952–1051 | API rendue : rejeu, hooks d'édition, profil, pause, pack de kit, modèles, `dispose` |

**Découpage cible** (extraction de fonctions qui reçoivent un petit contexte, pas de classes nouvelles) :

1. `apps/session-input.ts` : lignes 781–930, clavier et pointeur → `queue`, `pressed`, orbite. Testable sans WebGL.
2. `apps/session-diagnostics.ts` : `expose`, `readMetrics`, le bloc 684–727. Un seul objet « dernier état écrit », écrit seulement à l'image dessinée.
3. `apps/session-frame.ts` : signature de l'image (613–616) sous forme de champs comparés, sans chaîne.
4. `apps/session-photo.ts` existe déjà : y déplacer 666–683 et 688–703.
5. `startSession` reste la composition et la boucle.

### 3.2 `src/runtime/world.ts` — classe `World`

| Lignes | Responsabilité |
|---|---|
| 56–205 | Champs et construction : index par type de mécanisme, sorties initiales, horloges (`tick-delay`, `latch`, `signal-timer`), séquences |
| 207–296 | Disquettes photo, objets voyageurs entre salles |
| 298–422 | Instantané et restauration validée |
| 424–482 | Application des actions du joueur (`apply`, `perform`) |
| 484–588 | Projection photo logique : scène, cadre, cache des projections, lecteur photo, capteur éclairé par le projecteur, matrice photosensible |
| 590–729 | Lecture des signaux, angle visible, capacités, visibilité, `refreshSignals` (graphe + optique), `position` |
| 731–869 | Collision du robot, ascenseurs, saut, gravité |
| 871–951 | Révélation des marquages, capteurs de lumière, chenilles, zones, plaques, capteurs d'orientation |
| 953–1053 | Conduite et **tick** (`drive`, `step`) |
| 1055–1119 | Occlusion (`obstruction`), pince |
| 1121–1237 | Cibles à portée, affordances, sorties, terminal, Ghost Protocol |
| 1239–1402 | Table des interactions, crans, clavier, consoles, installation de capacités |
| 1409–1437 | `commitOutputs` : validation atomique d'un changement de sortie |

**Découpage cible** (modules purs qui reçoivent les lecteurs dont ils ont besoin, `World` reste la façade et l'état) :

1. `runtime/world-index.ts` : `Map` des entités par id, des liens par `(to, input)`, des porteurs (`mount`), des prises par objet. Supprime les recherches linéaires de § 4.4.
2. `runtime/world-sensors.ts` : 871–951 et 536–588, avec une clé d'invalidation (pose du robot, tête, lampe, révision des signaux, révision des corps mobiles).
3. `runtime/world-motion.ts` : 731–869 (collision, saut, gravité, ascenseurs).
4. `runtime/world-interactions.ts` : 1239–1402.
5. `runtime/world-photo.ts` : 484–534.

L'ordre dans le tick (`step`, 1004–1053) fait partie du contrat de rejeu : il ne change pas.

### 3.3 `src/rendering/view.ts` — classe `View`

| Lignes | Responsabilité |
|---|---|
| 68–327 | Champs et construction de la scène : renderer du pool, lumières, entités, lots statiques, robot, jauge de batterie |
| 395–430 | `draw` (invalidation des cartes d'ombre, rendu) et `precompile` |
| 433–690 | **`stage`** : pose de chaque entité dynamique, témoins, écrans, faisceaux, robot et suspension, lampes, ombres de contact, projecteur, caméra (orbite lissée, vue robot, transition), diagnostics |
| 697–795 | Remplacement des visuels (pack de kit, modèles importés) |
| 801–914 | Lumière de la salle, cadre d'ombre du soleil, plan d'ombres, profil, reflets |
| 920–998 | Création, remplacement et retrait d'une entité |
| 1001–1175 | **Outils de l'éditeur** : aperçu de déplacement, sélection, gizmo, coupe des murs, fils de signaux, masquage, fantôme, focus |
| 1177–1207 | Clé des écrans, projection écran, rayon de visée |
| 1221–1286 | Préchauffage des shaders, liste des lumières à ombre |
| 1288–1325 | Libération |

**Découpage cible** :

1. `rendering/view-editor.ts` : 1001–1175 et `buildGizmo`, monté seulement si `editable` (import dynamique : sort du Player).
2. `rendering/view-lighting.ts` : 801–914 (lumière, plan d'ombres, profil).
3. `rendering/view-camera.ts` : 592–689 (placement, lissage, transition), avec ses vecteurs de travail réutilisés.
4. `rendering/view-entities.ts` : 458–501 et 920–998 (pose et cycle de vie des entités).
5. `View` garde la scène, `draw`, `stage` (qui enchaîne les quatre) et `dispose`.

## 4. Qui s'exécute quand

Cadences : rappel d'image du navigateur (60 à 144 Hz), tick fixe 30 Hz (3 ticks de rattrapage au plus, `core/clock.ts:36-44`), échéance de rendu 20 ou 30 Hz (`clock.ts:46-51`), diagnostic toutes les 500 ms.

### 4.1 À chaque rappel d'image (même sans rendu)

| Travail | Où | Coût |
|---|---|---|
| `clock.advance` : ticks dus, échéance | `session.ts:606` | Négligeable hors ticks |
| Retour immédiat si l'échéance n'est pas atteinte | `session.ts:607` | — |

Rien d'autre : pas de rendu ni d'écriture DOM par rappel d'image. Conforme à docs/03.

### 4.2 À chaque tick (30 Hz), jeu prêt et non en pause

| Travail | Où | Remarque |
|---|---|---|
| Entrées tenues, visée lissée (`aimSmooth.map`, `clampAim`) | `session.ts:488-501` | 3 fermetures et 2 tableaux alloués par tick |
| Actions de la file puis `world.drive` | `runtime/replay.ts:17-24` | Ordre contractuel |
| Traction, cap, déplacement | `world.ts:995-1002`, `1004-1020` | `canStand` × 2 seulement si le robot avance |
| Ascenseurs (si la salle en a) | `world.ts:748-814` | `new Map` par tick (758) ; boucle sur tous les corps par ascenseur en mouvement |
| Gravité : `groundAt` sur **tous** les corps | `world.ts:848`, `terrain.ts:70-78` | Un tableau alloué par corps (`World.position`, 728) |
| Plaques et zones | `world.ts:1022-1023` | Un tableau et une `Map` alloués par plaque et par zone (`1410`, `1414`), même sans changement |
| Marquages cachés | `world.ts:1024-1025`, `875-885` | `filter` par tick ; un rayon d'occlusion sur tous les corps par marquage |
| Capteurs de lumière | `world.ts:1026-1028`, `888-896` | capteurs × lampes allumées × corps |
| Capteurs d'orientation | `world.ts:1029-1031`, `939-951` | Occlusion seulement si dans le cône |
| Matrices photosensibles | `world.ts:1034`, `561-588` | lignes × colonnes × projections × optiques, projecteur allumé |
| Lecteur de photo projetée | `world.ts:1035`, `523-530` | Seulement si la photo porte un code |
| Minuteries, séquences, horloges | `world.ts:1037-1051` | `clocked.map` alloue par tick |
| Vidage du bus d'événements | `world.ts:1052`, `core/bus.ts:14-24` | Copie des écouteurs par événement |
| Batterie | `world.ts:963-977` | Seulement si la salle en a une |

### 4.3 À chaque échéance de rendu (20 ou 30 Hz), **qu'une image soit dessinée ou non**

| Travail | Où | Remarque |
|---|---|---|
| Humeurs | `session.ts:609`, `572-586` | Bord de plateforme : 2 `groundAt` |
| Signature de l'image : ~20 valeurs en chaîne (`toFixed`, `join`) | `session.ts:613-616` | Voir § 4.4 |
| `view.consoleKey(world)` | `session.ts:614`, `view.ts:1184-1191` | Recalculé dans `stage` (508) |
| ~25 `expose()` avec conversion en chaîne | `session.ts:684-727` | L'écriture DOM est gardée, la conversion non |
| `photo.select`, `world.photoDiskKey` | `session.ts:689-694` | `room.entities.find` (`world.ts:223`) |
| HUD robot : objet d'état + `JSON.stringify` | `session.ts:730-741`, `robot-view-hud.ts:210-215` | Écritures DOM gardées par la signature |
| Cibles à portée : `world.interactables()` | `session.ts:752`, `335-339`, `world.ts:1127-1143` | Boucle sur toutes les entités, tri, 2 `map().join()` |
| Ligne de statut, bouton E | `session.ts:753-760` | Écritures gardées |
| Panneau focalisé ouvert : `world.affordance` | `interaction-focus.ts:142-155`, `world.ts:1165-1179` | Refait `interactables()` et une `Map` de toutes les entités |

### 4.4 À chaque image dessinée (`View.draw`)

| Travail | Où | Remarque |
|---|---|---|
| Pose des entités dynamiques (`world.visible`, `world.position`, `world.angle`) | `view.ts:458-501` | Marque `shadowsDirty` si un ombreur bouge |
| Écrans de console | `view.ts:504-508` | Repeints au changement seulement |
| Faisceaux laser | `view.ts:509-516` | Reconstruits seulement si le résultat optique change |
| Suspension : 4 `groundAt` + `rampTop` sur tous les corps | `view.ts:522`, `suspension-rig.ts:30`, `suspension.ts:48-61` | Même à l'arrêt |
| Lampes de salle (`update`, `follow`) | `view.ts:531-536`, `room-lights.ts:133-173` | `follow` sort tôt sous 50 cm |
| Ombres de contact du robot et des mobiles | `view.ts:554-566` | 1 vecteur alloué (565) |
| Visée (`robotSight`) | `view.ts:577`, `photo-sight.ts:59-68` | 1 rayon d'occlusion si la tête est levée |
| Projection photo (`world.projections`, `place`) | `view.ts:626`, `robot-photo.ts:449-515` | Voir « inutilement » |
| Caméra : `placeOrbit` (1 à 2 rayons d'occlusion), lissage | `view.ts:644-669`, `orbit-camera.ts:110-111` | 6 à 9 `Vector3` alloués par image |
| Masque de pièce : parcours de la scène | `view.ts:256`, `room-mask.ts:190-216` | 1 parcours complet (salle à plan) + 1 parcours des objets visibles, tri des lumières, 2 tableaux |
| Cartes d'ombre des lumières invalidées, puis `renderer.render` | `view.ts:397-411` | Poste dominant (docs/32 § 5) |

### 4.5 Toutes les 500 ms

| Travail | Où |
|---|---|
| Régulateur de chargement, métriques | `session.ts:762-765` |
| `estimateTextureMemory(view.scene)` : parcours de la scène, `Object.values` de chaque matériau | `session.ts:293`, `texture-memory.ts:33-53` |
| Événement `diagnostic` | `session.ts:774` |
| **Player** : `journey.checkpoint()` (instantané de **toutes** les salles) puis `JSON.stringify`, pour comparer à la dernière sauvegarde | `play.ts:199-202`, `76-80`, `journey.ts:110-121` |
| Lab et éditeur : rafraîchissement de panneaux | `lab.ts:386`, `sandbox-editor.ts:850` |

### 4.6 Sur événement

| Événement | Travail | Où |
|---|---|---|
| Sortie d'un mécanisme changée | `commitOutputs` → `refreshSignals` : graphe, **scène optique complète et tracé des lasers**, second passage du graphe s'il y a des récepteurs, test de collision, événements | `world.ts:1413-1437`, `688-700` |
| Ascenseur en mouvement, bloc poussé, objet pris ou posé | idem, avec `geometryChanged` | `world.ts:809-811`, `1097`, `1116`, `1245` |
| Lumière ou objet ombrant changé | Carte d'ombre de la lumière concernée | `view.ts:397-406` |
| Profil, soleil | Plan d'ombres (recompile une fois) | `view.ts:846-861` |
| Redimensionnement | Taille mise en cache, nouvelle image | `view.ts:318-323` |
| Onglet masqué, perte de contexte | Suspension, horloge en pause | `session.ts:781`, `931-944` |

### 4.7 Au chargement

Validation zod (`world.ts:134`), index et sorties initiales (135–205), construction de la scène et des lots statiques (`view.ts:262-281`), ombres de contact (545–553), `precompile` (424–430), première image, puis en tâche de fond : robot détaillé, préchauffage un matériau par image (`view.ts:1228-1272`), panneaux focalisés.

### 4.8 Travail refait alors que rien n'a changé

| # | Constat | Où | Fréquence | Coût |
|---|---|---|---|---|
| U1 | `scene.getObjectByName` (parcours récursif de la scène) pour chaque miroir, lentille, filtre, prisme et séparateur, **avant** le test `userData.opticLayer` | `view.ts:608-625` | image | NON MESURÉ ; signalé P7 dans docs/32, non corrigé |
| U2 | Clé texte du cache des projections : positions de tous les corps mobiles, optiques, ouvertures | `world.ts:507-516` | par appel : 1 par image + 1 par capteur et par matrice et par tick, projecteur allumé | NON MESURÉ |
| U3 | Capteurs de lumière, marquages cachés, capteurs d'orientation et matrices réévalués sans invalidation | `world.ts:1024-1034` | tick | NON MESURÉ ; croît avec capteurs × lampes × corps |
| U4 | Recherches linéaires : porteur d'une entité montée (`world.ts:711`), lien d'une entrée (`704`), prise d'un objet (`659-661`), disquette (`209`, `223`, `1354`), ascenseur (`elevators.ts:43`), libellé de disquette (`session.ts:735`) | tick et image | NON MESURÉ |
| U5 | `World.position` alloue un tableau à chaque appel ; `collides`, `obstruction`, `groundAt` l'appellent pour chaque corps | `world.ts:708-729`, `731-741`, `1055-1063` | tick et image | NON MESURÉ ; source de ramasse-miettes |
| U6 | Écritures `dataset` non gardées : suspension (4 `toFixed`), mode de vue, projection × 5, écrans | `view.ts:508`, `527`, `606`, `629-634` | image | NON MESURÉ |
| U7 | Signature d'image en chaînes, HUD en `JSON.stringify`, ~25 conversions `expose` | `session.ts:613-616`, `684-727`, `robot-view-hud.ts:213` | échéance de rendu, **même au repos** | NON MESURÉ |
| U8 | `interactables()` : toutes les entités, à chaque échéance ; deux fois avec un panneau ouvert | `session.ts:752`, `world.ts:1127-1143`, `1160-1162` | échéance de rendu | NON MESURÉ |
| U9 | Suspension : 4 `groundAt` et 1 `rampTop` robot à l'arrêt | `suspension-rig.ts:30` | image | NON MESURÉ |
| U10 | Masque de pièce : parcours de la scène pour chercher des matériaux à patcher, tri des lumières | `room-mask.ts:194-216` | image | NON MESURÉ |
| U11 | `refreshSignals` reconstruit la scène optique (un « bloqueur » par corps solide) et retrace les lasers dans une salle **sans laser** | `world.ts:691-696`, `optics/elements.ts:103-158` | changement de sortie ; chaque tick d'un ascenseur en mouvement | NON MESURÉ |
| U12 | `SignalGraph.evaluate` : une fermeture et un `links.find` par nœud, une `Map` neuve par passage | `signals.ts:86-101` | changement de sortie (× 2 avec récepteurs) | NON MESURÉ |
| U13 | Sauvegarde du Player : instantané de toutes les salles et `JSON.stringify` | `play.ts:76-80` | 500 ms | NON MESURÉ |
| U14 | `consoleKey` calculé deux fois | `session.ts:614`, `view.ts:508` | image | Faible |
| U15 | `this.dynamic.some(item => item.rig)` tant qu'aucun modèle articulé n'a écrit son diagnostic | `view.ts:503` | image, salles sans modèle articulé | Faible |
| U16 | `projection.place` : `wasOn` et tableaux réinitialisés projecteur éteint | `robot-photo.ts:449-459` | image | Faible |

docs/32 § 5.2 a mesuré le JavaScript à 3 % de l'image en rendu logiciel, dans la vitrine. Ce chiffre ne dit rien d'un vieux processeur avec un GPU réel, ni d'une salle à nombreux capteurs : à mesurer (lot L01).

## 5. États et données partagées

| État | Porteur | Qui le modifie | Durée de vie |
|---|---|---|---|
| État logique de la salle (sorties, signaux, robot, inventaire, blocs, ascenseurs, consoles, projecteur) | `World` | `World.apply`, `World.drive`, `World.load` ; rien d'autre (la vue lit) | Session ; toutes les salles de la campagne dans `Journey.rooms` |
| Capacités installées | `Set` partagé entre les `World` d'une visite (`world.ts:125`, `journey.ts`) | `World.install` (`1393-1402`), restauration | Visite |
| Pixels des photos (dernière photo, disquettes) | `RobotPhoto` (`rendering/robot-photo.ts`) | Session (`capturePhoto`, `settle`, `memorize`, `undo`, `select`), Player (`setDisk` à la restauration) | Visite : passé de session en session (`play.ts:44`) |
| Contenu logique des photos | `RobotProjector` (`runtime/robot-projector.ts`) | `World.perform` | Dans l'instantané |
| Carnet | `Notebook` (`runtime/notebook.ts`) | Session (`note`, panneau focalisé) | Visite (Player) ou session |
| Progression | IndexedDB `agi-r` v2 (`apps/checkpoint-store.ts:11`) | `play.ts:76-93` | Persistant |
| Textures, pack de kit, modèles importés | IndexedDB `agi-r-assets` (`loading/asset-db.ts`, `texture-store.ts`, `kit-store.ts`, `model-store.ts`) | Lab, Studio | Persistant |
| Brouillon du Studio | IndexedDB `agi-r-studio`, `sessionStorage` (`apps/studio-draft.ts`) | Studio, Lab | Persistant / onglet |
| Préférences | `localStorage` : mode de chargement, robot détaillé (`loading/browser.ts:10-82`), métriques, son, animations réduites (`apps/layout.ts:16-54`), cadrage (`interaction-focus.ts:26`), onglet du modal (`level-dialog.ts:148`), volets (`sandbox-editor.ts:63`, `studio-shell.ts:136`) | L'interface concernée | Persistant |
| Renderer WebGL | `rendering/renderer-pool.ts` (module) | `acquireRenderer`, `releaseRenderer` | Document |
| Uniformes du masque de pièce | `shared` (`room-mask.ts:83`, module) | `RoomLightMask.prepare` | Document ; une vue active à la fois |
| Vignettes | `cache` (`rendering/thumbnails.ts:11`, module) | `renderThumbnails` | Document |
| Modèle détaillé du robot | `entry` (`rendering/robot-loading.ts:13`, module) | `loadRobotModel` | Document |
| Texture des ombres de contact | `picture`, `users` (`contact-shadows.ts:117-118`) | Compteur de références | Tant qu'une vue l'utilise |

Les préférences du joueur (`localStorage`) sont lues à huit endroits avec des clés écrites en dur : aucun module ne les regroupe.

## 6. Cycles de vie

### 6.1 Ressources graphiques

| Ressource | Création | Propriétaire | Libération |
|---|---|---|---|
| Renderer, contexte, programmes | `acquireRenderer` (`renderer-pool.ts:31-52`) | Pool : un seul renderer libre au plus | `releaseRenderer` (55-70) : gardé s'il est le premier libre, détruit sinon |
| Géométries et matériaux du kit | `KitLibrary` (`kit/scene.ts:113`), cache **par vue** | `View.kit` | `KitLibrary.dispose` (356) |
| Matériaux et textures de surface | `SurfaceLibrary` (`surfaces/library.ts:15`), cache **par vue** | `KitLibrary` | `SurfaceLibrary.dispose` (78) |
| Copies des ressources partagées (robot détaillé, pack de kit, modèles importés) | `ResourceLease.adopt` (`lease.ts:35`) | `View.lease` | `lease.dispose` : détache les écouteurs du renderer |
| Cartes d'ombre | Three.js, à la première passe | La lumière | `applyShadowPlan` rend celles qui ne servent plus (`view.ts:851-855`) ; `dispose` (1320-1322) pour le soleil, `RoomLights.dispose`, `PhotoProjection.dispose` |
| Diapositives du projecteur (canvas, texture, carte) | `PhotoProjection` (`robot-photo.ts:404`), **à la construction de chaque vue** | `View.projection` | `projection.dispose` |
| Environnement PMREM | Première demande de reflets (`view.ts:894-898`) | `View` | `dispose` (1315) |
| Écrans de console | `ConsoleScreen` par console (`view.ts:967`) | `View.screens` | `dispose` (1318) |

Constats :
- **Rien ne survit à une session sauf le contexte et ses programmes.** Géométries du kit, textures procédurales et matériaux sont reconstruits à chaque scène, même identiques (NON MESURÉ ; docs/32 § 6.3 donne 32 à 50 ms de construction en rendu logiciel).
- **Les programmes sont en cache par contexte**, mais le Player alterne entre deux contextes (§ 6.2).
- Aucun compteur de références commun : chaque module a sa règle (`lease`, `users`, `owned`, `perObject`).

### 6.2 Un niveau

```mermaid
flowchart TD
  A[Donnée de salle JSON ou TS] --> B["roomSchema.parse (world.ts:134)<br/>migrations de content/room.ts"]
  B --> C["new World : index, sorties initiales,<br/>SignalGraph, premier refreshSignals"]
  C --> D["new View : renderer du pool,<br/>lumières, entités, lots statiques"]
  D --> E["rAF 1 : carte de chargement peinte"]
  E --> F["rAF 2 : view.precompile (compileAsync)"]
  F --> G["Première image : view.draw"]
  G --> H["rAF suivant : reportBoot ready"]
  H --> I["Tâche de fond : robot détaillé,<br/>warmShaders, focus-panels, modèles importés"]
  I --> J[Jeu : ticks 30 Hz, rendu sur changement]
  J --> K["session.dispose : écouteurs, HUD,<br/>view.dispose, releaseRenderer"]
```

| Entrée | Enchaînement | Particularité |
|---|---|---|
| Player (`apps/play.ts`) | `Journey` construit **tous** les `World` de la campagne (`journey.ts:57`), lit la sauvegarde, puis `startSession` (135). Transition : `journey.enter`, **nouvelle session avant de libérer l'ancienne** (152-153) | La nouvelle vue trouve le renderer occupé et en crée un second (`renderer-pool.ts:9-11`). Les deux contextes alternent ensuite : deux contextes vivants, programmes compilés deux fois. Contraire à l'intention de l'ADR 0036. Coût : NON MESURÉ |
| Lab (`apps/lab.ts`) | Carte de chargement, `nextPaint`, `session.dispose`, `startSession` (140-151) | Libère avant de construire : un seul contexte |
| Lab, édition | `startSession(..., { editable })` (175) ; changements en place par `session.edit` | Une reconstruction complète reste nécessaire pour la lumière, le départ, la batterie |
| Studio 2D (`apps/studio.ts`) | Pas de session ; l'essai ouvre `studio-test` dans un autre document | N'atteint pas Three.js |
| Benchmark (`apps/benchmark-runner.ts`) | `session.dispose` puis `startSession` avec pilote automatique et rendu continu (58-59) | Un seul contexte |

Retour arrière : le Player garde la salle précédente si `startSession` lève une erreur (`play.ts:163-166`), puisqu'il construit avant de libérer. Le Lab a déjà libéré la scène courante : en cas d'échec il affiche l'erreur et remet le sélecteur sur la scène précédente, sans la relancer (`lab.ts:160-164`). Corriger le Player (R2) demande donc de reconstruire depuis l'instantané en cas d'échec.

## 7. Flux

### 7.1 Commandes et événements

```mermaid
flowchart LR
  K[Clavier, pointeur, HUD] -->|WorldAction| Q["queue (session.ts:213)"]
  P[Panneau focalisé : réponse au terminal] -->|appliquée tout de suite| A2["applied (session.ts:215)"]
  Q --> T["tickSimulation (session.ts:487)"]
  T --> S["simulateTick (replay.ts:17)"]
  S -->|par action| AP["World.apply → perform"]
  S -->|puis| D["World.drive → step"]
  AP --> CO[commitOutputs]
  D --> CO
  CO --> EB["EventBus.emit (world.ts:1433)"]
  D -->|fin de tick| FL["events.flush (world.ts:1052)"]
  FL --> L1[Sons] & L2[Humeurs] & L3[Trace] & L4[Browser Protocol]
  T --> LOG["Journal de rejeu (session.ts:543-547)"]
```

- Une action ne modifie le monde qu'au tick, sauf la réponse au terminal (`session.ts:353-359`), journalisée en tête du tick suivant.
- `CommandBus` ne sert qu'à `interact` (`world.ts:62`, `204`) : les autres actions passent par la chaîne de `if` de `perform` (435-476). Deux mécanismes pour le même rôle.
- Les événements ne sont émis qu'à la fin du tick : un changement fait par `answer` hors tick attend le tick suivant pour être entendu.

### 7.2 Signaux entre mécanismes

```mermaid
flowchart TD
  O["outputs : sorties mémorisées<br/>(interrupteurs, crans, capteurs, horloges)"] --> G1["SignalGraph.evaluate(outputs, ∅)<br/>ordre topologique fixé à la construction"]
  G1 --> OS["opticalScene : miroirs, lentilles, filtres,<br/>ouvertures, récepteurs, bloqueurs"]
  OS --> TR["traceOptics : segments, récepteurs éclairés"]
  TR -->|récepteurs éclairés| G2["SignalGraph.evaluate(outputs, récepteurs)"]
  TR -->|aucun récepteur| SIG
  G2 --> SIG["signals : valeur de chaque entité"]
  SIG --> POS["World.position : portes, coulisses, montages"]
  SIG --> V[Vue : poses, témoins, lampes]
  SIG -->|tick suivant| CL["Séquences, bascules, retards, minuteries"]
  CL --> O
  SE["Capteurs par tick : plaques, zones,<br/>lumière, orientation, matrices, marquages"] --> O
```

- Les cycles combinatoires sont refusés à la validation (`signals.ts:76`). Les boucles passent par un élément à mémoire, évalué au tick suivant.
- Un changement refusé (porte qui se fermerait sur le robot, bloc écrasé) annule tout (`world.ts:1425-1431`).
- Le graphe est réévalué en entier à chaque changement : pas de propagation ciblée. Les salles livrées sont petites ; coût NON MESURÉ.

### 7.3 Rendu d'une image

```mermaid
sequenceDiagram
  participant N as Navigateur (rAF)
  participant S as session.loop
  participant C as EngineClock
  participant W as World
  participant V as View
  participant R as WebGLRenderer
  N->>S: loop(time)
  S->>C: advance(time, rate)
  loop 0 à 3 ticks dus
    C->>S: tickSimulation
    S->>W: apply(actions), drive
  end
  C-->>S: échéance de rendu atteinte ?
  alt non
    S-->>N: requestAnimationFrame
  else oui
    S->>S: humeurs, signature
    alt signature changée
      S->>V: draw
      V->>W: position, angle, visible, projections
      V->>V: stage (poses, lampes, caméra)
      V->>R: cartes d'ombre invalidées
      V->>R: render(scene, camera)
    else identique
      S->>S: image sautée (idle)
    end
    S->>S: diagnostics, HUD, cibles, statut
    opt toutes les 500 ms
      S->>S: métriques, événement diagnostic
    end
    S-->>N: requestAnimationFrame
  end
```

### 7.4 Chargement

`main.ts` peint l'écran de démarrage, choisit la route et l'importe dynamiquement (`main.ts:5-11`, `46-56`). La route monte sa page et appelle `startSession`, qui émet `agi-boot` par `reportBoot` (`loading/browser.ts`) : `loading` à la validation, « Préparation des shaders… », puis `ready` après la première image. 125 imports dynamiques tiennent le reste hors du chemin critique : images (`loading/pictures`), panneaux focalisés, calques de débogage, robot détaillé, GLB, éditeur du Lab (`lab-editing`, 175 Ko), dialogues.

### 7.5 Validation des énigmes

| Mécanisme de validation | Où | État |
|---|---|---|
| Sortie verrouillée ouverte par un signal | `World.canExit` (`world.ts:1201`), `session.ts:346-348` | Utilisé en jeu |
| Objectif de campagne (un signal d'une salle) | `Journey.completion` (`journey.ts:96-99`) | Utilisé en jeu |
| Réponse au terminal, Ghost Protocol | `World.submitAnswer` (`world.ts:1216-1226`) | Utilisé en jeu |
| Opérateurs du graphe : `and`, `or`, `not`, `xor`, `compare`, `sum`, sélecteurs, séquence, bascule, retard, minuterie | `signals.ts:27-48`, `world.ts:166-196` | Utilisé en jeu |
| Capteurs géométriques : lumière, orientation, plaque, zone, poids, matrice photo, lecteur photo | `world.ts:536-588`, `871-951` | Utilisé en jeu |
| Suite d'objectifs vérifiables d'une scène (`SandboxCheck`, `sandboxObjectives`) | `core/sandbox-check.ts`, `content/sandbox-objectives.ts` | **Utilisé par les tests seulement** (`tests/sandbox-check.test.ts`) : aucune page ne l'évalue en jeu |
| Vérification du niveau à l'édition | `content/level-checks.ts` | Lab |

Il n'existe pas de système de conditions distinct du graphe de signaux : une énigme est validée quand un signal devient vrai. C'est sérialisable et testable sans WebGL. Il manque un diagnostic « pourquoi ce signal est faux » (la trace ne montre que les changements).

## 8. Frontières Player, Lab, Studio, Benchmark

| Entrée | Fichier | Modules atteints sans import dynamique | Lignes | Three.js |
|---|---|---:|---:|---|
| Démarrage | `main.ts` | 4 | 383 | non |
| Player | `apps/play.ts` | 112 | 19 436 | oui |
| Lab | `apps/lab.ts` | 116 | 19 901 | oui |
| Benchmark | `apps/benchmark.ts` | 103 | 18 795 | oui |
| Studio 2D | `apps/studio.ts` | 34 | 6 213 | non |
| Session (commune) | `apps/session.ts` | 99 | 18 198 | oui |

- **Player = session + 13 modules** : `play`, `checkpoint-store`, `active-kit`, `active-models`, `campaign`, `levels-room`, `close-room`, `room-styles`, `model-pieces`, `asset-db`, `kit-store`, `checkpoint`, `journey`.
- **Aucun module d'édition de `apps/` n'est atteint statiquement par le Player** (ni `sandbox-editor`, ni `object-panel`, ni `level-dialog`, ni `studio-*` d'édition). Vérifié dans `reach.player.files`.
- Code d'édition tout de même chargé pour jouer :
  - les outils de l'éditeur dans `View` (`view.ts:1001-1175`, `buildGizmo` 1021-1053, appelé à chaque construction, 274) — mesuré depuis : 1,6 % du paquet `session` au plus, laissé en l'état ([11 § 11](11-benchmarks.md), D27) ;
  - `runtime/editor-pick.ts` (146 lignes : `rayBox` pour le clic en jeu, constantes du gizmo) ;
  - `content/room-edit.ts` (302 lignes, pour `localSize` seulement, `view.ts:44`) ;
  - `content/room-styles.ts` (par `campaign/levels-room.ts`, qui construit la salle « niveaux » à l'exécution) et `content/model-pieces.ts` (par `apps/active-models.ts`).
- **Lab = session + 17 modules** de coquille (`studio-shell`, `studio-kit`, `studio-models`, `studio-textures`, `lab-catalog`…) ; l'éditeur (`lab-editing`) est dynamique.
- **Benchmark = session + 4 modules.**
- **Studio 2D** n'atteint pas Three.js, mais atteint quatre modules de `rendering/surfaces/` (`artworks`, `geometry`, `marking`, `procedural`) : ils dessinent en Canvas 2D sans Three.js. Leur place serait hors de `rendering/`.

**Frontière franchie.** `content/hierarchy.ts` importe `collisionBodies` de `runtime/collision-bodies.ts`. `collision-bodies.ts` est pur et ne dépend que de `content/room` : le déplacer dans `content/` supprime l'écart sans changer le comportement. `tools/engine-audit/import-graph.mjs --check` peut alors garder la règle en test.

## 9. Architecture actuelle

```mermaid
flowchart TB
  subgraph Entrées
    main[main.ts : routes, écran de démarrage]
    play[apps/play : campagne, sauvegarde]
    lab[apps/lab : scènes, édition à la demande]
    studio[apps/studio : plan 2D]
    bench[apps/benchmark : B01–B07]
  end
  subgraph Session
    session["apps/session : boucle, entrées,<br/>HUD, diagnostics, photo"]
    focus[interaction-focus, focus-panels]
    hud[robot-view-hud, notebook-dialog]
  end
  subgraph Rendu
    view["rendering/view : scène, pose,<br/>caméra, lumière, outils d'édition"]
    kit[kit/* : géométrie procédurale, lots]
    surfaces[surfaces/* : textures, marquages]
    lights[room-lights, room-mask, fill-light]
    shadows[contact-shadows]
    photo[robot-photo, projection-clip]
    pool[renderer-pool, lease]
  end
  subgraph Logique
    world["runtime/world : état, tick,<br/>capteurs, interactions"]
    signals[signals : graphe]
    optics[optics/* : lasers, projections]
    motion[terrain, suspension, push-blocks,<br/>elevators, gripper, tracked-drive]
    journey[journey, checkpoint, replay]
  end
  subgraph Données
    room[content/room : schéma, migrations]
    needs[level-needs, level-settings,<br/>light-budget, level-checks]
    scenes[scènes du Lab, campagne, kit]
  end
  core[core : clock, bus, loading, load-queue,<br/>benchmark-scenarios]
  loading[loading : boot, IndexedDB, images]
  main -.-> play & lab & studio & bench
  play & lab & bench --> session
  play --> journey
  session --> view & world & focus & hud & core & loading
  view --> kit & surfaces & lights & shadows & photo & pool
  view --> world
  world --> signals & optics & motion & core
  Logique --> Données
  Rendu --> Données
  journey --> world
```

## 10. Architecture cible

Mêmes dossiers, mêmes couches. Les responsabilités de la mission (§ 5) sont rattachées aux modules existants ; les seuls modules nouveaux sont des extractions des trois fichiers concentrés et deux consolidations (index du monde, ressources). Pas d'ECS : `World` reste la façade de l'état logique.

```mermaid
flowchart TB
  subgraph core["core (sans DOM ni Three.js)"]
    clock[Horloge : clock]
    sched["Ordonnanceur : load-queue + loading<br/>(tâches fonctionnelles, informatives, décoratives)"]
    bus[Commandes et événements : bus]
    diag[Mesure : benchmark-scenarios]
  end
  subgraph content["content (données et règles pures)"]
    schema[Niveaux : room, migrations, floor-plan]
    compiler["Compilateur de niveau : level-needs étendu<br/>→ manifeste versionné, budgets, alertes"]
    settings[Réglages : level-settings, light-budget, level-checks]
    bodies[collision-bodies déplacé ici]
  end
  subgraph runtime["runtime (simulation déterministe)"]
    worldT[World : façade, état, tick]
    index[world-index : accès par id]
    sensors[world-sensors : capteurs sur invalidation]
    motionT[world-motion : collisions, saut, ascenseurs]
    inter[world-interactions : mécanismes à E, consoles]
    signalsT[Signaux : signals, sequence]
    opticsT[Optique et photo : optics/*, robot-projector, world-photo]
    save[Sauvegarde : world-snapshot, checkpoint, journey, replay]
    valid["Validation des énigmes : signaux + sandbox-check<br/>branché au Lab, avec explication"]
  end
  subgraph rendering["rendering (adaptateur Three.js)"]
    viewT[View : scène, draw, stage]
    ventities[view-entities]
    vcamera[view-camera]
    vlight[Éclairage et ombres : view-lighting,<br/>room-lights, room-mask, contact-shadows]
    veditor["view-editor (chargé en édition seulement)"]
    mats[Matériaux et textures : kit/scene, surfaces/*]
    res["Ressources : renderer-pool + lease + caches du kit<br/>sous un même registre de budgets"]
    anim[Animation : imported-model, robot-lowpoly, suspension-rig]
  end
  subgraph apps["apps (composition et interface)"]
    sessionT[session : composition et boucle]
    sinput[session-input]
    sdiag[session-diagnostics]
    ui[Interface : HUD, panneaux focalisés, carnet]
    tools["Outils d'édition : lab-editing, level-dialog<br/>(onglet Moteur et performances)"]
    entries[play, lab, studio, benchmark]
  end
  audio[audio : cues, sound-player]
  loadingT[loading : boot, préférences regroupées, IndexedDB]
  apps --> rendering & runtime & content & core & audio & loadingT
  rendering --> runtime & content & core
  runtime --> content & core
  content --> core
```

Ordre de mise en œuvre proposé, chaque étape vérifiée par les tests de rejeu et d'équivalence existants :

1. `world-index` et corrections U1, U4, U6, U14, U15 (locales, sans changement de comportement).
2. Déplacement de `collision-bodies` ; garde `--check` du graphe d'imports en test.
3. `world-sensors` avec invalidation (U3, U2), sous test d'égalité tick par tick avec l'ancien code.
4. `view-editor` en import dynamique ; `session-input` et `session-diagnostics`.
5. Transition du Player sans second contexte (libérer avant de construire, avec retour arrière sur l'instantané).
6. Registre des ressources et caches partagés entre sessions, après mesure de la construction des scènes.

## 11. Risques structurels

| # | Risque | Gravité | Coût de correction |
|---|---|---|---|
| R1 | Logique des capteurs réévaluée à chaque tick sans invalidation (U3) : le coût croît avec capteurs × lampes × corps, sur le processeur des machines visées | Élevée (à confirmer par mesure) | Moyen : clé d'invalidation, test d'égalité de rejeu |
| R2 | Deux contextes WebGL dans le Player après la première transition (§ 6.2) : mémoire GPU doublée, programmes compilés deux fois | Élevée sur GPU intégré 4 Go (NON MESURÉ) | Moyen : ordre libérer/construire et retour arrière |
| R3 | `startSession` : 995 lignes, ~45 variables fermées. Toute évolution (profil automatique, résolution adaptative, ordonnanceur) passe par cette fonction | Moyenne | Moyen, progressif (§ 3.1) |
| R4 | Travail de repos à 20 Hz (U7, U8) : la machine ne dort pas vraiment quand rien ne bouge | Moyenne (autonomie, chauffe) | Faible |
| R5 | Recherches linéaires et allocations dans `World.position`, appelé par tout (U4, U5) | Moyenne | Faible : index, vecteur de sortie |
| R6 | `refreshSignals` retrace l'optique à chaque changement, même sans laser (U11) | Moyenne dans les salles à ascenseurs | Faible : drapeau issu de `levelNeeds().lasers` et des optiques |
| R7 | Ressources du kit et textures procédurales reconstruites à chaque session | Moyenne (temps de transition, NON MESURÉ) | Moyen à élevé : propriété partagée, comptage de références |
| R8 | Outils d'édition dans `View`, chargés par le Player | Faible (poids et lisibilité) | Faible |
| R9 | Sauvegarde du Player : instantané complet toutes les 500 ms (U13) | Faible à moyenne | Faible : révision des mondes comme garde |
| R10 | `sandbox-check` non branché : les objectifs vérifiables ne servent qu'aux tests | Faible (outil manquant, pas un défaut) | Faible |
| R11 | Deux voies pour les commandes (`CommandBus` pour `interact`, chaîne de `if` pour le reste) | Faible | Faible |
| R12 | Préférences `localStorage` dispersées (huit sites, clés en dur) | Faible | Faible |
