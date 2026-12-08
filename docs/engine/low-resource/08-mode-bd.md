# 08 — Mode BD : contour noir et aplats (couche de design)

Ajout du 2026-12-07, branche `claude/nifty-bohr-52w75i`. **État : implémenté, testé (unitaire et navigateur), mesuré en rendu logiciel. Non qualifié sur matériel, non mesuré sur Firefox.**

Demande : un trait noir autour de chaque objet du jeu, dans l'esprit des essais `experiment/comic-render-preview`, `experiment/comic-render-cost` et `experiment/comic-workbench`, sans calcul pour la superposition des objets ; puis finir le mode BD, très léger, avec le minimum de calculs.

## 1. Ce qui est en service

Le mode BD réunit deux effets, sous un seul réglage :

1. **Contour** : un trait noir de 5,5 px (pour une image de 720 px de haut ; la largeur suit la hauteur de l'image) autour de chaque objet éclairé et opaque.
2. **Aplats** : sur les corps du kit et sur R-01, la lumière des lampes est rangée en tons francs (éclairé, mi-éclairé, à l'ombre) au lieu d'un dégradé continu.

Portée :

- Sont entourés : le décor du kit (meubles, caisses, tuyaux…), les mécanismes (interrupteurs, portes, terminaux…), les modèles importés, R-01.
- Ne sont pas entourés :
  - la coque de la salle (`structure` = `wall`, `floor`, `ceiling`, `lintel`, `pillar`) et les finitions de mur ;
  - la maçonnerie nue : un bloc sans modèle (du kit ou importé, mesh de l'atelier compris) ni mécanisme (murs, sols et cloisons des salles antérieures au plan ; socles, mezzanines et garde-corps de la campagne) ;
  - les marquages (`decal`) et les volumes de déclenchement (`zone`) ;
  - ce qui n'est pas une matière éclairée et opaque : écrans, faisceaux, verre, objets en fondu.
- Portent les aplats : les quatre finis du kit (peinture, mat, métal, brillant) et le corps de R-01.
- Ne portent pas les aplats : murs, sols, plafonds, textures de surface, voyants, écrans, objets optiques, modèles importés. Les marquages, les ombres d'indice et les projections sont donc dessinés comme avant.

Réglage :

- « Mode BD (contour noir et aplats de lumière sur les objets) » dans « Réglages », coché par défaut, gardé par le navigateur, appliqué sans recharger la salle ni recompiler un shader.
- Pour les mesures : `?bd=0` ou `?bd=1` dans l'adresse l'emporte sur le réglage.
- Player, Studio et Lab partagent le même code : la vue d'édition montre le même rendu que le jeu.

## 2. Contour : coque inversée

Fichier : `src/rendering/outline.ts`.

Un objet entouré est dessiné une seconde fois, par une « coque » :

1. une seule matière pour toute la vue : `MeshBasicMaterial` noire, faces arrière seulement ;
2. dans le vertex shader, le sommet est poussé **à l'écran** d'une largeur constante, le long d'une normale lissée ;
3. sa profondeur est celle d'un point 0,2 % plus proche sur la même ligne de visée.

Ce qui dépasse autour de l'objet est son contour. Le tampon de profondeur fait le reste : un objet plus proche cache le trait d'un objet plus lointain, rien d'autre n'est calculé.

### 2.1 Combien de coques

Le coût du contour est son nombre d'appels de dessin. Trois règles le tiennent bas :

| Cas | Coques | Géométrie |
|---|---|---|
| Tout le décor fixe d'une salle (lots fusionnés) | **une seule** | réunion des lots qui prennent l'encre |
| Un objet du kit (corps + voyant, qui ne se séparent jamais) | **une** | réunion du corps et du voyant, partagée entre objets identiques |
| Autre mesh (modèle importé, pièce de R-01) | une par mesh | la géométrie du mesh, sans copie |

Mesuré dans six scènes du Lab, avant et après ces règles :

| Scène | Coques avant | Coques après |
|---|---|---|
| Galerie du kit | 93 | 63 |
| Démo 2 · Bureaux | 62 | 36 |
| Lumières et marquages | 53 | 27 |
| Objets, modules et console | 42 | 30 |
| Hauteurs et passerelles | 42 | 25 |
| Démo 4 · Hangar | 37 | 23 |

Relevé avant fusion : le décor fixe ne comptait que 3 à 6 coques ; 31 à 87 venaient des objets mobiles, deux par objet (corps et voyant).

La réunion a un second effet : les normales lissées sont calculées sur l'ensemble, ce qui soude deux matières d'une même boîte. Le trait ne s'ouvre plus à l'arête entre deux faces peintes différemment.

### 2.2 Normale lissée

Le kit est à facettes : un coin de boîte porte trois sommets et trois normales. Une coque poussée le long de ces normales s'ouvrirait à chaque arête.

`outlineNormals(geometry)` calcule donc, une fois par géométrie, un attribut `agiOutline` :

- les sommets sont soudés par position (grille de 1 mm) ;
- chaque point soudé reçoit la somme des normales des faces qui s'y rejoignent, pondérée par l'angle de la face en ce point (une face coupée en deux triangles pèse comme une seule) ;
- le résultat est stocké en octets signés normalisés : 3 octets par sommet.

### 2.3 Largeur constante à l'écran

```glsl
vec3 n = normalMatrix * agiOutline;
gl_Position.xy += n.xy / max(length(n.xy), 0.2) * agiOutlinePixel * gl_Position.w;
```

`agiOutlinePixel` vaut `2 × largeur / taille de l'image`, mis à jour au redimensionnement. Le trait fait au moins un pixel réellement dessiné, quelle que soit l'échelle de rendu (profil Économique, résolution adaptative).

### 2.4 Décalage de profondeur

Un meuble contre un mur a une face dans le plan même de ce mur. Sans décalage, son trait perdait le test de profondeur au hasard (constaté sur le classeur de la démo « Bureaux »).

La coque est donc dessinée 0,2 % plus près de l'œil, soit environ un pixel de l'image à toute distance. Un décalage relatif à la distance reste au-dessus de la précision du tampon de profondeur et ne dépasse jamais d'environ un pixel à l'intérieur de la silhouette.

Le décalage par pente (`polygonOffsetFactor` négatif) a été essayé et écarté : il laissait des points noirs isolés dans l'image.

## 3. Aplats : la lumière en tons francs

Fichier : `src/rendering/bd-tones.ts`.

### 3.1 Principe

À la fin du calcul d'éclairage que la matière fait déjà, la lumière diffuse des lampes est lue sur une échelle logarithmique. Un ton vaut un doublement de la lumière ; chaque ton est remplacé par son milieu, atteint sur une courte transition (12 % du ton).

```glsl
float light    = dot(directDiffuse, LUMA) / max(dot(albedo, LUMA), 0.0005);
float mantissa = intBitsToFloat((floatBitsToInt(max(light, 0.00001)) & 0x007FFFFF) | 0x3F800000); // 1 à 2
float flat     = mix(0.7071, 1.4142, smoothstep(1.0, 1.0867, mantissa)) / mantissa;
directDiffuse *= mix(1.0, flat, agiBdTones * 0.7);
```

Depuis l'[ADR 0131](../../adr/0131-aplats-lus-dans-le-flottant.md), aucun logarithme n'est calculé : un flottant porte déjà son doublement (l'exposant) et sa place dans ce doublement (la mantisse, de 1 à 2). Le shader lit la mantisse dans les bits du nombre. La première version (`log2`, `exp2`) donnait les mêmes tons ; elle coûtait 8 à 10 % d'images par seconde une fois les murs et les sols concernés.

Le facteur appliqué reste entre 0,71 et 1,41 : un objet n'est jamais noirci, jamais éclairé là où il ne l'était pas (vérifié par test).

### 3.2 Pourquoi une échelle logarithmique

Relevé en fausses couleurs dans trois scènes : la lumière des lampes sur une face va de 0 à plus de 4 fois la couleur de l'objet. Une première version à paliers réguliers (quatre par unité) ne changeait rien de visible : écart moyen de 0,27 sur 255, écart maximal de 12. Un ton par doublement correspond à ce que l'œil lit comme « éclairé, mi-éclairé, à l'ombre ».

### 3.3 Coût par construction

- Une dizaine d'opérations arithmétiques par pixel d'objet, aucune lecture de texture.
- Aucune passe, aucune cible de rendu, aucun programme de shader en plus : la matière modifiée remplace la matière d'origine.
- L'interrupteur est un uniforme partagé (`agiBdTones`) : couper le mode ne recompile rien.
- Seule la lumière diffuse directe est touchée : lumière d'ambiance, reflets, émission, textures et tests d'ombre restent tels quels.

## 4. Différence avec les essais « comic »

| | Essais `experiment/comic-*` | Mode BD en service |
|---|---|---|
| Contour | post-traitement plein écran : la scène est rendue dans une cible, puis 5 à 9 lectures de profondeur par pixel | géométrie : coques, aucun travail par pixel |
| Cible de rendu | RGBA16F + profondeur : 12 octets par pixel | aucune |
| Passe plein écran | une | aucune |
| Programmes de shader en plus | 7 à 8 | 1 (la coque) |
| Aplats | quatre seuils fixes sur les corps peints et mats | un ton par doublement, sur tous les corps du kit et R-01 |
| Arêtes internes d'un même objet (plis) | oui | non : silhouettes seulement |
| Arêtes de la salle (angle de deux murs) | oui | non |
| Coût mesuré | −13 à −19 % d'images par seconde (leur relevé, rendu logiciel) | voir § 5 |

## 5. Coût mesuré

Protocole : `tools/engine-audit/render-bench.mjs bd-0-a --profiles normal --bd 0`, puis `bd-1-a … --bd 1`, puis la même paire une seconde fois (`-b`), à la suite, sur la même machine. Scénarios B01 à B06, protocole court, profil Normal. Chromium sans tête, rendu logiciel SwiftShader, 4 cœurs, image de 1238 × 622. Arbre de travail au-dessus de `794121a`, avant que les piliers du plan et la maçonnerie nue ne soient retirés du contour (ce retrait ne peut que réduire le nombre de coques). Données : `data/render-bench-bd-{0,1}-{a,b}.json`.

**Qualification : NON QUALIFIÉ.** Le rendu logiciel donne des rapports entre deux états d'une même machine, jamais une tenue sur un vrai PC. En rendu logiciel les sommets et les pixels sont tous deux calculés par le processeur : la part de chacun n'est pas celle d'une puce graphique.

### 5.1 Images par seconde

| Scénario | Sans (passes a, b) | Avec (passes a, b) | Moyenne sans | Moyenne avec | Écart |
|---|---|---|---|---|---|
| B01 | 19,20 · 19,23 | 18,11 · 18,32 | 19,21 | 18,21 | −5,2 % |
| B02 | 17,00 · 16,59 | 16,33 · 15,80 | 16,80 | 16,06 | −4,3 % |
| B03 | 16,27 · 15,75 | 15,57 · 15,90 | 16,01 | 15,73 | −1,7 % |
| B04 | 14,15 · 14,12 | 13,98 · 13,53 | 14,13 | 13,75 | −2,7 % |
| B05 | 14,66 · 15,37 | 14,42 · 15,38 | 15,02 | 14,90 | −0,8 % |
| B06 | 18,73 · 17,83 | 17,86 · 18,71 | 18,28 | 18,29 | 0,0 % |
| **Moyenne** | | | **16,58** | **16,16** | **−2,5 %** |

Lecture :

- Le mode BD coûte ici **2,5 % d'images par seconde en moyenne, de 0 à 5 % selon le scénario**.
- Deux passes d'un même cas s'écartent jusqu'à 5 % (B05, B06) : seuls B01 et B02 montrent un écart du même signe et de la même taille dans les deux passes.
- Contour et aplats ne sont pas mesurés séparément.
- Pour comparaison, les essais « comic » perdaient 13 à 19 % sur B01 et B02 (leur relevé, autre machine, même type de rendu).

Une première mesure du contour seul, avant la fusion des coques et sur une seule passe, donnait des écarts de −7 % à +10 % de signe changeant : elle ne départageait rien et n'est pas gardée.

### 5.2 Travail ajouté

| Scénario | Appels de dessin sans → avec | Avant fusion des coques | Triangles sans → avec | Calcul JS d'une image (médiane) |
|---|---|---|---|---|
| B01 | 52 → 80 (+28) | +39 | 9 696 → 16 224 | 1,8 → 1,9 ms |
| B02 | 43 → 57 (+14) | +23 | 10 668 → 17 196 | 1,5 → 1,7 ms |
| B03 | 65 → 96 (+31) | +45 | 14 017 → 19 728 | 1,9 → 1,9 ms |
| B04 | 43 → 68 (+25) | +34 | 2 046 → 3 936 | 1,6 → 1,8 ms |
| B05 | 51 → 70 (+19) | +37 | 6 422 → 10 548 | 1,6 → 1,7 ms |
| B06 | 35 → 49 (+14) | +21 | 7 830 → 10 850 | 1,6 → 1,6 ms |

(Valeurs maximales d'une image pour les appels et les triangles ; médiane des deux passes pour le calcul JS.)

- Appels de dessin : +14 à +31 par image. La fusion des coques en a retiré un tiers à la moitié.
- Le maximum relevé est 96 appels (B03), pour une cible indicative de 150 dans docs/03. Les salles de la campagne ne sont pas mesurées.
- Triangles : +40 à +90 %, sans éclairage ni texture, presque tous rejetés par le test de profondeur.
- Calcul JavaScript d'une image : +0,1 ms environ.
- Programmes de shader : 0 à 1 de plus.
- Mémoire : par sommet entouré, 3 octets de normale lissée, plus 12 octets de position quand la coque réunit plusieurs meshes (décor fixe, objets du kit). Aucune texture, aucune cible de rendu.

### 5.3 Préparation à l'entrée d'une salle

Temps passé à réunir les géométries, calculer les normales lissées et créer les coques, lu sur `canvas[data-outline-ms]` (une fois par salle, même machine) :

| Scène | Coques | Préparation (deux relevés) |
|---|---|---|
| ANIM-06 · Banc de charge | 9 | 2,1 ms |
| Lumières et marquages | 27 | 4,5 ms |
| Démo 4 · Hangar | 23 | 8,6 à 8,7 ms |
| Hauteurs et passerelles | 25 | 8,1 à 12,1 ms |
| Objets, modules et console | 30 | 7,7 à 14,9 ms |
| Démo 2 · Bureaux | 36 | 9,9 à 14,2 ms |
| Galerie du kit | 63 | 9,0 à 16,3 ms |

Le banc de charge n'a que 9 coques : ses 126 cubes animés sont des blocs nus, que la règle de la maçonnerie laisse sans trait.

### 5.4 Ce qui reste à mesurer

- Un vrai PC à puce graphique intégrée : le coût attendu y est celui des appels de dessin et du test de profondeur ; ce n'est pas vérifié.
- Firefox.
- Contour et aplats séparément.
- Les profils Économique et Qualité avec l'état final (le profil Économique était plafonné à 20 images par seconde sur cette machine avant l'ajout : il ne départage rien ici).
- Les salles de la campagne.

## 6. Limites connues

- **Objet affleurant un mur** : un objet dont une face est dans le plan d'un mur, ou enfoncée de moins de 0,2 % de sa distance à l'œil, laisse paraître son trait à travers le mur, en pointillés. Constaté sur les piliers du plan et sur les murs en blocs nus des anciennes salles ; les deux sont désormais rangés avec la coque de la salle. Dix scènes du Lab revues à l'œil après correction : aucun pointillé. Un objet d'auteur posé exactement à fleur de mur peut encore en produire.
- **Bloc nu animé ou poussé sans mécanisme** : il compte comme maçonnerie et n'a pas de trait. Lui donner un modèle du kit lui rend son contour.
- **Base posée au sol** : vue de côté, le trait du bas d'un meuble passe sous le sol, qui le cache. Vue de dessus, il apparaît. C'est le comportement normal d'une coque inversée, et il respecte la consigne « pas de calcul pour la superposition ».
- **Pas de pli interne** : une boîte n'a de trait qu'à sa silhouette, pas sur ses arêtes vues de face.
- **Plaque à une seule face** : un quadrilatère sans épaisseur n'a pas de face arrière, donc pas de trait.
- **Objets fixes qui se touchent exactement** : leurs sommets communs sont soudés et partagent une normale ; le trait peut y être dévié ou plus fin. Non examiné cas par cas.
- **Coque unique du décor** : elle est dessinée entière dès qu'un objet fixe est à l'écran (plus de tri par lot). Ses triangles sont sans éclairage ni texture.
- **Maillages instanciés ou à squelette** : non entourés (aucun dans le jeu aujourd'hui).
- **Reflets et photos du robot** : le trait et les aplats y figurent.
- **Aplats sur lumière animée** : une lampe dont l'intensité varie fait passer une face d'un ton à l'autre ; la transition de 12 % l'adoucit sans la supprimer.
- **Modèles importés et surfaces texturées** : contour seulement, pas d'aplats.

## 7. Tests

- `tests/outline.test.ts` : coque de la salle, piliers et maçonnerie nue sans trait ; normales d'un coin de boîte ; une seule coque par mesh ; exclusions (verre, écran, mur) ; fondu ; largeur du trait ; une coque pour le corps et le voyant d'un objet du kit, géométrie partagée entre jumeaux ; une coque pour tout le décor, remplacée quand le décor est reconstruit ; soudure de deux matières.
- `tests/bd-tones.test.ts` : la modification du shader s'ajoute une fois, avant la somme de la lumière diffuse, sans lecture de texture ; facteur entre 0,71 et 1,41, croissant, sans saut ; corps du kit et de R-01 concernés, voyants exclus.
- `tests/e2e/outline.spec.ts` : la galerie du kit porte le trait (part de pixels noirs), le réglage du joueur le retire et le remet, `?bd=0` ouvre sans mode BD.
- `tests/e2e/game-export.spec.ts` (existant, conduite en temps réel, limite de 30 s) : dépassement de délai une fois dans une suite complète à trois processus. Seul, il passe 3 fois sur 3. Chronométré à part, le même trajet prend 18 à 33 s avec le mode BD et 24 à 27 s sans (cinq essais chacun) : la durée varie avec la charge de la machine, pas avec le mode.
- `tests/e2e/warmup.spec.ts` (existant) : aucune source de shader liée deux fois. Il a échoué une fois pendant ce travail (4 doublons) : le préchauffage compilait la coque de chaque objet sous chaque jeu de lumières. Corrigé : les coques sont retirées de cette compilation (`Outlines.without`).
- Scènes reproductibles : toute scène du Lab avec `?bd=0` ou `?bd=1` ; la galerie du kit (`?page=studio&scene=galerie-kit`) réunit tous les objets du kit.

## 8. Décisions laissées ouvertes

- Entourer aussi la coque de la salle (bouts de mur aux ouvertures, bords de plateforme) : essayé, lisible, mais dessine un trait à chaque jonction de deux dalles de sol ; non retenu sans avis.
- Largeur et couleur du trait : deux constantes dans `outline.ts` (`OUTLINE_WIDTH`, `OUTLINE_COLOR`).
- Force et finesse des aplats : deux constantes dans `bd-tones.ts` (transition, part de l'aplat). Le pas d'un ton, un doublement, est celui du flottant lui-même (ADR 0131) : le changer demanderait de revenir au logarithme.
- Plis internes : demanderaient soit le post-traitement des essais (coût ci-dessus), soit des arêtes dessinées comme géométrie à la compilation de la salle.
