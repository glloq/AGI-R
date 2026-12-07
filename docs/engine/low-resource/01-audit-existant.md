# 01 — Audit de l'existant (étude Low Resource, 2026-12-07)

Bases auditées : `main` = `50e46fd` (identique à `claude/loving-hopper-lekix9`) pour le moteur ; `claude/friendly-turing-fypf7f` = `f827840` pour les meshs (§ 7). Références `fichier:ligne` relues sur ces révisions ; `world.ts` = `src/runtime/world.ts`, `session.ts` = `src/apps/session.ts`, `view.ts` = `src/rendering/view.ts`.

Ce document **complète** les audits de `docs/engine/01` à `10` (écrits à la révision `1a1eee9`, numéros de ligne décalés depuis) : il ne recopie pas ce qu'ils établissent, il le met à jour, le corrige quand le code a changé et ajoute ce qu'ils ne couvraient pas (qui calcule quand, allocations, caches, moment de calcul). Les chiffres marqués **M** sont mesurés dans cette étude ([07-mesures.md](07-mesures.md)) ; les autres viennent des documents cités. Aucun chiffre ne qualifie un matériel.

Statuts : **C** = constaté dans le code ; **H** = hypothèse à mesurer.

## 1. Ce qui borne tout le reste

| Fait | Valeur | Source |
|---|---|---|
| Part du remplissage de pixels dans une image | > 95 % (rendu logiciel) | docs/engine/04 § 1 |
| JavaScript d'une image | 1,0 à 1,7 ms | docs/engine/04 § 1 |
| Tick de simulation, 104 salles | médiane 1,4 µs au repos, 2,7 µs en conduite ; p95 19 µs ; **maximum 32 µs**, soit 0,10 % du pas de 33,3 ms | **M** (`data/sim-bench-main-50e46fd.json`) |
| Mémoire allouée par tick | médiane 4,9 ko au repos ; maximum 34 ko au repos, 40 ko en conduite (≈ 1,0 à 1,2 Mo/s à 30 Hz) | **M** |
| Taille des salles livrées | entités : médiane 16, maximum 142 ; couche opaque : médiane 9, p95 61, maximum 111 | **M** (`data/spatial-bench.json`) |
| Géométrie d'une salle | ≤ 5 900 triangles, ≤ 80 appels ; 3 000 à 9 300 triangles avec la découpe des lampes au sommet | docs/engine/04, 22 § 6.4 |
| Textures résidentes estimées | 3 à 17 Mio (Éco), 15 à 31 Mio (Normal, Qualité) | docs/engine/04 § 4 |
| JavaScript initial du jeu | 393,2 ko gzip (plafond 394) | ADR 0106, `tools/bundle-budget.mjs:18` |

Conséquence, vérifiée à nouveau ici : **la logique n'est pas un goulet**. Toute proposition qui vise le tick doit se justifier par autre chose que le temps moyen : régularité (ramasse-miettes), travail au repos, capacité d'enrichir le jeu, ou coût d'un calcul fait hors du tick (cuisson, export). Les leviers de cadence restent les pixels (lumières par pixel, lectures de texture et d'ombre, résolution, passes) et, pour le ressenti, le chargement et les à-coups.

## 2. Architecture actuelle

```mermaid
flowchart TB
  subgraph Auteur["Studio / Lab (studio/index.html → src/main.ts)"]
    LAB[apps/lab*, éditeurs, Meshs, Animer] --> RM[Resource Monitor<br/>content/resources/*]
    LAB --> CL[compileLevel → LevelManifest v2<br/>en mémoire, jamais écrit]
    LAB --> EXP[gameLevel + packGame<br/>content/game-export.ts, game-package.ts]
  end
  EXP --> PKG[(campaign.json + levels/*.json ou .agir)]
  subgraph Jeu["Jeu (index.html → src/game.ts)"]
    FETCH[fetchGamePackage<br/>toutes les salles au démarrage] --> OPEN[openLevel : zod, défauts, contrôles croisés]
    OPEN --> JOUR[Journey : un World par salle]
    JOUR --> SESS[startSession par salle visitée]
  end
  PKG --> FETCH
  subgraph Partage["Runtime partagé Player / Studio / Lab"]
    SESS --> CLOCK[core/clock.ts EngineClock]
    CLOCK -->|30 Hz, 3 ticks max par passe| WORLD[runtime/world.ts World.step]
    CLOCK -->|échéance 20 ou 30 img/s| SIG{signature<br/>changée ?}
    SIG -->|oui| VIEW[rendering/view.ts View.draw]
    SIG -->|non| IDLE[repos : setTimeout jusqu'à l'échéance]
    WORLD --> GRAPH[runtime/signals.ts SignalGraph]
    WORLD --> OPT[runtime/optics/* traceOptics, photo-path]
    WORLD --> BUS[core/bus.ts]
    VIEW --> KIT[rendering/kit/* maillage + fusion statique]
    VIEW --> LIGHTS[room-lights, fixed-lights, room-mask, fill-light]
    VIEW --> THREE[Three.js r187 / WebGL2]
  end
```

