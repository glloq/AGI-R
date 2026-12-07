# 07 — Mesures de l'étude Low Resource

Tout ce qui suit est mesuré le 2026-12-07 sur la révision `50e46fd` de `main`, dans le conteneur de développement. **Aucun chiffre ne qualifie un matériel** : Node mesure V8 seul, et Chromium sans tête dessine sur le processeur (SwiftShader). Les rapports entre variantes sont exploitables ; les valeurs absolues ne disent rien d'un ancien PC, et rien de Firefox.

## 1. Environnement et protocole

| | |
|---|---|
| Machine | conteneur Linux, charge partagée (bruit visible : voir les écarts entre passes) |
| Node, V8 | v22.23.5, 12.4.254.21 (le dépôt demande Node ≥ 24 : `npm ci` avertit, tout fonctionne) |
| Navigateur | Chromium 1243 de Playwright, `--use-angle=swiftshader`, sans tête |
| Three.js | r187 |
| Bancs de processeur | `tools/engine-audit/vitest.bench.config.ts` : un processus par fichier, `--expose-gc`, espace jeune de 256 Mio pour qu'aucun ramassage ne tombe dans une mesure ; minimum de 5 à 7 passes |
| Banc d'image | une page autonome, 3 passes alternées de 8 s après 1 s de chauffe, par variante et par taille ; médiane des médianes de passe |

Écart au protocole du cahier (3 passes de 120 s après 10 s de chauffe) : il vaut pour les scénarios B01 à B06 du moteur ; le banc d'éclairage, qui compare dix variantes en deux tailles, a été tenu à 3 × 8 s (soixante mesures, neuf minutes). Son bruit est donné ligne par ligne.

Règle de lecture : un écart inférieur au bruit affiché n'est pas un résultat.

## 2. Simulation de référence (X-BASE)

`npm run bench:sim`, 104 salles, 5 passes, trois scénarios par salle. Fichier : `data/sim-bench-main-50e46fd.json`.

| Par tick | Repos | Conduite | Conduite + projecteur |
|---|---|---|---|
| Durée médiane des salles | 1,36 µs | 2,65 µs | 3,13 µs |
| 95ᵉ centile des salles | 5,63 µs | 11,99 µs | 19,19 µs |
| Salle la plus lente | 16,89 µs | 27,91 µs | 32,14 µs |
| Somme des 104 salles | 214,9 µs | 434,2 µs | 578,1 µs |
| Tas alloué, médiane | 4 863 octets | — | — |
| Tas alloué, 95ᵉ centile | 27 582 octets | — | — |
| Tas alloué, maximum | 34 251 octets | 39 674 octets | — |

Le pas de simulation dure 33 333 µs : le tick le plus lent en occupe 0,10 %. Entités par salle : médiane 16, maximum 142.

## 3. Recensement du travail par tick (X-CENSUS)

`lowres-work-census.test.ts` enveloppe cinq méthodes par un compteur (aucune durée mesurée), 600 ticks, 104 salles, trois scénarios. Fichier : `data/work-census.json`. Valeurs par tick.

| Appels par tick | Repos : médiane / p95 / max | Conduite | Conduite + projecteur |
|---|---|---|---|
| `refreshFrom` (graphe, laser) | 0 / 0 / 0,55 (4 salles) | 0 / 0,19 / 0,55 | 0 / 0,19 / 0,55 |
| `commitOutputs` | 0,51 / 4 / 7 | 0,51 / 4 / 7 | 0,51 / 4 / 7 |
| … dont sans effet | 0 / 4 / 7 (49 salles) | 0 / 4 / 7 | 0 / 4 / 7 |
| `obstruction` | 0 / 0 / 2 (1 salle) | 0 / 0 / 2 | 0 / 0,56 / 3,53 |
| tests de boîte | 0 / 0 / 162 | 0 / 0 / 162 | 0 / 17 / 162 |
| `position()` | 2 / 15 / 83 | 3 / 42 / 121 | 4 / 44 / 121 |
| révision incrémentée | 0 / 0,51 / 1 | 0,83 / 1 / 1 | 0,83 / 1 / 1 |

Lecture :

- Le graphe de signaux n'est **jamais** réévalué au repos dans 100 salles sur 104 ; les quatre autres ont une plateforme ou un automate en marche (hauteurs 0,55, plateformes et elevators 0,51, automates 0,07 appel par tick).
- `commitOutputs` est appelé pour rien : dans 49 salles, tous ses appels au repos sont sans effet, jusqu'à 7 par tick.
- La requête spatiale la plus chère du jeu, au tick, fait 162 tests de boîte (galerie-portes-2).
- **La révision monte au repos** dans 7 salles : à chaque tick dans galerie-voix, surveillance et haut-parleurs ; un tick sur deux dans hauteurs, plateformes, elevators ; 7 % des ticks dans automates. Six autres salles ne la montent qu'une fois, au premier tick. Chaque incrément vaut une image complète à l'échéance suivante.

