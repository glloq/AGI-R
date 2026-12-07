# 08 — Contour noir des objets (couche de design)

Ajout du 2026-12-07, branche `claude/nifty-bohr-52w75i`. **État : implémenté, testé (unitaire et navigateur), mesuré en rendu logiciel. Non qualifié sur matériel, non mesuré sur Firefox.**

Demande : un trait noir autour de chaque objet du jeu, dans l'esprit des essais `experiment/comic-render-preview`, `experiment/comic-render-cost` et `experiment/comic-workbench`, sans calcul pour la superposition des objets.

## 1. Ce qui est en service

- Chaque objet éclairé et opaque porte un trait noir de 5,5 px (pour une image de 720 px de haut ; la largeur suit la hauteur de l'image).
- Sont entourés : le décor du kit (meubles, caisses, tuyaux…), les mécanismes (interrupteurs, portes, terminaux…), les modèles importés, les piliers, R-01.
- Ne sont pas entourés :
  - la coque de la salle (`structure` = `wall`, `floor`, `ceiling`, `lintel`) et les finitions de mur ;
  - les marquages (`decal`) et les volumes de déclenchement (`zone`) ;
  - ce qui n'est pas une matière éclairée et opaque : écrans, faisceaux, verre, objets en fondu.
- Réglage du joueur : « Contour noir autour des objets » dans « Réglages », coché par défaut, gardé par le navigateur, appliqué sans recharger la salle.
- Pour les mesures : `?outline=0` ou `?outline=1` dans l'adresse l'emporte sur le réglage.
- Player, Studio et Lab partagent le même code : la vue d'édition montre le même trait que le jeu.

## 2. Technique : coque inversée

Fichier : `src/rendering/outline.ts`.

Chaque mesh entouré reçoit un mesh enfant, sa « coque » :

1. même géométrie que l'objet (aucune copie de sommets) ;
2. une seule matière pour toute la vue : `MeshBasicMaterial` noire, faces arrière seulement ;
3. dans le vertex shader, le sommet est poussé **à l'écran** d'une largeur constante, le long d'une normale lissée ;
4. sa profondeur est celle d'un point 0,2 % plus proche sur la même ligne de visée.

Ce qui dépasse autour de l'objet est son contour. Le tampon de profondeur fait le reste : un objet plus proche cache le trait d'un objet plus lointain, rien d'autre n'est calculé.

### 2.1 Normale lissée

Le kit est à facettes : un coin de boîte porte trois sommets et trois normales. Une coque poussée le long de ces normales s'ouvrirait à chaque arête.

`outlineNormals(geometry)` calcule donc, une fois par géométrie, un attribut `agiOutline` :

- les sommets sont soudés par position (grille de 1 mm) ;
- chaque point soudé reçoit la somme des normales des faces qui s'y rejoignent, pondérée par l'angle de la face en ce point (une face coupée en deux triangles pèse comme une seule) ;
- le résultat est stocké en octets signés normalisés : 3 octets par sommet.

L'attribut vit sur la géométrie de l'objet : il est libéré avec elle, sans cycle de vie à part.

### 2.2 Largeur constante à l'écran

```glsl
vec3 n = normalMatrix * agiOutline;
gl_Position.xy += n.xy / max(length(n.xy), 0.2) * agiOutlinePixel * gl_Position.w;
```

`agiOutlinePixel` vaut `2 × largeur / taille de l'image`, mis à jour au redimensionnement. Le trait fait au moins un pixel réellement dessiné, quelle que soit l'échelle de rendu (profil Économique, résolution adaptative).

### 2.3 Décalage de profondeur

Un meuble contre un mur a une face dans le plan même de ce mur. Sans décalage, son trait perdait le test de profondeur au hasard (constaté sur le classeur de la démo « Bureaux »).

La coque est donc dessinée 0,2 % plus près de l'œil, soit environ un pixel de l'image à toute distance. Un décalage relatif à la distance reste au-dessus de la précision du tampon de profondeur et ne dépasse jamais d'environ un pixel à l'intérieur de la silhouette.

Le décalage par pente (`polygonOffsetFactor` négatif) a été essayé et écarté : il laissait des points noirs isolés dans l'image.

## 3. Différence avec les essais « comic »

| | Essais `experiment/comic-*` | Contour en service |
|---|---|---|
| Principe | post-traitement plein écran : la scène est rendue dans une cible, puis 5 à 9 lectures de profondeur par pixel | géométrie : une coque par objet, aucun travail par pixel |
| Cible de rendu | RGBA16F + profondeur : 12 octets par pixel | aucune |
| Passe plein écran | une | aucune |
| Programmes de shader en plus | 7 à 8 | 1 |
| Arêtes internes d'un même objet (plis) | oui | non : silhouettes seulement |
| Arêtes de la salle (angle de deux murs) | oui | non |
| Coût mesuré | −13 à −19 % d'images par seconde (leur relevé, rendu logiciel) | voir § 4 |

Le trait obtenu est plus net (pas de crénelage dû à un seuil sur la profondeur) et plus épais ; il ne dessine pas les plis internes.

## 4. Coût mesuré

Protocole : `tools/engine-audit/render-bench.mjs contour-0 --profiles normal,fluid --outline 0`, puis `contour-1 … --outline 1`, à la suite, sur la même machine. Scénarios B01 à B06, protocole court, **une seule passe par cas**. Chromium sans tête, rendu logiciel SwiftShader, 4 cœurs, image de 1238 × 622. Arbre de travail au-dessus de `afbd0f0`. Mesure faite avant la correction du préchauffage (§ 6), qui ne touche pas le dessin d'une image. Données : `data/render-bench-contour-0.json`, `data/render-bench-contour-1.json`.

**Qualification : NON QUALIFIÉ.** Le rendu logiciel donne des rapports entre deux états d'une même machine, jamais une tenue sur un vrai PC.

### 4.1 Images par seconde

| Scénario | Normal sans | Normal avec | Écart | Qualité sans | Qualité avec | Écart |
|---|---|---|---|---|---|---|
| B01 | 19,70 | 19,90 | +1,0 % | 10,55 | 11,14 | +5,6 % |
| B02 | 18,53 | 17,20 | −7,2 % | 11,44 | 12,44 | +8,7 % |
| B03 | 15,58 | 16,97 | +8,9 % | 10,35 | 10,03 | −3,1 % |
| B04 | 14,05 | 15,42 | +9,8 % | 11,26 | 10,75 | −4,5 % |
| B05 | 15,46 | 16,36 | +5,8 % | 12,07 | 11,51 | −4,6 % |
| B06 | 19,14 | 19,40 | +1,4 % | 11,74 | 11,16 | −4,9 % |
| **Moyenne** | **17,08** | **17,54** | **+2,7 %** | **11,24** | **11,17** | **−0,6 %** |

Lecture : les écarts vont de −7 % à +10 % et changent de signe d'un cas à l'autre. C'est la dispersion d'une passe unique sur cette machine, pas un effet du contour. **Le coût du contour n'est pas mesurable ici : il est inférieur au bruit, de l'ordre de ±8 %.** Il n'est pas démontré nul.

Pour comparaison, les essais « comic » perdaient 13 à 19 % sur B01 et B02 (leur relevé, autre machine, même type de rendu).

### 4.2 Travail ajouté

| Scénario | Appels de dessin sans → avec | Triangles sans → avec | Calcul JS d'une image (médiane) |
|---|---|---|---|
| B01 | 53 → 92 | 9 696 → 16 158 | 1,6 → 1,6 ms |
| B02 | 43 → 66 | 10 668 → 17 086 | 1,5 → 1,5 ms |
| B03 | 65 → 110 | 14 017 → 19 634 | 2,0 → 1,7 ms |
| B04 | 43 → 77 | 2 046 → 3 936 | 1,6 → 1,5 ms |
| B05 | 51 → 88 | 6 422 → 10 526 | 1,6 → 1,5 ms |
| B06 | 35 → 56 | 7 830 → 10 768 | 1,4 → 1,4 ms |

(Profil Normal ; valeurs maximales d'une image pour les appels et les triangles.)

- Appels de dessin : +21 à +45 par image, soit +50 à +80 %. C'est le vrai prix de la technique.
- Le maximum relevé est 110 appels (B03, Normal), sous la cible indicative de 150 de docs/03 ; la marge y passe de 85 à 40 appels. Une salle plus chargée que B03 peut dépasser la cible : non vérifié sur les salles de la campagne.
- Réduction possible, non faite : toutes les coques d'une salle partagent une seule matière ; les coques des objets immobiles peuvent être fusionnées en un seul appel.
- Triangles : +40 à +90 %. Ce sont des triangles sans éclairage ni texture, presque tous rejetés par le test de profondeur.
- Programmes de shader : 0 à 1 de plus selon le cas.
- Mémoire : 3 octets par sommet entouré, aucune texture, aucune cible de rendu.

### 4.3 Préparation à l'entrée d'une salle

Temps passé à calculer les normales lissées et à créer les coques, lu sur `canvas[data-outline-ms]` (une fois par salle, même machine) :

| Scène | Coques | Préparation |
|---|---|---|
| ANIM-06 · Banc de charge | 137 | 3,1 ms |
| Hauteurs et passerelles | 42 | 4,6 ms |
| Démo 4 · Hangar | 37 | 4,8 ms |
| Galerie du kit | 93 | 7,3 ms |
| Objets, modules et console | 42 | 12,1 ms |
| Démo 2 · Bureaux | 62 | 16,6 ms |

### 4.4 Ce qui reste à mesurer

- Plusieurs passes par cas, pour séparer le coût du bruit.
- Un vrai PC à puce graphique intégrée : le coût attendu y est celui des appels de dessin et du test de profondeur, non celui d'un calcul par pixel ; ce n'est pas vérifié.
- Firefox.
- Le profil Économique (plafonné à 20 images par seconde sur cette machine avant l'ajout : il ne départage rien ici).

## 5. Limites connues

- **Base posée au sol** : vue de côté, le trait du bas d'un meuble passe sous le sol, qui le cache. Vue de dessus, il apparaît. C'est le comportement normal d'une coque inversée, et il respecte la consigne « pas de calcul pour la superposition ».
- **Pas de pli interne** : une boîte n'a de trait qu'à sa silhouette, pas sur ses arêtes vues de face.
- **Plaque à une seule face** : un quadrilatère sans épaisseur n'a pas de face arrière, donc pas de trait.
- **Objet peint de plusieurs matières** (`surface` par face) : chaque matière est un lot à part ; à l'arête entre deux matières la coque peut s'ouvrir d'un trait fin.
- **Objets fusionnés qui se touchent exactement** : dans un même lot statique, leurs sommets communs sont soudés et partagent une normale ; le trait peut y être dévié ou plus fin. Non examiné cas par cas.
- **Maillages instanciés ou à squelette** : non entourés (aucun dans le jeu aujourd'hui).
- **Reflets et photos du robot** : le trait y figure, avec la même largeur relative.

## 6. Tests

- `tests/outline.test.ts` : normales d'un coin de boîte, une seule coque par mesh, exclusions (verre, écran, mur), fondu, largeur du trait, lots de la coque de salle tenus à part.
- `tests/e2e/warmup.spec.ts` (existant) : aucune source de shader liée deux fois. Il a échoué une fois pendant ce travail (4 doublons) : le préchauffage compilait la coque de chaque objet sous chaque jeu de lumières. Corrigé : les coques sont retirées de cette compilation (`Outlines.without`).
- `tests/e2e/outline.spec.ts` : la galerie du kit porte le trait (part de pixels noirs), le réglage du joueur le retire et le remet, `?outline=0` ouvre sans trait.
- Scènes reproductibles : toute scène du Lab avec `?outline=0` ou `?outline=1` ; la galerie du kit (`?page=studio&scene=galerie-kit`) réunit tous les objets du kit.

## 7. Décisions laissées ouvertes

- Entourer aussi la coque de la salle (bouts de mur aux ouvertures, bords de plateforme) : essayé, lisible, mais dessine un trait à chaque jonction de deux dalles de sol ; non retenu sans avis.
- Largeur et couleur du trait : deux constantes dans `outline.ts` (`OUTLINE_WIDTH`, `OUTLINE_COLOR`).
- Plis internes : demanderaient soit le post-traitement des essais (coût ci-dessus), soit des arêtes dessinées comme géométrie à la compilation de la salle.