Couches : `core` ← `content` ← `runtime` ← `rendering` ← `apps` ; 0 cycle, frontières vérifiées par `npm run audit:imports` et `tests/architecture.test.ts` (docs/engine/01). Trois fichiers concentrent la complexité : `world.ts` (2 589 lignes), `view.ts` (~1 700), `session.ts` (~1 400).

## 3. Boucle d'exécution : qui calcule quand

```mermaid
sequenceDiagram
  participant R as rAF / setTimeout
  participant C as EngineClock
  participant W as World
  participant S as Session
  participant V as View
  R->>S: loop(time) session.ts:836
  S->>C: advance(time) clock.ts:39-57
  loop 0 à 3 ticks dus (30 Hz)
    C->>W: simulateTick → actions puis drive (replay.ts:17-24)
  end
  C-->>S: échéance de rendu atteinte ?
  alt échéance (20 ou 30 par seconde)
    S->>S: humeur, view.animate, signature (~25 valeurs)
    alt signature différente
      S->>V: draw() → stage() puis renderer.render
    else identique
      S->>R: sommeil jusqu'à l'échéance (ADR 0052)
    end
    S->>S: HUD, panneaux, expose (écriture sur changement)
  end
```

| Moment | Travail | Preuve |
|---|---|---|
| **Par tick** (30 Hz) | `World.step` : traction, animation si active, ascenseurs, tapis, déplacement du robot par axe, `settle`, plaques, zones, projecteurs fixes, marquages cachés, capteurs de lumière et d'orientation, caméras, imprimantes, haut-parleurs, matrices, lecture photo, minuteries, séquences, blocs à mémoire, réactions, terminaux, `events.flush` | `world.ts:1973-2056` (ordre contractuel pour le rejeu) |
| **Par échéance de rendu**, même sans image | humeur du robot, `view.animate`, signature d'image, `targets()` (cache), ligne d'état, panneau d'interaction, HUD | `session.ts:856-1061` |
| **Par image dessinée** | `View.stage` : boucle sur les entités dynamiques (visibilité, position, portes, voyants), écrans, suspension (1 `rampTop`, 4 `groundAt`, 7 ressorts à 1/120 s), lampes de salle, ombres de contact, optiques, projection, caméra (1 à 2 `obstruction`, jusqu'à 9 essais si la vue est bouchée) ; puis Three.js : matrices, frustum, tri | `view.ts:470-848`, `orbit-camera.ts:119-129` |
| **Sur invalidation** | cartes d'ombre (`autoUpdate = false`), reflets, ombres de contact, géométrie des faisceaux, peinture des écrans, estimation mémoire | `view.ts:323`, `:476-492`, `:660-667` |
| **Sur changement de sortie** | `commitOutputs` → `refreshSignals` : graphe entier, scène optique, tracé laser, second passage du graphe si un récepteur est éclairé, test de collision | `world.ts:2561-2588`, `:1350-1362` |
| **Toutes les 500 ms** | diagnostics ; dans le jeu, instantané de toutes les salles puis `JSON.stringify` | `session.ts:1044-1058`, `player.ts:153-156`, `:297-300` |
| **Entrée dans une salle** | `View` : bibliothèques de kit et de surfaces neuves, textures procédurales repeintes, maillage du kit avec `hiddenTriangles`, fusion statique, découpe à 0,5 m, masque de pièce, plan de lumières, `compileAsync`, puis préchauffage (un matériau par image) | `view.ts:286-426`, `:511-521`, `:1603-1660` |
| **Démarrage du jeu** | téléchargement de **toutes** les salles, 2 à 4 validations zod et jusqu'à 3 `World` par salle (reprise d'une sauvegarde), kit de toute la visite | `game-package-fetch.ts:22`, `journey.ts:70`, `player.ts:183-222` |
| **Export** | `gameLevel` : retrait des données d'édition, des valeurs par défaut, réduction du plan ; images ≤ 1024 px ; `.agir` ; ZIP | `content/game-export.ts:32`, ADR 0099, 0100, 0104 |

Faits de boucle à retenir :

- **Aucune interpolation entre ticks.** `advance` ne rend pas d'alpha ; la vue pose le robot sur `world.player` brut (`view.ts:668-671`). À 20 images pour 30 ticks, les images portent 2, 1, 2, 1 ticks : à 1,3 m/s le robot avance de 87 puis 43 mm d'une image à l'autre (calculé). C'est le premier défaut de fluidité ressentie, et il ne coûte rien à corriger côté GPU (fiche T-41).
- Latence entrée → image, **calculée, non mesurée** : rAF ≤ 16,7 ms, tick dû 0 à 33 ms, échéance 0 à 50 ms, présentation ≈ 17 ms, soit ≈ 65 ms en moyenne et 115 ms au pire à 20 img/s.
- Spirale évitée : 3 ticks au plus par passe, le surplus est compté (`lostTicks`) et le jeu ralentit au-delà de ≈ 133 ms entre deux rappels. Jamais observé sur ancien PC.

