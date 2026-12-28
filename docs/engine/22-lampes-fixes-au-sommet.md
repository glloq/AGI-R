# 22 — Lampes sans ombre éclairées au sommet (LO-8)

> **Depuis le 2026-12-23 (LUMIERE-3, [docs/170](../170-lumieres-par-piece.md), ADR 0242)** : 16 lampes à la fois au lieu de 8, et les lampes de pièce sans ombre passent par ce chemin dans **tous** les profils, avec une loi plus douce. Les chiffres ci-dessous datent d'avant.

> **Depuis le 2026-12-28 ([docs/209](../209-lampes-sans-limite.md), ADR 0281)** : plus de limite de nombre ni de places qui suivent le robot ; les lampes sont dans une table rangée par pièce, et chaque sommet ne lit que celles de la sienne.

État : **implémenté et testé** (unitaire et navigateur). Cadence en rendu logiciel : **aucun changement établi** (écarts dans le bruit, voir § 6). Économie par pixel sur carte graphique : **NON MESURÉE**. Décision : [ADR 0056](../adr/0056-lampes-fixes-au-sommet.md). Applique le § 4 de l'[ADR 0045](../adr/0045-budget-lumiere-complet-et-lumieres-fixes.md) (lumières fixes déduites par le moteur) et remplace les propositions B5 et B6 de [docs/38](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/38-audit-eclairage-ombres.md) par une forme plus simple, sans précalcul.

