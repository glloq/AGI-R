# Pistes d'optimisation — étude du 2026-12-06

Demande : continuer de chercher des pistes sur cinq axes — (1) précalculer au maximum et réduire mémoire et RAM côté joueur ; (2) d'autres systèmes de gestion des ombres et lumières avec les objets ; (3) combiner et réutiliser au maximum les mêmes assets pour enrichir les cartes ; (4) incohérences dans le cheminement et la construction du moteur et du Lab (versions héritées) ; (5) un effet 3D par les textures, à moindre calcul.

Méthode : un audit par axe, chacun après lecture des audits et décisions existants (docs/engine/04, 06, 14, 17, 21–26, docs/32, docs/38, ADR), avec preuves `fichier:ligne`. **Aucun code modifié.** Chiffres : machine de développement (Node 22, Chromium en rendu logiciel), **non qualifiants** ; « NON MESURÉ » quand c'est une estimation. Rappel cadre (docs/engine/04) : plus de 95 % du temps d'image est du remplissage de pixels ; salles ≤ 5 900 triangles, ≤ 80 appels, ≤ 31 Mio de textures.

## Constat transversal

**Le jeu ne lit pas encore les niveaux exportés par le créateur.** « Exporter pour le jeu » (ADR 0097–0100) est une action du créateur dans le Studio ; mais le jeu actuel (`#/play`) joue une campagne écrite en TypeScript (`content/campaign.ts`), dont les salles sont générées depuis leur plan au chargement (`campaign/rooms.ts`). Les optimisations de l'export n'atteignent donc pas encore le joueur : le jeu doit lire le paquet exporté par le créateur. Voir le plan du produit final, [docs/52](../52-produit-final-jeu.md) (DP2, DP3).

## Axe 1 — Précalcul et mémoire côté joueur

| # | Piste | Preuve | Gain | Effort / risque |
|---|---|---|---|---|
| P1 | **Masques de faces cachées du kit** mis en cache par variante (visite), puis écrits au build | `kit/build.ts:29` appelle `hiddenTriangles` (`solids.ts:256`) à chaque construction ; deux caches non partagés (`kit/scene.ts:201`, `scene.ts:340-352`) ; `buildStatics` refait tout le décor à chaque changement de découpe (`view.ts:1043`) | **Mesuré** : `hiddenTriangles` = ~85 % du maillage du kit (57–69 ms à chaud, 133 ms à froid sur la campagne) ; par salle 7–29 ms → 0,7–5,5 ms ; masque ≈ 1 Ko pour toute la campagne | Faible ; clé = version du kit + nombre de triangles, recalcul si écart. Image identique |
| P2 | **Générateurs du décor chargés par famille selon la salle** ; libellés du catalogue séparés | `kit/assets.ts` importe statiquement 25 fichiers `assets-decor-*` ; la campagne n'utilise que 47 objets sur 515 | **Mesuré** : 284 Ko minifiés / **89 Ko gzip** dans le Player ; + 10–15 Ko gzip estimés pour les libellés (`asset-kit.ts`, 19,6 Ko gzip) | Moyen ; écarté en docs/32 § 9.4 à « 10 Ko gzip », **nouvelle preuve : 89 Ko**. Boîte de secours visible si un générateur manque |
| P3 | **Étape de build de la campagne** : `gameLevel` + salles déjà générées depuis le plan + masques P1 | voir constat transversal | **Mesuré** : données 62,5 → 55,7 Ko (−11 %) ; le Player perd `floor-plan` (9,7 Ko gzip) et `floor-plan-data` (1,6 Ko) ; plus de calcul à l'import du module | Faible ; test de rejeu identique comme `tests/game-export.test.ts`. La validation zod reste au chargement (frontière) |
| P4 | Textures de surface procédurales peintes **une fois par visite** (bail, règle 1 de docs/engine/14) | `SurfaceLibrary` recréée à chaque vue (`view.ts:295`), repeint chaque 256² (`surfaces/procedural.ts:369`) | NON MESURÉ (3–15 ms par texture estimés, 3–5 par salle, presque toujours les mêmes) ; ~1–1,3 Mio de canvas CPU par salle | Faible |
| P5 | Libérer les copies CPU des tampons après envoi (`onUploadCallback`), Player seulement | `kit/scene.ts:93-99` | Mesuré : 21–575 Kio par salle | Faible gain ; le Lab relit ces tableaux (export GLB, vignettes) |
| P6 | Pas de mipmaps pour les textures réécrites en continu (écran de console, diapositive photo) | `console/screen.ts:21`, `robot-photo.ts:293` | petit | Test de lisibilité requis |
| — | **À ne pas faire** : précalculer collisions / graphe / `World` (`World` 0,45–1,2 ms par salle, parse 0,3–1,1 ms), livrer le décor fusionné (plus lourd que son calcul), lumière cuite (D29), quantification / Meshopt / KTX2 (D13, sans preuve nouvelle) | | | |

