# 02 — Bibliothèque de techniques Low Resource : rendu

Livrable 12.2, première partie (géométrie, image, lumière, ombres, matériaux, textures). Seconde partie : [02b](02b-bibliotheque-techniques-moteur.md) (requêtes spatiales, signaux, mémoire, fluidité, compilation). Matrice de comparaison : [03](03-matrice-comparative.md).

## 0. Conventions et sources

**Forme d'une fiche.** Origine, principe, formules ou code, coûts (CPU, GPU, mémoire), pour et contre, conditions et modules d'AGI-R, alternatives, test, statut. Les fiches décisives sont complètes ; les autres sont courtes quand une mesure ou une contrainte suffit au verdict. **M** = mesuré dans cette étude ([07](07-mesures.md)), en Node ou en rendu logiciel : un rapport, jamais une qualification. **E** = estimé. Statuts : [README](README.md).

**Numérotation.** T-01 à T-09 géométrie et image ; T-10 à T-19 lumière, ombres, matériaux, textures ; T-20 à T-28 espace et physique ; T-30 à T-37 signaux, optique, mémoire ; T-40 à T-47 animation, fluidité, audio, interfaces ; T-50 à T-59 compilation, export, chargement, profils. Les numéros manquants sont libres.

**Sources.** Lues en entier : S1 (dépôt `mdn/content`), S2 à S5 (code source id Software), S6, S16, S19, S27 (blog V8), S29 (données de compatibilité et registre Khronos), et le code de three r187 installé. Les autres n'ont été consultées que par extraits : elles situent une technique, elles ne prouvent rien pour AGI-R.

