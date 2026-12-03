# Sandbox AGI-R — objectifs, conception et qualification

Statut : spécification à implémenter. Référence auditée : main 05d366bc815f9e157cef365782b97cff00018284, 2026-11-30. Aucun objectif ci-dessous n'est réputé réalisé sans preuve.

## Mission et contraintes

Le Lab est le laboratoire permanent du R-01 : reproduire un défaut, modifier une salle, expérimenter une mécanique, qualifier sa lisibilité et ses performances, exporter un prototype dans Studio/Player. Faire évoluer les 23 scènes existantes, ne pas créer un second moteur. Studio = production de contenu ; Lab = expérimentation et qualification ; Player = expérience finale. Une salle fermée active à la fois, dimensions initiales du Lab jusqu'à 6 × 6 m et hauteur 2,40 m ; aucune fenêtre, recharge robot ni monde ouvert requis. WebGL 2, Three.js direct, TypeScript strict, Vite, Zod, Node 24, JSON/GLB agirId, sans backend. Conserver le R-01 réel et ses commandes. Simulation 30 Hz, rendu 20 FPS nominal, maximum 30 FPS tous profils, DPR ≤1, plafond 1080p, anciens PC 4–8 Go. Les indices fonctionnels ne peuvent disparaître avec la qualité graphique.

Lire [AGENTS](../AGENTS.md), [architecture](02-architecture.md), [performance](03-performance.md), [mécanismes](04-mechanisms.md), [Blender](05-blender.md), [contenu](06-content.md), [outils](07-tools.md), [roadmap](08-roadmap.md), [bêta](11-beta.md), [construction](13-audit-construction.md), [chargement adaptatif](14-adaptive-loading.md), [STATUS](STATUS.md). Les contrats existants priment. Comparer HEAD à la référence avant de coder.

## Existant et ancrages