Écart à remesurer : clôture statique de `play` mesurée à 504 Ko gzip contre 282 Ko dans docs/32 § 10 (méthodes différentes) → `boot-audit`.

## Axe 2 — Ombres et lumières

Pipeline actuel : budget par profil (`content/light-budget.ts:11` : Éco 2 lumières/pixel, 1 ombre 512² ; Normal 3/2/1024² ; Qualité 6/3/1024²) ; 8 lampes au sommet sans ombre hors budget (`rendering/fixed-lights.ts:153`) ; cartes d'ombre `autoUpdate = false`, redessin par lumière (`view.ts:322`, `:475-489`) ; une lecture d'ombre par pixel (`shadow-filter.ts:25`) ; ombres de contact par empreinte réelle en un appel (`contact-shadows.ts:305`) ; masque de pièce (`room-mask.ts`) ; reflets en Qualité seulement.

| # | Piste | Gain | Effort / risque | Statut docs |
|---|---|---|---|---|
| L1 | **Occlusion des lampes au sommet calculée par la logique** : par sommet du décor statique et par lampe de la pièce, visible / caché via l'obstruction de `runtime/lighting.ts:58-67` ; le shader de sommet multiplie, l'intensité reste un uniforme (interrupteurs gratuits) | ~0 par pixel ; **corrige un écart de parité réel** (lampe au sommet qui éclaire derrière un meuble alors que la logique dit « bloqué », docs/engine/22) ; ombres douces gratuites pour les plafonniers | Moyen ; ~100 000 rayons au chargement (NON MESURÉ) ; indexé par lampe, pas par place ; grossier (0,5 m) donc jamais un indice ; test de parité | Nouveau (B5 n'écartait que la lumière cuite) |
| L2 | **Invalidation des cartes d'ombre selon la zone touchée** : seulement les lumières dont la portée croise la boîte de l'objet qui bouge | Pics de redessin (ponctuelle = 6 passes) ; sous le bruit en rendu logiciel, probablement plus sur iGPU | Faible ; test « ombre à jour au repos » ; mesurer avec `data-shadow-redraws` | Nouveau |
| L3 | **Occlusion ambiante cuite dans les couleurs de sommet du kit** (coins intérieurs), à la génération | 0 au rendu, 0 mémoire GPU ; relief sur des boîtes plates | Faible–moyen ; sommets ajoutés aux creux ; **plafond de noirceur** pour ne jamais masquer un marquage | Nouveau ; rejoint R2 (axe 5) |
| — | **Écartés** : séparation statique/dynamique (2 cartes par lumière, gain borné −7/+7 %, docs/engine/26), lightmaps et sondes (B5, B6, ADR 0056 ; contraires au fichier unique), clustered/tiled (≤ 6 lumières par pixel), Lambert et falloff moins cher (E4 +1 %), demi-résolution (une lecture par pixel quelle que soit la taille), bloom et halo (D4), proxy d'ombre importé (A6, à rouvrir avec V8) | | | |
| — | **À rouvrir sur matériel seulement** : B3, saut des lumières éteintes (ADR 0049, écarté en rendu logiciel) | | | |

## Axe 3 — Composer des cartes riches avec peu de maillages

État : cache de géométrie du kit par asset × taille × couleur × orientation (`kit/scene.ts:201`) ; décor statique fusionné en lots par matériau (`scene.ts:289-347`), une forme répétée n'est maillée qu'une fois ; `InstancedMesh` seulement pour les chenilles du robot ; modèles importés clonés un par un, jamais fusionnés (`imported-model.ts:404`, `view.ts:1163`) ; assemblages (`content/prefabs.ts`) **par copie seulement**, sans référence conservée ; « variantes » = autres identifiants d'asset (`catalog-sections.ts:14`) ; plafond 150 entités par salle (`room.ts:564`).

Répétition **mesurée** (64 salles, 2 219 entités) : 153 assets utilisés sur 515 ; `block` = 55 % des entités ; 45 % des objets dynamiques ont un double exact dans leur salle (au plus 12) ; démo Bureaux : 29 objets de décor pour 15 formes. **Le GPU absorbe déjà la répétition** (appels 23–80) ; la vraie limite pour enrichir une carte est **le coût d'édition et le plafond de 150 entités**.

| # | Piste | Gain | Effort / risque |
|---|---|---|---|
| A1 | **Assemblages réutilisables par référence** (modèle ci-dessous) : une définition, N placements, modification propagée, « Enregistrer la sélection comme assemblage » / « Détacher » dans le Studio | fichiers plus petits, édition rapide, même runtime (expansion en entités ordinaires) | Moyen ; identifiants stables, liens vers l'intérieur limités aux `exposed`, plafond compté après expansion |
| A2 | **Angle libre dans la fusion statique** : rotation Y par matrice dans `BatchBuffer.append`, retirer `!entity.angle` de `static-entity.ts:9` | décor tourné ou dispersé à 0 appel de plus ; prérequis d'A4 | Petit ; règle partagée avec le manifeste, à retester |
| A3 | **Variante paramétrée par asset** (`variant` entier dans la clé de cache, graine) | un identifiant, plusieurs aspects ; moins d'entrées au catalogue | Moyen, asset par asset ; un indice porté par une variante reste dans la géométrie |
| A4 | **Dispersion déterministe** (assemblage `scatter` : graine, zone, liste d'assets, nombre, écart, variations) développée en entités | habillage rapide (gravats, papiers, câbles) | Moyen ; jamais sur un indice ; dépend d'A2 |
| A5 | Instanciation des modèles importés statiques (`InstancedMesh` par sous-maillage, teinte par instance) | 20 copies × 3 maillages : 60 appels → 3 | Moyen ; à mesurer avec `tools/engine-audit/draw-calls.mjs` (gain probablement faible, pixel-bound) |
| A6 | Ancres / sockets d'asset (`ANCHOR_`, `SOCKET_` de docs/05) pour l'aimantation | Studio seulement | Moyen |
| — | **Écartés** : instancier les mécanismes (≤ 12 doublons, état par voyant), LOD et imposteurs (audit 06, règle des indices), atlas de surfaces (gain non mesurable, risque de débordement) | | |

Modèle de données proposé (schéma v44 additif, salles existantes inchangées) :

```json
"composites": [{ "id": "poste-bureau", "version": 1, "label": "Poste de bureau",
  "entities": [ { "id": "desk", "...": "entité normale, coordonnées locales" }, { "id": "lamp", "parent": "desk" } ],
  "links": [ { "from": "switch", "to": "lamp" } ], "exposed": ["switch", "lamp"] }],
"placements": [{ "id": "bureau-1", "composite": "poste-bureau", "position": [2, 0, 1], "yaw": 1, "seed": 3,
  "overrides": { "desk": { "color": "#8a6440", "variant": 2 }, "lamp": { "hidden": true } } }]
```

`expandComposites(room)` pure, après migration, avant validation croisée : produit des entités `<placement>-<idLocal>` (convention d'`insertPrefab`), réécrit `parent`, `mount`, sockets et liens (code de `prefabs.ts:205-221`). `World`, vue, collisions et optique ne voient que des entités : aucune logique propre à une salle. Surcharges en liste blanche (`color`, `variant`, `surface.tint`, `hidden`, paramètres de mécanisme). Le `.agir` embarque les définitions ; `prefabLibrary` peut migrer vers ce format.

## Axe 4 — Cohérence du moteur et héritage du Lab

Vérifié conforme : Player et Lab partagent `startSession`, `World`, `View`, `roomSchema` ; 0 cycle, 0 frontière franchie ; horloge plafonnée 20/30, rendu sur échéance et changement seulement.

| # | Incohérence | Preuve | Correction proposée | Risque |
|---|---|---|---|---|
| C1 | **Le comparateur des signaux en jeu vit dans le module de migration** : toutes les migrations finissent dans le paquet critique du Player | `runtime/signals.ts:3`, `runtime/explain.ts:2` importent `content/signal-migration` | `content/signal-compare.ts` pur ; migrations chargées à la demande si `schemaVersion` < courante | Faible |
| C2 | **19 salles livrées encore en `schemaVersion: 1`** : 42 migrations à chaque chargement | `src/content/*.json` ; `ROOM_SCHEMA_VERSION` = 43 | Réécrire hors ligne en version courante ; test « aucun fichier de `src/` sous la version courante » ; garder `migrateRoom` pour les fichiers d'auteurs | Faible (empreintes) |
| C3 | **Salles validées plusieurs fois** : `World` reparse ce que l'appelant a déjà parsé ; 4 validations par salle de campagne ; 7 `World` créés au démarrage ; `gameLevel` parse 5 fois ; l'éditeur parse puis reconstruit la session | `world.ts:263`, `session.ts:54`, `floor-plan.ts:736,777`, `journey.ts:60`, `game-export.ts` | Type de marque `ValidRoom` ; `World(ValidRoom)` avec surcharge `unknown` ; salles de campagne à la demande | Moyen (signatures) |
| C4 | **Sept chemins pour ouvrir une salle**, détection de format et limites codées dans `apps/lab.ts` (48 Mio vérifié deux fois, 1 Mio en dur) | `lab.ts:253-290` | `loading/level-loader.ts` unique : `openLevel(bytes \| json \| key) → { room, images, models }` | Faible |
| C5 | **Pas de registre des mécanismes** (63 types ; 95 aiguillages dans `world.ts`, 47 dans `object-panel.ts`…) ; contraire au registre de docs/02 | | `MechanismDefinition` par type (schéma, ports, tick, raisons, résumé, champs), migré type par type | Élevé d'un bloc, acceptable par tranches avec empreintes |
| C6 | **L'apparence dépend du navigateur** : le Player suit le pack de kit actif de l'IndexedDB du Studio | `play.ts:206` `followActiveKit` | Retirer du Player (ou réglage explicite) ; `RoomModel` (GLB de salle entière) obsolète au profit des modèles importés | Faible |
| C7 | Géométrie d'exécution dans un module d'édition (`localSize`, `orientationMatrix` dans `content/room-edit.ts`, importé par rendu et runtime) | `view.ts:62`, `kit/scene.ts:7`, `runtime/placement.ts:5` | `content/orientation.ts` ; opérations d'édition dans `content/edit/`, interdites au runtime par `ALLOWED` | Faible |
| C8 | Paramètres de profil en double (cadence, échelle, taille d'ombre) ; « 8 branches » en dur | `session.ts:1359-1361` vs `light-budget.ts:13-15` ; `level-engine-tab.ts:148` | Table `GRAPHICS_PROFILES` unique | Nul |
| C9 | Trois historiques d'annulation (Studio 2D, plan, éditeur) ; Studio 2D (`page=atelier`) = deuxième éditeur, libellé « Salle JSON v4 » périmé | `studio-editor.ts:111`, `plan/history.ts`, `sandbox-editor.ts:1387`, `studio.ts:33` | Fusion dans le dialogue de plan du Lab, `History<T>` unique | Moyen |
| C10 | Alias d'application et de scènes écrits encore par le Lab | `main.ts:51-52`, `lab.ts:116`, `lab-catalog.ts:155-169` | Redirections en lecture seule, ne plus les écrire | Nul |
| C11 | Modules sans client et doc périmée : `core/load-queue.ts`, `loading/bounded-fetch.ts` (docs/engine/02 cite un fichier supprimé par l'ADR 0059) ; `readBundledModel` sans borne ; `compileLevel` réservé au Lab alors que le contrat 12 dit qu'il prépare le chargement | | Brancher ou retirer ; borne de taille (load-queue et bounded-fetch retirés par NL-1, 2026-12-13) | Faible |

Héritage retirable (lecture gardée) : écriture du paquet JSON (lecture v1/v2 gardée) ; `content/annex-overlay.json` orphelin ; `connection*.json` → `tests/fixtures` ; migrations des points de reprise v1–v3 dans un module chargé à la demande. Analyse des exports : 369 jamais importés (surtout des `export` inutiles), 163 utilisés seulement par les tests.

Fichiers monolithiques : `kit/assets.ts` 2 689 lignes (rangé par numéro de lot, pas par famille — à ranger par famille, ce qui sert P2), `world.ts` 2 541, `view.ts` 1 689, `room.ts` 1 612 (schéma + 38 migrations), `session.ts` 1 394.

Architecture cible, compatible : `content/schema` (pur, seule source des limites et profils, `ValidRoom`) + `content/migrate` (à la demande) → `loading/level-loader` (seule entrée, validation unique, `compileLevel` pilote le préchauffage du Player comme du Lab) → `runtime` (`World(ValidRoom)` + registre des mécanismes) → `rendering` (outils d'édition injectés, kit par famille chargé selon les `needs`) ; `content/edit` et scènes du Lab interdits au Player par `import-graph.mjs`. Interfaces gardées : `roomSchema` (migration puis validation), lecture de tous les anciens formats, alias d'URL.

## Axe 5 — Effet 3D par les textures

État : un `MeshStandardMaterial` par surface (`surfaces/library.ts`), textures procédurales 256² déterministes (`surfaces/procedural.ts`), UV en mètres-monde sur les faces (`content/uv.ts`) **sans tangentes** ; objets du kit **sans UV** (`kit/mesher.ts`) ; hooks `onBeforeCompile` existants avec clé de cache (`fixed-lights.ts`, `room-mask.ts`, `reflections.ts`) ; préchauffage automatique des variantes (`view.ts`). Three r187 : `normalMap` sans tangente via repère par dérivées.

**Limite majeure** : les 8 lampes au sommet sont calculées par sommet (`fixed-lights.ts`, normale de sommet) — **une normal map ne change rien sous elles**. Seules la lampe du robot et les projecteurs (par pixel) en profitent. D'où l'ordre ci-dessous.

| Rang | Technique | Coût par fragment | Mémoire (256², mipmaps) | Profils | Verdict |
|---|---|---|---|---|---|
| R1 | **Cavité et AO cuites dans l'albedo** (peintres procéduraux ; Sobel à l'import pour les images) | 0 | 0 | tous | Partout, visible sous toutes les lampes |
| R2 | **Arêtes assombries par couleur de sommet** (kit) | 0 | 0 | tous | Seule option sans UV pour le kit (= L3) |
| R3 | **Chanfreins low-poly** sur les boîtes du kit | 0 (~12 → 44 triangles par boîte) | quelques Ko | tous | Marche avec lampes au sommet et ombres ; marge de triangles énorme |
| R4 | **Normal map, repère par dérivées** | 1 lecture, ~30 ALU | RGBA8 341 Kio | Normal, Qualité | À mesurer ; atténuation à distance ~5 ALU |
| R5 | Bump map (hauteur R8) | 3 lectures | 85 Kio | — | Moins bon que R4 |
| R6 | **Parallaxe simple** (hauteur dans l'alpha de R4) | +1 lecture, ~12 ALU | 0 de plus | Qualité | Après mesure |
| R7 | Interior mapping 2D (fenêtres, écrans) | 1 lecture, ~30 ALU | un atlas | Normal, Qualité | Peu de surfaces, bon rendement |
| ✗ | POM / steep parallax (8–16 pas), triplanaire (UV-monde existent), matcap (ignore l'éclairage), déplacement à l'export | | | | Rejetés |

Prototype (Sobel enroulé sur `tests/fixtures/images/brique.png`) : hauteur R8 en WebP 18 Ko (256²) contre 55–79 Ko pour une carte de normales ; déterministe, donc recalculable au chargement. Limite : une zone sombre n'est pas toujours un creux (taches, rouille) → intensité et inversion réglables.

Conception recommandée : intensité de relief par défaut par matériau procédural (`surfaceMaterials`), surcharge auteur `relief` (0–1) dans `surface` et `faces` (schéma v44 additif) ; `materialKey` + `|r…` ; procédural : les peintres dessinent aussi la hauteur (exact, sans Sobel) ; importé : Sobel dans le worker du Lab (ADR 0099), hauteur gardée avec la texture ; Player : normales construites sur le CPU (quelques ms) en RGBA8 (RGB normale, A hauteur), partagées par id. Éco : aucune variante de programme, cavité cuite seule. Option : `vAgiFixed` × terme de cavité (~3 ALU) pour que les lampes au sommet voient un peu le relief. **Règle des indices** : le relief n'est jamais le seul porteur d'un indice ni lu par la logique ; test de lisibilité en Éco, relief coupé.

## Ordre proposé (lots)

Du plus sûr au plus structurant ; chaque lot avec scène reproductible, mesure avant/après et entrée STATUS.

| Ordre | Lot | Axes | Pourquoi d'abord |
|---|---|---|---|
| 1 | **C8 + C1 + C2** : table de profils unique ; comparateur hors migration ; salles livrées en version courante | 4, 1 | Risque nul à faible, retire les migrations du chemin critique du Player |
| 2 | **P1** : cache des masques de faces cachées (visite), puis au build | 1 | Gain CPU mesuré le plus net (−85 % du maillage du kit), image identique |
| 3 | **C4 + C3** : `level-loader` unique, `ValidRoom`, salles de campagne à la demande | 4 | Une seule porte d'entrée avant d'ajouter des formats (assemblages, relief) |
| 4 | **P3 + P2** : build de la campagne (`gameLevel`, plans prégénérés, masques) ; décor chargé par famille (`kit/assets.ts` rangé par famille) | 1, 4 | −89 Ko gzip mesurés et −11 % de données ; fait enfin profiter le joueur de l'export pour le jeu |
| 5 | **R1 + R2/L3 + R3** : cavité cuite, arêtes assombries, chanfreins | 5, 2 | Relief visible partout, coût de rendu nul, scène `relief-surfaces` |
| 6 | **A2 puis A1** : angle libre dans la fusion ; assemblages par référence (schéma v44) | 3 | Répond à « combiner des assets » sans coût GPU |
| 7 | **L2** puis **L1** : invalidation des ombres par zone ; occlusion des lampes au sommet par la logique | 2 | L1 corrige la parité lumière logique/image |
| 8 | **R4** (normal map, Normal/Qualité) puis **A3/A4** (variantes, dispersion) | 5, 3 | Après mesure de R1–R3 ; R6 seulement en Qualité et après mesure sur matériel |
| 9 | **C5** registre des mécanismes, par tranches ; C6, C7, C9–C11 au fil de l'eau | 4 | Le plus gros chantier ; à mener type par type avec empreintes |

Qualification matérielle (HD 4400 / HD 520, docs/03) toujours requise avant de déclarer un gain de rendu.