| N° | Source |
|---|---|
| S1 | MDN, *WebGL best practices* — https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices |
| S2 | Doom, code source — https://github.com/id-Software/DOOM |
| S3 | Quake, code source (`r_light.c`, `r_surf.c`, `model.c`, `world.c`) — https://github.com/id-Software/Quake |
| S4 | Quake II, code source (`cmodel.c`) — https://github.com/id-Software/Quake-2 |
| S5 | Quake III Arena, code source (`tr_light.c`) — https://github.com/id-Software/Quake-III-Arena |
| S6 | M. Abrash, *Graphics Programming Black Book*, ch. 64, 68, 70 — https://github.com/jagregory/abrash-black-book |
| S7 | Doom Wiki : Reject, Colormap, Visplane overflow — https://doomwiki.org/wiki/Reject ; BLOCKMAP — https://zdoom.org/wiki/BLOCKMAP |
| S8 | F. Sanglard : Doom — https://github.com/fabiensanglard/gebbdoom ; Quake II — https://fabiensanglard.net/quake2/quake2_software_renderer.php ; Build — https://fabiensanglard.net/duke3d/build_engine_internals.php |
| S9 | S. Teller, *Visibility Computations in Densely Occluded Polyhedral Environments*, 1992 — https://www2.eecs.berkeley.edu/Pubs/TechRpts/1992/6250.html |
| S10 | D. Luebke, C. Georges, *Portals and Mirrors*, 1995 — https://articles.tomasparks.name/publications/Luebke1995.pdf |
| S11 | Descent, code source (`RENDER.C`) — https://github.com/videogamepreservation/descent |
| S12 | S. Barrett, rendu de Thief — https://nothings.org/gamedev/thief_rendering.html |
| S13 | A. Gavin, *Making Crash Bandicoot*, 3 — https://all-things-andy-gavin.com/2011/02/04/making-crash-bandicoot-part-3/ |
| S14 | PlayStation : tables d'ordre — https://psx.arthus.net/sdk/Psy-Q/DOCS/TECHNOTE/ordtbl.pdf ; https://pikuma.com/blog/how-to-make-ps1-graphics |
| S15 | Spyro the Dragon — https://www.hardcoregaming101.net/spyro-the-dragon/ |
| S16 | GBATEK (Nintendo DS) — https://github.com/mgba-emu/gbatek |
| S17 | PowerVR, *Do not use discard* — https://docs.imgtec.com/starter-guides/powervr-architecture/html/topics/rules/do-not-use-discard.html ; Arm, Mali performance 5 — https://developer.arm.com/community/arm-community-blogs/b/mobile-graphics-and-gaming-blog/posts/mali-performance-5-an-application-s-performance-responsibilities ; Intel, guide du développeur graphique de 4ᵉ génération — https://www.intel.com/content/dam/develop/external/us/en/documents/4th-gen-core-graphics-dev-guide.pdf |
| S18 | P. Nettle, *S-Buffer FAQ* — https://www.gamedev.net/tutorials/programming/graphics/s-buffer-faq-r668/ |
| S19 | meshoptimizer — https://github.com/zeux/meshoptimizer |
| S20 | J. Mitchell et al., *Shading in Valve's Source Engine*, 2006 — https://advances.realtimerendering.com/s2006/Mitchell-ShadingInValvesSourceEngine.pdf ; Half-Lambert — https://developer.valvesoftware.com/wiki/Half_Lambert ; Ambient cube — https://developer.valvesoftware.com/wiki/Ambient_cube |
| S21 | R. Ramamoorthi, P. Hanrahan, *An Efficient Representation for Irradiance Environment Maps*, 2001 — https://cseweb.ucsd.edu/~ravir/papers/envmap/index.html |
| S22 | C. Schlick, 1994 — https://diglib.eg.org/handle/10.2312/6905 ; J. Blinn, 1977 — https://microsoft.com/en-us/research/wp-content/uploads/1977/01/p192-blinn.pdf |
| S23 | M. Lysenko, *Ambient occlusion for Minecraft-like worlds* — https://0fps.net/2013/07/03/ambient-occlusion-for-minecraft-like-worlds/ |
| S24 | J. Amanatides, A. Woo, *A Fast Voxel Traversal Algorithm for Ray Tracing*, 1987 — https://www.eecs.yorku.ca/~amana/research/grid.pdf |
| S25 | M. Teschner et al., hachage spatial, 2003 — https://cgweb.informatik.uni-freiburg.de/publications/2003_VMV_collisionDetectionHashing.pdf |
| S26 | E. Catto, *Dynamic Bounding Volume Hierarchies*, GDC 2019 — https://box2d.org/files/ErinCatto_DynamicBVH_GDC2019.pdf ; I. Wald, 2007 — https://www.sci.utah.edu/~wald/Publications/2007/ParallelBVHBuild/fastbuild.pdf |
| S27 | V8 : *Elements kinds* — https://v8.dev/blog/elements-kinds ; *Trash talk* — https://v8.dev/blog/trash-talk |
| S28 | SpiderMonkey, ramasse-miettes — https://firefox-source-docs.mozilla.org/js/gc.html |
| S29 | Compatibilité : https://github.com/mdn/browser-compat-data ; https://bugzilla.mozilla.org/show_bug.cgi?id=1328882 ; https://registry.khronos.org/webgl/extensions/EXT_disjoint_timer_query_webgl2/ |
| S30 | Three.js, manuel des matériaux — https://threejs.org/manual/en/materials |
| S32 | T. Sweeney, zones d'Unreal — https://www.zx.net.nz/mirror/unreal.epicgames.com/zones.htm |
| S33 | ericw-tools, `light` — https://ericw-tools.readthedocs.io/en/latest/_sources/light.rst.txt |

**Ce que l'histoire enseigne, en une phrase par époque.** Doom et Quake : ce qui ne bouge pas se calcule à la compilation de la carte, et ce qui change peu se réduit à quelques nombres lus à l'exécution. PlayStation et DS : un budget dur, connu de l'auteur, vaut mieux qu'un système qui s'adapte. Mobiles : le prix est au pixel ; tout ce qui peut monter au sommet ou à la cuisson doit y monter. Navigateur moderne : ne jamais attendre le GPU, compter les programmes, se méfier des extensions que Firefox n'a pas.

## A. Géométrie, visibilité, image (T-01 à T-09)

### T-01 — Faces cachées entre objets voisins — ABSENT ; DEFER

