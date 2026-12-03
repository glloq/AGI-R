# Audit du chargement de la scène de base et du Studio

Date : 2026-12-01. Base : `main` à `8a31c2c` (fusion du moteur optique O0–O7). Références : [contrat de performance](03-performance.md), [chargement adaptatif](14-adaptive-loading.md), [moteur optique](27-moteur-optique-faisabilite.md), [STATUS](STATUS.md).

**Objet.** Le chargement de la scène de base (Lab, vitrine `showcase`, ouverte par le lien public) est plus long depuis les dernières fusions. Cet audit liste tout ce qui est chargé au démarrage, mesure ce qui a changé et propose des corrections par ordre de priorité. Aucune correction n'est appliquée ici.

## 1. Méthode

- Build statique (`vite build`, `vite preview`), Chromium headless avec SwiftShader (rendu logiciel), 1280 × 720, profil de chargement automatique, cache froid à chaque essai. Médianes de 3 à 5 essais.
- Instrumentation injectée dans la page : nombre de `linkProgram` (programmes de shaders), contextes WebGL créés, tâches longues (`PerformanceObserver`), tailles de textures, ressources réseau ; profil CPU par le protocole DevTools.
- Ablations : la même révision avec un seul élément désactivé (préchauffage des shaders, vignettes du catalogue, spots de projection).
- Reproductible avec `node tools/boot-audit.mjs [url] [essais]` (ajouté par cet audit ; `AGI_R_CHROMIUM` désigne le navigateur si la version de Playwright du dépôt n'a pas le sien).

**Limite.** Le rendu logiciel ne qualifie aucun matériel (docs/03). Il sous-estime fortement la compilation des shaders par rapport à un vieux PC Windows (ANGLE → Direct3D, où un programme `MeshStandardMaterial` avec ombres et spots coûte typiquement de quelques dizaines à quelques centaines de millisecondes). Les **nombres de programmes et de contextes** ci-dessous sont, eux, indépendants de la machine.

## 2. Mesures

### 2.1 Historique de `main` (scène de base)

| Révision | Prêt (écran de boot masqué) | Image suivante | Tâches longues | Programmes compilés | Contextes WebGL |
|---|---:|---:|---:|---:|---:|
| `092f6f0` (avant masques de pièces) | 1649 ms | 2028 ms | 1933 ms | 54 | 2 |
| `e501ad8` (placement des textures) | 1787 ms | 2201 ms | 2111 ms | 58 | 2 |
| `a2bc44f` (juste avant la fusion optique) | 1755 ms | 2089 ms | 1994 ms | 58 | 2 |
| **`8a31c2c` (main actuel)** | **1893 ms** | **2165 ms** | **2078 ms** | **114** | **2** |

Le contenu de la vitrine n'a pas changé sur cette période (78 appels de dessin, 5 210 triangles, 24 Mo de textures estimés, identiques). **Le nombre de programmes de shaders compilés au démarrage a doublé avec la fusion optique (58 → 114).** En rendu logiciel l'écart de temps reste modéré (+100 à +400 ms selon les essais), mais sur GPU réel ce poste est celui qui croît le plus vite.

### 2.2 Ablations sur `main`

| Variante de `main` | Prêt | Image suivante | Tâches longues | Programmes | Contextes |
|---|---:|---:|---:|---:|---:|
| main | 1893 ms | 2165 ms | 2078 ms | 114 | 2 |
| sans `warmShaders()` | 1476 ms | 1714 ms | 1745 ms | **16** | 2 |
| sans vignettes du catalogue | 1424 ms | **1430 ms** | 1380 ms | 109 | **1** |
| un seul spot de projection (`PHOTO_LIMITS.reflections = 0`) | 1668 ms | 1890 ms | 1783 ms | 58 | 2 |
| sans préchauffage ni vignettes | **1367 ms** | **1380 ms** | **1335 ms** | **11** | **1** |

Il reste dans toutes les variantes une tâche longue d'environ 1 s : construction de la session (`startSession`, ~150 ms), puis premier rendu qui compile de façon synchrone les ~16 programmes réellement utilisés (~470 ms en logiciel, dans `WebGLProgram.getUniforms`).

### 2.3 Entrée dans l'éditeur 3D (Studio)

Cliquer « Éditer » sur la vitrine : **1,65 à 1,86 s** et **110 nouveaux programmes** compilés, à chaque fois. L'édition 3D compte 111 appels et 32 Mo de textures estimés (78 appels et 24 Mo en jeu ; budget docs/03 : < 128 Mio).

### 2.4 Profil CPU du démarrage (main, 1 essai)

Après le chargement des modules, une seule tâche de ~3,6 s regroupe : 2,2 s de code natif (compilation et liaison des programmes, lectures GPU synchrones), 0,97 s dans `renderThumbnails` (vignettes), 0,65 s dans la boucle de rendu (premier rendu, dont 0,39 s d'attente de liaison des programmes), 0,13 s dans `warmShaders` côté JavaScript (la compilation elle-même est comptée dans le natif).

### 2.5 Ce qui est chargé au démarrage du Lab

| Élément | Taille / quantité | Commentaire |
|---|---|---|
| JavaScript | ~1,2 Mo décodés (~330 Ko gzip) : `three` 580 Ko, `session` 222 Ko, `lab` 187 Ko, chunk partagé « decal » 105 Ko (zod, schéma de salle, peinture des surfaces), `presentation-maps` 71 Ko à la demande | Chargés en parallèle, ~50 ms en local. Inchangé à l'échelle près (+50 Ko de `session` avec l'optique). |
| Salle `showcase` | validation zod ~27 ms, construction ~140 ms | Raisonnable. |
| Textures | 24 Mo estimés, 44 canvas 2D (16,5 Mo de pixels), dont 3 diapositives 512² des spots de projection | Inchangé, sous le budget. |
| Programmes de shaders | 16 au premier rendu, **+98 au préchauffage** | Voir P1. |
| Vignettes du catalogue | **128 à 141 rendus** dans un **second contexte WebGL**, avec `toDataURL` PNG à chaque vignette | Voir P2. Le catalogue n'est même pas visible au démarrage. |
| Robot | R-01 low poly procédural par défaut (`data-robot-model="fallback"` est le comportement normal ; le GLB détaillé de 250 Ko n'est chargé que sur demande) | Pas de coût de chargement. |

## 3. Points de correction et d'amélioration

Classés par gain attendu sur le temps de chargement. Les gains en millisecondes sont ceux du rendu logiciel ; sur vieux GPU les points P1 et P3 pèsent beaucoup plus.

### P1 — Préchauffage des shaders : 7 combinaisons de lumières au lieu de 3 (régression de la fusion optique)

**Constat.** `View.warmShaders()` (`src/rendering/view.ts:1073`) compile toute la scène pour chaque combinaison « lampe × 0 à 3 spots de projection » : 7 appels de `renderer.compileAsync` (3 avant le lot O2). Chaque combinaison donne un jeu complet de programmes (le nombre de spots avec ombre et carte fait partie de la clé de programme de Three.js) : ~14 matériaux éclairés × 7 = 98 programmes. Les 7 appels partent dans la même boucle synchrone, juste après `reportBoot('ready')`, dans la même image que le premier rendu (`src/apps/session.ts:492`). Sans `KHR_parallel_shader_compile` (absent ici, et absent de certains pilotes anciens), tout est bloquant ; avec l'extension, le processus GPU est saturé et les premières images attendent derrière.

**Corrections proposées.**
1. Ne préchauffer que les combinaisons atteignables : les spots 2 et 3 (images dans les miroirs) seulement si la salle contient un élément qui peut produire une image du projecteur (miroir plan, séparateur, lentille, prisme : `world.photoOptics` non vide). Sinon lampe × {0, 1} spot. Gain : on revient à ~58 programmes dans les salles sans optique.
2. Ne pas préchauffer en mode édition (`editable`) : le projecteur et la lampe n'y sont pas utilisables.
3. Étaler : une combinaison par créneau `loadingSlot`, en attendant chaque `compileAsync` avant la suivante, par ordre de probabilité (lampe seule, projecteur seul, lampe + projecteur, puis 2 et 3 spots), et après les images de la salle. Jamais dans la même tâche que le premier rendu.
4. À plus long terme, réduire les variantes : le patch `installProjectionClip` et les cartes de spots imposent un programme par nombre de spots ; une piste à mesurer est de garder un nombre fixe de spots de projection actifs dès que le projecteur est allumé (intensité nulle pour les inutilisés), au prix d'un coût fragment constant. À décider par mesure B04 sur HD 4400 / HD 520, pas avant.

**Test à ajouter.** Compter les programmes après le démarrage de la vitrine (via `renderer.info.programs.length` exposé sur le canvas) et fixer un plafond en e2e, pour que la prochaine régression soit vue en CI.

### P2 — Vignettes du catalogue rendues au démarrage, catalogue masqué

**Constat.** `mountCatalog` (`src/apps/studio-catalog.ts:161`) appelle `loadPictures` pour **toutes** les entrées dès le montage du Lab, alors que le commentaire de la fonction annonce un rendu « après le premier affichage du catalogue ». `renderThumbnails` (`src/rendering/thumbnails.ts`) crée un second contexte WebGL (antialiasing et `preserveDrawingBuffer` activés), compile ses propres programmes, construit chaque objet du kit et fait un `toDataURL` PNG synchrone par vignette (lecture GPU bloquante : avertissements « GPU stall due to ReadPixels »). 128 à 141 vignettes, ~1 s de thread principal pendant le démarrage, deux contextes WebGL simultanés (contraire à docs/14 § 3 et coûteux en mémoire sur GPU intégré). C'est aussi ce qui retarde l'image suivant la disparition de l'écran de boot (272 ms → 6 ms d’écart sans les vignettes).

**Corrections proposées.**
1. Ne lancer le rendu qu'au premier affichage réel du panneau catalogue (ouverture du volet ou `IntersectionObserver`), et seulement pour la famille affichée ou les résultats de recherche ; les autres familles au choix de la famille.
2. Après le premier rendu jouable seulement, dans des créneaux `loadingSlot` (inactivité), jamais en concurrence avec le chargement d'une salle.
3. `toBlob` (asynchrone) au lieu de `toDataURL` ; `antialias: false` (vignettes de 96 px) ; un seul `WebGLRenderer` réutilisé.
4. Cache persistant des vignettes (IndexedDB, clé = version du kit et du pack actif) ou planche de vignettes générée au build pour le kit intégré.

### P3 — Un nouveau contexte WebGL et une recompilation complète à chaque session

**Constat.** `startSession` crée une nouvelle `View`, donc un nouveau `WebGLRenderer` et un nouveau contexte (`src/rendering/view.ts:200`), détruit au `dispose` (`forceContextLoss`). Les programmes compilés ne survivent donc jamais d'une session à l'autre. Cela arrive à chaque changement de scène ou de station, à chaque bascule Éditer / Jouer, à chaque modification en édition qui exige une reconstruction (lumière, point de départ, batterie : `needsRebuild` dans `src/apps/sandbox-editor.ts:405`), à chaque import de GLB ou de pack de kit. Mesuré : ~1,7 s et 110 programmes pour entrer dans l'éditeur. En édition, ajouter une lampe reconstruit tout.

**Corrections proposées.**
1. Un renderer (canvas, contexte, cache de programmes) possédé par le Lab / le Player pour toute la visite, injecté dans `View` ; `View.dispose` libère la scène, les géométries et les textures, pas le contexte. Garder le test d'endurance « 50 changements de salle » (fuite de textures, canvas) comme garde-fou.
2. En attendant : en édition, appliquer les changements de lumière en direct quand le nombre et le type de lumières ne changent pas (comme pour la lumière d'ambiance), pour éviter `rebuild`.

### P4 — Premier rendu : compilation synchrone dans la tâche d'affichage

**Constat.** Les ~16 programmes du premier rendu sont compilés et liés dans la première image, puis `getUniforms` attend la liaison (~470 ms en logiciel, davantage sur vieux GPU). L'écran de boot reste figé pendant ce temps.

**Correction proposée.** Après la construction de la scène, appeler `compileAsync` pour l'état initial des lumières (avec le message « Préparation des shaders… »), attendre la promesse, puis seulement dessiner la première image. Avec `KHR_parallel_shader_compile`, la compilation se fait hors du thread principal et l'interface reste réactive ; sans l'extension, le coût est le même qu'aujourd'hui.

### P5 — Le plan 2D (`?page=atelier`) charge Three.js (580 Ko)

**Constat (antérieur aux dernières fusions).** Le chunk partagé nommé « decal » regroupe le schéma de salle (zod, `content/room.ts`, `room-edit.ts`, `uv.ts`, `asset-kit.ts`) et des modules de rendu (`rendering/surfaces/*`) qui importent `three`. Toute route qui valide une salle, dont le plan 2D, télécharge donc Three.js : 784 Ko de JavaScript à l'ouverture du plan 2D, contre 166 Ko notés dans STATUS. Contraire à docs/14 § 3 (« le Studio 2D ne doit pas importer le renderer »).

**Corrections proposées.** Séparer explicitement `src/rendering/**` du contenu dans `manualChunks` (`vite.config.ts`) et vérifier qu'aucun module de `src/content/` n'importe `src/rendering/`. Ajouter un e2e : l'ouverture du plan 2D ne charge pas le chunk `three`.

### P6 — Outils d'édition chargés pour jouer

**Constat.** `src/apps/lab.ts` importe statiquement le plan d'étage, l'inspecteur, l'arborescence, le panneau d'éclairage, l'éditeur de Sandbox, les modèles de pièces, le choix d'images et le rejeu (chunk `lab` de 187 Ko), même quand on ne fait que jouer la vitrine.

**Correction proposée.** Import dynamique de ces modules à la première entrée en édition ou à la première ouverture du panneau. Gain modeste (analyse et évaluation du JavaScript sur vieux CPU), mais cohérent avec docs/14 (« charger les modules nécessaires à la route »).

### P7 — Coûts par image ajoutés avec l'optique (hors chargement, à corriger au passage)

- `View.draw` (`src/rendering/view.ts:510-528`) parcourt toutes les entités à chaque image et appelle `scene.getObjectByName` (parcours récursif de la scène) pour chaque miroir, lentille, filtre, prisme et séparateur **avant** de tester `userData.opticLayer`. Faire ce marquage une fois, à la création de l'objet (`addEntity`), ou tester d'abord un ensemble d'identifiants déjà traités.
- `World.projections` (`src/runtime/world.ts:452`) reconstruit à chaque appel une longue clé texte (tête, optiques, ouvertures, tous les corps mobiles) quand le projecteur est allumé. Une révision numérique (incrémentée quand la tête, l'optique ou un corps bouge) éviterait ces chaînes.
- Le rapport des raisons optiques du débogage fait un `find` par source et par image : acceptable car limité au débogage.

### P8 — Mesure et prévention

1. Exposer les temps de démarrage par étape (`performance.mark` : modules chargés, salle validée, scène construite, premier rendu, préchauffage terminé) dans le panneau « Chargement » du Lab et dans l'export Benchmark.
2. Budgets vérifiés en e2e sur la vitrine : programmes de shaders au démarrage, un seul contexte WebGL jusqu'à l'ouverture du catalogue, aucun chunk `three` dans le plan 2D.
3. `tools/boot-audit.mjs` pour comparer deux révisions (médianes de N essais).

## 4. Ordre recommandé

1. P2 (vignettes différées) et P1 (préchauffage limité et étalé) : petits changements localisés, gain immédiat, risque faible ; vérifier les e2e « lampe », « projection » et « photo et miroir » qui comptent sur l'absence de saccade au premier usage.
2. P8.2 (budgets en e2e) pour figer le résultat.
3. P3 (renderer persistant) : le plus gros gain pour le Studio, mais touche à l'ownership des ressources ; ADR à écrire.
4. P4, P5, P6, P7.

**Non fait dans cet audit.** Aucune mesure sur matériel réel (HD 4400, HD 520) ; aucune mesure avec `KHR_parallel_shader_compile` disponible ; le Player (`#/play`) partage le même chemin de session (P1, P3, P4 s'y appliquent) mais n'a pas été mesuré séparément.

## 5. Moteur en régime établi : où part le temps d'une image

Complément du même jour : une fois la scène chargée, qu'est-ce qui coûte quand le robot bouge, et que peut-on rendre plus économe ?

### 5.1 Méthode

Build de `main` avec une seule modification de mesure, hors dépôt : la `View` est exposée sur `window` pour changer un réglage en direct. Le robot tourne en continu (la scène est redessinée à chaque image) ; on compte les images réellement dessinées pendant 6 s, après 1,5 s de mise en route. Rendu logiciel (SwiftShader, 1234 × 632 px de canevas). SwiftShader rastérise sur le CPU : le **débit en images** reflète le coût par pixel (lumières, ombres, résolution), qui est aussi le facteur limitant des GPU intégrés anciens. Les **rapports** entre variantes sont indicatifs, pas les valeurs absolues. Plafond du profil : 20 img/s (30 en « fluide »).

### 5.2 Constats

**Le JavaScript du moteur n'est pas le problème.** Sur 10 s de déplacement dans la vitrine, la simulation (conduite, collisions, interactions), la préparation des objets et les appels à Three.js prennent ~0,3 s de thread principal (3 %). Aucune croissance du tas, aucun appel WebGL bloquant (`readPixels`, `getError`…) dans la boucle. 45 appels de dessin, 20 changements de programme et ~2 Ko de tampons envoyés par image. Le coût est presque entièrement **côté pixels**.

Vitrine (`showcase`), profil « normal » sauf indication :

| Variante | img/s | Écart |
|---|---:|---:|
| Référence (normal, échelle 1, PCF de Three r187) | 12 – 13,5 | — |
| Profil « eco » (échelle 0,65, ombres 512) | 20 (plafond) | ≥ +50 % |
| Profil « fluide » (6 lumières, 3 ombres, 30 img/s visées) | 9 | −30 % |
| Ombres `BasicShadowMap` (un échantillon, bords durs) | 20 (plafond) | ≥ +48 % |
| Ombres PCF réduites à **un échantillon matériel** (patch de `shadowmap_pars_fragment`) | 17 | **+38 %** |
| Sans l'ombre du soleil | 18,5 | +37 % |
| Sans les 2 lampes ponctuelles de la salle | 14,7 | +9 % |
| Sans tone mapping | 14 | +4 % |
| Sans ombres de contact (24 quads transparents) | 13,7 | +1 % |
| Matériaux `MeshStandardMaterial` remplacés par `MeshLambertMaterial` | 13,7 | +1 % (à remesurer sur GPU réel) |

Projecteur photo allumé (tête en rotation) :

| Variante | img/s | Passes d'ombre par image |
|---|---:|---:|
| Vitrine, projecteur éteint | 12 – 12,7 | 0 |
| Vitrine, projecteur allumé | 7,3 – 8,5 | 2,1 |
| … ombres recalculées **par lumière** (seul le projecteur, qui bouge) | 8,5 | 1,2 |
| … PCF à un échantillon | 10 | — |
| … projecteur + lampe frontale | 5,7 | 3,2 |
| … projecteur + lampe, ombres Basic | 10,2 | 3,4 |
| `photo-mirror`, projecteur éteint → allumé | 14,3 → 6,8 | 0 → 2,6 |

### 5.3 Améliorations proposées (moteur)

Par gain attendu. Aucune ne touche la logique : les ombres, projections et photos lues par les mécanismes restent calculées sans pixels (docs/27). Chaque changement visuel passe par les tests de lisibilité des indices (ombres fonctionnelles, projections, secrets visuels) avant d'être retenu.

**M1 — Filtrage des ombres moins coûteux.** Three r187 fait, pour chaque lumière à ombre et chaque pixel, 5 lectures `sampler2DShadow` placées sur un disque de Vogel tourné par un bruit (une racine, un sinus et un cosinus par lecture). C'est le premier poste mesuré. Proposition : patcher `getShadow` comme on patche déjà la boucle des spots (`projection-clip.ts`) pour n'en garder **qu'une lecture matérielle filtrée** (le filtrage linéaire d'un `sampler2DShadow` donne déjà un PCF 2 × 2 gratuit) : +38 % mesuré sur la vitrine, +18 % projecteur allumé, bords encore adoucis. Au minimum en « eco » ; en « normal » si la lisibilité des ombres fonctionnelles est conservée. `BasicShadowMap` (bords durs, aliasing) seulement en dernier recours.

**M2 — Profil graphique initial selon la machine.** Le profil graphique démarre toujours en « normal », même quand la détection du chargement a déjà conclu à une machine modeste (`data-loading-mode="eco"` dans tous nos essais). Or « eco » tient le plafond de 20 img/s là où « normal » en fait 12 à 13. Proposition, conforme à docs/14 (« démarrer conservateur et accélérer si mesures favorables ») : démarrer en « eco » quand la machine est classée modeste ou que les premières images dépassent le budget, monter en « normal » après quelques secondes de marge, mémoriser le choix dans le profil local. Le choix manuel garde la priorité.

> **État au 2026-12-03 : fait, dans une forme différente** ([docs/engine/21](engine/21-profil-graphique-initial.md), ADR 0055). Le choix du joueur est gardé ; sans choix, « eco » en rendu logiciel annoncé, sinon « normal » observé et une seule descente mesurée, gardée 7 jours. Pas de départ en « eco » suivi d'une montée (la cadence plafonnée ne mesure pas la marge), et le classement du chargement n'est pas utilisé (docs/14 sépare les deux profils). Non qualifié sur matériel.

**M3 — Résolution adaptative en « normal ».** La plus grosse économie de pixels est l'échelle interne (0,65 en « eco »). docs/14 § 5 autorise une adaptation de la résolution en « normal » et « qualité ». Proposition : un régulateur à hystérésis (comme `LoadingGovernor`) qui baisse l'échelle par paliers (1 → 0,85 → 0,7) quand le temps de rendu dépasse le budget pendant plusieurs images, et la remonte au repos ; désactivé pendant les mesures de qualification. Jamais en dessous du seuil de lisibilité des indices (à fixer avec le test de lisibilité, zoom et jumelles compris).

**M4 — Ombres invalidées par lumière, pas globalement.** Aujourd'hui `shadowsDirty` met à jour **toutes** les cartes d'ombre (soleil 1024², lampes de la salle, projecteurs) dès qu'une seule lumière bouge. Quand la tête tourne avec le projecteur allumé, le soleil et les lampes fixes sont redessinés à chaque image pour rien. Three.js le permet déjà : `light.shadow.autoUpdate = false` et `light.shadow.needsUpdate = true` sur les seules lumières concernées (mouvement de la lumière, ou d'un objet dans son champ). Mesuré : 2,1 → 1,2 passes par image, +6 % en rendu logiciel ; le gain est plus fort sur GPU où chaque passe d'ombre re-dessine la salle.

**M5 — Ombre du projecteur et de la lampe en mouvement.** Tant que la tête bouge, l'ombre du projecteur (et de la lampe) est recalculée à chaque image. Proposition : carte plus petite pendant le mouvement (256 en « eco ») et carte normale dès l'arrêt, ou mise à jour une image sur deux pendant le mouvement. Purement visuel. Les spots d'images dans les miroirs (2 et 3) suivent la même règle.

**M6 — Renommer et borner le profil « fluide ».** Le profil appelé « fluide » est le plus lourd (6 lumières dynamiques, 3 ombres, 30 img/s visées) : 9 img/s mesurés contre 13 en « normal ». Le nom trompe l'utilisateur d'un PC modeste qui cherche justement la fluidité. Proposition : l'appeler « Qualité » comme docs/03, et ne l'activer automatiquement jamais.

**M7 — Petites économies.** Ressources des 3 spots de projection (3 canevas 512², 3 textures, 3 cartes d'ombre) créées seulement au premier usage du projecteur ; marquage du calque optique une seule fois à la création de l'objet (point P7) ; tone mapping et ombres de contact : gains mesurés négligeables (≤ 4 %), à garder.

**À ne pas faire à l'aveugle.** Remplacer les matériaux PBR par Lambert n'apporte rien en rendu logiciel (le coût est dans les ombres). Le gain réel sur GPU intégré est inconnu : à mesurer en B01/B02 sur HD 4400 / HD 520 avant toute décision, car cela change l'apparence de tous les contenus.

### 5.4 Ordre recommandé (avec la partie chargement)

1. P1 + P2 (chargement) et M1 + M4 (rendu) : changements localisés, gains mesurés, testables en CI.
2. M2 + M3 : régulation automatique du profil et de la résolution, avec test de lisibilité des indices.
3. P3 (renderer persistant), puis M5, M6, M7, P4 à P7.
4. Qualification sur matériel réel (B01, B02, B04) pour M1 à M5 : les gains ci-dessus sont des mesures en rendu logiciel.

## 6. Seconde recherche : temps de chargement au maximum, et écran de chargement invisible

Date : 2026-12-01, après la fusion de `main` à `cd06f96` (démarrage V5 inclus). Build statique, Chromium headless avec SwiftShader, 1280 × 720. Marques `performance.mark` posées temporairement (hors dépôt) à chaque étape ; réseau local, puis réseau émulé à 4 Mbit/s et 80 ms de latence (connexion modeste vers GitHub Pages).

### 6.1 Pourquoi l'écran de chargement ne se voit plus

L'écran V5 et la carte compacte sont bien dans le DOM et leurs e2e passent, car ils vérifient l'état du DOM. Mais ils ne sont **pas peints**, ou bien ils restent figés : le travail lourd s'exécute d'un bloc sur le fil principal sans jamais rendre la main au navigateur.

| Situation | Ce que fait le DOM | Ce qui est peint (mesuré par les images présentées) |
|---|---|---|
| Premier démarrage (Lab) | V5 affiché de 0 à 894 ms, puis masqué | Animation peinte jusqu'à ~350 ms, puis **page figée de 354 à 2291 ms** : l'étoile s'arrête en route ; au dégel, le jeu est déjà là |
| Changement de scène | Carte affichée à 241 ms, masquée à 554 ms | **Aucune image de 15 à 1438 ms** : la carte n'est jamais peinte |
| « Éditer » | Carte affichée à 237 ms, masquée à 558 ms | **Aucune image de 81 à 1297 ms** : jamais peinte |
| Player (`#/play`) | V5 masqué à 572 ms | Figé de 228 à 1511 ms |

Causes, dans l'ordre :
1. `startSession` émet `reportBoot('loading')`, puis enchaîne **dans la même tâche** la libération de l'ancienne session (~190 ms), la construction du monde et de la vue, puis le premier rendu au rAF suivant. Rien n'est peint entre « afficher la carte » et « la masquer ».
2. Le premier rendu compile ses ~11 programmes **de façon synchrone** (340 à 420 ms), et `ready` est émis dans ce même rAF.
3. Toujours dans ce rAF, `warmShaders()` soumet ~98 programmes. Le rendu de l'image suivante attend leur compilation : **1 à 2 s figées juste après `ready`**, quand l'écran de chargement a déjà disparu.
4. L'animation V5 (orbite au rAF, lettres et étoiles en animations CSS sur des éléments SVG) et les transmissions (`setTimeout`) tournent sur le fil principal : elles s'arrêtent dès qu'il est bloqué.

Ce n'est donc pas un problème de style ni de logique de l'écran : c'est l'ordonnancement du chargement qui l'empêche d'être peint.

### 6.2 Chronologie du premier démarrage (Lab, vitrine)

| Étape | Réseau local | 4 Mbit/s, 80 ms |
|---|---:|---:|
| HTML reçu / premier affichage (FCP, écran V5) | 14 / 140 ms | 87 / 312 ms |
| `main.ts` exécuté : **70 ms dans `accent()`** (390 appels `getPointAtLength` pour dessiner deux accents fixes du logo) avant de lancer l'import de la route | 30 → 99 | 206 → 281 |
| Morceaux de la route (lab, session, three…, 19 requêtes en parallèle) | 95 → 141 | 279 → 1123 |
| Évaluation des modules, montage du Lab | 141 → 204 | 1123 → 1178 |
| Morceau de la salle `showcase` (3ᵉ niveau de requêtes) | 204 → 208 | 1178 → 1272 |
| … traité seulement à | 235 | **1871** : les vignettes du catalogue démarrent à 1263 et occupent le fil principal pendant que la salle arrive (**+600 ms sur le chemin critique**) |
| Monde + vue (construction de la scène) | 236 → 339 | 1873 → 1949 |
| Premier rendu (compilation synchrone de 11 programmes) | 357 → 777 | 1969 → 2310 |
| Préchauffage soumis, `ready`, écran masqué | 890 / 894 | 2438 / 2443 |
| **Image suivante réellement présentée** | **2291** | **3943** |
| Deux images lentes (programmes du préchauffage) | → 2956 | → 4460 |
| Vignettes du catalogue (tâches de 75 à 320 ms, le joueur conduit déjà) | 2636 → 3608 | 1263 → 4851 |

Transfert total : 380 Ko compressés (three 139 Ko, session 77 Ko, lab 62 Ko, chunk partagé 33 Ko). Sur 4 Mbit/s, environ 0,8 s de réseau incompressible.

### 6.3 Changement de scène et entrée en édition

| Action | Libération + construction | Premier rendu | Programmes recompilés | Figé au total |
|---|---:|---:|---:|---:|
| Vitrine → Portes | ~190 ms + 32 ms | 207 ms | 92 | 1,4 s (+0,2 s) |
| Portes → Vitrine | ~150 ms + 50 ms | 348 ms | 109 | 1,27 s (+0,18 s) |
| Éditer | ~120 ms + 42 ms | 388 ms | 110 | 1,2 s (+0,2 s) |

Chaque fois, un nouveau contexte WebGL : on repart de zéro (point P3).

### 6.4 Améliorations, classées par gain sur le temps perçu

Gains en rendu logiciel. Sur GPU réel, ce qui touche aux shaders (C2, C3, C5, C8) pèse plus lourd.

**C1 — Rendre la main au navigateur avant chaque étape lourde (corrige l'écran invisible).** Une fonction `nextPaint()` (un `requestAnimationFrame`, puis une tâche) attendue après chaque `reportBoot('loading')` et entre les étapes : libération de l'ancienne session, monde + vue, compilation, premier rendu. La carte compacte et l'écran V5 sont alors peints et animés entre les étapes. Le coût total est de deux ou trois images (~50 à 100 ms), en échange d'un retour visuel immédiat. `startSession` devient une suite d'étapes asynchrones, annulable par le jeton de génération que le Lab possède déjà. *Gain : l'écran se voit et vit ; condition de tout le reste.*

**C2 — `ready` seulement après la première image réellement présentée, et préchauffage hors du chemin critique.** Émettre `ready` au rAF qui suit le premier rendu. Lancer le préchauffage (P1 : combinaisons utiles seulement, une par créneau inactif, en attendant chaque `compileAsync`) **après** `ready`. *Gain mesuré : 1 à 2 s de gel en moins juste après la disparition de l'écran (Lab 894 → 2291 ms, Player 572 → 1511 ms aujourd'hui).*

**C3 — Compiler les shaders du premier rendu en asynchrone, avant de dessiner.** `await renderer.compileAsync(scene, camera)` avec le message « Préparation des shaders… ». Quand `KHR_parallel_shader_compile` existe (Chrome sur Windows et macOS en général), la compilation sort du fil principal et l'animation continue. Sans l'extension, le coût reste le même mais l'écran a déjà été peint (C1). *Gain : jusqu'à 340–420 ms de gel en moins, plus sur GPU réel.*

**C4 — Vignettes du catalogue à la demande (P2).** *Gain mesuré : +600 ms retirés du chemin critique sur réseau lent ; ~1 s de saccades en moins pendant les premières secondes de jeu ; un seul contexte WebGL.*

**C5 — Renderer persistant pour la visite (P3).** *Gain mesuré : ~150 à 190 ms de libération en moins et 92 à 110 programmes non recompilés, soit ~1,2 s de gel en moins à chaque changement de scène, station, « Éditer » ou « Jouer », et à chaque lumière modifiée en édition.*

**C6 — Accents du logo V5 précalculés.** Les deux arcs effilés sont une géométrie fixe : écrire leurs `d` en dur dans `index.html` (générés une fois par un script), ou lancer `navigate()` avant `mountBootScreen()`. *Gain mesuré : 70 ms plus tôt pour toutes les requêtes du jeu (davantage sur vieux CPU), et un logo complet dès la première peinture.*

**C7 — Réduire la cascade de requêtes.**
- La salle par défaut (`showcase-room`, 4 Ko) arrive au 3ᵉ niveau de requêtes, après le montage du Lab. La lancer en parallèle de la route (import démarré dès le début de `mount`, ou import statique pour la scène par défaut). *Gain : 1 aller-retour, ~95 ms à 80 ms de latence.*
- Les morceaux de la route ne partent qu'après l'exécution de `main.ts` (2ᵉ niveau). Des `<link rel="modulepreload">` pour la route par défaut, injectés au build (petit plugin `transformIndexHtml` qui lit le manifeste Vite ; à valider avec Vite 8), les feraient partir avec le HTML. *Gain estimé : ~190 ms sur 4 Mbit/s.*
- `pictures` et `focus-panels` sont des niveaux supplémentaires, mais hors du chemin critique : à laisser.

**C8 — Moins de variantes de matériaux.** Le premier rendu compile 11 programmes pour 6 variantes `MeshStandardMaterial` : couleurs par sommet, sans rien, carte + alpha, carte + émission + alpha, carte + couleurs par sommet, instancié. Ramener le kit à 3 variantes (couleurs par sommet partout, carte blanche 1 × 1 quand il n'y en a pas) réduit d'autant le premier rendu **et** chaque combinaison du préchauffage. *Gain estimé : ~4 programmes de moins au premier rendu, ~25 de moins au préchauffage. À vérifier visuellement (couleurs identiques).*

**C9 — Animation d'attente qui survit à un blocage.** Les compilations sans `KHR_parallel_shader_compile` restent indivisibles. Une petite animation qui ne dépend que de `transform` ou `opacity` sur un élément HTML (pas SVG), avec `will-change: transform`, est animée par le compositeur et continue de bouger quand le fil principal est occupé : un balayage de l'écran cathodique du logo, par exemple. Le comportement est connu dans Chromium ; à vérifier dans Firefox, et sans toucher à l'animation V5 approuvée.

**C10 — Visites suivantes.** Les fichiers ont des noms hachés, mais GitHub Pages impose une durée de cache courte (en général 10 min, à vérifier) : ensuite, chaque fichier est revalidé. Un service worker « cache d'abord » limité aux fichiers hachés de `assets/` (sans HTML ni données de sauvegarde) rendrait la deuxième visite quasi instantanée, et utilisable hors ligne. C'est à décider : il faut une stratégie de mise à jour (nouvelle version prise au rechargement suivant) et un test e2e.

**C11 — Poids du JavaScript.** Le chunk `lab` (62 Ko gzip) embarque tous les outils d'édition (P6) ; le plan 2D télécharge Three.js (P5). Le reste du code (three 139 Ko) est déjà découpé raisonnablement. *Gain estimé : ~25 à 30 Ko gzip pour jouer dans le Lab, ~140 Ko pour le plan 2D.*

### 6.5 Effet attendu cumulé (estimation en rendu logiciel)

| Situation | Aujourd'hui | Après C1–C7 |
|---|---|---|
| Premier démarrage, réseau local : jeu utilisable sans gel | ~2,3 s (écran figé dès 0,35 s) | ~0,9 s, écran animé jusqu'au bout |
| Premier démarrage, 4 Mbit/s | ~3,9 s (+0,5 s de saccades) | ~2,2 s |
| Changement de scène, « Éditer » | 1,2 à 1,4 s figé, carte jamais visible | ~0,3 à 0,4 s, carte visible |

Ces estimations additionnent des gains mesurés séparément. Elles seront à remesurer avec `tools/boot-audit.mjs` après chaque lot, puis sur matériel réel.

### 6.6 Tests à ajouter pour ne plus régresser

- e2e « l'écran se voit » : pendant un changement de scène, au moins une image présentée avec `#boot` visible (compteur rAF instrumenté), et aucune image figée de plus de 500 ms entre `loading` et `ready` en rendu logiciel.
- e2e « gel après prêt » : aucune image figée de plus de 300 ms dans les 2 s qui suivent `ready`.
- Budgets : programmes au premier rendu, un seul contexte WebGL avant l'ouverture du catalogue, aucun chunk `three` dans le plan 2D.

### 6.7 Ordre de mise en œuvre proposé

1. **C1 + C2 + C4 + C6** : l'écran de chargement redevient visible et animé, le gel après `ready` disparaît, le chemin critique perd 0,6 s sur réseau lent. Changements localisés, testables en CI.
2. C3 + C7 (premier rendu asynchrone, cascade de requêtes).
3. C5 (renderer persistant, ADR à écrire), puis C8, C11.
4. C9 et C10 : décisions de conception à valider avant d'écrire du code.

## 7. Lot 1 appliqué : C1, C2, C4, C6 (2026-12-02)

Décision : [ADR 0035](adr/0035-ecran-de-chargement-peint-et-prechauffage-progressif.md).

- **C1** : la session laisse passer une image avant son premier rendu. Le Lab affiche « Préparation de la scène… » et attend une image peinte (`nextPaint()`) avant de libérer la scène courante.
- **C2** : `ready` au rappel d'image suivant le premier rendu. Préchauffage progressif (un matériau par image), limité aux combinaisons atteignables (capacités `lamp` et `projector`, images dans les miroirs seulement si la salle a une optique), aucun en édition.
- **C4** : vignettes du catalogue à sa première apparition (`IntersectionObserver`), entrées visibles d'abord, une par image.
- **C6** : accents du logo écrits dans `index.html` par `tools/generate-boot-accents.mjs`.

Mesures (même script, rendu logiciel, vitrine, `main` à `cd06f96` puis la branche) :

| | main | lot 1 |
|---|---:|---:|
| Premier démarrage : plus longue image figée | 1817 ms | 917 ms |
| Premier démarrage : tâches longues cumulées | 2800 ms | 1250 ms |
| Premier démarrage : gel max dans les 3 s après « prêt » | 317 ms | 67 ms |
| Changement de scène : images avec la carte visible | 1 (jamais peinte) | 4 |
| Changement de scène : plus longue image figée | 1600 ms | 467 ms |
| Retour à la vitrine : plus longue image figée | 967 ms | 667 ms |
| « Éditer » : images avec la carte visible | 1 | 3 |
| « Éditer » : plus longue image figée | 1017 ms | 717 ms |

Enregistrement des images réellement produites (screencast) pendant un changement de scène : sur `main`, aucune image ne montre la carte ; avec le lot, la carte « Préparation de la scène… » puis « Validation de la salle… » reste à l'écran au-dessus de la vue assombrie, jusqu'à la nouvelle salle.

Nouvel e2e (`tests/e2e/loading.spec.ts`) : au moins deux images avec la carte visible pendant un changement de scène, aucune vignette rendue en jeu, aucune image figée de plus de 600 ms dans les 2 s après « prêt ».

Restent, dans l'ordre : C3 (premier rendu asynchrone), C7 (cascade de requêtes), C5 (renderer persistant, qui supprimera l'essentiel du gel restant aux changements de scène), C8, C11, puis les décisions C9 et C10.

## 8. Lot 2 appliqué : C3 et C5 ; C7 mesuré et abandonné (2026-12-02)

**C3 — shaders de la première image compilés avant de la dessiner.** `View.stage()` prépare la scène ; `precompile()` compile ses programmes avec `compileAsync`, puis la session dessine. Avec `KHR_parallel_shader_compile` (Chrome sur la plupart des machines), la page reste réactive pendant la compilation, derrière la carte « Préparation des shaders… ». Sans l'extension (rendu logiciel, vieux pilotes), le premier dessin attend encore la liaison. Lier un programme par image a été essayé et mesuré : aucun gain, et une dizaine d'images de plus avant que la salle soit jouable. Envoyer les textures au GPU une par image : aucun gain, « prêt » 0,4 s plus tard. Les deux essais ont été retirés.

`data-robot-model` n'est posé qu'au premier dessin, quand la salle est jouable : les e2e qui attendent ce canevas n'agissent plus pendant la préparation. Les 16 tests à horloge figée font avancer le temps jusque-là (`untilPlayable()`), au démarrage et après chaque changement de salle du Player.

**C5 — moteur de rendu partagé pour la visite** ([ADR 0036](adr/0036-moteur-de-rendu-partage-pour-la-visite.md)). La libération d'une scène passe de 139–295 ms à 6–8 ms. Le nom du GPU et la taille maximale des textures sont lus une seule fois (relus à chaque vue, ils coûtaient ~300 ms d'attente du GPU). Le test d'endurance vérifie la mémoire du contexte : 38 géométries et 12 textures vivantes avant et après 50 changements de salle.

Mesures de bout en bout (rendu logiciel, vitrine, `main` au lot 1 puis lot 2, 2 × 6 changements de scène) :

| | lot 1 | lot 2 |
|---|---:|---:|
| Changement de scène, clic → prêt (médiane) | 669–711 ms | 585–591 ms |
| Changement de scène, plus longue image figée | 417–750 ms | 367–733 ms |
| Premier démarrage, plus longue image figée (2 essais) | 700–767 ms | 500–717 ms |
| Premier démarrage, gel max dans les 3 s après « prêt » | 67 ms | 17–67 ms |

La part qui reste au premier dessin est surtout le rendu lui-même (carte d'ombre du soleil et première passe), très coûteux en rendu logiciel et de l'ordre de quelques millisecondes sur un GPU réel ; à mesurer sur matériel.

**C7 — préchargement des modules du jeu dans le HTML : mesuré, non retenu.** Un script en ligne déclarant des `modulepreload` selon la route a été essayé à 4 Mbit/s et 80 ms de latence :
- déclarés avec le HTML : le code arrive plus tôt, mais le premier affichage de l'écran recule de 240 à 370 ms (bande passante prise à la feuille de style) ;
- en priorité basse : premier affichage +50 ms, « prêt » −80 ms ;
- au premier rappel d'image : premier affichage inchangé, mais seul le morceau de la salle par défaut arrive plus tôt (944 au lieu de 1186 ms), et « prêt » ne gagne que 30 à 100 ms.

Depuis C6, `main.ts` lance les imports du jeu dès ~220 ms : le gain ne justifie pas un plugin de build et une copie de la logique des routes dans le HTML.

Restent : C8 (moins de variantes de matériaux), C11 (outils d'édition et plan 2D sans Three.js), les décisions C9 (animation d'attente sur le compositeur) et C10 (service worker), et la qualification sur matériel réel.

## 9. Chargement selon les besoins du niveau : état et plan (2026-12-02)

Question : un niveau qui n'utilise ni les ombres, ni le projecteur photo, ni les lentilles et miroirs (ou un autre mécanisme coûteux) évite-t-il de charger le code et les ressources correspondants ?

### 9.1 Ce qui est déjà chargé à la demande

Routes (Lab, Player, plan 2D, banc de mesure), une salle par morceau (sauf les salles de présentation, voir 9.2), images des salles, GLB détaillé du robot (sur demande), chargeur et exporteur GLTF, vignettes du catalogue (à son ouverture), reflets d'environnement (profil fluide seulement), masque des lampes (salles avec plan d'étage seulement), écrans de console (salles avec console), contexte audio (premier son). Le kit ne construit que les objets présents dans la salle.

### 9.2 Ce qui est chargé pour tous les niveaux sans être utile à tous

Code (taille compressée estimée par module, build actuel) :

| Famille | Ko gzip | Utile seulement si |
|---|---:|---|
| Outils d'édition du Lab (éditeur, inspecteur, plan, arbre, éclairage, modèles, objectifs) | **59** | on passe en édition |
| Photo, projecteur, optique photo (lots O0–O7) | 15 | la salle a un mécanisme photo, ou le joueur utilise l'appareil |
| Fabrique de tous les objets du kit (`kit/assets.ts`) | 10 | (chaque salle n'en utilise qu'une partie) |
| Plan d'étage (pièces, masque des lampes) | 9 | la salle a un plan d'étage |
| Couches de débogage du Lab | 4 | une couche est cochée |
| Édition 3D dans la session | 4 | édition |
| Consoles AGI-R | 4 | la salle a une console |
| Lasers (traceur) | 3 | la salle a un émetteur de rayon |
| Blocs poussables, ascenseurs, terrain | 3 | ces mécanismes sont présents |
| Vue robot (HUD caméra) | 2 | capacité caméra |
| **Total** | **~114** | sur ~380 Ko de JavaScript compressé au démarrage |

Exemple : la salle simple « Portes et commandes » télécharge **383 Ko**, plus que la vitrine (371 Ko). Toutes les salles de présentation sont regroupées dans un seul morceau (`presentation-maps`, 15 Ko), lentilles et filtres compris.

Exécution (GPU et CPU), à chaque niveau :
- **Ombre du soleil toujours rendue**, même quand le niveau n'a aucune ombre fonctionnelle (le seul indice d'ombre garanti est le spot d'indice, `light.shadows`). Mesuré (§ 5) : sans elle, +37 % d'images en rendu logiciel, et des shaders plus courts à compiler au chargement.
- **Préchauffage des variantes du projecteur** dès que la capacité n'est pas interdite, même dans une salle sans aucun mécanisme photo.
- Les 3 spots de projection (sans mémoire tant qu'ils ne projettent pas) et le patch de shader des projections sont installés dans toutes les vues ; peu coûteux.

### 9.3 Réponse courte

Le chargement est modulaire **par route et par salle**, pas **par mécanisme** : la logique et le rendu de tous les mécanismes sont liés statiquement dans la session (`World` et `View` importent tout). En octets, les mécanismes pèsent peu (~45 Ko gzip). Le plus gros poste inutile pour jouer est l'éditeur du Lab (59 Ko). Le coût le plus important d'un mécanisme non utilisé est **à l'exécution** : ombres décoratives et préchauffage du projecteur.

### 9.4 Plan proposé : « besoins du niveau »

Une fonction pure `levelNeeds(room, capabilities)` (`src/content/`, testée) dit ce que la salle validée utilise : photo (lecteur, indice photo, capteur de projecteur, matrice, écrans de secret visuel, disquettes photo), images optiques (miroir, lentille, séparateur, prisme, filtre), lasers, consoles, plan d'étage, spot d'indice d'ombre, blocs, ascenseurs, terrain, capacités lampe, caméra et projecteur. La session et la vue s'en servent. La logique de validation et de rejeu reste complète.

Lot N1 — exécution (gain principal, risque faible) :
1. Profil éco : aucune ombre décorative si le niveau n'a pas d'indice d'ombre (`shadowMap` désactivé, shaders sans code d'ombre). Le spot d'indice garde la sienne dans tous les profils ; ombres du projecteur seulement pendant une projection. Test de lisibilité des indices obligatoire.
2. Préchauffage : variantes du projecteur seulement si le niveau a un besoin photo (sinon compilées au premier usage de P).
3. `PhotoProjection` créée à la première projection (prévu au lot LS-6).

Lot N2 — téléchargement :
1. Outils d'édition du Lab chargés à la première entrée en édition (C11) : −59 Ko pour jouer.
2. Un morceau par salle de présentation : −10 à −13 Ko par salle.
3. Rendu et HUD de la photo, plan d'étage, consoles, couches de débogage : modules chargés avant la construction de la vue quand le niveau en a besoin, ou au premier usage (couches de débogage), ou en tâche de fond après « prêt » (appareil photo du robot, utilisable partout) : ~30 Ko de moins sur une salle simple.
4. Fabrique du kit découpée par famille d'objets, chargée selon les objets présents : à mesurer avant (10 Ko gzip).

Non proposé pour l'instant : découper la logique de `World` en greffons par mécanisme. Le gain est faible en octets (~20 Ko), et la validation atomique, les instantanés et le rejeu supposent toute la logique présente. Le risque de régression est élevé. À reconsidérer si la campagne ajoute des mécanismes lourds.

Estimation pour une salle simple jouée dans le Lab : ~380 → ~280 Ko de JavaScript compressé. En profil éco sans indice d'ombre, une cadence nettement meilleure (+37 % mesuré sur la vitrine en rendu logiciel) et moins de shaders à compiler au chargement.

## 10. Lots N1 et N2 appliqués (2026-12-02)

Décision : [ADR 0037](adr/0037-chargement-selon-les-besoins-du-niveau.md). Interface inchangée : même DOM au chargement, mêmes boutons et panneaux.

**N1 — exécution.**
- `levelNeeds()` (testée sur les salles de présentation et la vitrine).
- En éco, ni le soleil ni la lampe du robot ne projettent d'ombre : seules restent les ombres demandées par l'auteur.
- Préchauffage du projecteur seulement avec un besoin photo.
- Cartes d'ombre invalidées par lumière (M4).
- Couches de débogage chargées à la première case cochée.

**N2 — téléchargement.**
- Outils d'édition du Lab dans `lab-editing.ts` (46 Ko gzip), chargés au premier usage. Le morceau `lab` passe de 62 à 18 Ko gzip.
- Textes HTML et données du plan séparés de leur code.
- Une station par morceau pour les salles de présentation.
- Peinture 2D des surfaces sans Three.js : le plan 2D passe de 211 à 73 Ko.

Mesures (build statique, rendu logiciel) :

| | main (`cffdd00`) | N1 + N2 |
|---|---:|---:|
| JS compressé, vitrine | 371 Ko | 310 Ko |
| JS compressé, « Portes et commandes » | 383 Ko | 315 Ko |
| JS compressé, Player | 290 Ko | 282 Ko |
| JS compressé, plan 2D | 211 Ko | 73 Ko |
| « Prêt », vitrine, 4 Mbit/s + 80 ms | 1967–2177 ms | 1782–1872 ms |
| « Prêt », plan 2D, 4 Mbit/s + 80 ms | 789–803 ms | 496–509 ms |
| Programmes de shaders au démarrage, « Portes et commandes » | 37 | 20 |
| Ombres en éco, vitrine | soleil | aucune |

En réseau local, le temps jusqu'à « prêt » est inchangé à la variance près. En éco, la cadence est au plafond de 20 img/s dans les deux cas sur cette machine ; le travail GPU retiré (l'ombre du soleil, ~37 % du temps d'image mesuré en § 5) reste à qualifier sur matériel.

Non découpés, mesurés à ~10 Ko gzip au total : rendu des projections photo, écrans de console, masque des lampes, fabrique du kit. Les vues les utilisent pendant leur construction synchrone, y compris lors des reconstructions de l'éditeur : il faudrait un chargement préalable dans tous les chemins de démarrage d'une session, pour un gain faible.
