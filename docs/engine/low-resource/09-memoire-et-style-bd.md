# 09 — Mémoire, calcul et style BD : mesures et pistes (2026-12-07)

Suite de l'étude Low Resource, sur `main` = `3078b73` (mode BD en service). Question : maintenant que l'image est faite de traits noirs et d'aplats ([08](08-mode-bd.md)), que peut-on adapter ou retirer, et où reste-t-il de la mémoire ou du calcul à gagner ?

**Statut : étude, puis lots mis en service : LX-13 et LX-14 (§ 7 bis), LX-15, LX-16 et LX-19 (§ 7 ter), LX-20 (§ 7 quater) ; LX-21 essayé et écarté (§ 7 quater).** L'étude elle-même n'a modifié aucun fichier de `src/` : les variantes ont été mesurées avec un correctif provisoire, retiré ensuite et gardé dans `data/essais-09.patch`. Tous les chiffres viennent de Node et d'un Chromium qui dessine sur le processeur : ils classent les pistes, ils ne qualifient aucun matériel. Rien n'est mesuré sur Firefox.

## 1. En bref

- **La mémoire n'est pas un problème.** Une salle occupe 5 à 38 Mo de mémoire graphique et 11 à 13 Mo de tas JavaScript. La campagne entière chargée pèse autant qu'une seule salle.
- **Le plus gros poste évitable est caché dans les ombres.** Chaque carte d'ombre porte une image de couleur que personne ne lit : la moitié de sa mémoire. La retirer rend 3 à 9 Mo par salle éclairée, image identique au pixel.
- **Le Resource Monitor sous-estime les ombres** de 2 à 6 fois : il ne compte ni cette image de couleur, ni les six faces d'une lampe ponctuelle.
- **Le style BD supporte une image plus petite.** À l'échelle 0,8, tous les scénarios du banc atteignent le plafond de 20 images par seconde (17,7 en moyenne à l'échelle 1). C'est la seule variante qui change la cadence.
- **Retirer le reflet spéculaire ne rapporte presque rien** (+2 %, dans le bruit) : les lampes fixes ne le calculent déjà pas. Repris le 2026-12-08 sur les seuls matériaux rugueux (§ 7 quater) : +11 % sous le soleil, mais l'image y change ; rien dans les salles de la campagne. Écarté.
- **Les aplats coûtaient un logarithme par pixel.** Lus dans les bits du flottant, ils rendent 8 à 10 % d'images par seconde, image à 4/255 près (§ 7 quater).
- **La logique n'a rien à rendre.** La vérification de sauvegarde coûte 0,15 ms par seconde, le repos 1 % d'un cœur.

## 2. Outils

| Outil | Mesure | Sortie |
|---|---|---|
| `tools/engine-audit/memory-census.mjs` (nouveau) | ce que la page alloue, lu sur les appels WebGL : textures par taille et format, tampons, canevas ; canevas 2D vivants ; tas après collecte | `data/memory-census-*.json` |
| `tools/engine-audit/lowres-save-bench.test.ts` (nouveau) | durée de `journey.checkpoint()` et de `progressSignature()` sur la campagne livrée | `data/save-bench.json` |
| `tools/engine-audit/render-bench.mjs` (option `--query` ajoutée) | cadence B01 à B06 d'une variante | `data/render-bench-x-*.json` |
| `tools/engine-audit/idle-loop.mjs` (existant) | script par seconde au repos | `data/idle-loop-main-3078b73.json` |
| `data/essais-09.patch` | variantes `?x=shadow-lean`, `shadow16`, `shadow512`, `nospec`, `scale80`, `scale65` | à appliquer sur `3078b73` avec `git apply` |

Le recensement compte les octets **demandés au pilote** (texels × octets du format, niveaux de mipmap compris). Un pilote peut arrondir ou doubler : les chiffres comparent des variantes.

```bash
npm run build
```

```bash
node tools/engine-audit/memory-census.mjs main --scenes reveil,laboratoire --profiles eco,normal,fluid
```

```bash
npx vitest run --config tools/engine-audit/vitest.bench.config.ts lowres-save-bench
```

## 3. Ce que le jeu occupe

Fenêtre de 1280 × 720, mode BD actif, robot au départ de la scène. Mémoire graphique en Mo.

| Scène | Éco | Normal | Qualité | dont textures (Normal) | dont tampons | Tas JS | Tableaux typés | Canevas 2D |
|---|---|---|---|---|---|---|---|---|
| Réveil | 6,8 | 10,2 | 13,8 | 3,8 | 0,6 | 11,6 | 2,8 | 3,7 |
| Bureaux | 6,8 | 10,2 | 14,2 | 2,4 | 2,0 | 12,3 | 4,3 | 5,4 |
| Laboratoire | 9,4 | 33,7 | 37,7 | 27,0 | 1,0 | 12,2 | 3,0 | 2,2 |
| Hangar | 5,2 | 8,5 | 12,5 | 1,6 | 1,1 | 11,6 | 3,3 | 3,5 |
| Lumières | 8,9 | 18,3 | 22,3 | 11,9 | 0,6 | 11,5 | 2,6 | 3,5 |
| Galerie du kit | 5,5 | 8,9 | 12,9 | 1,4 | 1,7 | 12,5 | 3,9 | 1,8 |
| Photo | 6,5 | 17,8 | 21,8 | 11,9 | 0,1 | 11,1 | 2,0 | 4,2 |
| Plateformes | 4,8 | 16,2 | 20,2 | 10,1 | 0,2 | 11,3 | 2,2 | 1,6 |

Lecture :

