# État réel des fonctionnalités, des branches et des optimisations

Date : 2026-12-02. Révision auditée : `main` = `0ff6c45`. Branche de travail : `claude/eloquent-shannon-py7f6e`, où `origin/claude/charming-newton-2mugbb` (docs/38 et ADR 0045, documentation seule) est fusionnée. Lot L00 de la [mission moteur](README.md).

**Méthode.** Chaque ligne a été vérifiée dans le code (`src/`), les tests (`tests/`, `tests/e2e/`) et l'historique git, pas dans la documentation. Quand la documentation et le code divergent, le code fait foi et l'écart est noté. Aucune mesure nouvelle ici : les chiffres cités viennent de [docs/32](../32-audit-chargement.md), de [docs/38](../38-audit-eclairage-ombres.md) et des ADR, tous en rendu logiciel (SwiftShader). **Rien n'est qualifié matériel.**

**Classes employées** (celles de la mission, sans autre) :

| Classe | Sens |
|---|---|
| Implémentée et testée | Code présent, couvert par un test unitaire ou e2e qui passe |
| Implémentée mais non qualifiée | Code et tests présents ; le gain ou la tenue sur matériel réel n'est pas mesuré |
| Partiellement implémentée | Une partie du contrat documenté manque |
| Documentée uniquement | Décrite dans `docs/`, aucun code |
| Absente | Ni code ni document de conception |
| Redondante | Fait double emploi avec un autre élément du dépôt |
| Obsolète | Dépassée par le code actuel |
| À refactoriser | Fonctionne, mais sa forme freine les lots suivants |

## 1. Branches distantes

Avance et retard comptés en commits par rapport à `origin/main` (`git rev-list --count`). La fusion d'essai est faite avec `git merge-tree`.

| Branche | Avance | Retard | Contenu | Verdict |
|---|---:|---:|---|---|
| `main` | 0 | 0 | Référence `0ff6c45` (schéma v19) | — |
| `claude/eloquent-shannon-py7f6e` | — | 0 | Cette mission | Branche de travail |
| `claude/magical-johnson-wfz100` | 0 | 0 | Modèles importés P3a–P3d | Fusionnée |
| `claude/practical-hopper-6ico6k` | 0 | 2 | Signaux en crans, SN-1 à SN-3 | Fusionnée |
| `claude/focused-fermi-yap5qu` | 0 | 7 | Humeurs de R-01 | Fusionnée |
| `claude/confident-mccarthy-40fulw` | 0 | 31 | Éditeur du Lab | Fusionnée |
| `claude/serene-carson-6qmlpi` | 0 | 39 | Vérifications après fusion | Fusionnée |
| `claude/sharp-ramanujan-uj7ysc` | 0 | 46 | Chargement selon les besoins (N1, N2) | Fusionnée |
| `claude/charming-newton-2mugbb` | 2 | 0 | docs/38 (audit éclairage), ADR 0045, tableau de docs/03 révisé | **À reprendre** : fusionnée ici (avance rapide). Documentation seule : aucune des astuces A1 à E5 n'a de code |
| `docs/browser-protocol-level-settings` | 2 | 52 | `docs/browser-protocol.md` (152 lignes) et un lien dans docs/30 | **Obsolète et en partie incompatible** (voir 1.1) |
| `docs/laser-optical-workbench` | 4 | 60 | `docs/laser-optical-workbench.md` (290 lignes) et un lien du README | **À reprendre comme conception** (lot L11) ; aucun code (voir 1.2) |
| `asset-catalog-audit` | 3 | 138 | Page `?page=assets` : catalogue des 97 assets du kit, vignettes, triangles, octets | **Concurrente, à reprendre en partie** ; conflit dans `thumbnails.ts` (voir 1.3) |
| `lowpoly-mesh-review` | 2 | 138 | Suppression des faces cachées, indexation des sommets, 9 simplifications d'assets, page de revue | **À reprendre en partie** ; conflit dans `kit/mesher.ts` (voir 1.4) |

### 1.1 `docs/browser-protocol-level-settings` : dépassée par `main`

Le Browser Protocol **existe dans `main`** : `src/apps/browser-protocol.ts` (97 lignes), schéma `settings.browserProtocol` dans `src/content/room.ts` (validation des identifiants, des sources de signal et du secret des réponses), onglet du modal (`src/apps/level-dialog.ts`), scène `browser-logs` et tests (`tests/level-settings.test.ts`, `tests/e2e/level-settings.spec.ts`). Le contrat livré est celui de [docs/33 § 4](../33-modal-reglages-niveau.md), pas celui de la branche :

| Point | Branche (proposition) | `main` (livré) |
|---|---|---|
| Supports | Cookie seul au MVP | Journal de console stylé **et** cookies |
| Encodages | brut, hex, ROT13, inversion | Aucun : valeur fixe |
| Durée, nettoyage | 1 à 604 800 s, nettoyage à la sortie | Selon docs/33 |
| Journal auteur en mode Tester | Oui | Non |