| Module actuel | Réutilisation et limite |
|---|---|
| src/apps/lab.ts, src/content/lab-scenes.ts | 23 scènes, choix/reset, lien direct, trace et signaux ; catalogue et paramètres à enrichir |
| src/apps/session.ts, src/core/clock.ts | Session et horloge uniques, entrées clavier directement liées aux actions ; extraire commandes testables |
| src/apps/studio-editor.ts, studio-plan.ts, studio.ts | Plan 2D, validation, undo/redo, prefabs, édition existante à mutualiser |
| src/apps/studio-test.ts, studio-draft.ts | Essai isolé, retour et GLB ; conserver |
| src/content/room.ts, room-builder.ts, prefabs.ts | Schéma strict v1, entités box, position/size/color/solid, finish industriel ; pas d'orientation générique ni PBR configurable |
| src/runtime/world.ts, tracked-drive.ts, robot.ts, src/core/segment.ts | Collisions AABB et déplacement horizontal ; pas de rotation physique générique |
| src/runtime/gripper.ts, world.ts | Portée 0,40 m, hauteur 0,11 m, un accessoire non solide ≤24 cm, rotation miroir Y par 15°, dépose au sol |
| src/runtime/optics.ts, signals.ts, photo-sight.ts | Rayons 3D, filtres, miroirs, récepteurs ; certaines portes transparentes aux rayons |
| src/rendering/robot-photo.ts, runtime/photo-sight.ts, runtime/photo-match.ts | Photo max 768 px avec exposition automatique, capture événementielle, projecteur réel à 1:1 après la photo, portée 6 m, secrets visuels par images (calage géométrique sur l’écran B, ADR 0010) |
| src/rendering/view.ts, wall-finish.ts, glb.ts, robot-lowpoly.ts | Matériaux partagés, ombres sur invalidation, GLB séparé de logique |
| src/rendering/metrics.ts, src/apps/benchmark.ts | Fenêtre glissante 301 échantillons ; collecte longue à compléter |
| src/core/loading.ts, src/loading/browser.ts, main.ts, session.ts | Chargement auto/eco/fast, premier rendu avant GLB robot, reprise WebGL ; étendre sans réécrire |
| tests/*.test.ts, tests/e2e/*.spec.ts (studio, sandbox, player, optics, loading, helpers.ts) | Préserver tous les tests et ajouter une couverture par capacité |

## Architecture et UX

Player/Lab/Studio-test → startSession → World + EngineClock + View. Studio et Lab édition → document/commandes/validation communs → Room/GLB/manifest. Lab et Benchmark → fixtures/runner/diagnostics communs. World décide des positions, collisions, signaux et solutions ; View ne décide jamais du succès d'une énigme. Aucun if basé sur room.id dans le moteur. Les fixtures dépendent du registre, jamais l'inverse. Un seul renderer et un seul scheduler actif par page ; pas de preview 3D concurrente. Ressources GPU possédées par une session ou cache à références explicites. Annulation, disposal et génération de session empêchent un chargement obsolète d'écrire dans l'état/DOM/GPU.

Conserver ?page=sandbox&scene=... et clés/alias historiques. Catalogue par catégorie et recherche, guide, prérequis, état initial et critères de test. Pas de hall 3D obligatoire. Interface : barre scène/Éditer/Jouer/Pause/Pas/Reset/profil/chargement ; bibliothèque gauche ; viewport ; arbre et inspecteur droite ; diagnostics repliables. En jeu masquer les panneaux inutiles. Focus et clavier accessibles, aucune commande robot pendant saisie. Caméra édition distincte de conduite.
- Édition : document validé, simulation arrêtée, caméra libre, rendu à la demande limité ; plan 2D conservé.
- Jeu : snapshot isolé du document, commandes et moteur réels.
- Pause/pas : temps logique arrêté sans rattrapage ; un pas = un tick, pas une frame. Debug est une couche orthogonale.
- Benchmark : actions reproductibles, profil verrouillé, UI minimale.
- Retour édition : état initial restauré par défaut. Appliquer explicitement les seules transformations autorisées via diff, validation, undo ; jamais transférer timers/signaux/états de portes implicitement.
- Reset simulation distinct de reset document. Valider avant remplacement ; si création échoue afficher erreur/retry, jamais réutiliser une session disposée.

## Catalogue de qualification

Préserver switch/socket/optics/grip/angle/timed/plate/memory/sequence/alignment/terminal/slider/shutter/relay/inventory/facing/weight/filter/vertical-light/photo-lock/moire/cipher/transmission. Les familles L00–L17 ne sont pas nécessairement 18 nouvelles scènes : réutiliser les existantes, petites variantes paramétrées et bornées.

| ID | Fixture | Vérifications |
|---|---|---|
| L00 | Salle libre | Spawn, enveloppe, grille, création, suppression, export |
| L01 | R-01 | Conduite avant/arrière, pivot, freinage, tête, caméra, zoom, 20/30 FPS |
| L02 | Collisions | Couloir, coin, porte, plafond, caméra, tête ; rampes/marches après prise en charge |
| L03 | Placement | Axes, snap, pivot, rotation, taille, GLB, undo et roundtrip |
| L04 | Pince | Portée, occlusion, tailles limites, deuxième objet, pose bloquée, rotation, cargaison |
| L05 | Poids/transport | Poussée, plaque, socle, inventaire, restauration ; empilement optionnel |
| L06 | Matériaux | Plans/cube/sphère, UV, couleur, métal, relief, transparence, émissivité |
| L07 | Photo | Cadrage, FOV, aspect, orientation Y, gamma, zoom, sans HUD, échec/reprise |
| L08 | Projection | Mire asymétrique, distances, incidence, mur/sol/plafond, bords |
| L09 | Projection spatiale | Plusieurs faces, angle, surface courbe, obstacle et ombre |
| L10 | Optique | Miroirs XYZ, filtres RGB, récepteur, obturateur, porte, miroir mobile |
| L11 | Lumières | Ambiante, directionnelle, spot, lampe robot, portée/cône/couleur/signaux |
| L12 | Ombres | Fixes/mobiles, lettre, biais, invalidation, sol et mur |
| L13 | Moiré/chiffre | Alignement bon/mauvais, contraste et zoom, superposition |
| L14 | Signaux | Ports, cycles, mémoire, timers, seuil, séquence, porte sûre |
| L15 | Mixte | Terminal + porte + photo + pince + lumière ; parcours sans debug |
| L16 | Endurance | 50 transitions/reset, annulation, WebGL perdu/restauré |
| L17 | Stress gradué | Instances, textures, lumières, passes, chargement, corps |

Chaque fixture : key stable, catégorie, room validée ou factory lazy, seed si applicable, état initial, commandes, assertions positives et négatives, données critiques, profils testés, budget, résultat attendu et preuve. Ne pas afficher PASS sans assertion exécutée.

## Lots et critères d'acceptation

### SB-01 — Socle Lab/session (P0)
Étendre lab.ts/layout.ts/session.ts, catalogue léger à chargement à la demande, mode pause/pas/reset, trace bornée, profils et chargement indépendants. Extraire actions typées (drive, look, tête, photo, projecteur, lampe, interaction, grip et rotation) consommables au tick. Préserver contrôles. API de session limitée (pause/resume/step/snapshot/reset/diagnostics/dispose), pas de mutation brute de World par UI. Éviter un monolithe lab.ts. Tests : toutes les anciennes scènes accessibles, 20 changements rapides sans canvas/RAF orphelin, pause sans rattrapage, focus sûr, échec explicite, contexte perdu/restauré, retour Studio.

### SB-02 — Éditeur commun et placement (P0 après SB-01)
Extraire sélection stable, commandes transactionnelles, validation Zod, historique borné du Studio ; ajouter arbre, inspector, translation/scale et rotation compatible, snap, valeurs numériques, perspective/orthographique, axes locaux/globaux, gizmos Three.js, duplication, suppression avec références, palette/prefabs, spawn. Un drag = une commande undo ; pas de reconstruction de World à chaque mouvement. Le schéma v1 n'a pas de rotation : commencer translation/size, évolution versionnée et migration seulement si cohérence physique. Jamais de rotation visuelle présentée comme collider orienté : proxy explicite ou OBB testé. Y vertical, mètres, radians en stockage/degrés UI ; distinguer pivot visuel, origine logique, collider, ancre grip et interaction. GLB agirId stable. Tests : créer salle, placer trois objets, lier porte, undo/redo, jouer puis restaurer, roundtrip JSON/GLB, rejet de données invalides atomique.

### SB-03 — Matériaux/textures/assets (P1)
Réutiliser View.materials, wall-finish et glb. Catalogue par identifiant et paramètres immuables, dédupliquer textures, géométries, matériaux et assets. Inspector : couleur, roughness, metalness, emissive, opacité/alphaMode, map couleur/normal/roughness/metalness/AO, UV repeat/offset/rotation, échelle physique. Import local PNG/JPEG/WebP et GLB, validation taille/type et références, aucun script ou URL arbitraire ; révoquer object URLs. sRGB pour couleur/émissif, linéaire pour données ; préserver teintes et orientation GLB. Mipmaps et compression non destructive pour indices. Pas de shader compilé par slider ; uniforms/material update au besoin, cache par signature complète, copy-on-write si matériau partagé. Bibliothèque exportable, assets référencés et versionnés ; IndexedDB avec gestion quota et erreurs. Tests L06 : rendu de référence, UV, changements isolés, export/import, ressources stables après remplacements. Texture de secours explicite, pas d'indice perdu.

### SB-04 — Photo et projecteur spatial (P0 fonctionnel)
Distinguer photo embarquée, projection d'image, rayon optique logique et lampe. Préserver robotSight, firstPhotoSurface, projectedPhotoWidth et lecteurs photo/moiré/cipher jusqu'à migration prouvée. Capture sans HUD, aspect/couleurs/orientation, zoom correct, source versionnée ; readPixels uniquement sur demande, mesurer stall et octets, éviter copies pleine résolution inutiles ; tester noir légitime vs échec, contexte perdu. Image importable en Lab sans donner de code logique ni bypass de lecteur. Projecteur calibré par transform/ancre optique, projection caméra inverse (VP), ratio/distance/cône, near/far, incidence, intensité, masque UV, clipping et réception par surface. Pass depth depuis projecteur pour occlusion ; une seule carte de profondeur bornée, invalidée quand source ou occluder change. Géométrie réelle GLB ou proxy explicitement qualifié ; distinguer solid, blocksLight, receiveProjection, castShadow. Éclairage additif en espace approprié, texture de surface visible, pas de z-fighting ni lumière traversant mur. Tester surfaces multiples, coins, courbes, objets mobiles, lumière sur l'obstacle, ombre derrière lui, hors champ, incidence extrême, projection sol/plafond, miroirs/filtres existants. Moiré/cipher doivent conserver cellules sombres et lisibilité ; pas de mélange additif imposé à ces effets. Prévoir superposition contrôlée d'images avec budget (commencer une source), mode économique simple seulement si équivalence fonctionnelle garantie ; sinon conserver une méthode locale précise. Le succès logique d'un lecteur se valide par géométrie/état, jamais par pixels GPU seuls. Tests L07–L10/L13, assertions d'occlusion, projection et aspect, captures avec tolérances et vérification humaine.

### SB-05 — Préhension et objets mobiles (P0 fonctionnel)
Étendre Gripper et World sans dupliquer règles d'interaction. État recherche/alignement/saisie/transport/pose avec animation visuelle synchronisée, ancre locale de pince et gripPoints, portée et ouverture, masse logique, taille, orientation conservée, priorité déterministe des candidats, test occlusion. Un objet tenu par défaut ; distinguer inventaire de modules, bloc poussé, accessoire en pince. Validation de pose : support, collision robot/objet/mur, volumes et place disponible ; refus atomique et raison affichée, objet toujours tenu. Tester collisions du chargement pendant déplacement/pivot, dépose en angle, rotation par pas, miroir mobile et recalcul optique. Ne pas introduire arbitrairement masse/friction réelle si physique cinématique ; propriétés documentées avec unités et effet. Ne pas lever la restriction v1 sans évolution cohérente du schéma et tests de non-régression. Export état et restauration selon contrat de snapshot ; pas de téléportation ni objet dupliqué. L04–L05, tests gripper/world/weight/optics, succès et refus, replay identique aux deux cadences.

### SB-06 — Lumière et ombres (P1)
View : types ambient/directional/spot, paramètres position/rotation/couleur/intensité/portée/cône, liaison ports, émissif, lumière statique baked/AO quand disponible, lampe robot existante. Définir cast/receive shadow indépendamment de solid, proxy validé, shadow camera locale et réglages bias/normalBias/mapSize. Cache invalidé seulement si source/caster/transform change, pas à chaque frame sans motif ; comptabiliser passes. Limiter spot/directional avec ombres selon budgets, éviter point light à six faces et GI temps réel. Debug cone/frustum/carte de profondeur. Ombres fonctionnelles séparées des décoratives : validation logique déterministe (géométrie/proxy), fallback lisible en eco, pas de changement de solution. L11/L12 : lettre reconnaissable, occlusion, déplacement source/caster, cache, profil eco/normal/fluid, absence de fuite.

### SB-07 — Physique et collisions étendues (P2 conditionnel)
Conserver cinématique AABB pour cas simples ; qualifier OBB/proxies, sweep anti-tunneling, contact, rampes et marches avant activation. Poussée et poids logique existants restent compatibles. Gravité, empilement, friction et rigid bodies uniquement si énigme justifie ; adapter derrière interface, fixed tick, limites de corps, sommeil et résolution déterministe autant que possible ; aucune dépendance physique lourde sans ADR/mesures. Tests supports, chute, contacts, pénétration, coins, reset, replay, absence de traversée et comportement équivalent 20/30 FPS. Ne pas présenter rampes ou empilement comme implémentés avant tests.

### SB-08 — Diagnostics et rejeu (P1)
Couches activables et désactivées par défaut : colliders, pivots/axes, ancres, portée grip/interaction, rayons/reflets/occlusion, projection frustum/depth, zones lumière/shadow camera, signal graph, état robot et objets, ticks. Trace structurée bornée tick/type/entity/old/new/reason ; limiter UI à 2 Hz, pas de log par frame. Mesurer FPS réels, p50/p95/p99 intervalle, CPU/GPU si extension disponible sinon N/A, draw calls/triangles toutes passes, textures/géométries/octets estimés, temps de chargement, ticks perdus, mémoire et fuites. Ne jamais inventer métriques. Replay versionné : room/asset hash, seed, état initial et actions horodatées en ticks, snapshot final et assertions ; séparation inputs de jeu et actions admin. Export JSON/CSV, local sans données personnelles. Test déterminisme et reset ; pause/step n'altère pas les timers.

### SB-09 — Persistance, échanges et contenu (P1)
Réutiliser Studio draft/IndexedDB et checkpoint, distinguer document, snapshot test et sauvegarde Player ; version, migrations explicites, validation atomique, id stables, références d'assets et GLB. Export/import salle et manifest assets local ; JSON seul si sans assets ; GLB+sidecar Blender préservés. Pas de duplication de textures ; gestion stockage plein, assets manquants, manifest invalide et chemins sûrs. Lab exporte un prototype vers Studio/Player sans fixtures/runner/debug, garde les solutions et signaux. Tester roundtrip incluant transformation, matériau, lumière, préhension et projection si supportés, ancien v1 et échec migration. Les états runtime non persistés doivent être signalés.

### SB-10 — Benchmark, budgets et gate (P0 dès SB-01, complet en fin)
Utiliser 03-performance et scénarios B01 géométrie, B02 lumière, B03 robot, B04 optique, B05 transitions, B06 mixte ; associer L00–L17. Modes eco/normal/fluid et auto/eco/fast chargement indépendants. Limiter rendu à 20/30 ; simulation 30 Hz ; pas de RAF concurrent, onglet caché en pause ; pas de GPU readback fréquent. Lazy assets, annulation, priorité indices et robot de secours, travail découpé et budget mémoire ; progression honnête selon étapes et erreurs, pas de ralentissement artificiel réseau. Profils graphiques ne changent jamais logique ni lisibilité. Budgets initiaux du contrat (eco/normal/qualité : triangles 30k/75k/200k ; appels principaux 50/100/200 ; lumières dynamiques 1/3/6 ; avec ombres 1/1/2 ; textures courantes 512/1024/2048, exceptions critiques ; normal total indicatif 150 appels, textures estimées <128 MiB). Mesurer toutes passes, non les seules principales. Benchmark 10 s échauffement +120 s mesure, 3 runs, matériel et commit renseignés, 50 transitions sans croissance monotone. Collecteur long distinct du HUD glissant. CI logiciel teste fonction, jamais qualification matériel. Gate matériel et tolérances de 03-performance inchangés. Tout non mesuré = NON QUALIFIÉ.

## Scénarios d'acceptation intégrés

- Déplacer miroir vers détecteur ; filtrer couleur ; masquer rayon avec obstacle ; ouverture porte correcte et refus en position incorrecte.
- Photographier mire asymétrique, projeter sur mur/angle/sol avec obstacle, garder aspect et lire code. Moiré/cipher : alignement révèle indice, mauvais angle ne valide pas.
- Former lettre par ombre d'objets, conserver lisibilité en eco ; déplacer/pousser objets sur plaques ; empiler seulement lorsque SB-07 qualifié.
- Construire salle libre, déplacer/dupliquer objets, matériaux et lumières, lier signaux, undo/redo, export Studio, rejouer Player sans debug.
- Enchaîner chargement/annulation/reset/retour, vérifier libération GPU/listeners/RAF, restaurer contexte, rejouer mêmes actions et comparer état final.

## Ordre de travail Codex et définition de terminé

Commencer SB-01 + petite instrumentation SB-10, puis SB-02 tranche translation/snapshot, SB-04 et SB-05 tranches isolées, SB-03 et SB-06, SB-08/SB-09, SB-07 uniquement si besoin démontré, finaliser SB-10. Ne pas faire toutes les refontes dans une PR. Pour parallélisme, modules propriétaires séparés ; changements room.ts/session.ts/view.ts/world.ts coordonnés séquentiellement pour éviter conflits. Avant chaque lot : audit du code et branches, liste fichiers/tests/contrats, réutilisation prioritaire, petites PR verticales avec scène jouable. ADR pour schéma, physique, projection ou changement de budget. Mise à jour STATUS avec commit, tests, limites et mesures ; distinguer prévu/implémenté/testé/qualifié matériel.

Commandes : npm ci ; npm run typecheck ; npm run lint ; npm test ; npm run build ; npm run test:e2e (Playwright Chromium, Blender optionnel selon guide). Tester build statique /AGI-R/, URL directe/reload, ancien contenu, deux cadences et trois profils, mode sans GPU compatible/message explicite. Les tests unitaires sans GPU valident la logique ; E2E valide flux utilisateur et rendu, comparaison visuelle tolérante aux pilotes. Pas de fonction factice ni PASS sans preuve ; documenter commandes non exécutées et causes. Aucun changement de FPS ou suppression d'indice sans accord.