- **Le canevas** (couleur et profondeur de l'image) pèse 5,8 Mo à l'échelle 1 et 2,4 Mo en Éco. C'est le premier poste de cinq scènes sur huit. À 1920 × 1080, plafond du moteur, il pèse 15,8 Mo (calculé).
- **Les textures du décor** tiennent en 1,4 à 3,8 Mo : surfaces de 256², marquages de 512 de large, toutes avec mipmaps. Aucune carte de relief ni de rugosité.
- **Les ombres** font tout l'écart entre profils : une carte de 1024² occupe 8 Mo, les deux lampes ponctuelles du laboratoire 24 Mo.
- **Le profil Qualité** ajoute 4 Mo : l'environnement de reflets (cube de 256², demi-flottants).
- **Le tas JavaScript** ne dépend presque pas de la scène : 11,1 à 12,5 Mo. Le code et Three.js en font l'essentiel.
- **La page du jeu, campagne entière chargée** (7 salles) : 10,3 Mo de mémoire graphique, 11,0 Mo de tas. Autant qu'une scène seule.

Conséquence pour le backlog : charger les salles à l'approche (LX-10) ne rendra pas de mémoire vive. Son seul intérêt reste le temps de démarrage.

## 4. Mémoire : ce qui peut être rendu

### M1 — Image de couleur des cartes d'ombre (mesuré)

Three.js crée chaque carte d'ombre comme une cible de rendu complète : une texture de profondeur, que le shader lit, et une texture de couleur RGBA de même taille, que rien ne lit.

Le moteur peut créer la cible lui-même avant le premier rendu (`light.shadow.map`), avec une couleur d'un octet par texel. Three.js la reprend telle quelle.

| Scène (Normal) | Textures avant | Couleur 1 octet | et profondeur 16 bits |
|---|---|---|---|
| Laboratoire (2 lampes ponctuelles, cubes de 512²) | 27,0 Mo | 18,0 Mo | 12,0 Mo |
| Lumières (1 carte de 1024²) | 11,9 Mo | 8,9 Mo | 6,9 Mo |
| Plateformes (soleil, 1024²) | 10,1 Mo | 7,1 Mo | 5,1 Mo |

- Couleur d'un octet : **image identique au pixel** (laboratoire, lumières, salle à une lampe). Cadence inchangée.
- Profondeur 16 bits : 2 à 3 Mo de plus par carte ; écart d'au plus 12/255 sur quelques pixels de bord d'ombre dans le laboratoire. À vérifier sur matériel avant de l'adopter (précision du biais).

Piège rencontré : Three.js ne recalcule la projection de la caméra d'ombre que lorsqu'il crée la carte lui-même. Sans `shadow.camera.updateProjectionMatrix()` après la création, les ombres des lampes ponctuelles changent (66 % des pixels différents au premier essai).

### M2 — Estimation des ombres par le moteur (constat)

`estimateTextureMemory` (`rendering/texture-memory.ts`) et l'analyse du Resource Monitor (`content/resources/analysis.ts`) comptent `côté² × 4` par carte, doublé pour une lampe ponctuelle.

| Carte | Estimé par le moteur | Alloué (mesuré) | Rapport |
|---|---|---|---|
| Projecteur ou soleil, 1024² | 4 Mo | 8 Mo | 2 |
| Lampe ponctuelle, cube de 512² | 2 Mo | 12 Mo | 6 |

Le budget « cartes d'ombre » qu'un auteur lit est donc optimiste. À corriger avec M1, ou avant.

### M3 — Canevas 2D gardés après l'envoi (mesuré, non essayé)

Chaque texture peinte par le code garde son canevas d'origine : 1,6 à 5,4 Mo de mémoire vive par scène, autant ou plus que les textures elles-mêmes. Dans les bureaux, deux canevas (1024 × 410 et 512 × 512) vivent sans texture associée à l'image mesurée.

Rendre le canevas après l'envoi (largeur et hauteur à zéro) est possible pour les textures jamais repeintes : surfaces, marquages fixes. Les écrans, les diapositives et tout ce que la photo relit doivent le garder. Gain attendu : 1 à 4 Mo de mémoire vive par salle, non mesuré.

### M4 — Copies des géométries (constat)

Aucune géométrie ne rend ses tableaux après l'envoi au GPU : 2,0 à 4,3 Mo de tableaux typés par scène, pour 0,1 à 2,0 Mo de tampons graphiques. Le pointage à la souris, les coques du contour et la reconstruction du décor en ont besoin. Gain possible faible, risque réel : **à ne pas faire**.

### M5 — Environnement de reflets (essai non concluant)

Le cube de 256² du profil Qualité pèse 4 Mo. Demander 64² ou 128² au générateur n'a rien changé à l'allocation mesurée : le cube de 256 est alloué par un autre chemin de Three.js, non identifié. À reprendre si le profil Qualité doit maigrir.

## 5. Ce que le style BD permet

### B1 — Une image plus petite (mesuré)

Des aplats et un trait épais n'ont pas de détail fin à perdre. Profil Normal, banc B01 à B06, passes alternées :

| Scénario | Échelle 1 (3 passes) | Échelle 0,8 (2 passes) |
|---|---|---|
| B01 | 19,4 | 20,0 |
| B02 | 18,4 | 20,0 |
| B03 | 17,5 | 19,9 |
| B04 | 15,6 | 19,4 |
| B05 | 16,0 | 19,8 |
| B06 | 19,2 | 20,0 |
| Moyenne | 17,7 | 19,9 |

L'échelle 0,8 bute sur le plafond de 20 images par seconde : le gain réel est d'au moins 12 %, et de 24 % dans B04. Elle dessine 36 % de pixels en moins et rend 2,1 Mo de canevas.

Planche de comparaison (échelles 1, 0,8 et 0,65) remise à l'auteur. À 0,8 le trait reste net ; à 0,65 il se crénelle, sans gêner la lecture des objets.

Deux façons de l'appliquer :

- échelle fixe de 0,8 en Normal quand le mode BD est actif ;
- résolution adaptative activée par défaut (elle existe, coupée par défaut, plancher 0,5) : l'image ne rétrécit que si la machine peine.

### B2 — Reflet spéculaire (mesuré)

Variante : éclairage direct mat sur tous les matériaux standard, calcul des reflets d'ambiance retiré quand il n'y a pas d'environnement.

- Cadence : 17,78 → 18,17 images par seconde en moyenne (+2,2 %), avec des passes d'un même cas qui s'écartent de 10 %. **Non démontré.**
- Image : identique au pixel dans les salles sans lampe au pixel (galerie, hangar). Écart moyen de 1,1 à 1,6/255 sous le soleil.

Raison : les lampes sans ombre passent déjà par le chemin fixe, calculé par sommet, qui n'a pas de reflet. Seuls le soleil, la lampe du robot et les lampes à ombre paient le reflet. Même verdict que T-17 : à trancher sur matériel, dix lignes de shader le jour venu.

Second essai le 2026-12-08, limité aux matériaux rugueux (LX-21, § 7 quater) : le gain existe sous le soleil, mais le reflet retiré s'y voit. Écarté.

### B3 — Ombres franches en Qualité (non mesuré ici)

Le profil Qualité lit chaque carte d'ombre cinq fois par pixel pour adoucir le bord. Une ombre de BD est franche. Le filtre à une lecture existe déjà (Éco et Normal, ADR 0046) : l'étendre au profil Qualité en mode BD est un réglage, pas un chantier. Décision de style.

### B4 — Cartes d'ombre de 512 en Normal (image mesurée)

| Scène | Pixels différents | Écart > 8/255 | Écart maximal |
|---|---|---|---|
| Plateformes (soleil) | 1,4 % | 0,4 % | 33 |
| Hauteurs (soleil) | 3,3 % (0,6 % de variation propre) | 1,1 % | — |

Une carte de 512² occupe le quart d'une carte de 1024² (2 Mo au lieu de 8, ou 1,25 au lieu de 5 avec M1) et coûte le quart à redessiner. Le bord d'ombre devient plus grossier. Décision de style, à juger sur une ombre-indice.

### B5 — Ce qui jure encore avec le style

- **Murs et sols** : ni trait ni aplat. Leur dégradé de lumière reste lisse à côté d'objets en tons francs. Leur donner les aplats coûte la même dizaine d'opérations par pixel que sur les objets, sur la plus grande part de l'écran : à mesurer avant de décider.
- **Reflets d'environnement** du profil Qualité : un reflet continu sur un métal en aplats. 4 Mo et une lecture de plus par pixel sur les matériaux brillants.
- **Ombres de contact** sous le robot et les meubles : tache floue. Une forme franche coûterait autant.

### B6 — Ce qui ne rapporte rien

- **Textures plus petites ou sans mipmaps** : tout le décor tient en 1,4 à 3,8 Mo.
- **Géométrie simplifiée** : 0,1 à 2,0 Mo de tampons.

## 6. Calcul : logique et boucle

| Poste | Mesure | Verdict |
|---|---|---|
| Vérification de sauvegarde, deux fois par seconde (instantané des 7 salles, puis 5 794 caractères de JSON comparés) | 0,073 ms par vérification, 0,15 ms par seconde ; maximum 2,5 ms | rien à gagner ; croît avec le nombre de salles |
| Repos (aucune image dessinée) | 8,9 à 10,7 ms de script par seconde, 12 à 18 ms de natif, 22 écritures d'attribut et 31 à 33 réveils par seconde | 1 % d'un cœur ; gain possible, faible |
| JavaScript d'une image | 1,3 à 2,0 ms en médiane (B01 à B06, mode BD) | inchangé depuis [06](06-rapport-de-synthese.md) |
| Tick de simulation | non remesuré ; médiane 1,4 µs dans [07](07-mesures.md) | inchangé |

Corrige [06 § 2](06-rapport-de-synthese.md), point 4 : l'instantané de campagne sérialisé toutes les 500 ms n'est pas un coût à traiter.

Relevés dans le code, non mesurés un par un (fractions de la milliseconde d'une image) :

- `view.ts` : pour chaque entité optique, à chaque image dessinée, une recherche par nom dans toute la scène (`getObjectByName`) ;
- `view.ts` : `expose` relit l'attribut du canevas avant de l'écrire, une douzaine de fois par image (celui de `session.ts` garde les valeurs en mémoire) ;
- `view.ts` : trois à quatre `Vector3` créés par image pour la caméra ;
- `session.ts` : la passe de 20 fois par seconde construit la ligne d'état, l'objet du HUD et la signature, image dessinée ou non ;
- `surveillance.ts` : `cameraPose` cherche la caméra dans la liste à chaque appel ;
- chargement : chaque salle est validée deux fois (à la lecture du paquet, puis dans `World`) ;
- `loading/pictures.ts` : cache d'images décodées sans limite ;
- `sound-player.ts` : un tampon de bruit neuf à chaque choc.

## 7. Lots proposés

À la suite de LX-12 ([05](05-backlog-experimentation.md)). LX-13 et LX-14 sont faits (§ 7 bis), LX-15, LX-16 et LX-19 aussi (§ 7 ter), LX-20 également (§ 7 quater), LX-22 à LX-24 aussi (§ 7 quinquies) ; LX-21 est écarté ; LX-17 et LX-18 ne sont pas commencés.

| Lot | Contenu | Gain mesuré | Risque | Taille |
|---|---|---|---|---|
| LX-13 (**fait**, § 7 bis) | Cartes d'ombre créées par le moteur, couleur d'un octet (M1) | −3 Mo par carte de 1024², −4,5 Mo par lampe ponctuelle ; image identique | dépend d'un champ interne de Three.js (`shadow.map`) ; test de garde à écrire | petite |
| LX-14 (**fait**, § 7 bis) | Estimation des ombres corrigée dans le Resource Monitor (M2) | budget exact au lieu de 2 à 6 fois trop bas | des niveaux passent « au-dessus du budget » sans avoir changé | petite |
| LX-15 (**fait**, § 7 ter) | Résolution adaptative par défaut (B1) | +12 % au moins, +24 % dans B04 | netteté ; test de lisibilité des indices à refaire | petite |
| LX-16 (**fait, à l'essai**, § 7 ter) | Ombres franches en Qualité et cartes de 512 en Normal (B3, B4) | mémoire d'ombre ÷ 4 ; cadence non mesurée | bord d'ombre plus grossier sur une ombre-indice | petite |
| LX-17 | Canevas 2D rendus après l'envoi (M3) | 1 à 4 Mo de mémoire vive par salle, estimé | texture à repeindre après une perte de contexte | petite |
| LX-18 | Hygiène par image de `view.ts` (§ 6) | fractions de milliseconde | faible | petite |
| LX-19 (**fait**, § 7 ter) | Aplats sur murs et sols (B5) | aucun : cohérence du style | coût par pixel sur tout l'écran, à mesurer | moyenne |
| LX-20 (**fait**, § 7 quater) | Aplats lus dans la mantisse du flottant, sans logarithme | +10,1 % en Normal, +7,7 % en Qualité ; image à 4/255 près | lecture des bits d'un flottant (WebGL 2) ; à qualifier sur matériel | petite |
| LX-21 (**écarté**, § 7 quater) | Éclairage mat sur les matériaux rugueux (B2) | +11 % sous le soleil, +6 % avec une lampe à ombre, 0 avec la lampe du robot | le reflet retiré se voit sous le soleil (jusqu'à 63/255) ; +0,2 ko au-dessus du plafond | petite |
| LX-22 (**fait**, § 7 quinquies) | Plus de soleil à ombre par défaut ; les trois soleils d'ambiance portent la lumière (schéma v62) | +12 à +31 % dans les scènes qui avaient un soleil (plafond de 20 images par seconde atteint) ; +11 à +27 % dans B05 selon la série | l'ombre portée du soleil disparaît des scènes converties | moyenne |
| LX-23 (**fait**, § 7 quinquies) | Lampes « traces » (1,2 sur 3 m), lumière du plan par les trois soleils | +7 % dans B03, +9 à +13 % dans laboratoire ; dans le bruit ailleurs | image des plans changée : moins de lampe, plus d'ambiance | petite |
| LX-24 (**fait**, § 7 quinquies) | Pièce sombre d'un plan (30 % d'ambiance) ; halo de la lampe du robot ; ombre de la lampe dans tous les profils | aucun coût mesurable (pièce sombre testée aux sommets : deux séries encadrent zéro) ; halo dans le bruit | une carte d'ombre de plus en Éco dans un niveau à pièce sombre | petite |
| — | Profondeur 16 bits (M1) | non démontré en rendu logiciel | — | à qualifier sur matériel (LX-08) |

Ordre conseillé : LX-13 et LX-14 ensemble, puis LX-15 après avis sur la planche.

## 7 bis. Lots mis en service : LX-13 et LX-14

Demandés par l'auteur après lecture de l'étude. **Implémentés et testés (unitaire et navigateur), mesurés en rendu logiciel. Non qualifiés sur matériel, non essayés sur Firefox.**

### LX-13 — Cartes d'ombre sans image de couleur lourde

- `src/rendering/shadow-target.ts` : `leanShadowMap` crée la cible d'une lampe qui projette, comme Three.js le ferait, avec une couleur d'un octet par texel. Profondeur inchangée (24 bits).
- `src/rendering/view.ts` l'appelle pour chaque lampe à ombre, avant l'image qui dessine les ombres.
- Hors du cas prévu (autre filtrage que celui du moteur, taille au-delà de ce que le pilote accepte), la carte est laissée à Three.js.

| Scène (Normal) | Mémoire graphique avant | Après | Textures avant | Après |
|---|---|---|---|---|
| Laboratoire | 33,7 Mo | 24,7 Mo | 27,0 Mo | 18,0 Mo |
| Lumières | 18,3 Mo | 15,3 Mo | 11,9 Mo | 8,9 Mo |
| Plateformes | 16,2 Mo | 13,2 Mo | 10,1 Mo | 7,1 Mo |
| Réveil (aucune carte allouée) | 10,2 Mo | 10,2 Mo | 3,8 Mo | 3,8 Mo |

Image : 0 pixel différent sur 758 910 dans le laboratoire, les lumières, la salle à une lampe et la galerie du kit (`data/memory-census-lx13.json` pour la mémoire).

Tests :

- `tests/shadow-target.test.ts` : format de la cible, cube pour une lampe ponctuelle, projection de la caméra d'ombre mise à jour, cas laissés à Three.js ;
- garde-fou dans le même fichier : trois lignes du texte de `WebGLShadowMap.js` dont le module dépend ; s'il échoue après une montée de version de Three.js, relire le module ;
- `tests/e2e/shadow-target.spec.ts` : sur les appels WebGL de la page, la carte du soleil et les cubes des lampes ponctuelles ont leur profondeur et une couleur d'un octet, aucune couleur RGBA de cette taille ; quatre changements de profil rendent chaque fois les textures allouées.

Dépendance assumée : le champ `shadow.map` et la condition « créer seulement s'il est nul » de Three.js r187.

### LX-14 — Estimation des ombres corrigée

- `src/core/graphics-profiles.ts` : `SHADOW_TEXEL_BYTES` (5 : profondeur et attache de couleur), `shadowMapBytes`, `pointShadowSide`.
- `src/rendering/texture-memory.ts` : `estimateTextureMemory` compte 5 octets par texel et six faces pour une lampe ponctuelle ; une lampe cachée qui n'a jamais projeté ne compte plus (projections au repos).
- `src/content/resources/analysis.ts` : `worstShadowBytes` pour le Resource Monitor : cartes au côté du profil, cube de demi-côté par lampe ponctuelle, 512² pour la lampe du robot.

| Carte | Estimé avant | Estimé maintenant | Alloué (mesuré, après LX-13) |
|---|---|---|---|
| Projecteur ou soleil, 1024² | 4 Mo | 5 Mo | 5 Mo |
| Lampe ponctuelle, cube de 512² | 2 Mo | 7,5 Mo | 7,5 Mo |

Conséquence pour un auteur : la « mémoire graphique estimée » d'un niveau à lampes ponctuelles monte, sans que le niveau ait changé. Aucun seuil n'est modifié.

## 7 ter. Lots mis en service : LX-15, LX-16 et LX-19

Décisions de l'auteur du 2026-12-07 (§ 9), consignées dans l'[ADR 0135](../../adr/0135-style-bd-nettete-ombres-aplats.md). Implémenté et testé ; **non qualifié matériel**.

### LX-15 — Résolution adaptative par défaut

- Le réglage du joueur vaut « oui » tant qu'il ne l'a pas décoché (`src/apps/layout.ts`). Un niveau peut l'interdire ; jamais en édition ni dans le Benchmark.
- **Plancher absolu** : jamais moins de la moitié des pixels de l'écran par axe (`floorFor`, `src/core/resolution-governor.ts`). En Économique (65 %), le régulateur rend au plus 23 % ; avant, il pouvait descendre à 32 % de l'écran.
- **Premier lancement** : le profil « Normal » n'est jugé qu'une fois la résolution au plancher. La netteté baisse d'abord, « Économique » ne vient que si cela ne suffit pas.
- La suite navigateur et les outils de mesure dessinent à résolution fixe (`playwright.config.ts`, `tools/engine-audit/fixed-resolution.mjs`).

Mesure (Normal, banc B01 à B06, une passe avec le régulateur, descente comprise) :

| Scénario | Résolution fixe (3 passes) | Adaptative | Échelle atteinte |
|---|---|---|---|
| B01 | 19,5 | 19,1 | 1 |
| B02 | 18,6 | 19,4 | 0,875 |
| B03 | 17,4 | 18,3 | 0,875 |
| B04 | 15,2 | 18,3 | 0,75 |
| B05 | 16,0 | 18,1 | 0,875 |
| B06 | 19,7 | 19,6 | 1 |
| Moyenne | 17,7 | 18,8 | — |

Le régulateur ne touche à rien là où la cadence tient (B01, B06) et s'arrête au premier palier qui suffit : +6 % en moyenne, +21 % dans B04.

### LX-16 — Ombres franches partout, cartes de 512 en Normal (à l'essai)

- « Automatique » ne donne plus le bord doux au profil Qualité (`SOFT_PROFILES`, `src/content/engine-settings.ts`) ; un niveau le garde avec `softShadows: "required"`.
- Normal passe à des cartes de 512 (faces de 256 pour une lampe ponctuelle) ; Qualité garde 1024.

Mémoire graphique, profil Normal, 1280 × 720 (`data/memory-census-lx16.json`) :

| Scène | Avant LX-13 | Après LX-13 | Après LX-16 |
|---|---|---|---|
| laboratoire | 33,7 Mo | 24,7 Mo | 13,4 Mo |
| lumières | 18,3 Mo | 15,3 Mo | 11,5 Mo |
| plateformes | 16,2 Mo | 13,2 Mo | 9,4 Mo |
| réveil | 10,2 Mo | 10,2 Mo | 10,2 Mo |

Cadence : voir le tableau commun ci-dessous (le banc mesure LX-16 et LX-19 ensemble).

### LX-19 — Aplats sur murs, sols et plafonds

- Les matériaux de surface reçoivent les tons francs des objets (`src/rendering/surfaces/library.ts`).
- Le seuil de la division par la couleur de la surface passe de 0,04 à 0,0005 (`src/rendering/bd-tones.ts`) : avec l'ancien, le bord d'un aplat suivait le grain sombre d'une texture de sol. Vu sur la salle sombre, planche remise à l'auteur.
- Les lampes de salle étant calculées par sommet, le bord d'un aplat suit le maillage du sol : il est fait de segments droits, pas d'un arc.

### Cadence de LX-16 et LX-19 ensemble (résolution fixe)

Passes alternées de l'ancienne et de la nouvelle construction (`render-bench.mjs --dist`), images par seconde :

| Scénario | Normal avant (3 passes) | Normal après | Qualité avant (2 passes) | Qualité après |
|---|---|---|---|---|
| B01 | 19,8 | 19,5 | 11,0 | 10,5 |
| B02 | 18,9 | 18,6 | 12,8 | 14,5 |
| B03 | 17,6 | 17,4 | 10,4 | 9,9 |
| B04 | 15,8 | 15,2 | 11,4 | 14,3 |
| B05 | 16,7 | 16,0 | 11,3 | 12,5 |
| B06 | 19,7 | 19,7 | 11,4 | 10,6 |
| Moyenne | 18,1 | 17,7 (−2,0 %) | 11,4 | 12,1 (+5,8 %) |

Lecture :

- **Les aplats des murs et des sols coûtent.** Là où aucune ombre n'est en jeu (Qualité, B01, B03, B06), la cadence perd 5 à 7 %. C'est le calcul des tons sur tout l'écran, en rendu logiciel, où chaque opération par pixel pèse plus que sur une carte graphique.
- **Les ombres franches rendent plus que cela** en Qualité là où une lampe projette : +11 à +26 % (B02, B04, B05).
- **En Normal**, le bilan à résolution fixe est de −2,0 %, à peine hors du bruit (deux passes d'un même cas s'écartent jusqu'à 6 %). Les cartes de 512 ne se voient pas dans la cadence : une carte d'ombre n'est redessinée que lorsqu'un objet bouge. La résolution adaptative (LX-15) reprend bien plus que ce coût.

### Tests

- `tests/resolution-governor.test.ts` (plancher, plancher absolu de l'Économique), `tests/shadow-filter.test.ts`, `tests/graphics-profiles.test.ts`, `tests/level-manifest.test.ts`, `tests/bd-tones.test.ts` (surfaces, seuil).
- `tests/e2e/adaptive-default.spec.ts` (cochée d'origine, descente à 0,5, coupée par le joueur, interdite par un niveau), `tests/e2e/profile.spec.ts` (netteté d'abord, Économique ensuite, jamais sous la moitié de l'écran), `tests/e2e/shadow-target.spec.ts` (512 en Normal, 1024 en Qualité).

### Retour arrière

Une ligne par point : voir l'ADR 0135.

## 7 quater. LX-20 mis en service, LX-21 écarté (2026-12-08)

Base `cb99e95`. Décision : [ADR 0136](../../adr/0136-aplats-lus-dans-le-flottant.md). L'auteur a retenu deux pistes pour alléger la lumière « sans réduire la qualité du jeu » : le calcul des aplats (LX-20) et l'éclairage mat (LX-21).

### LX-20 — Aplats sans logarithme

- Avant : un logarithme et une puissance de 2 par pixel éclairé, sur tout l'écran depuis LX-19.
- Après : la mantisse de la lumière (sa place dans son doublement, de 1 à 2) est lue dans les bits du flottant ; le facteur de l'aplat s'en déduit par un fondu et une division (`src/rendering/bd-tones.ts`).
- Mêmes tons (un par doublement, milieu √2 · 2^n), même bord, même part d'aplat.

Cadence à résolution fixe, passes alternées de l'ancienne et de la nouvelle construction (`render-bench.mjs --dist`, `data/render-bench-t-*.json`), images par seconde :

| Scénario | Normal avant (2 passes) | Normal après | Qualité avant (2 passes) | Qualité après |
|---|---|---|---|---|
| B01 | — | — | 8,82 | 9,32 (+5,6 %) |
| B03 | 14,10 | 15,76 (+11,8 %) | 8,22 | 8,64 (+5,0 %) |
| B04 | 12,55 | 13,84 (+10,2 %) | 11,72 | 12,93 (+10,3 %) |
| B05 | 13,54 | 14,65 (+8,2 %) | — | — |
| B06 | — | — | 8,61 | 9,36 (+8,7 %) |
| Moyenne | 13,40 | 14,75 (**+10,1 %**) | 9,34 | 10,06 (**+7,7 %**) |

- Chaque passe « après » est au-dessus de chaque passe « avant », dans tous les scénarios : le gain sort du bruit.
- Le coût des aplats des murs et sols relevé en § 7 ter (−5 à −7 %) est repris.
- Les valeurs absolues sont plus basses qu'en § 7 ter : la machine de mesure était plus chargée ce jour-là. Seule la comparaison de passes alternées compte.
- Image, une vue par scène (lumières, galerie du kit, laboratoire, plateformes) : 2,2 à 4,0 % des pixels diffèrent, de 4/255 au plus ; aucun au-dessus de 8/255. L'écart est sur le bord des tons, dont le fondu se fait sur la mantisse et non plus sur son logarithme.

### LX-21 — Éclairage mat : essayé, écarté

Variante : les matériaux rugueux et non métalliques (rugosité ≥ 0,7, métal ≤ 0,1 : corps peints du kit, la plupart des surfaces) ne calculent plus le reflet de chaque lampe dynamique. Dix lignes de shader, retirées après mesure. Données : `data/matte-light-trial.json`, `data/render-bench-m-*.json`.

Cadence en Normal, lampe du robot allumée, robot qui tourne sur place (trois chargements alternés, deux passes de 10 s chacun) :

| Scène | Lampes dynamiques | Avant | Après |
|---|---|---|---|
| plateformes | soleil, lampe du robot | 14,2 | 15,8 (+11 %) |
| lumières | une lampe ponctuelle à ombre, lampe du robot | 14,2 | 15,1 (+6 %) |
| réveil (campagne) | lampe du robot | 15,5 | 15,6 (0 %) |

Banc en Normal : B03 15,79 → 15,52, B04 13,96 → 14,61 (+4,6 %), B05 14,89 → 15,00. Seul B04 sort du bruit.

Image, lampe allumée, écart sur 255 :

| Scène | Pixels au-dessus de 2 | Au-dessus de 8 | Écart maximal |
|---|---|---|---|
| plateformes (soleil) | 34,5 % | 3,1 % | 63 |
| lumières | 3,4 % | 0,15 % | 21 |
| réveil, galerie du kit, laboratoire | 0 à 0,06 % | 0 à 0,001 % | 2 à 9 |

Lecture :

- **Le reflet d'une surface rugueuse se voit.** Sous le soleil en vue rasante, il pose une nappe claire sur le sol et les rampes ; au centre du faisceau de la lampe du robot, un point chaud sur la peinture. L'étude avait écrit « 1 à 2 niveaux sur 255 » : c'est vrai en moyenne, faux localement.
- **Le gain est là où l'image change.** Sous le soleil, +11 % ; avec la seule lampe du robot, rien.
- **Les salles de la campagne n'ont ni soleil ni lampe à ombre** : leurs lampes sont calculées au sommet, sans reflet depuis toujours. Gain pour le jeu tel qu'il est : aucun.
- Variante stricte (rugosité ≥ 0,8, peinture exclue) : image neutre sans soleil (9/255 au plus), toujours 63/255 et 2,5 % des pixels au-dessus de 8 sous le soleil ; cadence non mesurée.
- Le code faisait passer le jeu à 404,2 ko, au-dessus du plafond (ADR 0128).

Verdict : ce n'est pas une optimisation neutre mais un **choix de style** (des aplats sans nappe de reflet sous le soleil, rampes aux bandes nettes). À rouvrir seulement si l'auteur le veut et si des salles à soleil entrent dans le jeu ; le budget demandera alors un allègement ou un ADR.

### Enrobage commun des correctifs de shader

`src/rendering/shader-patch.ts` : `patchShader(matériau, marque, ancrage, modification)` porte ce que les trois correctifs répétaient (marque posée une fois, suffixe de la clé de programme, contrôle de la ligne d'ancrage, recompilation). Le masque de salle contrôle maintenant son ancrage, comme les deux autres.

### Tests

- `tests/bd-tones.test.ts` : le facteur calculé depuis la mantisse reste entre 0,71 et 1,41, plus de lumière ne donne jamais un ton plus sombre, valeur égale à l’ancienne formule hors des bords ; le shader ne contient ni logarithme ni puissance ; refus d'un shader sans la ligne d'ancrage.
- `tests/fixed-lights.test.ts`, `tests/room-mask.test.ts` : clé de programme et correctif appliqué une fois, à travers l'enrobage commun.

### Autres constats de la même mesure (non traités)

- **Les passes d'ombre ne coûtent rien de mesurable** : sauter tous leurs appels de dessin ne change pas la cadence. Une carte n'est redessinée que lorsqu'un objet bouge ; le coût de la lumière est par pixel.
- **Les mesures d'ombre ont été prises dans les scènes à soleil du Lab** (plateformes, hauteurs), qui sont le pire cas : les salles de la campagne n'ont qu'une carte d'ombre, celle de la lampe du robot.
- Au repos, quand seul un ascenseur bouge, la vue ne dessine qu'environ 8 images par seconde : relevé, non étudié.

## 7 quinquies. LX-22 à LX-24 : lumière sans soleil, lampes « traces », pièce sombre (2026-12-08)

Base `5863c96`. Décision : [ADR 0137](../../adr/0137-lumiere-sans-soleil-lampes-traces.md). L'auteur a tranché les trois questions laissées ouvertes au § 7 quater : retirer le soleil par défaut et migrer toutes les salles ; des lampes qui n'éclairent que très légèrement autour d'elles ; une lampe du robot qui, dans une pièce sombre, éclaire son cône, un peu autour, et projette des ombres.

### LX-22 — Les trois soleils portent la lumière

- Schéma v62 : `sun` vaut `false` par défaut ; une salle sans bloc de lumière reçoit la **lumière standard** (ambiance 1,2, trois soleils à 1,8, `STANDARD_LIGHTING`).
- Les trois soleils sont dessinés comme une seule sonde de lumière (ADR 0018) : ils coûtent un terme d'ambiance, ni lumière par pixel, ni carte d'ombre.
- Migration `toV62` : une salle à soleil garde son niveau de lumière sur le sol. La part du soleil (intensité × sin de l'élévation) passe aux trois soleils, divisée par 1,72 (ce qu'un soleil d'ambiance d'intensité 1 pose sur un sol horizontal), dans la couleur du soleil, plafonnée à 2. Les réglages du soleil sont gardés pour qui le rallume.
- Contenus convertis par la même règle : scènes du Lab, cartes de présentation, styles et modèles de salle. Deux scènes gardent le soleil à ombre : « hauteurs » (B02) et la salle des matériaux.
- La salle sombre se lit sur ambiance + trois soleils (`ambience`), partout où l'ancienne règle lisait l'ambiance seule : ombre de la lampe du robot, veilleuse, reflets par défaut, entrée dans le noir, contrôles du niveau.

Mesure du soleil seul, avant tout autre changement (robot qui tourne, lampe éteinte, trois alternances de deux passes, `data/turn-rate-sun-vs-fill.log`) :

| Scène | Soleil à ombre | Trois soleils | Écart |
|---|---|---|---|
| plateformes | 16,23 | 19,87 | +22,4 % |
| photo | 17,82 | 19,70 | +10,6 % |
| portes | 16,68 | 19,48 | +16,8 % |

La colonne « trois soleils » touche le plafond de 20 images par seconde : les écarts sont des minimums.

### LX-23 — Lampes « traces »

- Une lampe neuve : 1,2 sur 3 m (3 sur 5 m avant). Lampes des thèmes du plan : 0,9 à 1,8 sur 3 à 3,5 m (3 à 6 sur 5 à 6 m avant).
- « Astuce » de coût : aucune nouvelle. Ces lampes passent déjà par le chemin fixe (LX-06, [fiche 22](../22-lampes-fixes-au-sommet.md)) : lumière diffuse aux sommets, 8 lampes à la fois, hors du budget par pixel. Une portée de 3 m au lieu de 5 à 6 réduit la surface de décor découpée autour de chaque lampe.
- La lumière d'un plan suit son niveau d'ambiance par les trois soleils (`planLighting`) : niveau 0,9 = lumière standard, le reste en proportion.
- Les lampes des salles migrées gardent leur puissance et leur portée d'avant (écrites par la migration). Une lampe d'énigme (puissance, portée, `shadows` explicites) ne change pas.

### LX-24 — Pièce sombre et halo de la lampe du robot

- **Pièce sombre d'un plan** (`darkRooms`) : aucune lampe allumée au départ dans la pièce, alors qu'une autre pièce du plan en a. Son ambiance, trois soleils compris, tombe à 30 % (`DARK_PART`).
- Le test est fait **aux sommets** : chaque sommet compare un point au sol aux rectangles des pièces sombres (`darkRects`, 16 au plus), et un pixel ne fait que multiplier son ambiance par le résultat. Le test n'est compilé que dans un plan qui a une pièce sombre (`AGI_DARK`).
- Un sommet du décor regarde le centre de sa case, juste devant sa face (l'attribut des lampes fixes, `CELL_ATTRIBUTE`), pas sa propre position : les coins d'un sol sont exactement sur la limite de leur pièce. Les faces à cheval sur la limite d'une pièce sombre sont découpées en cases de 0,5 m (`acrossDark`) ; chaque case est toute sombre ou toute éclairée. Un test le vérifie triangle par triangle sur « réveil » et « hangar » (`tests/room-mask.test.ts`).
- L'éditeur, dont le décor n'est pas découpé, garde le test par pixel (`AGI_DARK_EXACT`).
- **Halo** (`HALO`) : 10 % de la lumière de la lampe du robot, tout autour d'elle, sur 3 m, écrits dans le calcul du spot existant (`max` avec le cône). Pas de seconde lumière, pas de lecture d'ombre en plus.
- **Ombre** : un niveau dont le plan a une pièce sombre compte comme sombre ; la lampe du robot y projette son ombre dans tous les profils (ADR 0045 § 2 étendu).

Cinq versions ont été mesurées ; les premières coûtaient plus qu'elles ne rapportaient hors des scènes à soleil. Chaque cause a été isolée par bissection (constructions qui ne diffèrent que d'une ligne, passes alternées).

| Version | Ce qui coûtait | Correction |
|---|---|---|
| 1 | correctif de masque posé dans les salles sans plan : une variation et une lecture de texture par pixel, coupées par un uniforme seulement (hauteurs −8 %) | le test de pièce n'est compilé que dans une salle à plan (`AGI_ROOMS`) |
| 1 | halo calculé avec l'atténuation de Three.js, racine et puissance par pixel (lampe allumée : −8 à −9 %) | fenêtre sur le carré de la distance, (1 − d²/portée²)², sans racine ni puissance |
| 2 | pièce sombre lue par un bit de la grille des pièces, avec un test par pixel, dans **toutes** les salles à plan (réveil −5 %, kit −9 %) | lecture compilée seulement dans un plan qui a une pièce sombre (`AGI_DARK`) |
| 3 | la grille n'était en fait lue par aucun pixel tant qu'aucune lampe dynamique n'est allumée (le compilateur retire la lecture inutile) : la pièce sombre la rendait obligatoire (hangar −10 %) | test direct sur les rectangles des pièces sombres, sans texture |
| 4 | quelques comparaisons par pixel et une variation de plus dans un plan à pièce sombre (réveil −5 à −15 %, hangar −8 à −11 %) | test fait aux sommets, au centre de la case du décor ; un pixel ne fait plus qu'une multiplication |
| 5 (retenue) | — | — |

Un premier essai au sommet avait échoué : testé à la position du sommet, le sol de la pièce sombre restait éclairé, ses coins étant exactement sur la limite de la pièce. Le centre de la case lève l'ambiguïté.

### Mesures (1280 × 720, rendu logiciel, résolution fixe)

**Banc B01–B06, profil Normal** (`data/render-bench-x-*-normal-*.json`, version retenue, deux passes alternées par construction, images par seconde) :

| Scénario | Avant | Après | Écart | Ce qui change dans la scène |
|---|---|---|---|---|
| B01 kit | 18,33 | 18,31 | −0,1 % | plan sans pièce sombre : lampes « traces » |
| B02 hauteurs | 16,60 | 17,10 | +3,0 % | soleil gardé : rien n'y change, écart à lire comme du bruit |
| B03 bureaux | 14,49 | 15,49 | +6,9 % | plan sans pièce sombre : lampes « traces » |
| B04 optique | 12,85 | 15,74 | +22,5 % | plan dont les lampes portent des ombres ; cause non isolée |
| B05 cinq salles | 13,84 | 15,42 | +11,4 % | quatre salles sur cinq perdent leur soleil |
| B06 hangar | 16,87 | 16,74 | −0,8 % | plan à pièce sombre (les deux passes s'écartent de 16 % avant comme après : bruit) |
| **Moyenne** | **15,50** | **16,47** | **+6,3 %** | |

La série précédente, sur la version 4 (`data/render-bench-v-*.json`), donnait +10,9 % en moyenne (B05 +27,2 %, B04 +29,4 %, B06 −4,2 %). L'écart entre les deux séries dit le bruit de la machine de mesure : B03, B04 et B05 gagnent nettement dans les deux ; B01, B02 et B06 restent dans le bruit.

En Éco, les six scénarios touchent le plafond de 20 images par seconde avant comme après (première version mesurée) : aucun écart lisible.

**Robot qui tourne** (`data/turn-rate-lx24-sommets.log`, série B, version retenue, deux alternances de deux passes de 10 s) :

| Scène | Lampe du robot | Avant | Après | Écart |
|---|---|---|---|---|
| plateformes (soleil retiré) | éteinte | 14,78 | 19,30 | +30,6 % |
| photo (soleil retiré) | éteinte | 17,40 | 19,45 | +11,8 % (plafond atteint) |
| laboratoire (plan, deux lampes à ombre) | éteinte | 10,75 | 12,15 | +13,0 % |
| hauteurs (soleil gardé) | éteinte | 15,80 | 16,43 | +4,0 % (bruit) |
| kit (plan sans pièce sombre) | éteinte | 18,65 | 18,00 | −3,5 % (bruit) |
| « lampe » (salle noire) | allumée, halo | 15,88 | 15,60 | −1,7 % (bruit) |
| réveil (plan à pièce sombre) | éteinte | 19,05 | 17,92 | −5,9 % |
| réveil | allumée, halo | 14,07 | 14,38 | +2,1 % |
| hangar (plan à pièce sombre) | éteinte | 18,25 | 17,80 | −2,5 % |

**La pièce sombre d'un plan ne coûte plus de façon mesurable.** Testée par pixel (version 4), elle coûtait 5 à 15 % dans les deux niveaux qui en ont une (réveil, hangar). Testée aux sommets, deux séries encadrent zéro : série A, réveil 17,75 → 19,05 (+7 %) et hangar 16,40 → 17,65 (+8 %) ; série B, réveil −5,9 % et hangar −2,5 %, quand « kit », qui n'a pas de pièce sombre, bouge de −3,5 % dans la même série. Les huit passes réunies : réveil 18,40 → 18,49, hangar 17,33 → 17,73. Trois navigateurs en parallèle sur « réveil » : 16,6 à 17,6 images par seconde avant, 16,3 à 17,7 après, 30 pas de simulation par seconde des deux côtés. Ce qui reste par pixel est une multiplication et une variation interpolée ; son poids sur une carte graphique réelle n'est pas mesuré. Bissection des versions 1 à 4 : `data/turn-rate-lx24-bisect.log`.

Le test du navigateur qui marche dans « réveil » après export (`tests/e2e/game-export.spec.ts`) échouait dans les passes complètes : il était le seul à marcher (`goTo`) sans avoir installé l'horloge simulée, la marche n'avançait qu'à 14 % du rythme prévu (11 à 15 pas de simulation pour 100 tours de boucle, avant comme après ce lot) et il tenait en 25 à 29 s sur 30. Il installe maintenant l'horloge comme son jumeau des démos et a la marge des scénarios longs (60 s) : 15 réussites sur 15 à trois en parallèle. Chronométré seul, il dure autant sur l'ancienne construction que sur la nouvelle.

### Budget du jeu

Le jeu chargeait le module des thèmes du plan (1,6 ko gz) pour la seule fonction qui donne les rectangles d'une pièce. Elle a maintenant son module (`content/room-rects.ts`). JavaScript initial : 404,0 → **403,2 ko gz** ; plafond inchangé (404 ko), marge de 0,8 ko.

### Tests

- `tests/standard-light.test.ts` : lumière standard d'une salle muette ; migration v61 → v62 (salle sans bloc, part du soleil reportée à niveau égal, salle déjà sans soleil, lampes gardées à 3 et 5 m) ; lampe neuve à 1,2 sur 3 m ; plafonds des lampes de thème ; lumière d'un plan selon son niveau ; pièces sombres d'un plan (lampe générée, posée, éteinte ; plan sans lampe) ; ombre de la lampe dans tous les profils.
- `tests/room-mask.test.ts` : bit de pièce sombre dans la grille sans changer le numéro de pièce ; baisse d'ambiance sans branchement et halo sans racine ni puissance dans le shader, le test de pièce après le halo ; seule la lampe désignée porte un halo ; sans plan, aucune ligne du test de pièce n'est compilée ; sans pièce sombre, aucune lecture du bit.
- `tests/shadow-filter.test.ts`, `tests/light-language.test.ts`, `tests/fill-light.test.ts` : salle sombre lue sur ambiance + trois soleils.
- Tests navigateur adaptés : la carte d'ombre du soleil se vérifie dans « hauteurs » ; la lumière d'un plan se lit dans l'ambiance et les trois soleils.

### Retour arrière

Soleil : `sun: true` dans la lumière d'une salle. Traces : puissance et portée de la lampe, ou `THEME_LIGHTS`. Halo : `HALO.share = 0`. Pièce sombre : `DARK_PART = 1`.

### Limites propres à ces lots

- Valeurs (lumière standard, traces, halo, pièce sombre) réglées sur captures en rendu logiciel : un premier réglage, à revoir sur écran réel.
- La part du soleil reportée est juste pour un sol horizontal ; les murs changent selon leur orientation.
- Une pièce sombre est décidée au chargement : une lampe allumée plus tard par une énigme n'y relève pas l'ambiance.
- La veilleuse des commandes et l'humeur « entrée dans le noir » du robot suivent encore la salle entière (`darkRoom`), pas la pièce sombre d'un plan.
- Le Studio ne dit pas encore, dans « Moteur & performances », qu'un plan a une pièce sombre.

## 8. Limites

- Rendu logiciel, une machine, aucune qualification matérielle, aucun essai sur Firefox.
- Le banc plafonne à 20 images par seconde : B01, B02 et B06 ne peuvent montrer aucun gain, et celui de l'échelle 0,8 est un minimum.
- Passes courtes ; deux passes d'un même cas s'écartent jusqu'à 10 %. Seule l'échelle sort du bruit.
- Mémoire relevée robot immobile au départ de la scène : lampe éteinte dans plusieurs scènes, donc cartes d'ombre non allouées. Le pic d'une transition entre deux salles n'est pas mesuré.
- Octets demandés au pilote, non mémoire réellement tenue par la carte.
- Comparaisons d'images sur une vue par scène ; les scènes animées (plateformes, hauteurs) varient d'elles-mêmes de 0,6 % des pixels.
- Le mode `--cycle` du recensement (scènes enchaînées, écouteurs comptés) est écrit mais n'a pas été exploité ici : `room-cycles.mjs` et `player-cycles.mjs` couvrent déjà les fuites.

## 9. Décisions demandées à l'auteur

1. **Échelle de rendu en mode BD** : 1 (actuel), 0,8 fixe, ou adaptative par défaut. → **Adaptative par défaut** (LX-15).
2. **Ombres** : franches dans tous les profils ? Cartes de 512 en Normal ? → **Oui aux deux, à l'essai** (LX-16).
3. **Murs et sols** : leur donner les aplats, ou les laisser lisses. → **Aplats** (LX-19).
4. **Reflets d'environnement du profil Qualité** : les garder avec le style BD, ou les retirer. → **Gardés** ; rien ne change.

Réponses du 2026-12-07, [ADR 0135](../../adr/0135-style-bd-nettete-ombres-aplats.md).