Le document de la branche se dit lui-même « non implémenté ». Le fusionner tel quel introduirait un second contrat contradictoire. À faire, si l'auteur veut les encodages ou le journal de test : les reporter comme évolutions dans docs/33, puis supprimer la branche.

### 1.2 `docs/laser-optical-workbench` : conception valide, rien de livré

Station de travail planaire (table ou mur), caméra orthographique, montage sur grille ou rails, repère U, V, N. Le socle existe (lots O0 à O7, `mount` sur coulisse, cardan, panneaux focalisés), pas la station : aucune caméra orthographique, aucun glisser de composant, aucun point de montage dans `src/`. Le document cite des angles (`factor`, radians) antérieurs aux signaux v16. À relire avec docs/35 avant de servir de spécification au lot L11.

### 1.3 `asset-catalog-audit` : utile pour L05, pas fusionnable telle quelle

- **Ce qu'elle apporte** : `measurePreview()` (triangles, sommets, maillages, matériaux, octets de tampons par asset), une route `?page=assets`, un export JSON, un test (`tests/asset-catalog.test.ts`), et une table HTML autonome des 97 assets.
- **Ce qui bloque** : conflit dans `src/rendering/thumbnails.ts` (réécrit par C4, vignettes à la demande). La route ne passe pas par le découpage actuel (`lab-editing.ts`).
- **Limites reconnues par la branche** : octets de tampons par asset isolé, ni VRAM ni appels de rendu d'une salle. `docs/asset-inventory.html` est un instantané d'un kit vieux de 138 commits.
- **Verdict** : reprendre `measurePreview()` et l'idée de table dans le lot L05 (« afficher les coûts mesurés des assets », mission § 16), réécrits sur le `thumbnails.ts` actuel. Ne pas fusionner la branche. Le numéro `docs/22` qu'elle utilise est déjà pris dans `main`.

### 1.4 `lowpoly-mesh-review` : la moitié du gain annoncé est réelle

Mesures de la branche, sur 97 assets aux dimensions de référence : 11 144 → 8 955 triangles par suppression des faces cachées seule, → 8 475 avec neuf simplifications visuelles ; 1 203 552 → 635 238 octets de tampons par asset isolé.

| Élément | S'applique encore à `src/rendering/kit/` ? |
|---|---|
| `Mesher.removeHiddenFaces()` (triangles entièrement recouverts par une autre primitive convexe du même matériau) | **Oui**, après résolution du conflit dans `mesher.ts`. Les primitives du `main` actuel sont les mêmes (boîte, hexaèdre, prisme). **−20 % de triangles, y compris dans les lots statiques et les cartes d'ombre.** Les assets ajoutés depuis sont à repasser au test de gabarit |
| Indexation exacte des sommets (`geometry(…, indexed)`) | **Gain nul en salle** : `BatchBuffer.append` redéveloppe les indices pour fusionner (la branche le dit). Utile seulement aux objets dynamiques dessinés seuls. Avec des normales plates, au plus 4 sommets pour 6 par face |
| Neuf simplifications (livres, perforations, voyants décoratifs…) | Décision visuelle du concepteur, en attente. Conflit textuel probable dans `assets.ts` (1 460 lignes, modifié depuis) |
| `docs/lowpoly-review.html` (1 634 lignes) | **Redondante** : copie figée des constructeurs du kit. À ne pas fusionner ; régénérer si besoin |
| Workflow `.github/workflows/lowpoly-review.yml` | Hors sujet pour le moteur |

**Verdict** : reprendre `removeHiddenFaces()` et son test dans le lot L05, avec mesure avant et après des triangles par salle (B01) ; laisser les neuf simplifications à la décision du concepteur.

## 2. Inventaire des fonctionnalités

### 2.1 Noyau, horloge, commandes, événements

| Fonctionnalité | État | Preuve et écart |
|---|---|---|
| Horloge à pas fixe 30 Hz, rendu cadencé 20 ou 30 Hz, échéance fractionnaire, 3 ticks de rattrapage, pause | Implémentée et testée | `core/clock.ts` (51 lignes), `tests/core.test.ts` |
| Rendu à la demande (aucune image si rien ne change) | Implémentée et testée | Signature dans `apps/session.ts:613` ; `data-render-state` |
| `EventBus` à file et limite de propagation | Implémentée et testée | `core/bus.ts`. Un seul bus, un seul type d'événement (changement de signal) |
| `CommandBus` validant les actions du joueur | Partiellement implémentée | Enregistre **une** commande (`interact`). Les 15 autres types d’action (16 dans `WorldAction`) passent par une chaîne de `if` dans `World.perform` (`runtime/world.ts:435`). Les actions sont bien validées par schéma (`world-snapshot.ts`) et rejouables |
| `PluginRegistry`, `ComponentDefinition` (docs/02) | Documentée uniquement | `Registry` de `core/bus.ts` ne sert qu'au `CommandBus`. `tests/components.test.ts` teste des mécanismes, pas un contrat de composant. Les registres réels sont des tables typées (`mechanismTraits`, `ports`, `operators`) |
| Ordonnanceur de tâches commun (type, priorité, catégorie fonctionnel/informatif/décoratif) | Absente | Trois mécanismes séparés : `EngineClock`, `LoadQueue`, `loadingSlot`/`nextPaint` |
| Simulation sans Three.js ni DOM | Implémentée et testée | `core`, `content`, `runtime` n'importent ni `three` ni `rendering` (graphe : `npm run audit:imports`). Une seule frontière franchie : `content/hierarchy.ts → runtime/collision-bodies.ts` |