## 4. Simulation et requêtes spatiales

**Structure.** `layers: MeshRegistry` = cinq tableaux d'entités (`robot`, `ground`, `slopes`, `camera`, `opaque`) construits une fois (`mesh-registry.ts:30-50`, ADR 0079). Aucune phase large, aucune boîte englobante précalculée (centre ± `size/2` recalculé à chaque test), aucune cohérence temporelle. Les solides immobiles sont lus sans copie (`still`, `where()`, `world.ts:1721`).

| Requête | Parcours | Fréquence typique |
|---|---|---|
| `collides` / `hits` (`world.ts:1400-1414`) | `layers.robot` | 2 par tick en roulant, +1 par changement de sortie |
| `groundAt`, `rampTop` (`terrain.ts:70`, `81`) | `ground`, `slopes` | 1 à 3 par tick, 5 par image |
| `obstruction` → `intersectBox` (`world.ts:2062`, `core/segment.ts:4`) | `layers[couche]` | 1 à 2 par image (caméra) ; 1 par capteur × lampe à portée et par tick ; 1 par objet candidat à l'interaction |
| `moveElevators.blocked` (`world.ts:1449`) | **tous** les corps, par `position()` | par ascenseur en mouvement |

**Mesuré (M)**, `data/spatial-bench.json`, Node 22 : une requête `World.obstruction` coûte **4,3 à 6,7 µs** dans les trois plus grandes salles (66 à 111 boîtes), soit ≈ 45 à 80 ns par boîte ; le même test sur des positions déjà rangées coûte ≈ 22 à 29 ns par boîte : `where()` et le filtre des identifiants ignorés pèsent autant que l'intersection. Dérouler la boucle `for (const axis of [0, 1, 2])` ne rapporte que ≈ 10 % (V8 élimine déjà le tableau). Une grille XZ de 1 m répond en 0,25 à 0,5 µs quel que soit le nombre de boîtes. Verdict et seuils : fiche T-21.

**Physique.** Cinématique pure : robot = carré de 0,2 m de demi-côté, déplacement par axe (glissement le long des murs), gravité analytique sur le tick (`world.ts:1765`), blocs poussés par boîte balayée (`push-blocks.ts:181-251`), sommeil des blocs tant qu'aucun déplacement n'est refusé. Le robot n'est pas balayé : 43 mm par tick contre 0,2 m de rayon, sûr tant qu'aucun mur n'est plus fin que quelques centimètres (**H**, non vérifié pour les cloisons fines).

**Simulé alors que rien ne bouge (C)** : `settle` et son `groundAt`, plaques et zones, `decals.filter` (liste constante, `world.ts:2003`), capteurs de lumière et d'orientation, caméras, tapis à l'arrêt (calcul de `occupied`), cible de chaque ascenseur, blocs à mémoire, `events.flush`. Coût total mesuré : médiane 1,4 µs par tick. Ce travail n'est pas un problème de temps ; c'est la première source d'allocations au repos.

**Caches et invalidation.**

| Cache | Clé | Sur-invalidation constatée |
|---|---|---|
| `changes` / `revision` (`world.ts:257-263`) | compteur global unique | tout tick où le robot roule ou tourne l'incrémente ; aucune révision par domaine (pose, géométrie, signaux) |
| `interactCache` (`world.ts:2134-2143`) | révision + position du robot | invalidé par une simple rotation, dont le résultat ne dépend pas |
| `projectionCache` (`world.ts:971-989`) | chaîne : cadre + optiques + positions de tous les corps mobiles | la clé texte est **reconstruite à chaque lecture** quand le projecteur est allumé (par capteur, par matrice, par image) |
| Signature d'image (`session.ts:869-874`) | ~25 valeurs jointes en chaîne | reconstruite à chaque passe, même au repos |

**Allocations répétées (C)**, les plus fréquentes : `commitOutput` alloue un tableau et une `Map` avant de constater qu'il n'y a rien à changer (`world.ts:2557-2562`, une fois par plaque, zone, projecteur, minuterie et séquence, à chaque tick) ; `position()` rend un tableau neuf à chaque appel (`world.ts:1397`) ; `isLit` alloue un point, une fermeture et un tableau par rayon (`world.ts:1798-1804`, `lighting.ts:36-59`) ; la session alloue quatre tableaux de touches et plusieurs fermetures par tick (`session.ts:701-723`) ; `carried()` est recopié 6 à 9 fois par passe (`world.ts:183`) ; `affordance` reconstruit une `Map` qui existe déjà (`world.ts:2191`). Recensement chiffré : [07-mesures.md § 3](07-mesures.md).