Ce banc ne compte pas le travail de la vue ni celui de la session : la boucle au repos de la page du jeu n'a pas été mesurée (lot LX-04).

## 4. Requêtes spatiales et micro-coûts (X-SPATIAL, X-MICRO)

### 4.1. Requêtes spatiales

`lowres-spatial-bench.test.ts`, 2 000 requêtes par cas, minimum de 5 passes, **parité exacte exigée et obtenue** (0 écart entre toutes les variantes, et avec `World.obstruction` sur les salles réelles). Fichier : `data/spatial-bench.json`. Couche opaque des 104 salles : médiane 9 boîtes, 95ᵉ centile 61, maximum 111.

Nanosecondes par requête, rayon court / rayon long ; entre parenthèses, tests de boîte par requête.

| Cas | `World.obstruction` | Parcours seul | Positions rangées | Grille 1 m | Grille 2 m | Hiérarchie |
|---|---|---|---|---|---|---|
| bureaux, 111 boîtes | 4 902 / 6 093 | 2 476 / 3 179 | 2 229 / 2 851 | 299 / 433 (5,7 / 7,8) | 378 / 511 | 966 / 1 455 |
| galerie-portes-2, 81 | 5 462 / 6 744 | 1 682 / 2 107 | 1 498 / 2 760 | 250 / 438 (4,1 / 6,9) | 297 / 483 | 892 / 1 453 |
| galerie-portes, 66 | 4 324 / 5 174 | 1 530 / 1 809 | 1 273 / 1 682 | 234 / 409 (3,8 / 6,1) | 283 / 469 | 935 / 1 505 |
| synthétique, 10 | — | 344 / 387 | 308 / 335 | 210 / 237 (2,5 / 2,9) | 293 / 321 | 354 / 396 |
| synthétique, 30 | — | 925 / 1 183 | 811 / 1 029 | 294 / 418 | 380 / 522 | 703 / 968 |
| synthétique, 150 | — | 3 745 / 5 206 | 3 472 / 4 579 | 297 / 507 (3,8 / 6,9) | 397 / 627 | 927 / 1 736 |
| synthétique, 600 | — | 12 937 / 18 872 | 12 385 / 16 192 | 306 / 676 | 410 / 784 | 1 051 / 2 780 |
| synthétique, 1 200 | — | 24 638 / 36 013 | 23 732 / 31 193 | 318 / 805 (4,0 / 12,2) | 436 / 929 | 1 102 / 3 267 |

Construction : grille 1 m, 14 µs et 4,0 ko à 150 boîtes synthétiques, 119 µs et 30 ko à 1 200 ; 47 à 240 µs dans les salles réelles, dont les murs couvrent beaucoup de cases. Hiérarchie : 70 µs à 150, 1 123 µs à 1 200.

Lecture :

- `World.obstruction` coûte deux fois le parcours nu : `where()` et le filtre des identifiants ignorés valent autant que l'intersection.
- Ranger les positions d'avance rapporte 4 à 17 % ; ce n'est pas un levier.
- La grille est quasi indépendante du nombre de boîtes (0,2 à 0,8 µs) et gagne dès 10 boîtes ; la hiérarchie est trois fois plus lente que la grille à tous les volumes.
- Au tick, le gain absolu est de l'ordre de 5 µs dans le pire des cas livrés : sans intérêt. Pour 224 000 rayons de cuisson dans « bureaux », il sépare ≈ 0,6 à 0,7 s de ≈ 0,07 à 0,1 s (extrapolation des coûts par requête, non mesurée de bout en bout).

### 4.2. Micro-coûts JavaScript

`lowres-js-micro.test.ts`, minimum de 7 passes, 150 éléments par appel. Fichier : `data/js-micro.json`. La colonne d'octets du fichier n'est pas fiable à cette échelle et n'est pas reprise.

| Opération (150 éléments) | Forme actuelle | Variante | Rapport |
|---|---|---|---|
| `intersectBox` | 3 112 ns | boucle indexée : 2 120 ns | ×1,5 |
| Test de portée | `Math.hypot` : 2 638 ns | `Math.sqrt` : 241 ns ; carrés : 121 ns | ×11 ; ×22 |
| Sinus | `Math.sin` : 951 ns | table de 4 096 : 137 ns | ×6,9 |
| Recouvrement de boîtes | objets : 305 ns | `Float64Array` : 276 ns | ×1,1 |
| Ensemble d'identifiants | `Set<string>` : 1 253 ns | bitset : 187 ns | ×6,7 |
| Valeurs du graphe | `Map` neuve : 4 078 ns | tableau réutilisé : 169 ns | ×24 |
| Positions | tuple neuf : 631 ns | tuple réutilisé : 301 ns | ×2,1 |