### 2.2 Monde, physique, robot

| Fonctionnalité | État | Preuve et écart |
|---|---|---|
| État logique sérialisable, instantané v2, restauration atomique | Implémentée et testée | `World.snapshot/restore`, `tests/world.test.ts`, `tests/replay.test.ts` |
| Rejeu déterministe (entrées par tick, empreinte de salle) | Implémentée et testée | `runtime/replay.ts`, `tests/signal-equivalence.test.ts` (35 salles) |
| Collisions AABB, marche, rampe, chute, saut chargé | Implémentée et testée | `runtime/terrain.ts`, `tests/terrain.test.ts`, `jump.test.ts` |
| Broadphase spatiale, mise en veille | Absente | `collides`, `obstruction`, `groundAt` parcourent **tous** les corps à chaque appel, plusieurs fois par tick. Coût réel NON MESURÉ |
| Colliders OBB, capsule, convexe ; physique dynamique (Rapier) | Documentée uniquement | docs/02. Un angle libre garde une AABB |
| Chenilles, accélération et freinage | Implémentée et testée | `runtime/tracked-drive.ts`, `tests/drive.test.ts` |
| Suspension visuelle, appuis des chenilles | Implémentée et testée | `runtime/suspension.ts`, `rendering/suspension-rig.ts` ; recalculée à chaque image dessinée |
| Pince, objets tenus, rotation | Implémentée et testée | `runtime/gripper.ts`, `tests/gripper.test.ts` |
| Blocs poussés, plaques à poids | Implémentée et testée | `runtime/push-blocks.ts` |
| Ascenseurs, cargaison, refus d'écrasement | Implémentée et testée | `runtime/elevators.ts`, `tests/elevators.test.ts` |
| Inventaire (4 objets), objets voyageurs entre salles | Implémentée et testée | `World.release/receive`, `tests/journey.test.ts` |
| Capacités du robot par niveau et par disquette | Implémentée et testée | `content/level-settings.ts`, `tests/capabilities.test.ts` |
| Humeurs de R-01 (présentation seule) | Implémentée et testée | `runtime/robot-mood.ts`, `tests/robot-mood.test.ts` |
| `World` (1 438 lignes) | À refactoriser | Signaux, capteurs, physique, pince, consoles, photo et capacités dans une classe. Recherches linéaires par tick (`room.entities.find`, `room.links.find`) ; capteurs de lumière et matrices réévalués à **chaque** tick même sans changement |

### 2.3 Mécanismes, signaux, validation des énigmes

| Fonctionnalité | État | Preuve et écart |
|---|---|---|
| Une cinquantaine de types de mécanismes au schéma (table de traits exhaustive, vérifiée par le type), ports typés | Implémentée et testée | `content/room.ts`, `mechanism-traits.ts`, `tests/mechanism-fields.test.ts` |
| Graphe de signaux booléens et numériques (ET, OU, NON, XOU, comparateur, somme, sélecteurs) | Implémentée et testée | `runtime/signals.ts`, `tests/number-signals.test.ts` |
| Mémoire, retard, minuterie, séquence, compteur, bouton temporisé | Implémentée et testée | `runtime/sequence.ts`, `tests/memory.test.ts`, `sequence.test.ts` |
| Propagation ciblée des signaux | Partiellement implémentée | L'évaluation n'a lieu que sur changement (`commitOutputs`), mais elle réévalue **tout** le graphe et **retrace toute l'optique** (`refreshSignals`) |
| Terminal à réponses, clavier à chiffres, sélecteur, bouton à crans | Implémentée et testée | `tests/multi-step-controls.test.ts` |
| Ghost Protocol, Browser Protocol | Implémentée et testée | `tests/ghost-protocol.test.ts`, `tests/level-settings.test.ts` |
| Objectifs vérifiables d'une scène | Partiellement implémentée | `core/sandbox-check.ts` : **liste ordonnée de signaux attendus**, déclarée par clé de scène dans `content/sandbox-objectives.ts` (code, pas données du niveau) |
| Système commun de conditions sérialisables (ET, OU, NON, tolérances, positions, inventaire, états mémorisés) hors du graphe de signaux | Absente | Les conditions existent seulement comme mécanismes câblés. Pas de condition sur une position, une orientation ou l'inventaire sans mécanisme dédié |
| Diagnostic « pourquoi cette condition est fausse » | Partiellement implémentée | Trace des signaux (`session.trace`), raisons de fin des rayons (`data-optic-reasons`), « Tester une réponse » du terminal. Aucun diagnostic par condition |
| Vérifications d'auteur (`level-checks`) | Implémentée et testée | `content/level-checks.ts`, `tests/level-dialog.test.ts` |
| Mêmes résultats logiques dans tous les profils | Implémentée et testée | La logique n'a aucun accès au profil ; `tests/optics-parity.test.ts`. Pas de test e2e « même énigme résolue en éco » systématique |