**Transformations.** `position(entity)` est récursive sur `mount` (translation du porteur, pas de rotation), puis objet tenu, bloc, décalage d'animation, ascenseur, porte ou glissière ; rien n'est mis en cache, `gripper.position` est évalué deux fois pour une entité montée (`world.ts:1370-1398`).

## 5. Signaux, mécanismes et optique

**Graphe.** Construit une fois par `World` ; ordre topologique précalculé (`signalOrder`, `content/room.ts:535-562`), les dix types retardés coupent les cycles. `evaluate` (`signals.ts:102-122`) est une **évaluation complète** : `Map` neuve, deux fermetures par nœud, `links.find` par port, deux tableaux par porte logique. Elle n'est appelée que par `refreshFrom`, donc jamais au repos, mais **une à deux fois par changement de sortie**, et plusieurs fois par tick si plusieurs sorties changent une à une.

**Mécanismes.** 61 types (`room.ts:457-523`) : 16 opérateurs purs dans une table (`signals.ts:35-64`), des sources à sortie propre (interrupteur, levier, clavier…), 10 types retardés (compteur, minuterie, bascule, retard d'un tick, caméra, imprimante, haut-parleur, animation, tapis), les séquences (automate KMP, `runtime/sequence.ts`), les capteurs sondés, et deux familles programmables : réactions (mini-machine compilée, `reactions.ts:79-131`) et terminaux (`TerminalEngine`). Pas de registre unique : 98 tests `type ===` dans `world.ts` (piste C5 de docs/engine/32, non faite).

**Bus** (`core/bus.ts`) : file FIFO vidée une fois par tick, réentrance bornée (profondeur 32, 1 024 événements, garde anti-boucle), ordre d'abonnement déterministe. Les réactions n'écoutent pas le bus : elles sondent leurs signaux à chaque tick et allouent une `Map`, un `Set` et une clé texte par déclencheur (`reactions.ts:365-388`).

**Temps.** `this.time` cumule des secondes flottantes, pas un compteur entier de ticks (`world.ts:2022`). Les boutons temporisés ont une échéance absolue ; les minuteries de signal accumulent par tick.

**Optique laser.** `refreshFrom` reconstruit la scène optique (`opticalScene`, parcours de tous les corps) puis `traceOptics` (itératif, 4 réflexions, 8 branches par source, `optics/trace.ts:9-20`, `:106-249`) **à chaque changement de sortie, optique ou non**, et à chaque tick tant qu'une plateforme ou un solide animé bouge (`geometryChanged`). Primitives : `intersectBox` (obstacles, récepteurs, filtres), rayon/plan puis rectangle ou disque (`mirrorHit`, `optics/elements.ts:59-74`). Mesure existante : 16 à 33 µs par rafraîchissement (docs/engine/07 § 5.1).

**Projection photo.** À la demande, sources virtuelles en meilleur d'abord, découpe de polygones (`optics/photo-path.ts:363-426`) ; 2 réflexions, 3 projections, 6 m. Plafonds identiques dans tous les profils (`tests/optics-parity.test.ts`).

**Lumière logique.** `isLit` (`world.ts:1797-1805`) et `illumination` (`runtime/lighting.ts:58-68`) : portée, cône, puis `obstruction`. `Math.cos(angle)`, la direction et l'émetteur d'une lampe **fixe** sont recalculés à chaque requête. Presque tous les appelants ne veulent qu'un booléen (`>= 1`), alors qu'`obstruction` parcourt toute la couche pour rendre la fraction minimale.

**Aucun pixel dans la logique** : la seule lecture GPU est `readPixels` à la prise de photo (`robot-photo.ts:153`), hors tick ; le contenu logique de la photo est géométrique. Deux nuances connues : une image entièrement noire annule la prise (`robot-photo.ts:169`), et l'hystérésis de la projection reste côté vue (docs/engine/07 § 4).

**Écart de parité connu (C)** : la logique compte les obstacles ; l'image ne les montre que pour les lampes à ombre. Les huit lampes au sommet éclairent donc derrière un meuble alors que le capteur est dit « bloqué » (docs/engine/22, piste L1). C'est le seul point où une technique d'optimisation (occlusion précalculée par sommet) corrige aussi un défaut fonctionnel d'apparence.

**Écarts de restauration relevés à la lecture, non reproduits** (à instruire avant tout cache supplémentaire) : `Terminals.restore` lit les signaux avant leur rafraîchissement (`world.ts:803-806`) ; l'état de la garde anti-boucle du bus n'est pas sauvegardé ; un `commitOutputs` refusé restaure `signals` et `optics` mais pas `photoOptics` ni `apertures` (`world.ts:2576-2578`), qui entrent dans la clé du cache des projections.

## 6. Rendu

**Géométrie et visibilité.** Kit : positions, normales et couleurs en `Float32`, **non indexé, sans UV** (`kit/mesher.ts:295-302`) ; surfaces : + UV en mètres-monde ; décor découpé : + `agiFixedCell`. Fusion statique par genre × rôle d'ombre × matériau (`kit/scene.ts:316-367`) ; faces cachées retirées dans chaque objet du kit (`kit/solids.ts:256`, ADR 0058) ; `InstancedMesh` pour les seuls patins du robot. `FrontSide` partout. Frustum culling par défaut de Three.js, mais les lots statiques ont une sphère englobant la salle : ils ne sont jamais écartés. Ni LOD, ni portails, ni visibilité par pièce : une seule salle est chargée et rendue.

**Lumières.**

| Source | Mise en œuvre | Coût |
|---|---|---|
| Ambiance | `HemisphereLight` + une `LightProbe` (trois soleils à 120° projetés en harmoniques sphériques d'ordre 2, `fill-light.ts:28`, ADR 0018), toujours en scène | par pixel, constant |
| Soleil | `DirectionalLight`, ombre selon le profil | par pixel |
| Lampe du robot | `SpotLight`, bascule par `visible` (autre jeu de programmes, préchauffé) | par pixel |
| Projecteur photo | 3 `SpotLight` à texture | par pixel |
| Lampes de salle au budget | `PointLight` / `SpotLight` réels, 2 / 3 / 6 selon le profil (`content/light-budget.ts`) | par pixel |
| Lampes de salle au sommet | 8, tous profils, correctif `onBeforeCompile` : par sommet, une lecture de la carte des pièces puis, par lampe allumée, `length`, `pow`, fenêtre de portée, `smoothstep` pour un spot (`fixed-lights.ts:113-135`) ; décor découpé à 0,5 m | par sommet, **recalculé à chaque image** |
| Masque de pièce | texture R8, cellule de 5 cm, une lecture par fragment (`room-mask.ts`) | par pixel |

**Ombres.** `autoUpdate = false` ; une lecture par pixel en Éco et Normal (ADR 0046). L'invalidation est **globale** : une porte ou un objet qui bouge redessine toutes les cartes (`view.ts:476-492`, `:582`, `:610`, `:616`), six faces pour une lampe ponctuelle ; seuls la lampe du robot et le projecteur ont une invalidation ciblée. Ombres de contact par rectangle arrondi en un appel (ADR 0076).

**Matériaux.** `MeshStandardMaterial` presque partout (kit, états, surfaces, marquages, robot) ; `MeshBasicMaterial` pour les écrans et aides ; un `ShaderMaterial` (ombres de contact). Ni Lambert ni Phong. 17 à 24 programmes par salle, 55 / 56 / 62 après préchauffage. Trois correctifs globaux de `ShaderChunk` (projection, ombre, reflets) dépendent du texte de Three.js r187.

**Textures.** Procédurales 256² peintes sur canvas à la première demande, par vue (`surfaces/library.ts:47`) ; tout en RGBA8, mipmaps générés, filtrage par défaut, anisotropie jamais réglée, ni atlas ni format compressé.

**Contexte.** `getContext('webgl2', { antialias: false })` (`renderer-pool.ts:47`) ; `alpha` et `powerPreference` aux défauts du navigateur ; rapport de pixels 1, taille plafonnée à 1920×1080, échelle 0,65 en Éco. Aucun `getError` ni `finish` ; `readPixels` à la prise de photo seulement. `debug.checkShaderErrors` reste actif : Three.js interroge le journal et l'état de liaison de chaque programme à son premier usage.

**Travail évitable (C)** : (1) à chaque image, boucle sur toutes les entités et `scene.getObjectByName` par optique (`view.ts:753-770`, relevé dès docs/engine/04, non traité) ; (2) jusqu'à trois parcours de la scène par rendu pour le masque, l'ordre des lumières (tri sans condition, `room-mask.ts:200`) et les lampes au sommet, +0,04 à +0,40 ms par image déjà mesurés (docs/engine/22 § 6.5) ; (3) invalidation d'ombre globale ; (4) mipmaps régénérés à chaque repeinte de l'écran de console et des diapositives 512² ; (5) `buildStatics` refait tout le décor à chaque changement de découpe, et **deux fois par entrée de salle en Qualité** parce que le profil arrive après la construction (`view.ts:223`, `:1080`, `player.ts:229`) ; (6) allocations de `Vector3` et de tableaux par image dans `stage` ; (7) `matrixAutoUpdate` jamais coupé sur les objets fixes ; (8) géométrie des faisceaux recréée (dispose + nouveaux tampons) au lieu d'un tampon de taille bornée (`view.ts:660-666`).

**Documentation périmée relevée** : docs/03 annonce des cartes d'ombre de 2048² en Qualité, le code plafonne à 1024 (`core/graphics-profiles.ts:32`) ; docs/engine/06 parle de 106 objets sans retrait des faces cachées (515 objets, ADR 0058 et 0106).

## 7. Meshs (référence : `claude/friendly-turing-fypf7f`)

Trois chaînes de géométrie coexistent ; seule la première est nouvelle sur la branche, qui ne touche pas `src/rendering/kit/`.

| Chaîne | Source | Forme en jeu |
|---|---|---|
| Atelier Meshs | document `agi-r-mesh-asset` v6 (polygones indexés, `src/geometry/mesh.ts:22-44`), publié en GLB | modèle importé : une `BufferGeometry` **indexée** à groupes par matériau, `Float32`, un sommet par coin de face (`geometry/compile.ts:60`, `rendering/mesh-asset/three-asset.ts:23`) |
| Kit procédural | code (`kit/assets*.ts`) | remaillé à chaque visite, non indexé, cache mémoire par variante |
| GLB Blender | GLB + manifeste | modèle importé |

- **Déjà fait à la publication** d'un asset Meshs : aplatissement des nœuds, fusion par matériau du corps fixe et de chaque pièce mobile, triangulation déterministe, normales (plates ou lissées à 60°), couleurs en linéaire (`rendering/mesh-asset/glb.ts:67`). Le jeu ne recalcule ni triangulation ni normales pour ces assets.
- **Outils d'édition** : Simplifier (erreur quadrique, manuel, `geometry/decimate.ts:106`), booléens par arbre BSP (`geometry/boolean.ts:323`), symétrie, palette fixée (aide d'auteur, non lue au runtime), peinture par face ou par coin, pièces mobiles rigides (≤ 8) et clips par clés publiés en animations glTF. « Cacher des faces » est un réglage de **vue** : rien n'est retiré de l'asset.
- **En jeu**, un modèle importé est cloné par entité (`imported-model.ts:397-404`) : géométries et matériaux partagés, mais un jeu de `Mesh` par instance, jamais fusionné dans les lots statiques ni instancié. Appels par instance = matériaux du corps + matériaux × pièces mobiles ; chaque carte d'ombre qui voit l'objet les compte de nouveau.
- **Mesures de la branche** (`docs/engine/data/meshs-bench.json`, Node, non qualifiant) : armoire 132 triangles, GLB 18,8 ko dont source 6,0 ko, compilation 1,6 ms ; machine 560 triangles, GLB 55,8 ko dont source 15,5 ko, compilation 2,3 ms. Le GLB pèse 100 à 143 octets par triangle, **dont 28 à 32 % de source éditable embarquée** (`agirMeshAsset`, `glb.ts:57`), que le jeu transporte sans la lire. `analyseModel` revalide chaque modèle à chaque visite (`imported-model.ts:119`).

| Piste | État sur la branche | Preuve |
|---|---|---|
| Triangulation et normales à l'export | EXISTANT (Meshs) ; ABSENT (kit, recalculées par visite) | `geometry/compile.ts:60-118`, `kit/mesher.ts:44-56` |
| Fusion statique | PARTIEL : dans l'asset à la publication, décor du kit au chargement ; modèles importés ni fusionnés ni instanciés entre entités | `three-asset.ts:66`, `kit/scene.ts:316`, `view.ts:1192` |
| Faces cachées entre objets voisins | ABSENT (existe à l'intérieur d'un objet du kit seulement) | `kit/build.ts:29` |
| Dédoublonnage des sommets | PARTIEL : soudure côté éditable ; compilé à un sommet par coin ; kit non indexé | `geometry/compile.ts:5-6` |
| Quantification, couleurs en `Uint8` | ABSENT (`Float32` partout, couleur = 12 octets par sommet) | `geometry/compile.ts:89-91` |
| Occlusion ambiante cuite par sommet | ABSENT | aucune occurrence |
| Simplification automatique, LOD, imposteurs | ABSENT par décision (docs/49 § 14 de la branche, docs/engine/27 § 4.5) | — |

## 8. Contenu, export, chargement, profils

**Le jeu lit désormais le paquet exporté** (lots G1 à G10, ADR 0101 à 0106) : le constat transversal de docs/engine/32 est levé. Ce qui reste :

- **Toutes les salles sont chargées, validées et instanciées au démarrage** ; pas de chargement à l'entrée (limite reconnue par l'ADR 0103). Une reprise de sauvegarde reconstruit deux fois toute la visite (`player.ts:183`, `:190`).
- **Le jeu ignore les images et modèles de ses `.agir`** : `fetchGamePackage` ne rend que les salles (`game-package-fetch.ts:32`). Un niveau à texture importée s'afficherait avec le motif de secours. C'est le prérequis (lot G4) de toute optimisation des ressources.
- **L'export ne stocke aucune donnée dérivée** : `gameLevel` réduit, il ne compile pas. `compileLevel` (manifeste : besoins, compteurs, plan de lumière par profil, éléments critiques) ne vit qu'en mémoire, dans le Lab.
- **Code d'édition encore dans le jeu** : `content/room-edit.ts` (via `view.ts:62`, `kit/scene.ts:7`), pivot, sélection, fantôme, fils et guides construits en jeu (`view.ts:361-378`), `gpu-timer`, points de diagnostic. Gain mesuré de leur retrait : faible (−1,6 % de `session`, docs/engine/11 § 11).
- **Aux transitions**, la nouvelle session est construite avant la libération de l'ancienne (`player.ts:246-247`) : deux jeux de ressources coexistent et un second contexte WebGL est créé (`renderer-pool.ts:11-13`). Pic mémoire non mesuré.