Tous ces rapports sont réels dans V8 ; aucun ne porte sur un coût qui existe à l'échelle du jeu (§ 2 et 3). Le seul à garder en tête est `Math.hypot` : onze fois plus lent, et son remplacement **change l'arrondi**. SpiderMonkey n'a pas été mesuré.

## 5. Chemins d'éclairage (X-SHADING)

`lowres-shading-bench.mjs`. Une salle fermée de 12 × 3 × 8 m découpée tous les 0,5 m, quarante meubles, 2 896 triangles en un appel, une texture 256² ; caméra tournant à l'intérieur, tout l'écran couvert. Le moteur n'est pas chargé : seuls le matériau et les lumières changent. Chaque image est suivie de la lecture d'un pixel pour attendre le rendu. Fichier : `data/shading-bench.json`.

| Variante | 1280×720 : ms, écart entre passes, relatif | 832×468 : ms, écart, relatif |
|---|---|---|
| Standard, hémisphère + sonde, 0 lampe | 53,1 ; 6,6 % ; 0,74 | 22,7 ; 7,0 % ; 0,64 |
| Standard, 2 lampes ponctuelles (budget Éco) | 65,8 ; 10,5 % ; 0,92 | 31,7 ; 9,1 % ; 0,90 |
| **Standard, 3 lampes (budget Normal) — référence** | **71,9 ; 4,9 % ; 1,00** | **35,4 ; 10,7 % ; 1,00** |
| Standard, 6 lampes (budget Qualité) | 94,2 ; 7,1 % ; 1,31 | 45,2 ; 15,0 % ; 1,28 |
| Lambert, 3 lampes | 55,6 ; 8,6 % ; 0,77 | 29,5 ; 27,8 % ; 0,83 |
| Phong, 3 lampes | 72,5 ; 7,0 % ; 1,01 | 31,3 ; 21,7 % ; 0,88 |
| Basic × lumière cuite au sommet, 1 attribut | 39,5 ; 16,5 % ; 0,55 | 17,0 ; 4,1 % ; 0,48 |
| Basic × lumière cuite, 4 styles, un poids changé à chaque image | 39,0 ; 5,1 % ; 0,54 | 16,5 ; 4,2 % ; 0,47 |
| Lambert + lumière cuite à 3 styles + 1 lampe ponctuelle | 52,9 ; 4,5 % ; 0,74 | 20,9 ; 8,6 % ; 0,59 |
| Standard + lumière cuite à 3 styles + 1 lampe ponctuelle | 56,8 ; 5,1 % ; 0,79 | 25,3 ; 2,4 % ; 0,72 |

Lecture :

1. **Le prix est au pixel.** 42 % des pixels donnent 43 à 49 % du temps.
2. **Une lampe au pixel coûte ≈ 6 à 7 ms à 1280×720** dans ce rendu logiciel (de 0 à 3 lampes : +18,8 ms ; de 3 à 6 : +22,3 ms), ≈ 4 ms à 832×468.
3. **Quatre styles commutables ne coûtent rien de plus qu'une couleur de sommet** (39,0 contre 39,5 ms ; 16,5 contre 17,0), y compris quand un poids change à chaque image.
4. **Le plancher est haut** : une image texturée sans aucun éclairage au pixel coûte déjà 47 à 55 % de la référence. Supprimer tout l'éclairage dynamique ne peut pas doubler la cadence.
5. **Remplacer les lampes de salle par de la lumière cuite, en gardant le matériau actuel et une lampe mobile**, rend 21 % (1280×720) à 28 % (832×468) face au budget Normal, 14 à 20 % face à l'Éco, 40 à 44 % face à la Qualité. Ces écarts dépassent le bruit, sauf le premier face à l'Éco à 1280×720.
6. **Lambert contre Standard** : 17 à 23 % de moins à 3 lampes, mais avec 9 à 28 % d'écart entre passes ; Phong ne se distingue pas de Standard. Non concluant.

Limites propres à ce banc, à ne pas oublier :

- La scène n'a ni carte d'ombre, ni masque de pièce, ni soleil, ni reflets : dans le moteur, la part des lampes dans le coût d'un pixel est plus faible, donc le gain relatif aussi.
- SwiftShader exécute les shaders sur le processeur : le rapport entre arithmétique, lecture de texture et bande passante mémoire n'est pas celui d'une puce intégrée. Un GPU réel peut donner un gain plus fort (shader plus court) comme plus faible (image bornée par le débit mémoire).
- L'essai E4 de docs/engine/26 avait mesuré +1 % pour Lambert dans le moteur, sur une partie des surfaces ; les deux résultats ne portent pas sur la même question.