### 2.4 Optique et photographie

| Fonctionnalité | État | Preuve et écart |
|---|---|---|
| Lasers, miroirs plans, courbes, lentilles, filtres RGB, diaphragme, séparateur, prisme, récepteurs | Implémentée et testée, non qualifiée | `runtime/optics/`, lots O0–O7, `tests/optics-*.test.ts`, `lens-*.test.ts` ; B04 non mesuré |
| Plafonds identiques dans tous les profils (3 projections, 8 branches) | Implémentée et testée | `PHOTO_LIMITS`, `tests/optics-parity.test.ts` |
| Capture photo (contenu logique, jamais de pixels dans la logique) | Implémentée et testée | `apps/session-photo.ts`, `runtime/photo-match.ts` |
| Projecteur du robot, images dans les miroirs, découpage par plan | Implémentée et testée | `rendering/robot-photo.ts`, `projection-clip.ts` |
| Disquette photo, sauvegarde binaire | Implémentée et testée | `tests/photo-floppy.test.ts`, ADR 0027 |
| Matrice photosensible, lecteur de photo, secrets visuels | Implémentée et testée | `tests/photo-lock.test.ts`, `visual-secret.test.ts` |
| Banc optique (chariot, cardan) | Implémentée et testée | ADR 0032 |
| **Projecteur indépendant** où insérer une disquette (mission § 13) | Implémentée et testée le 2026-12-03, non qualifiée (absente à l'audit) | Mécanisme `photo-projector`, schéma v22 ; `runtime/photo-projectors.ts`, `tests/photo-projector.test.ts`, [20](20-projecteur-a-disquette.md) |
| Station de travail optique planaire | Documentée uniquement | Branche `docs/laser-optical-workbench` |
| Cache des trajectoires optiques | Partiellement implémentée | Lasers retracés à chaque changement de signal, quel qu'il soit. Projections photo en cache, mais par une **clé texte** reconstruite à chaque appel (`world.ts:513`, docs/32 P7, non corrigé) |
| Lecture GPU vers CPU en boucle de jeu | Absente (voulu) | La capture lit la géométrie ; `readPixels` seulement à la prise d'une photo |

### 2.5 Niveaux, campagne, chargement, ressources

| Fonctionnalité | État | Preuve et écart |
|---|---|---|
| Schéma de salle v19, migrations v1 → v19 | Implémentée et testée | `content/room.ts`, `tests/room-migration.test.ts` |
| Campagne, transitions, une salle active, jeton d'annulation | Implémentée et testée | `runtime/journey.ts`, `apps/play.ts`, `tests/journey.test.ts`, `campaign.test.ts` |
| Sauvegarde IndexedDB (point de contrôle, carnet, photos) | Implémentée et testée | `runtime/checkpoint.ts`, `apps/checkpoint-store.ts` |
| Plan d'étage, niveaux, ouvertures | Implémentée et testée | `content/floor-plan.ts`, `tests/floor-plan*.test.ts` |
| Analyse des besoins du niveau | Partiellement implémentée | `content/level-needs.ts` : **six booléens**. Sert au préchauffage et aux ombres. Pas de manifeste, pas de budgets, pas d'assets, pas d'empreinte |
| Compilateur de niveau, manifeste versionné, données précalculées, invalidation | Absente | Le manifeste d'assets de docs/14 § 7 est Documentée uniquement |
| File de chargement à priorités, octets réservés, annulation | Implémentée et testée | `core/load-queue.ts`, `tests/load-queue.test.ts`. **Un seul client** : le GLB du robot (`rendering/robot-loading.ts`) |
| Régulation du chargement (`LoadingGovernor`, hystérésis) | Implémentée et testée | `core/loading.ts`, `tests/loading.test.ts`. Ne règle que le mode éco/rapide du chargement |
| Préchargement de la salle voisine, déchargement par zone | Absente | Une salle = un morceau JS chargé à la demande |
| `AssetManager` retain/release, cache LRU, comptage de références | Partiellement implémentée | `ResourceLease` (copies par vue), `KitLibrary` (cache par vue), magasins IndexedDB. Aucun gestionnaire central, aucun LRU, aucun budget appliqué |
| Renderer partagé pour la visite | Implémentée et testée | `rendering/renderer-pool.ts`, ADR 0036 |
| Perte et reprise du contexte WebGL | Implémentée et testée | `session.ts:931`, e2e « affiche la récupération WebGL » |
| Endurance de 50 changements de salle | Implémentée et testée | `tests/e2e/loading.spec.ts:276` (38 géométries, 12 textures stables) |
| Estimation de la mémoire des textures | Implémentée et testée | `rendering/texture-memory.ts` ; RGBA8 non compressé seulement |
| Mémoire des géométries, cibles de rendu, tas JS | Absente | Seuls `renderer.info.memory` (comptes) et les textures sont suivis |
| KTX2, Basis, Meshopt, Draco | Absente | Aucune dépendance, aucun chargeur. Presque toutes les textures sont peintes au canvas |
| Modèles importés GLB (budgets 8 000 triangles, 24 maillages) | Implémentée mais non qualifiée | `rendering/imported-model.ts`, docs/37 |

### 2.6 Rendu, géométrie, visibilité

| Fonctionnalité | État | Preuve et écart |
|---|---|---|
| Kit low poly procédural, 600 triangles par asset | Implémentée et testée | `rendering/kit/`, `tests/asset-kit.test.ts` |
| Fusion du décor statique par matériau et rôle d'ombre | Implémentée mais non qualifiée | `KitLibrary.buildStatic`. Vitrine : 78 appels, 5 210 triangles (docs/32) |
| Cache de géométries du kit par forme et taille | Implémentée et testée | `KitLibrary.cache`, par vue |
| Instancing GPU | Partiellement implémentée | Chenilles du robot seulement (`robot-lowpoly.ts`, `robot-visual.ts`). Aucun pour les entités répétées dynamiques ni les témoins |
| Suppression des faces cachées, indexation | Documentée uniquement | Branche `lowpoly-mesh-review` |
| LOD (taille écran, jumelles) | Absente | `LOD1_` est reconnu puis **ignoré** à l'import (`imported-model.ts`) |
| Frustum culling | Partiellement implémentée | Celui de Three.js, par objet. Un lot fusionné couvre toute la salle : il n'est jamais écarté |
| Visibilité par pièce, portails, PVS, occlusion | Absente | Le plan d'étage connaît les pièces et les ouvertures ; seul l'éclairage s'en sert (masque, `followPlan`) |
| Filtrage spatial des collisions, des rayons, des lumières | Partiellement implémentée | Lumières seulement (masque de pièce, suivi du robot) |
| Billboards, sprites, imposteurs, brouillard | Absente | Aucun `Sprite`, aucun `Fog` dans `src/` |
| Résolution interne 0,65 en éco, plafond 1080p, DPR 1 | Implémentée et testée | `session.ts:1024`, `view.ts:447` |
| Résolution dynamique (M3) | Documentée uniquement | docs/32 § 5.3 |
| Profil initial selon la machine (M2) | Documentée uniquement | Le sélecteur démarre sur « normal » (`apps/layout.ts:84`) |
| Mesure du temps GPU | Implémentée mais non qualifiée | `rendering/gpu-timer.ts`, benchmark seulement. docs/STATUS.md (l. 194) dit encore « non disponible » : **Obsolète** |
| `View` (1 326 lignes) | À refactoriser | Caméra, entités, lumières, ombres, gizmo d'édition, préchauffage, diagnostics. `stage()` écrit ~12 attributs `data-*` par image sans comparaison, alloue une dizaine de `Vector3`, et appelle `getObjectByName` par optique et par image (docs/32 P7, non corrigé) |

### 2.7 Éclairage, ombres, matériaux, textures

| Fonctionnalité | État | Preuve et écart |
|---|---|---|
| Budget de lumières par profil (`planLights`, `followPlan`) | Implémentée et testée | `content/light-budget.ts`, `tests/shadow-plan.test.ts` |
| Budget complet, projecteur compris (ADR 0045 § 1) | Documentée uniquement | `LIGHT_BUDGET` ignore les 3 spots du projecteur |
| Cartes d'ombre en cache, invalidées par lumière (M4) | Implémentée mais non qualifiée | `view.ts:397` ; +6 % mesuré en logiciel |
| PCF à une lecture (M1, A1) | Documentée uniquement | Aucun patch de `getShadow` ; `shadowMap.type` par défaut |
| Ombres de contact fusionnées | Implémentée et testée | `rendering/contact-shadows.ts`, +1 % de coût mesuré |
| Proxys d'ombre, calques d'ombre (A4, A6) | Documentée uniquement | Seul `OPTIC_LAYER` existe |
| Ombre planaire analytique (A2), plafonnier en spot (A3), ombres amorties (A5, M5) | Documentée uniquement | — |
| Sonde SH pour les soleils d'ambiance | Implémentée et testée | `rendering/fill-light.ts`, ADR 0018 |
| Masque de pièce des lampes | Implémentée et testée | `rendering/room-mask.ts`, ADR 0022 ; coût non isolé |
| Lightmaps, vertex lighting cuit, AO cuite | Documentée uniquement | Aucun `lightMap`, `aoMap` ni attribut cuit dans `src/` |
| Lumière fixe déduite (ADR 0045 § 4) | **Implémentée et testée le 2026-12-03**, non qualifiée sur matériel | Lampes sans ombre calculées au sommet, 8 à la fois, sans donnée cuite (`rendering/fixed-lights.ts`, [22](22-lampes-fixes-au-sommet.md), ADR 0056) |
| Flaques de lumière (B1), alignement logique/image (B2), saut de lumière dans le shader (B3) | Documentée uniquement | — |
| Veilleuses, langage lumineux, clignotement synchronisé (C1, C2, D1 à D6) | Documentée uniquement | Témoin inactif : couleur × 0,4, non émissif (`kit/scene.ts:218`). `toneMapped: false` seulement pour la batterie et les écrans |
| Ombre de la lampe du robot dans le noir en éco (C4, ADR 0045 § 2) | Documentée uniquement | `planLights` : `decorative = profile !== 'eco'` |
| Bibliothèque de matériaux | Partiellement implémentée | 4 finitions du kit (`FINISHES`), matériaux procéduraux de surface (`content/surface-materials.ts`), textures importées. **Tout en `MeshStandardMaterial`** ; aucune variante Lambert, unlit de décor, matcap |
| Reflets d'environnement | Implémentée mais non qualifiée | PMREM de `RoomEnvironment`, profil « fluide » seulement, sur toute la scène ; ×2 d'images sans (ADR 0009) |
| Spéculaire analytique, environnement ciblé, miroirs « vus » (E1 à E3) | Documentée uniquement | — |
| Renommer « Fluidité » en « Qualité » (M6, E5) | Documentée uniquement | `apps/layout.ts:86` : « Fluidité · 30 FPS » |
| Textures procédurales peintes au canvas, 256 px | Implémentée et testée | `rendering/surfaces/procedural.ts`, `tests/textures.test.ts` |
| Atlas, normal maps, cartes de rugosité, canaux regroupés | Absente | Aucun `normalMap`, `roughnessMap`, `bumpMap` |
| Réduction des variantes de matériaux (C8) | Documentée uniquement | 6 variantes au premier rendu (docs/32) |

### 2.8 Animation, audio, interface, outils

| Fonctionnalité | État | Preuve et écart |
|---|---|---|
| Animation par transformation (portes, coulisses, leviers, pièces `PIVOT_`/`SLIDE_`) | Implémentée et testée | `view.ts:458`, `ModelRig` ; temps de simulation |
| Clips GLB (`AnimationMixer`) | Implémentée et testée | `rendering/imported-model.ts`, docs/37 P3c |
| Skinning | Absente (voulu) | — |
| Interpolation visuelle entre ticks | Absente | Le rendu montre l'état du dernier tick ; caméra lissée seulement |
| Sons synthétisés, sans fichier | Implémentée et testée | `audio/sound-player.ts`, `tests/sounds.test.ts`, ADR 0015 |
| Écran de chargement V5, transmissions | Implémentée et testée | `loading/boot-screen.ts`, `tests/boot-transmissions.test.ts` |
| Transmissions comme support d'énigmes (TR-01) | Documentée uniquement | docs/14 § 8 |
| Panneaux d'interaction focalisés, HUD de la vue robot, carnet | Implémentée et testée | `apps/focus-panels.ts`, `robot-view-hud.ts`, `notebook-dialog.ts` |
| Lab : éditeur 3D, inspecteur contextuel, arborescence, catalogue | Implémentée et testée | `apps/lab-editing.ts` (chargé à la demande), 121 e2e |
| Modal « Réglages niveau » à six onglets | Implémentée et testée | `apps/level-dialog.ts` |
| Onglet « Moteur & performances » | Absente | — |
| Importateur de modèles (aperçu, budgets, pièces mobiles, réimport) | Implémentée et testée | `apps/model-dialog.ts` |
| Éditeur d'assemblages : pivots, colliders, proxys d'ombre, LOD, images clés | Partiellement implémentée | Pivots et glissières lus du GLB ; aucun assemblage ni image clé dans le Lab |
| Studio 2D sans Three.js | Implémentée et testée | 34 modules atteints, `three` non atteint (graphe : `npm run audit:imports`) ; 73 Ko gzip |
| Outils d'édition hors du bundle Player | Implémentée et testée | `apps/play.ts` n'atteint pas `lab-editing.ts`. **Réserve** : `session.ts` porte les crochets d'édition (`edit`, gizmo, découpe) dans le chemin du Player (~4 Ko gzip, docs/32 § 9.2) |
| Calques de débogage du Lab | Implémentée et testée | `rendering/debug-layers.ts`, chargé à la première case cochée |
| Diagnostics par attributs `data-*` | Redondante en partie | Sert aux tests et au Lab, mais écrit aussi en jeu, à chaque image |
| Addon Blender, pack de kit | Implémentée et testée | `tools/blender/`, `tests/kit-pack.test.ts` |

### 2.9 Mesure et tests

| Fonctionnalité | État | Preuve et écart |
|---|---|---|
| Scénarios B01–B06, trajectoire à graine, protocole 10 s + 120 s × 3, export JSON et CSV | Implémentée mais non qualifiée | `core/benchmark-scenarios.ts`, `apps/benchmark-runner.ts`, e2e en essai court (B03, B05). **Aucune mesure sur matériel** |
| B07 (chargement et premier rendu) | Implémentée mais non qualifiée | `apps/benchmark.ts`, `tools/benchmark-loading.mjs` |
| Audit du démarrage (`tools/boot-audit.mjs`) | Implémentée et testée | Programmes, contextes, tâches longues |
| Budgets vérifiés en e2e (programmes de shaders, contexte unique) (P8.2) | Partiellement implémentée | Carte peinte, gel après « prêt », vignettes en jeu : oui. **Nombre de programmes : non** (`renderer.info.programs` n'est exposé nulle part) |
| Temps par étape (`performance.mark`, P8.1) | Documentée uniquement | Aucun `performance.mark` dans `src/` |
| Compteurs de recalculs (ombres, optique, mécanismes évalués) | Absente | — |
| Banc de la simulation sans WebGL (coût d'un tick) | Absente | — |
| Scénarios de la mission § 23 (salle vide, nombreux objets, session longue, onglet masqué…) | Partiellement implémentée | 6 scénarios sur 24 ; perte de contexte et endurance en e2e seulement |
| Comparaisons visuelles de référence | Absente | Un test de luminance (« Une seule lampe »), aucune image de référence |
| Firefox | Absente | `playwright.config.ts` : Chromium SwiftShader seul |
| Test des frontières d'imports (docs/02) | Absente avant ce lot | Ajoutée par `tools/engine-audit/import-graph.mjs --check` |
| 683 tests unitaires, 134 e2e | Implémentée et testée | Référence du 2026-12-02 : typecheck, lint, `npm test` (98 fichiers, 683 passés, 2 ignorés sans Blender), build |

## 3. État des propositions de docs/32 (chargement et régime établi)

| ID | Proposition | État réel |
|---|---|---|
| P1 | Préchauffage limité aux combinaisons atteignables, étalé | Implémentée et testée (`warmPlan`, `warmSteps` : un matériau par image) |
| P1.4 | Nombre fixe de spots de projection | Documentée uniquement (à décider par B04) |
| P2, C4 | Vignettes du catalogue à la demande | Implémentée et testée |
| P2.4 | Cache persistant des vignettes | Documentée uniquement |
| P3, C5 | Renderer partagé | Implémentée et testée (ADR 0036) |
| P4, C3 | Shaders du premier rendu en `compileAsync` | Implémentée mais non qualifiée (gain dépendant de `KHR_parallel_shader_compile`) |
| P5, C11 | Plan 2D sans Three.js | Implémentée et testée |
| P6, C11 | Outils d'édition à la demande | Implémentée et testée (`lab` : 62 → 18 Ko gzip) |
| **P7** | Calque optique marqué une fois ; clé des projections sans chaîne | **Documentée uniquement** : les deux coûts sont toujours là (`view.ts:608`, `world.ts:513`) |
| P8.1 | Temps par étape | Documentée uniquement |
| P8.2 | Budgets en e2e | Partiellement implémentée (pas le compte de programmes) |
| P8.3 | `tools/boot-audit.mjs` | Implémentée et testée |
| C1, C2 | Écran peint, « prêt » après la première image | Implémentée et testée (ADR 0035) |
| C6 | Accents du logo précalculés | Implémentée et testée |
| C7 | `modulepreload` | Obsolète : mesuré, non retenu |
| C8 | Moins de variantes de matériaux | Documentée uniquement |
| C9 | Animation d'attente sur le compositeur | Documentée uniquement (décision en attente) |
| C10 | Service worker | Documentée uniquement (décision en attente) |
| M1 | PCF à une lecture | Documentée uniquement (+38 % mesuré en logiciel) |
| M2 | Profil initial selon la machine | Documentée uniquement |
| M3 | Résolution adaptative | Documentée uniquement |
| M4 | Ombres invalidées par lumière | Implémentée mais non qualifiée |
| M5 | Ombres amorties en mouvement | Documentée uniquement |
| M6 | « Fluidité » → « Qualité » | Documentée uniquement |
| M7 | Ressources du projecteur au premier usage | Partiellement implémentée : `PhotoProjection` est créée avec chaque vue (`view.ts:248`) |
| N1 | Besoins du niveau : ombres en éco, préchauffage, calques de débogage | Implémentée mais non qualifiée (ADR 0037) |
| N2 | Découpage des morceaux | Implémentée et testée (vitrine 371 → 310 Ko gzip) |
| N2.4 | Fabrique du kit par famille | Documentée uniquement |

## 4. État des propositions de docs/38 (éclairage)

Toutes les astuces A1 à E5 et les lots LO-1 à LO-9 sont **Documentées uniquement** (l'ADR 0045 l'écrit : « Rien n'est encore implémenté »). Vérifié point par point : aucun patch d'ombre, aucune veilleuse, aucun calque d'ombre, aucune lumière cuite, aucun reflet analytique dans `src/`. Trois d'entre elles recoupent docs/32 : A1 = M1, A5 = M5, E5 = M6 (**Redondantes** entre les deux documents ; une seule mise en œuvre à prévoir, lot L06).

Les quatre décisions de l'ADR 0045 (budget complet, ombre de la lampe dans le noir, langage lumineux, lumières fixes déduites) sont acceptées par le concepteur : elles sont des entrées du lot L06, pas des questions ouvertes.

## 5. Optimisations déjà en place

| Optimisation | Fichier | Mesure publiée |
|---|---|---|
| Rendu à la demande par signature d'image | `apps/session.ts:613` | NON MESURÉ (0 image au repos par construction) |
| Cadence plafonnée 20 ou 30 images, pause onglet caché | `core/clock.ts` | Testée sur horloge simulée ; NON MESURÉ sur matériel |
| Échelle interne 0,65 en éco | `apps/session.ts:1024` | 12–13,5 → 20 img/s, vitrine (docs/32 § 5.2) |
| Cartes d'ombre en cache, invalidées par lumière | `rendering/view.ts:397` | 2,1 → 1,2 passes par image, +6 % |
| Cadre d'ombre du soleil ajusté à la salle | `view.ts:801` | NON MESURÉ |
| Aucune ombre décorative en éco | `content/light-budget.ts` | +37 % sans l'ombre du soleil |
| Lumières créées une fois, commutées par intensité | `rendering/room-lights.ts` | NON MESURÉ (évite une recompilation) |
| Budget de lumières qui suit le robot, comptes constants | `light-budget.ts` (`followPlan`) | NON MESURÉ |
| Sonde SH pour trois soleils d'ambiance | `rendering/fill-light.ts` | +2 à 5 % de coût, moitié de trois directionnelles (ADR 0018) |
| Masque de pièce en texture d'un octet | `rendering/room-mask.ts` | Non isolée (ADR 0022) |
| Ombres de contact fusionnées en un appel | `rendering/contact-shadows.ts` | 1 % de coût |
| Reflets hors « fluide » désactivés | `view.ts:892` | 5,9 → 12,9 img/s (ADR 0009) |
| Fusion du décor statique par matériau et rôle d'ombre | `rendering/kit/scene.ts:289` | 78 appels pour la vitrine ; gain propre NON MESURÉ |
| Cache de géométries et de matériaux du kit | `kit/scene.ts` | NON MESURÉ |
| Chenilles instanciées | `rendering/robot-lowpoly.ts` | NON MESURÉ |
| Écrans de console repeints au changement seulement | `rendering/console/screen.ts` | NON MESURÉ |
| Renderer partagé pour la visite | `rendering/renderer-pool.ts` | Libération 139–295 → 6–8 ms ; 92 à 110 programmes non recompilés |
| Copies de ressources par vue (pas de fuite de renderer) | `rendering/lease.ts` | Endurance : 38 géométries, 12 textures stables sur 50 changements |
| `compileAsync` avant la première image | `view.ts:424` | Jusqu'à 340–420 ms de gel en moins avec l'extension parallèle |
| Préchauffage progressif selon les besoins | `view.ts:1221`, `content/level-needs.ts` | Gel max après « prêt » 317 → 67 ms ; 114 → ~58 programmes sans optique |
| Écran de chargement peint avant le travail lourd | `loading/browser.ts` (`nextPaint`) | Plus longue image figée 1 817 → 917 ms |
| Vignettes à la demande | `apps/studio-catalog.ts` | −600 ms sur le chemin critique à 4 Mbit/s |
| Outils d'édition, calques, panneaux, protocole en import dynamique | 125 imports dynamiques (graphe : `npm run audit:imports`) | Vitrine 371 → 310 Ko gzip ; plan 2D 211 → 73 Ko |
| Robot low poly procédural par défaut, GLB sur demande | `rendering/robot-loading.ts` | 250 Ko non téléchargés |
| File de chargement bornée et annulable | `core/load-queue.ts` | Testée ; un seul client |
| Sons synthétisés | `audio/sound-player.ts` | 0 octet téléchargé |
| Textures procédurales au canvas | `rendering/surfaces/procedural.ts` | 24 Mo estimés pour la vitrine (budget 128) |
| Logique sans pixels ni GPU | `runtime/` | 3 % du temps d'image en JavaScript (docs/32 § 5.2) |
| Projections photo en cache | `runtime/world.ts:507` | NON MESURÉ ; la clé coûte une chaîne par appel |

## 6. Écarts entre la documentation et le code

1. **docs/02** décrit `PluginRegistry`, `ComponentDefinition`, `AssetManager` et `RoomManager` : aucun n'existe sous cette forme. Le code utilise des tables typées, `ResourceLease`, `journey.ts`. À acter dans l'architecture cible plutôt qu'à construire.
2. **docs/14 § 6 et § 7** (ordonnanceur de chargement à dépendances, manifeste d'assets à variantes) : seule la file bornée existe, pour un seul asset.
3. **docs/03 § Rendu** demande lightmaps, AO cuite, LOD et instancing : aucun n'est en place.
4. **docs/STATUS.md** (l. 194) dit le temps GPU indisponible : `rendering/gpu-timer.ts` existe et sert aux scénarios B01–B06 (quand le navigateur expose la requête de temps).
5. **docs/32 P7** est noté « à corriger au passage » depuis le 2026-12-01 : non corrigé.
6. **`LOD1_`** est documenté comme convention d'import (docs/05, docs/37) : reconnu, puis ignoré.
7. **Branche Browser Protocol** : décrit comme proposition ce que `main` livre déjà autrement.
8. **`CommandBus`** : présenté comme le point de validation des actions ; il n'en porte qu'une.