Scène de qualification : `?page=studio&scene=lumieres` (sept lampes dont un spot d'indice), à voir dans les trois profils. Scènes de mesure : `lumieres`, `hauteurs`, `showcase`, `demo`, `lighting`.

## 1. Ce que cela fait

Avant ce lot, une lampe de salle était toujours une lumière du moteur de rendu, calculée à chaque pixel avec son reflet. Le budget de docs/03 en autorise 1 en « Économique » et 2 en « Normal » à côté de la lampe du robot : **les autres lampes étaient éteintes**, leur luminaire restant seul allumé. La scène `lumieres` ouvrait dans le noir en « Économique » ; `hauteurs` perdait deux lampes sur quatre en « Normal ».

Une lampe **sans ombre** ne déplace rien à l'écran quand un objet bouge. Elle n'a donc pas besoin d'un créneau du budget par pixel : sa lumière diffuse est maintenant calculée **aux sommets** des triangles et interpolée. Jusqu'à **8 lampes** s'allument ainsi, dans tous les profils, en plus du budget de docs/03.

- Aucun nouveau champ pour l'auteur : le moteur classe les lampes d'après leurs paramètres (ADR 0045 § 4).
- Aucune donnée cuite : rien à calculer au chargement, rien à invalider quand une lampe change.
- Allumer, éteindre ou changer la lampe qui occupe une place n'écrit que des uniformes : **aucun shader n'est compilé en jeu** (testé).
- Les objets mobiles et le robot reçoivent la même lumière que le décor, là où ils se trouvent.
- La logique (capteurs de lumière, révélations, optique) est inchangée : elle reste géométrique et ignore ce classement. Aucun fichier de `src/runtime` n'est modifié.

## 2. Règle par profil

`planLights` (`src/content/light-budget.ts`), dans l'ordre des lampes de la salle :

| Lampe | Économique | Normal | Qualité |
|---|---|---|---|
| Spot d'indice (spot avec `shadows`) | Par pixel, avec ombre | Par pixel, avec ombre | Par pixel, avec ombre |
| Lampe avec `shadows` | Par pixel tant qu'il reste un créneau (1 lampe de salle), ombre s'il reste une carte ; sinon au sommet | Idem (2 lampes de salle) | Idem (5 lampes de salle) |
| Lampe sans ombre | **Au sommet** | **Au sommet** | Par pixel dans le budget (elle garde son reflet) ; **au sommet** au-delà |
| Au-delà de 8 lampes au sommet | Luminaire seul | Luminaire seul | Luminaire seul |

- Les créneaux par pixel sont ceux de docs/03 (2, 3 et 6 lumières dynamiques, lampe du robot comprise). Les lampes sans ombre ne les prennent plus en « Économique » et « Normal » : une lampe à ombre posée après elles dans la salle garde donc son ombre.
- Les 8 places **suivent le robot** (`followPlan`) : sa pièce d'abord, puis les lampes les plus proches. Le nombre de places ne change jamais, donc rien n'est recompilé.
- ~~`FIXED_LIGHTS = 8` est le même dans tous les profils.~~ Retiré avec les places qui suivent le robot (docs/209).
- **Vue d'édition** : le plan d'avant est gardé (toutes les lampes au budget par pixel, les autres à leur seul luminaire). L'éditeur garde chaque objet séparé pour pouvoir le sélectionner : ses grandes faces ne sont pas découpées, et un éclairage au sommet y serait faux (§ 3). L'auteur voit le plan du jeu dans le panneau « Sources lumineuses » et dans l'onglet « Moteur », et le rendu réel en « Tester ».

## 3. Comment

**Shader.** Chaque matériau éclairé (standard, Lambert, Phong) reçoit un correctif (`patchFixedLights`, même méthode que le masque des pièces) : le shader de sommet boucle sur les lampes allumées de la table et écrit leur somme dans une variable interpolée ; le shader de fragment l'ajoute à la lumière diffuse directe, multipliée par l'albédo. La table (position, couleur × intensité, portée, cône, axe, pièce) est partagée par tous les matériaux d'une vue et réécrite avant chaque rendu qui en a besoin.

**Mêmes formules que le moteur de rendu** (`lights_pars_begin` de Three.js r187), pour qu'une lampe ne change pas d'aspect en changeant de chemin :

- atténuation : `1 / max(d^1,2 ; 0,01)`, puis fenêtre de portée `saturate(1 − (d / portée)⁴)²` ;
- spot : `smoothstep(cos(angle), cos(angle × 0,65), cos θ)` ;
- diffus de Lambert (`albédo / π`), comme `BRDF_Lambert`.

Ce qui manque par construction : le reflet spéculaire et l'ombre portée de ces lampes.

**Découpe du décor.** Un mur est fait de deux triangles : éclairé aux sommets, il ne connaîtrait que ses quatre coins. `subdivide` (`src/rendering/subdivide.ts`, pur) découpe donc les grandes faces planes des lots statiques en cellules d'au plus **0,5 m** (`FIXED_GRID`).

- Seules les faces qu'une lampe **regarde et atteint** sont découpées (`reachedByLamps` : la lampe est devant le plan de la face et à portée de sa sphère englobante). Les autres gardent leurs deux triangles.
- Le décor n'est découpé que dans un profil qui a des lampes au sommet. Un changement de profil qui fait apparaître ou disparaître ce besoin reconstruit les lots statiques (jamais en cours d'image, jamais à cause d'un interrupteur).
- Les points du bord d'une face sont calculés à partir des deux coins de leur arête, pris dans un ordre fixe : deux faces voisines d'une boîte reçoivent des points égaux au bit près, aucune fissure ne s'ouvre (testé).
- Au plus 48 cellules le long d'une arête.

**Pièce d'une cellule.** Dans une salle à plan, une lampe n'éclaire que sa pièce (masque des pièces, [ADR 0022](../adr/0022-lampes-limitees-a-leur-piece.md)). Lue au sommet, la pièce est fausse pour un sommet posé sur l'axe d'un mur mitoyen : il n'appartient à aucune pièce, ou à la voisine, et la première cellule du mur d'à côté s'allumait (mesuré : +0,07 de luminance sur une cellule de la pièce voisine, § 6). Chaque sommet du décor découpé porte donc le vecteur vers le **centre de sa cellule** (attribut `agiFixedCell`) et c'est là que la pièce est lue. Les maillages sans cet attribut (objets mobiles, robot) lisent leur pièce au sommet.

## 4. Diagnostic et outils d'auteur

| Où | Ce qui est montré |
|---|---|
| Canevas, attribut `data-fixed-lights` | Lampes au sommet du plan en cours |
| Canevas, attribut `data-lights-culled` | Lampes laissées à leur seul luminaire |
| Panneau « Sources lumineuses » | Par profil : « · N lampe(s) éclairée(s) au sommet, sans reflet ni ombre », « · N lampe(s) réduite(s) à leur luminaire » |
| Onglet « Moteur » du niveau | Par profil : lampes calculées par pixel, lampes au sommet hors budget, lampes gardant leur seul luminaire ; mêmes lignes pour la vue en cours |
| Manifeste du niveau (version **2**) | `fixedLights` par profil ; l'alerte des lampes en trop dit que 8 lampes éclairent à la fois hors du budget par pixel et qu'elles suivent le robot |

## 5. Fichiers

| Fichier | Rôle |
|---|---|
| `src/content/light-budget.ts` | Plan par profil (`fixed`), option `fixedPath` |
| `src/rendering/fixed-lights.ts` | Table d'uniformes, shader, `reachedByLamps`, attribut `agiFixedCell` |
| `src/rendering/subdivide.ts` | Découpe des grandes faces, centre de cellule (pur) |
| `src/rendering/kit/scene.ts` | `buildStatic(entities, grid?)` : lots statiques découpés |
| `src/rendering/room-lights.ts` | Lampes au sommet d'une salle, écriture de la table, `fixable` |
| `src/rendering/view.ts` | Préparation avant chaque rendu, reconstruction des lots au changement de profil, vue d'édition |
| `src/content/level-manifest.ts` | Manifeste v2 : `fixedLights` par profil |
| `src/apps/level-engine-tab.ts`, `src/apps/lighting-panel.ts` | Lignes de l'onglet « Moteur » et du panneau « Sources lumineuses » |
| `tests/fixed-lights.test.ts`, `tests/subdivide.test.ts` | 15 et 7 tests unitaires |
| `tests/e2e/agir-studio.spec.ts` | 2 tests navigateur nouveaux, 1 adapté |

## 6. Mesures

`tools/engine-audit/draw-calls.mjs`, vue 1280×720, le robot tourne sur place 6 s, deux passes **alternées** entre la construction d'avant (`05d5e62`) et la variante, Chromium sans tête et SwiftShader : **NON QUALIFIÉ**. Deux constructions identiques ont différé jusqu'à 7 % sur ces passes ; un écart sous 15 % n'est pas établi (D18). Données : `data/draw-calls-lo8*.json`.

### 6.1 Ce que le lot change à l'image (exact)

Plan des lampes de salle, lampe du robot non comptée (`planLights` sur les données des scènes) :

| Scène | Lampes | Profil | Avant : par pixel / éteintes | Après : par pixel / au sommet / éteintes |
|---|---|---|---|---|
| `lumieres` et `lighting` (même salle, deux départs) | 7, dont 1 spot d'indice | Économique | 1 / **6** : salle noire à l'ouverture | 1 / 6 / 0 |
| | | Normal | 2 / **5** | 1 / 6 / 0 |
| | | Qualité | 5 / **2** | 5 / 2 / 0 |
| `hauteurs` | 4 | Économique | 1 / **3** | 0 / 4 / 0 |
| | | Normal | 2 / **2** | 0 / 4 / 0 |
| | | Qualité | 4 / 0 | 4 / 0 / 0 (inchangé) |
| `showcase`, `demo` | 2 | Économique | 1 / **1** | 0 / 2 / 0 |
| | | Normal | 2 / 0 | 0 / 2 / 0 |
| | | Qualité | 2 / 0 | 2 / 0 / 0 (inchangé) |

Dans toutes les scènes livrées et tous les profils, plus aucune lampe n'est réduite à son luminaire. Aucune scène livrée n'a de lampe à ombre autre que le spot d'indice.

### 6.2 Borne haute : lampes sans ombre simplement retirées

Ce que coûtent aujourd'hui ces lampes par pixel, donc le plus que le lot pouvait rendre (images par seconde, moyenne de deux passes) :

| Scène | Normal | Qualité |
|---|---|---|
| `lumieres` | 14,2 → 17,2 (+21 %) | 7,4 → 9,5 (+28 %) |
| `hauteurs` | 13,5 → 16,9 (+25 %) | 7,3 → 8,7 (+18 %) |
| `showcase` | 13,6 → 16,6 (+22 %) | 7,1 → 7,8 (+9 %) |
| `demo` | 15,9 → 19,1 (+20 %) | 9,1 → 10,7 (+17 %) |
| `lighting` | 16,0 → 17,3 (+8 %) | 8,0 → 9,7 (+21 %) |

« Économique » est plafonné à 20 images par seconde et les tient déjà : rien à y gagner en cadence.

### 6.3 Variantes essayées

| Variante | Normal | Qualité | Suite |
|---|---|---|---|
| Diffus des 8 lampes **par pixel**, sans reflet | −31 à −38 % | −3 à −21 % | **Écartée** : plus chère que les lumières du moteur qu'elle remplace |
| Au sommet, **sans découpe** | +14, +10, +18, +13, +1 % | −2 à +2 % | **Écartée** : sols et murs perdent leurs taches de lumière (deux triangles par face) |
| Au sommet, tout le décor découpé à 0,5 m | +9, +2, +2, +8, −3 % | −3 à −13 % | **Écartée** : 742 → 6 110 triangles par image sur `lumieres`, 1 957 → 15 704 sur `hauteurs` ; le gain part dans les sommets |
| Au sommet, découpe des seules faces atteintes, dans les seuls profils concernés | Tableau 6.4 | Tableau 6.4 | **Gardée** |

### 6.4 État final

Construction finale (pièce lue au centre de la cellule), images par seconde des deux passes, triangles et script par image en moyenne. Données : `data/draw-calls-lo8e-*.json`.

| Scène | Profil | Avant | Après | Écart | Triangles par image | Script par image (ms) |
|---|---|---|---|---|---|---|
| `lumieres` | Économique | 19,92 · 19,80 | 19,90 · 19,94 | 0 % | 706 → 3 164 | 1,76 → 1,81 |
| | Normal | 14,13 · 14,23 | 13,67 · 13,48 | −4 % | 790 → 3 296 | 1,89 → 2,09 |
| | Qualité | 7,37 · 7,44 | 6,66 · 6,88 | −9 % | 989 → 4 023 | 2,31 → 2,52 |
| `hauteurs` | Économique | 19,64 · 19,81 | 19,77 · 19,56 | 0 % | 1 806 → 7 116 | 1,67 → 1,80 |
| | Normal | 13,23 · 13,00 | 14,25 · 13,31 | +5 % | 2 472 → 9 308 | 2,28 → 2,30 |
| | Qualité (plan inchangé) | 6,72 · 6,87 | 6,62 · 6,49 | −4 % | 3 780 → 4 289 | 2,73 → 2,83 |
| `showcase` | Économique | 19,80 · 19,90 | 19,88 · 19,80 | 0 % | 2 110 → 5 535 | 1,91 → 2,31 |
| | Normal | 13,41 · 12,62 | 12,86 · 15,35 | +8 % | 2 110 → 5 761 | 2,32 → 2,49 |
| | Qualité (plan inchangé) | 6,89 · 7,22 | 6,73 · 7,02 | −3 % | 3 371 → 3 739 | 2,73 → 3,05 |
| `demo` | Économique | 19,90 · 19,72 | 19,77 · 19,70 | 0 % | 2 405 → 4 154 | 1,60 → 1,78 |
| | Normal | 15,57 · 15,25 | 16,92 · 17,25 | +11 % | 2 442 → 4 155 | 1,78 → 1,76 |
| | Qualité (plan inchangé) | 9,58 · 9,10 | 8,90 · 8,97 | −4 % | 2 367 → 2 368 | 1,95 → 2,00 |
| `lighting` | Économique | 19,90 · 19,27 | 19,90 · 19,96 | +2 % | 666 → 3 166 | 1,69 → 1,85 |
| | Normal | 14,85 · 15,13 | 14,06 · 14,21 | −6 % | 714 → 3 220 | 1,99 → 1,95 |
| | Qualité | 7,02 · 7,51 | 6,67 · 6,63 | −8 % | 1 292 → 4 260 | 2,34 → 2,70 |

Les trois lignes « plan inchangé » dessinent exactement la même chose avant et après (aucune lampe au sommet, décor non découpé, shader non corrigé) : leurs −3 à −4 % sont le bruit de la machine d'essai sur cette passe. Le nombre de triangles relevé dépend de la visée à l'instant de la lecture.

### 6.5 Lecture

- **Aucun gain de cadence n'est établi en rendu logiciel.** Le dessin logiciel paie les sommets au même prix que les pixels : ce que les lampes rendent en pixels (§ 6.2) repart dans la découpe. Sur une carte graphique, 3 000 à 11 000 triangles restent très loin du budget de docs/03 et le coût par pixel domine : le gain attendu est celui de la borne haute, **NON MESURÉ**.
- **Le gain mesuré est fonctionnel** : à coût égal en rendu logiciel, toutes les lampes posées par l'auteur éclairent, dans tous les profils (§ 6.1). C'est aussi une règle de docs/03 mieux tenue : aucun profil ne retire plus la lumière d'une lampe.
- **« Normal »** : −6 à +11 % selon la scène, sans signe constant. Rien d'établi.
- **« Qualité » dans la salle à sept lampes** (`lumieres`, `lighting`) : −8 et −9 %, pour −3 à −4 % de bruit sur les scènes inchangées. Deux lampes de plus y éclairent, au sommet, en plus des cinq par pixel déjà présentes : un coût probable de quelques pour cent, sous le seuil de 15 %.
- Script par image : −0,04 à +0,40 ms selon la scène (parcours des matériaux à corriger avant un rendu, écriture de la table), soit moins de 1 % des 50 ms d'une image.
- Poids : `session` et `scene` ensemble 285,0 → 293,0 kB (+8,0 kB) ; `play` inchangé (37,69 kB).

### 6.6 Lampe et mur mitoyen

Salle à plan de deux pièces (`tests/e2e/fixtures/lampe-et-mur.json`), lampe à 60 cm du mur mitoyen, vue depuis la pièce voisine, luminance moyenne par cellule d'une grille 6 × 3 de l'image, comparée à la même lampe calculée par pixel :

| Pièce lue | Écart le plus grand sur une cellule |
|---|---|
| Au sommet | 0,030 (essai navigateur) à 0,071 (relevé sur six visées) : la première cellule du mur voisin est éclairée |
| Au centre de la cellule (gardé) | 0,000 (essai navigateur), 0,008 au plus sur six visées |

### 6.7 Lisibilité des indices

`tests/e2e/sandbox.spec.ts`, « lisibilité mesurée » : contraste de trois marquages sur la photo du robot, station `materials` de la salle `presentation-lights` (sept lampes, sans plan d'étage). Seuil : 3 pour 1 dans chaque profil, et « Économique » au moins à 80 % de « Normal ».

| Marquage | Avant (Éco · Normal) | Après (Éco · Normal) |
|---|---|---|
| Œil révélé par la lampe du robot | 14,1 à 14,3 · 12,8 à 13,7 | 11,0 · 10,4 à 11,0 |
| Flèche au sol révélée par le plafonnier | 9,5 à 9,8 · 8,7 à 10,6 | 7,9 à 8,3 · 7,9 à 8,2 |
| Code au plafond | 15,4 à 17,6 · 15,5 à 17,8 | 16,1 à 17,7 · 16,3 à 17,7 |

- Avant, le plafonnier de cette station était **éteint par le budget** en « Économique » et « Normal » : la logique le voyait allumé (la flèche apparaissait), l'image restait noire, et les marquages ressortaient sur du noir. La salle est maintenant éclairée comme elle l'était déjà en « Qualité » : le contraste de l'œil et de la flèche baisse d'environ 20 %, en restant à 8 et plus pour un seuil de 3.
- Les deux profils donnent désormais le même contraste à 3 % près.
- Le test photographiait chaque profil après un nouveau déplacement du robot : le cadrage différait d'un profil à l'autre (le robot s'arrête à 0,3 m et 0,16 rad d'une cible) et le contraste du code au plafond variait de 13,5 à 17,7 d'une passe à l'autre, ce qui a fait échouer une fois la règle des 80 %. Il photographie maintenant les deux profils **depuis la même pose** : la comparaison mesure le profil, pas le cadrage. Les seuils sont inchangés.

## 7. Tests

- `tests/fixed-lights.test.ts` (15) : plan par profil ; lampes à ombre qui gardent leurs créneaux ; « Qualité » par pixel dans son budget ; spot d'indice jamais au sommet ; au-delà de 8, luminaire seul ; places qui suivent le robot ; plan d'avant en vue d'édition ; correctif du shader (ancres présentes, clé de cache) ; table écrite pour les seules lampes allumées, couleur × candela ; axe et cône d'un spot ; ombre douce du robot orientée par une lampe au sommet ; faces atteintes par une lampe.
- `tests/subdivide.test.ts` (7) : petite face recopiée ; grille d'un mur (pas, surface, normales, sens des triangles) ; bords égaux au bit près entre faces voisines ; couleurs et coordonnées de texture interpolées ; triangle seul ; plafond de cellules ; centre de cellule de chaque sommet, face non découpée comprise.
- `tests/level-manifest.test.ts`, `tests/floor-plan-v9.test.ts` : manifeste v2 et plan des salles à plan.
- `tests/e2e/agir-studio.spec.ts` :
  1. « lampe sans ombre » : scène `lampe`, ombre retirée par l'auteur ; en édition la lampe reste par pixel ; en jeu `data-fixed-lights = 1`, aucune lampe éteinte ; l'interrupteur l'allume (luminance 0,032 → 0,380) **sans lier aucun programme** ; au sommet en « Économique », par pixel en « Qualité ».
  2. « lampes et murs en jeu » : la lampe au sommet reste dans sa pièce, à 0,02 près de la lampe par pixel. Le test échoue si la pièce est relue au sommet (vérifié).
  3. « sources lumineuses » : résumé du panneau adapté.
- `tests/e2e/sandbox.spec.ts`, « lisibilité mesurée » : les deux profils photographient chaque indice depuis la même pose (§ 6.7) ; seuils inchangés.

## 8. Écarts avec l'ADR 0045 § 4 et les propositions B5 et B6

| Prévu | Fait | Pourquoi |
|---|---|---|
| Lumière **cuite** au chargement dans un attribut, avec occlusion par lancer de rayons | Lumière **calculée** au sommet à chaque image, sans occlusion | Rien à cuire ni à invalider ; une lampe peut changer d'intensité, de couleur ou de place sans recalcul ; le coût par sommet est mesuré (§ 6). L'occlusion par les murs d'une salle à plan est tenue par le masque des pièces |
| Facteur allumé/éteint par pièce | Table de 8 lampes, celles qui sont allumées seulement | Même effet (aucune recompilation), et le nombre de lampes d'une salle n'est pas borné : les places suivent le robot |
| Sonde par pièce pour les objets mobiles (B6) | Les objets mobiles sont éclairés par les mêmes lampes, à leurs sommets | Plus juste qu'une sonde (direction et distance réelles), sans donnée de plus |
| Toute lampe sans ombre devient fixe | Oui en « Économique » et « Normal » ; en « Qualité », par pixel dans le budget | « Qualité » garde les reflets que son budget permet |
| Lampe portée par un objet mobile : dynamique | Sans objet | Le moteur ne déplace aucune lampe de salle aujourd'hui |

## 9. Limites

- **Ni reflet ni ombre** pour une lampe au sommet. Une lampe dont l'ombre porte un indice doit avoir `shadows` (ou être un spot d'indice) : elle reste alors par pixel dans tous les profils, comme avant.
- **Métaux** : un matériau métallique n'a presque pas de diffus ; une lampe au sommet l'éclaire donc très peu (les reflets d'ambiance restent).
- **Dégradé à 0,5 m** : le bord d'un cône de spot ou d'une tache de lumière est lissé sur une cellule. Les objets non découpés (accessoires du kit, objets mobiles, robot) sont éclairés à leurs propres sommets.
- **Pas d'occlusion** hors du masque des pièces : dans une même pièce, une lampe au sommet éclaire derrière un meuble (c'était déjà le cas d'une lampe par pixel sans ombre).
- **Face à cheval sur deux pièces** sans être coupée au mur (sol unique sous une cloison) : la cellule traversée prend la pièce de son centre, soit une fuite d'au plus une demi-cellule (0,25 m). Les sols, plafonds et murs générés par le plan sont faits par pièce et ne sont pas concernés.
- **Salles sans plan d'étage** : aucune lampe n'y est limitée à sa pièce, par pixel comme au sommet (constat H3 de docs/38). Comme davantage de lampes éclairent, une lampe voisine se voit davantage à travers une cloison. La proposition B4 de docs/38 (masque pour les salles écrites à la main) y répond ; elle n'est pas faite.
- **Contraste des marquages** : une salle sombre dont les lampes étaient éteintes par le budget est maintenant éclairée ; ses marquages ressortent moins (−20 % mesuré, § 6.7), comme en « Qualité ».
- **Vue d'édition** : budget par pixel d'avant ; l'image de l'éditeur diffère donc du jeu dès qu'une salle compte plus de lampes que le budget. Le panneau et l'onglet « Moteur » décrivent le plan du jeu.
- **Changement de profil** : reconstruit les lots statiques quand le besoin de découpe change (durée non mesurée à part ; aucune tâche longue relevée par la suite navigateur).
- **Non qualifié sur matériel** : économie par pixel sur HD 4400 / HD 520, coût des sommets sur carte, aspect du dégradé à l'œil.