**Piège de mesure relevé.** Dans Chromium, `gl.finish()` rend la main sans attendre le rendu : le premier essai du banc comptait 77 256 « images » par seconde. Seule une lecture (`readPixels`) attend l'image. Tout outil du dépôt qui mesure un temps d'image doit s'en assurer.

## 6. Référence de cadence du moteur (B01 à B06)

`tools/engine-audit/render-bench.mjs lowres-main-50e46fd --profiles eco,normal --protocol short`, fenêtre 1280×720, rendu logiciel, **une seule passe courte par cas** (le protocole complet, 3 × 120 s, n'a pas été joué : il prend environ 80 minutes et ne qualifierait toujours rien). Lancé sur le commit de travail `d631947`, dont `src/` est identique à `50e46fd`. Fichier : `data/render-bench-main-50e46fd.json`.

| Scénario (salle) | Éco 804×404 : img/s, p95 | Normal 1238×622 : img/s, p95 | Appels | Triangles max | Programmes | Passes d'ombre par seconde (Normal) |
|---|---|---|---|---|---|---|
| B01 kit | 20,0 ; 50,1 ms | 19,9 ; 66,6 ms | 53 / 49 | 9 696 | 16 | 0 |
| B02 hauteurs | 20,0 ; 50,1 ms | 18,3 ; 66,7 ms | 32 / 43 | 10 668 | 16 | **8,3** (115 appels hors écran par seconde) |
| B03 bureaux | 19,8 ; 66,6 ms | 17,9 ; 83,3 ms | 65 / 68 | 14 065 | 17 | 0 |
| B04 optique | 20,0 ; 50,1 ms | 16,7 ; 83,4 ms | 43 | 2 046 | 16 | 0,2 |
| B05 parcours de 5 salles | 19,8 ; 50,1 ms | 16,5 ; 83,4 ms | 51 | 6 422 | 32 | 0,4 |
| B06 hangar | 20,0 ; 50,1 ms | 19,3 ; 66,7 ms | 34 | 7 912 | 17 | 0 |

JavaScript par image : médiane 1,1 à 1,5 ms, 95ᵉ centile 1,6 à 2,7 ms, dans les douze cas. Chargement d'une scène : 266 à 440 ms. Textures estimées : 5,7 à 10,6 Mio en Éco, 16,2 à 23,4 Mio en Normal.

Lecture :

- En Éco, le rendu logiciel de ce conteneur tient le plafond de 20 images par seconde partout : **ce banc ne peut pas montrer un gain en Éco** ; un gain n'y serait visible que sur une machine plus lente ou avec le plafond levé pour la mesure.
- En Normal, la cadence tombe à 16,5 à 19,9 : c'est le profil où un prototype de LX-01 sera lisible ici.
- B04 est le plus lent en Normal avec 2 046 triangles et 43 appels : ni la géométrie ni les appels ne font le temps d'image.
- B02 redessine 8,3 passes d'ombre par seconde : une plateforme en mouvement invalide les cartes en continu. C'est le cas d'école de T-16.
- Le JavaScript d'une image reste entre 1 et 3 ms, comme dans les audits précédents.

## 7. Vérifications du dépôt

Sur `50e46fd`, avant tout ajout : `npm ci` réussi ; `npm run typecheck` réussi ; `npm test` 192 fichiers, 2 836 tests réussis, 2 ignorés ; `npm run build` réussi (`session` 354,55 ko, 119,56 ko gzip ; `three` 594,92 ko, 147,51 ko gzip). Après ajout des bancs et des documents : `npm run typecheck` et `npm run lint` réussis ; `npm test` 192 fichiers, 2 836 réussis, 2 ignorés ; `npm run build` réussi ; `npm run audit:imports` 452 modules, 0 cycle, 0 frontière franchie. Tests navigateur non relancés : aucun fichier du moteur n'est modifié.

## 8. Ce qui n'a pas été mesuré

- **Aucun matériel réel**, aucune puce intégrée, aucun pilote. Rien ici n'est « qualifié matériel ».
- **Firefox** : ni cadence, ni compilation des shaders, ni ramasse-miettes.
- La cuisson de lumière de bout en bout (durée, image, parité) : seuls ses deux constituants le sont (coût d'un rayon, coût d'un pixel).
- La latence entre une touche et l'image ; la régularité du pas à l'écran.
- La boucle au repos de la page du jeu ; l'ampleur de la fuite de l'écouteur du terminal.
- Le pic de mémoire d'une transition de salle ; la mémoire vidéo réelle.
- Le coût de `checkShaderErrors`, de l'ordre de dessin, du fil audio.
- Le nombre de salles livrées qui dépassent quatre groupes de lampes commutables.