**Durées déjà mesurées** (rendu logiciel ou Node) : validation d'une salle 0,22 à 0,54 ms, création d'un `World` 0,39 à 1,13 ms (ADR 0102) ; `hiddenTriangles` 7 à 29 ms par salle, ≈ 85 % du maillage du kit (docs/engine/32, P1) ; construction de scène 32 à 50 ms ; premier rendu 207 à 420 ms ; changement de scène 585 à 591 ms (docs/32). Non mesuré : peinture des surfaces, entrée dans une salle du jeu.

**Profils.** Graphiques (`core/graphics-profiles.ts:26-31`) : Éco (20 img/s, échelle 0,65, 2 lumières, 1 ombre, 512²), Normal (20, 1, 3, 2, 1024²), Qualité (30, 1, 6, 3, 1024²), plus 8 lampes au sommet hors budget ; choix du joueur, sinon Éco en rendu logiciel, sinon Normal observé puis une descente mesurée (ADR 0055). Profils de conception du Resource Monitor (`content/resources/budgets.ts`, Lab seulement) : Ultra Low, Low Spec, Balanced, Standard, Libre, avec 18 métriques (triangles 20k à 120k, appels 60 à 250, rayons par pas 15 à 80, mémoire GPU 48 à 192 Mio…). **Aucun lien à l'exécution** : le profil de conception ne change ni le contenu ni le moteur, et l'export le retire (`game-export.ts:58`).