- **Origine.** Suppression des surfaces cachées à la compilation : BSP de Quake (S6), « occlusion et tri parfaits, sans coût à l'exécution » de Crash Bandicoot (S13).
- **État.** Fait à l'intérieur de chaque objet du kit (`hiddenTriangles`, ADR 0058) ; pas entre un meuble et le mur qu'il touche.
- **Coûts.** `hiddenTriangles` vaut déjà 7 à 29 ms par salle, 85 % du maillage du kit ; l'étendre aux paires d'objets multiplie ce temps. Gain : des triangles jamais visibles, donc du temps de sommet et de découpe, pas de pixels.
- **Verdict.** Le temps est dans les pixels. À rouvrir si une salle dépasse 20 000 triangles.

### T-02 — Ordre de dessin contre le surdessin — PROPOSÉ ; à mesurer (LX-11)

- **Origine.** Trier d'avant en arrière pour que le test de profondeur rejette tôt (S17) ; `meshopt_optimizeOverdraw` (S19).
- **Constat.** Three.js trie les objets opaques par distance de leur centre ; les lots statiques ont tous pour centre celui de la salle : leur ordre est arbitraire. La coque (sol, murs, plafond) peut être dessinée avant le mobilier, qui la recouvre ensuite.
- **Principe.** `renderOrder` croissant : objets mobiles et mobilier d'abord, coque en dernier. Aucun changement de géométrie.
- **Coût.** Nul. Gain (**H**) : jusqu'à la part d'écran couverte par le mobilier, payée aujourd'hui deux fois.
- **Annexe.** Les marquages utilisent `alphaTest` (un `discard`) : sans importance sur un GPU de bureau, à surveiller si un jour une puce à tuiles est visée (S17).

### T-03 — Géométrie de profondeur dédiée aux ombres — PROPOSÉ ; DEFER

- **Origine.** `meshopt_generateShadowIndexBuffer` : index sur les positions seules, une boîte passe de 24 à 8 sommets dans la passe d'ombre (S19).
- **Verdict.** Les cartes d'ombre sont en cache et redessinées sur invalidation ; le coût de sommet d'une passe d'ombre n'apparaît dans aucune mesure. À rouvrir si T-16 montre des passes d'ombre fréquentes.

### T-04 — Index et attributs compacts — PARTIEL ; DEFER, sauf pour les attributs cuits

- **État.** Kit non indexé, `Float32` partout ; modèles de l'atelier Meshs indexés.
- **Verdict.** Moins de 1 Mo de géométrie par salle : rien à gagner en mémoire ni en débit. **Exception retenue** : tout attribut ajouté par T-11 doit être en `Uint8` normalisé (3 octets au lieu de 12), sinon la cuisson triple le poids des sommets.

### T-05 — Redessin sensible à la visibilité — PROPOSÉ ; KEEP (avec T-44)

- **Origine.** Rendu à la demande, déjà en service (ADR 0052) ; rectangles sales des interfaces 2D.
- **Constat.** Un tapis roulant, une caméra balayante, un clip en boucle forcent une image complète à chaque échéance, même hors champ.
- **Principe.** Chaque élément à mouvement continu porte une sphère englobante ; s'il est hors du tronc de vue et qu'aucune révision de logique ni de pose n'a bougé, l'image n'est pas refaite.

```ts
const ambientVisible = animated.some(item => frustum.intersectsSphere(item.bounds));
const redraw = logic !== lastLogic || pose !== lastPose || (ambient !== lastAmbient && ambientVisible);
```

- **Coûts.** Un test de sphère par élément animé (une poignée), par échéance.
- **Limite.** Un tapis visible continue de coûter une image complète. Le redessin d'un seul rectangle (ciseaux) demande de conserver l'image précédente et de savoir que ni ombre ni reflet ne sort du rectangle : **DEFER**. Variante simple à essayer : cadence d'ambiance réduite (10 img/s) quand seul un élément d'ambiance bouge.
- **Modules.** `apps/session.ts`, `rendering/view.ts`, `rendering/animation/*`.

### T-06 — Portails, ensembles de visibilité, zones — ABSENT ; REJECT pour le rendu