**Moment de calcul aujourd'hui.**

| Donnée dérivée | Calculée | Dans l'export ? |
|---|---|---|
| Entités issues du plan, boîtes de collision des maillages | édition / export | oui |
| Maillage du kit, faces cachées, fusion statique, groupes de rendu | entrée de salle (refaits si le profil change la découpe) | non |
| Textures procédurales | entrée de salle, à la première demande | identifiants seuls |
| Variantes de shaders | entrée de salle puis préchauffage | non (impossible) |
| Plan de lumières | entrée de salle, changement de profil ; uniformes à chaque image | non |
| Contribution des lampes au sommet | **chaque image, chaque sommet** | non |
| Occlusion des lampes | jamais (écart de parité) | non |
| Masque de pièce | entrée de salle | rectangles oui, grille non |
| Ordre du graphe de signaux, registres de collision | chargement, par validation et par `World` | non |
| Ressources utilisées | export | oui (table du `.agir`) |
| Modules nécessaires | démarrage (kit), entrée de salle (`levelNeeds`) | non |
| Budgets, manifeste | édition (Lab) | non, retirés |

## 9. Audio, interfaces, animations

Voir le [complément 01b](01b-audit-audio-interfaces-animations.md).

## 10. Optimisations déjà présentes, déjà rejetées

**Présentes** : rendu sur signature et sommeil de la boucle (ADR 0052) ; plafond 20/30 à échéance fractionnaire ; renderer partagé par visite (ADR 0036) ; fusion statique ; faces cachées du kit (ADR 0058) ; cartes d'ombre en cache, une lecture (ADR 0046), 5 Hz en poussée (ADR 0086) ; sonde d'harmoniques pour les trois soleils (ADR 0018) ; lampes au sommet (ADR 0056) ; reflets réservés à la Qualité et aux matériaux lisses (ADR 0061) ; `compileAsync` et préchauffage limité aux besoins (ADR 0035, 0037) ; ombres de contact en un appel (ADR 0076) ; résolution adaptative en option (ADR 0048) ; profil initial mesuré (ADR 0055) ; couches par sous-système (ADR 0079) ; solides immobiles lus sans copie ; index par identifiant (L10) ; décor du kit chargé à la demande (ADR 0106) ; migrations hors du jeu (ADR 0102) ; sauvegarde écrite sur changement (ADR 0105).

**Rejetées sur mesure ou par décision** (ne pas rouvrir sans fait nouveau) :

| Technique | Référence | Raison |
|---|---|---|
| Saut des lumières sans effet dans le shader | ADR 0049 | +13 % ici, −10 % là, bruit de 13 % ; à remesurer sur matériel seulement |
| Fusion du corps des mécanismes immobiles | docs/engine/11 § 10 (D26) | appels −8 à −16 %, aucun temps en baisse |
| Deux cartes d'ombre par lumière (statique + dynamique) | docs/engine/26 | gain borné entre −7 et +7 % |
| Lambert pour les surfaces mates | docs/engine/26 (E4) | +1 % en rendu logiciel |
| Lightmaps et sondes par pièce | ADR 0056 (B5, B6) | contraires au fichier unique, remplacées par les lampes au sommet |
| BSP, PVS, LOD, imposteurs, instanciation des mécanismes, atlas | docs/engine/03, 06, 32 | une salle rendue, ≤ 80 appels, pas de lointain |
| KTX2, Meshopt, quantification | docs/engine/04 (D13) | textures et géométrie générées par le code, < 1 Mo de géométrie |
| Phase large, capteurs sur invalidation, saut de `moveElevators` | docs/engine/17 (D2, D22), 08 § 6.1 | tick < 0,2 % du pas ; risque pour le rejeu |
| Précalcul du `World`, des collisions, du graphe ; décor fusionné livré | docs/engine/32 | calcul < 1,2 ms, plus lourd à stocker qu'à refaire |
| `modulepreload`, Terser | docs/32 § 8, ADR 0106 | 30 à 100 ms ; −0,4 % |