- **Origine.** PVS de Quake (jusqu'à dix fois de surdessin évité, S6, S9) ; portails et miroirs (S10) ; Descent (S11) ; zones d'Unreal (S32) ; portails de zone de Quake II, remplissage du graphe des pièces à chaque ouverture de porte (`FloodAreaConnections`, S4).
- **Verdict.** Une seule salle est chargée et dessinée, 80 appels au plus. Avec une pièce visible, un portail ne retire rien. Le masque de pièce remplit déjà, pour la lumière, le rôle des portails de zone.
- **Fait qui rouvrirait.** Des niveaux de plusieurs salles affichées ensemble : alors le remplissage de Quake II (un entier par pièce, recalculé quand une porte change) serait la première chose à écrire, avant tout PVS.

### T-07 — Niveaux de détail, imposteurs, double niveau — ABSENT ; REJECT

- **Origine.** Spyro (deux versions du niveau, lointain en aplats, S15).
- **Verdict.** Pas de lointain dans une salle fermée ; un asset est plafonné à 600 triangles.

### T-08 — Instances et fusion des modèles importés — ABSENT ; DEFER

- **État (branche Meshs).** Un modèle importé est cloné par entité : géométries et matériaux partagés, un jeu de `Mesh` par instance, jamais fusionné dans les lots statiques.
- **Verdict.** La fusion du corps des mécanismes a déjà été mesurée (appels −8 à −16 %, aucun temps en baisse, D26). `BatchedMesh` ne réduit pas les appels sur Firefox, qui n'a pas `WEBGL_multi_draw` (S29).
- **Fait qui rouvrirait.** Plus de 150 appels par image dans une salle livrée, ou une mesure sur pilote réel montrant un coût par appel supérieur à 30 µs.

### T-09 — Moins de pixels : échelle de rendu — EXISTANT ; KEEP, premier levier

- **Origine.** Tampon de dessin plus petit que sa taille d'affichage (S1) ; consoles à 240 lignes.
- **État.** Échelle 0,65 en Éco, plafond 1920×1080, résolution adaptative en option (ADR 0048).
- **Mesure (M, rendu logiciel).** De 1280×720 à 832×468 (42 % des pixels), le temps d'image passe à 43 à 49 % selon le chemin de lumière : le coût suit le nombre de pixels, avec une petite part fixe.
- **À retenir.** Aucune autre technique de cette bibliothèque n'approche ce rapport. Tout gain par pixel (T-11) se **multiplie** avec lui ; il ne le remplace pas.

## B. Lumière, ombres, matériaux, textures (T-10 à T-19)

### T-10 — Ambiance par hémisphère et harmoniques sphériques — EXISTANT ; KEEP

- **Origine.** Irradiance en 9 coefficients (S21) ; cube d'ambiance de Valve, 6 couleurs (S20).
- **État.** `HemisphereLight` + une `LightProbe` portant trois soleils à 120° (ADR 0018) : trois lumières directionnelles pour le prix d'une évaluation par pixel.
- **Lien avec T-11.** L'ambiance ne dépend que de la normale : pour le décor fixe, elle peut être cuite avec le reste (`mix(sol, ciel, 0,5·N.y + 0,5)`, formule F03 du cahier). Dans le banc, c'est ce que font les variantes cuites.

### T-11 — Lumière fixe cuite par sommet, à styles commutables, avec l'occlusion de la logique — PROTOTYPE (coût par pixel), PROPOSÉ (cuisson) ; KEEP, priorité 1

- **Origine.** Styles de lumière de Quake : chaque face porte jusqu'à 4 cartes de lumière, une par style ; à l'exécution `lumière = Σ carte[i] · échelle[style[i]]` (`r_surf.c`, `MAXLIGHTMAPS = 4`, S3). Une lampe s'allume, s'éteint ou clignote en changeant **un nombre**, sans recalcul. Éclairage au sommet recommandé par MDN (S1).
- **Ce qui existe.** 8 lampes de salle au sommet (ADR 0056), recalculées à chaque image, **sans occlusion** ; 2, 3 ou 6 autres lampes au pixel selon le profil. La logique, elle, compte les obstacles (`World.obstruction`) : l'image éclaire derrière un meuble un capteur que la logique dit dans l'ombre.
- **Principe.** Pour le décor fixe, déjà découpé à 0,5 m :
  1. regrouper les lampes par commande (même signal, même état) : un **groupe** ;
  2. pour chaque sommet et chaque groupe, sommer la contribution des lampes du groupe, multipliée par leur **visibilité** depuis ce sommet ;
  3. ranger les groupes permanents dans `agiBase`, les groupes commutables dans `agiS0` à `agiS3` ;
  4. à l'exécution, le sommet calcule `base + Σ poids[i] · S[i]` ; un changement d'état écrit un poids.
- **Formules.** Contribution d'une lampe `k` au sommet `p` de normale `N` :

  `c_k(p) = couleur_k · intensité_k · max(N·L, 0) · fenêtre(d) · cône(θ) · V_k(p)`

  avec `fenêtre` et `cône` **identiques** à ceux du shader actuel (`fixed-lights.ts:113-135`, portés en TypeScript) pour que l'image soit la même quand rien n'occulte ; `V_k(p) = 1` si `obstruction(lampe_k, p + ε·N) = 1`, sinon `0`, `ε` ≈ 2 cm pour ne pas buter sur la surface elle-même. Variante douce : moyenne de `V` sur quelques points autour du sommet.
- **Code.** Cuisson :

```ts
for (const lot of staticLots) for (let v = 0; v < lot.count; v++) {
  for (const lamp of lampsInRange(v)) {                 // portée d'abord : la plupart sont écartées
    const light = shade(lamp, position(v), normal(v));  // même formule que le shader actuel
    if (light <= 0) continue;
    if (grid.obstruction(lamp.position, lifted(v)) < 1) continue;   // T-21, parité avec World.obstruction
    add(lamp.group === PERMANENT ? base : style[lot.slot(lamp.group)], v, lamp.color, light);
  }
}
```

  Sommet (ajout par `onBeforeCompile`, comme aujourd'hui) :

```glsl
attribute vec3 agiBase, agiS0, agiS1, agiS2, agiS3;   // Uint8 normalisés, échelle 2
uniform vec4 agiWeights;
varying vec3 vAgiBaked;
// …
vAgiBaked = 2.0 * (agiBase + agiWeights.x * agiS0 + agiWeights.y * agiS1 + agiWeights.z * agiS2 + agiWeights.w * agiS3);
```

  Fragment : `vAgiBaked` s'ajoute à la lumière diffuse, à la place de `vAgiFixed`.
- **Mesure du coût par pixel (M, rendu logiciel, [07 § 5](07-mesures.md)).** Scène synthétique, tout l'écran couvert, temps relatif à « Standard + 3 lampes au pixel » :

| Chemin | 1280×720 | 832×468 |
|---|---|---|
| Standard, 6 lampes au pixel (budget Qualité) | 1,31 | 1,28 |
| Standard, 3 lampes (Normal) | 1,00 (71,9 ms) | 1,00 (35,4 ms) |
| Standard, 2 lampes (Éco) | 0,92 | 0,90 |
| Standard, 0 lampe | 0,74 | 0,64 |
| **Standard + lumière cuite à styles + 1 lampe au pixel** | **0,79** | **0,72** |
| Lambert + lumière cuite à styles + 1 lampe au pixel | 0,74 | 0,59 |
| Sans éclairage au pixel, lumière cuite, 4 styles commutés à chaque image | 0,54 | 0,47 |
| Sans éclairage au pixel, lumière cuite, un seul attribut | 0,55 | 0,48 |

  Lecture : une lampe au pixel coûte ≈ 7 ms à 1280×720 dans ce rendu logiciel ; quatre styles commutables ne coûtent **rien de mesurable** de plus qu'une couleur de sommet ; garder le matériau actuel et une lampe mobile au pixel rend 21 à 28 % par rapport au budget Normal, 40 à 44 % par rapport au budget Qualité. Écart entre passes : 4 à 28 % ; seuls les écarts supérieurs à 15 % sont à retenir.
- **Coûts.** GPU : aucune lecture de texture ajoutée, une somme de quatre attributs par sommet. Mémoire : 5 attributs de 4 octets, soit 20 octets par sommet, ≈ 0,56 Mo pour 28 000 sommets (**E**). CPU : cuisson ≈ 224 000 rayons dans la plus grande salle, ≈ 0,1 s avec la grille de T-21 contre ≈ 0,7 s sans (**E**) ; quelques millisecondes dans la salle médiane (9 boîtes opaques).
- **Pour.** Les lampes de salle quittent le budget par pixel ; l'image montre enfin l'ombre que la logique calcule ; les lampes fixes projettent une ombre douce sans carte d'ombre ; le nombre de programmes ne dépend plus du nombre de lampes allumées ; des lampes animées deviennent gratuites (T-59).
- **Contre.** Résolution de l'ombre = pas de découpe (0,5 m) : une cloison plus fine que le pas peut laisser fuir la lumière ; 8 bits par canal : risque de bandes dans les zones sombres (remède à essayer : ranger la racine carrée, élever au carré au sommet) ; plafond de groupes par lot ; les objets mobiles ne sont pas cuits ; un `onBeforeCompile` de plus lié au texte de Three.js.
- **Plafond de groupes.** 4 vient de Quake, pas de WebGL : WebGL 2 garantit 16 attributs de sommet, le décor en utilise 5. Les lots statiques couvrant toute la salle, le plafond s'entend **par salle** tant que les lots ne sont pas découpés par pièce (le masque de pièce donne cette partition). Combien de salles livrées dépassent 4 groupes commutables n'a pas été compté : c'est la première tâche de LX-01.
- **Occulteurs mobiles.** Portes et panneaux : recuire, sur changement d'état, les seules lampes dont la portée touche la boîte balayée, et les seuls sommets à portée ; étaler sur plusieurs images. Blocs poussés et robot : hors cuisson, comme aujourd'hui (ombres de contact).
- **Compatibilité.** Vue seule. La logique ne lit rien de cuit. Chemin actuel conservé par défaut et en secours ([04 § 6](04-architecture-cible.md)).
- **Alternatives.** Lightmaps en texture (rejetées, ADR 0056) ; statu quo ; occlusion par carte d'ombre pour chaque lampe (coût par pixel, déjà plafonné par le budget).
- **Test.** LX-01. Statut : le coût par pixel est **TESTÉ CI** ; la cuisson, l'occlusion et l'image dans le moteur sont **PROPOSÉES** ; rien n'est qualifié sur matériel.

### T-12 — Occlusion ambiante cuite par sommet — PROPOSÉ ; KEEP en option de T-11

- **Origine.** Occlusion par sommet des mondes en cubes : `(côté1 && côté2) ? 0 : 3 − (côté1 + côté2 + coin)`, et retournement de la diagonale du quad pour éviter l'anisotropie (S23) ; formule F31 du cahier.
- **Principe pour un décor quelconque.** `AO(p) = 1 − (1/n) Σ touche(p, ω_i, r)` sur `n` = 8 à 16 directions de l'hémisphère, rayon court (`r` ≈ 0,5 m), par la grille de T-21 ; multiplie le seul terme d'ambiance de `agiBase`.
- **Coûts.** Zéro par pixel, zéro attribut de plus. Cuisson ≈ 336 000 rayons courts, ≈ 0,15 s dans la plus grande salle (**E**).
- **Risque.** Assombrir une surface qui porte un indice : plancher à 0,6, et test de lisibilité.

### T-13 — Grille de lumière pour les objets mobiles — PROPOSÉ ; DEFER

- **Origine.** Quake III : grille de pas 64 × 64 × 128, 8 octets par point (ambiante, dirigée, direction), interpolation des 8 voisins, points dans les murs exclus (`tr_light.c`, S5).
- **Verdict.** Les objets mobiles gardent les lampes au sommet actuelles : ils sont peu nombreux et petits à l'écran. À rouvrir si, T-11 faite, la différence d'éclairage entre un bloc mobile et le sol cuit se voit.

### T-14 — Lambert adouci (Half-Lambert, éclairage enveloppant) — PROPOSÉ ; option de cuisson

- **Origine.** `(0,5·N·L + 0,5)²` (Valve, S20) ; formules F02 et F04 du cahier.
- **Intérêt ici.** Dans une cuisson, la formule est libre et gratuite. Un terme enveloppant atténue la marche d'escalier d'un éclairage échantillonné tous les 0,5 m. Non physique : à régler à l'œil, une fois, dans LX-01.

### T-15 — Cartes d'ombre en cache, une lecture par pixel — EXISTANT ; KEEP

- `autoUpdate = false`, une lecture en Éco et Normal (ADR 0046, +32 à +48 % mesurés), 5 Hz pour un bloc poussé (ADR 0086). Rien à ajouter, sauf T-16.

### T-16 — Invalidation d'ombre par lampe touchée — PROPOSÉ ; KEEP (LX-05)

- **Constat.** Une porte ou un objet qui bouge marque **toutes** les cartes ; une lampe ponctuelle redessine six faces.
- **Principe.** `sale(lampe) ⇔ distance(lampe, boîte balayée)² ≤ portée²` ; les autres gardent leur carte. Le test existe pour les blocs poussés (`pushed-shadows.ts`).
- **Coûts.** Un test sphère-boîte par lampe à ombre (3 au plus) et par mouvement. Gain : proportionnel aux lampes épargnées ; nul dans une salle à une seule ombre.
- **Risque.** Ombre périmée si la boîte est celle de l'état final et non du balayage.

### T-17 — Matériau plus simple pour les surfaces mates — TESTÉ CI, résultats contradictoires ; à trancher sur matériel (LX-12)

- **Origine.** Lambert et Blinn-Phong (S22) ; choix de matériau du manuel de Three.js (S30).
- **Fait vérifié.** Dans three r187, `MeshLambertMaterial` éclaire **par fragment** (`meshlambert.glsl.js:106`) ; le manuel qui le dit « par sommet » est périmé. Il n'existe donc pas, dans Three.js, de matériau éclairé au sommet prêt à l'emploi.
- **Mesures.** Dans le moteur, Lambert pour les surfaces mates : +1 % (E4, docs/engine/26). Ici, scène synthétique, 3 lampes : Lambert 0,77 à 0,83 du temps de Standard, Phong 0,88 à 1,01, avec un écart entre passes de 9 à 28 % (**M**). Les deux mesures ne se contredisent pas forcément : E4 ne changeait qu'une partie des surfaces, sous ombres et masque de pièce.
- **Verdict.** Le rendu logiciel ne permet pas de conclure. Le gain, s'il existe, est moindre que celui de T-11 et change l'apparence. Après LX-08.

### T-18 — Textures : formats, mipmaps, repeinte — PARTIEL ; KEEP pour deux points, REJECT pour le reste

- **État.** Procédurales 256² en RGBA8, mipmaps générés, ni atlas ni compression ; 3 à 31 Mio estimés.
- **À faire.** (a) Pas de mipmaps sur les textures repeintes (écran de console, diapositives 512²) : chaque repeinte régénère toute la chaîne ; (b) peindre une fois par visite (T-51).
- **Rejeté.** KTX2 et formats compressés (textures générées par le code, D13) ; atlas (≤ 80 appels) ; palettes et tables de couleurs à la Doom (S7) : une lecture de texture dépendante de plus par pixel ; textures à un canal : MDN signale que la luminance peut être stockée en RGBA8 et que RGB8 est lent, le cas R8 n'est pas documenté (S1) — non mesuré.

### T-19 — Ombres de contact analytiques — EXISTANT ; KEEP

- **Origine.** Ombre planaire (Blinn 1988) ; ombres « blob » des consoles 32 bits.
- **État.** Rectangle arrondi par distance signée, un appel pour tous les patchs fixes (ADR 0076).
- **Lien avec T-11.** L'occlusion cuite ajoute l'ombre portée grossière des lampes fixes ; l'ombre de contact garde l'ancrage fin des objets. Les deux se complètent et ne se doublent pas si la cuisson ignore les objets mobiles.