Les mesures de cette étude confirment les lignes « phase large » et « précalcul du `World` » pour le **tick**, et rouvrent deux sujets avec un fait nouveau chacun : la grille spatiale **pour la cuisson** (fiche T-21) et la lumière fixe **cuite par sommet avec occlusion** (fiche T-11), parce que le jeu lit désormais son paquet exporté et que la parité lumière logique / image reste ouverte.

## 11. Branches actives (contrôle du 2026-12-07)

29 branches distantes, aucune demande de fusion ouverte.

| Branche | Avance / retard sur `main` | Sujet | Risque pour un chantier d'optimisation |
|---|---|---|---|
| `claude/friendly-turing-fypf7f` | 105 / 46 | Atelier Meshs, gestes de R-01, Animer, palette | **Fort** : `rendering/view.ts`, `robot-lowpoly.ts`, `rendering/mesh-asset/`, `runtime/world.ts`, `content/room.ts`, `loading/asset-db.ts` |
| `claude/loving-hopper-lekix9` | 0 / 0 | lots G1 à G10 (export jeu, kit à la demande) | à surveiller : tout nouveau commit y touche export, chargement, `view`, `light-budget` |
| `docs/low-resource-rendering-design` | 3 / 11 | cahier de conception, un seul fichier | nul sur le code ; base de cette étude |
| `lowpoly-mesh-review` | 2 / 442 | index et faces cachées du kit, 9 simplifications | fort sur `kit/*`, largement périmée (ADR 0058 a livré les faces cachées autrement) |
| `asset-catalog-audit` | 3 / 442 | catalogue illustré | moyen (`rendering/thumbnails.ts`) |
| `claude/vigilant-franklin-6pff6q`, `claude/robot-design-evolution-t1yve7`, `docs/laser-optical-workbench`, `docs/browser-protocol-level-settings` | 2 à 11 / 121 à 364 | contenu, études, documentation | faible à nul |

**Collisions de numérotation entre `main` et `friendly-turing`** (base commune `ae9e9e7`, ADR ≤ 0091, schéma v43) : les ADR 0092 à 0106 désignent deux séries de décisions différentes (plus grand numéro : 0106 sur `main`, 0108 sur la branche) ; les versions de schéma de salle v44 à v47 ont deux sens incompatibles (`main` est en v47, la branche en v49) ; `docs/49` porte deux titres. **Cette étude n'ajoute ni ADR ni version de schéma.**

**Mise à jour en fin d'étude (même jour).** La branche Meshs a avancé de `f827840` à `f4a49b6` pendant ce travail : elle a **fusionné `main`** (`50e46fd` y est contenu) et **renuméroté** ses décisions pour lever ces collisions (ADR 0092–0111 → 0107–0126, salle v44–v50 → v48–v54, docs/49 → docs/53). Elle porte maintenant les ADR jusqu'à 0127 (prochain libre : 0128) et le schéma de salle v54. Le § 7 décrit `f827840` : ses constats tiennent, ses numéros de ligne ont pu glisser (24 fichiers de `src/rendering` et `src/geometry` touchés depuis, surtout par la fusion). Tout lot issu de cette étude qui ajoute un ADR ou une version de schéma doit partir de cette branche, ou de `main` une fois qu'elle y sera fusionnée.
