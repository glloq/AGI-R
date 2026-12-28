# 23 — Parité de la lumière entre la logique et l'image (LO-2)

État : **implémenté et testé** (unitaire, suite navigateur de non-régression). L'image elle-même n'est pas mesurée : la parité est établie sur les paramètres donnés au moteur de rendu et sur ses formules, épinglées par test. **Aspect à valider à l'œil ; non qualifié sur matériel.** Décision : [ADR 0057](../adr/0057-parite-lumiere-logique-image.md). Applique la proposition B2 de [docs/38](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/38-audit-eclairage-ombres.md) et corrige ses constats H1 et H2.

## 1. Le défaut

La logique d'une lampe est géométrique (`src/runtime/lighting.ts`) : un point est éclairé s'il est **dans le cône** (net) et **à portée**, sans obstacle. Le moteur de rendu, lui, estompe la lampe :

- au bord du cône : pleine lumière seulement dans `angle × (1 − pénombre)`, plus rien à `angle` ;
- vers le bout de la portée : fenêtre `(1 − (d / portée)⁴)²`, soit 35 % à 0,8 × portée, 12 % à 0,9, rien à 1.

Avec les mêmes nombres des deux côtés, l'image s'éteignait exactement là où la logique s'arrête : un capteur de lumière posé au bord d'un cône ou en bout de portée était **actif sans paraître éclairé**. La lampe du robot (cône logique de 30°, pénombre 0,6) n'était en pleine lumière que dans 12°.

## 2. La règle

`src/content/light-shape.ts` (pur) donne la **forme visuelle** d'une lampe à partir de sa forme logique. La logique ne lit jamais ces valeurs ; les données des salles ne changent pas.

| | Logique (inchangée) | Image |
|---|---|---|
| Cône d'un spot | demi-angle `angle`, bord net | demi-angle élargi pour qu'il reste **exactement la moitié** de la lumière au demi-angle logique |
| Portée | `range` | `range / 0,8` : il reste **35 %** de la lumière à la portée logique |

- Le demi-angle visuel est celui dont le fondu (un `smoothstep` entre deux cosinus) vaut 0,5 au demi-angle logique ; il est trouvé par dichotomie, une fois par lampe.

| Lampe | Pénombre | Demi-angle logique | Demi-angle visuel | Cône de pleine lumière |
|---|---|---|---|---|
| Spot de salle | 0,35 | 0,30 rad | 0,356 rad (× 1,19) | 0,231 rad |
| Spot de salle | 0,35 | 0,50 rad | 0,594 rad (× 1,19) | 0,386 rad |
| Lampe du robot | 0,60 | 30° | 39,6° | 15,9° (avant : 12°) |

- Un spot très large (au-delà d'environ 1,3 rad) ne peut pas être élargi assez : le moteur de rendu ne prend pas de cône plus large qu'un demi-espace. Il garde le plus large.
- Les lampes au sommet ([22](22-lampes-fixes-au-sommet.md)) reçoivent la même forme que les lumières du moteur de rendu, et la découpe du décor suit la portée visuelle.
- La carte d'ombre d'une lampe suit sa forme visuelle (champ d'un spot, distance lointaine d'une lampe ponctuelle).
- Les **projections photo** ne sont pas concernées : leur spot a un bord net (pénombre 0,02) et leur logique a ses propres règles (docs/27).
- Le calque de débogage « lumières » continue de montrer la forme **logique** : c'est elle que l'auteur règle.

## 3. Ce que cela change pour un auteur

- Rien à régler : portée et angle du panneau « Sources lumineuses » restent les valeurs de la logique.
- À l'image, chaque spot est environ 19 % plus large et chaque lampe porte 25 % plus loin, en s'estompant. Les zones lointaines d'une lampe sont plus claires (à 0,8 × portée : 35 % → 69 % de la lumière).
- Un capteur ou un marquage dans la moitié extérieure du fondu paraît à demi éclairé sans être actif : c'est le compromis d'un bord doux. La règle de conception ne change pas : placer un capteur **franchement** dans le cône.

## 4. Fichiers

| Fichier | Rôle |
|---|---|
| `src/content/light-shape.ts` | `visualAngle`, `visualRange`, pénombres, et les deux fondus du moteur de rendu (`coneFade`, `rangeWindow`) pour le test |
| `src/rendering/room-lights.ts` | Lampes de salle (par pixel et au sommet) construites avec la forme visuelle |
| `src/rendering/view.ts` | Lampe du robot construite avec la forme visuelle |
| `tests/light-parity.test.ts` | 5 tests |

## 5. Mesures

### 5.1 Parité (exact, sans rendu)

`tests/light-parity.test.ts` : points échantillonnés régulièrement en distance (24 pas jusqu'à 1,4 × portée) et en angle (48 pas, trois plans) autour d'une lampe ; pour chacun, état logique (`illumination`, sans obstacle) et part de lumière gardée par l'image (fenêtre de portée × fondu du cône, calculés avec les paramètres réellement donnés aux lumières). « Sombre à l'image » : moins de 15 % de la lumière de la lampe à cette distance.

| Lampe | Points éclairés pour la logique | Sombres à l'image, avant | Après |
|---|---|---|---|
| Ponctuelle, portée 4 m | 3 381 | 13 % | 0 % |
| Spot 0,3 rad, portée 6 m | 360 | 15 % | 0 % |
| Spot 0,6 rad, portée 5 m | 690 | 20 % | 0 % |
| Spot 1,1 rad, portée 3 m | 1 169 | 20 % | 0 % |

Dans l'autre sens : aucun point que la logique dit « non éclairé » ne garde plus de 60 % de la lumière à l'image.

### 5.2 Cadence

`tools/engine-audit/draw-calls.mjs`, 1280×720, robot tournant sur place 6 s, deux passes alternées entre `fc1c8d8` et ce lot, SwiftShader : **NON QUALIFIÉ**. Données : `data/draw-calls-lo2-*.json`. Images par seconde, moyenne des deux passes :

| Scène | Économique | Normal | Qualité |
|---|---|---|---|
| `lumieres` | 19,9 → 20,0 (0 %) | 12,9 → 13,9 (+8 %) | 6,6 → 6,2 (−5 %) |
| `hauteurs` | 19,7 → 19,5 (−1 %) | 12,5 → 12,7 (+2 %) | 6,7 → 6,2 (−7 %) |
| `showcase` | 19,9 → 19,8 (0 %) | 13,3 → 14,1 (+6 %) | 7,0 → 7,0 (+1 %) |
| `demo` | 19,6 → 19,5 (0 %) | 16,3 → 16,2 (−1 %) | 8,8 → 8,7 (−2 %) |
| `lighting` | 19,8 → 20,0 (+1 %) | 14,0 → 13,7 (−2 %) | 6,8 → 6,6 (−3 %) |

**Aucun changement établi** : tous les écarts sont sous le bruit de la machine d'essai (jusqu'à 7 % entre deux constructions identiques, seuil de 15 % de D18). Triangles par image inchangés à la visée près (3 200 à 9 300 dans les scènes à lampes) : la portée visuelle plus longue ne fait pas découper davantage de faces dans ces salles fermées. Poids : `session` 226,45 → 226,66 kB (+0,21 kB).

### 5.3 Lisibilité des indices et non-régression

- Suite navigateur complète : **150 réussis, 0 échec** (9,6 min), sans adapter aucun test.
- « lisibilité mesurée » (station `materials`, contraste des marquages sur la photo du robot, seuil 3) :

| Marquage | Avant ce lot (Éco · Normal) | Après |
|---|---|---|
| Œil révélé par la lampe du robot | 11,0 · 10,4 à 11,0 | 10,6 · 10,6 |
| Flèche au sol révélée par le plafonnier | 7,9 à 8,3 · 7,9 à 8,2 | 7,8 · 7,5 |
| Code au plafond | 16,1 à 17,7 · 16,3 à 17,7 | 14,8 · 13,7 |

Les lampes portent plus loin : le plafond autour du code est plus clair, son contraste baisse d'environ 15 % (une passe), en restant plus de quatre fois au-dessus du seuil.
- « une seule lampe » : luminance de la salle allumée 0,396 → 0,402. « lampes et murs » : 0,628 côté lampe → 0,642, 0,100 de l'autre côté du mur, inchangé.

## 6. Tests

- `tests/light-parity.test.ts` :
  1. moitié de la lumière au bord logique du cône, pour les deux pénombres et quatre angles ; 35 % au bout de la portée logique ; rien au-delà de la forme visuelle ; spot très large borné ;
  2. formules du moteur de rendu épinglées (fenêtre de portée, fondu du cône, cosinus tirés de l'angle et de la pénombre) : un Three.js qui les change fait échouer le test ;
  3. les lumières construites par `RoomLights` portent la forme visuelle, l'émetteur logique garde ses nombres ;
  4. parité sur points échantillonnés (tableau 5.1), et son contraire ;
  5. lampe du robot.
- `tests/fixed-lights.test.ts` : la table des lampes au sommet porte la même forme que la lumière du moteur de rendu qu'elle remplace.

## 7. Limites

- **Image non mesurée directement.** La chaîne est : paramètres donnés aux lumières (testés) × formules du moteur de rendu (épinglées). Aucun test ne lit la luminance au bord d'un cône.
- **Changement d'aspect de toutes les salles** : lampes plus larges et portant plus loin. À valider à l'œil ; le contraste des indices est mesuré par la suite navigateur (§ 5.3).
- **Zone à demi éclairée sans effet logique** entre le bord logique et le bord visuel.
- **Spots de plus d'environ 1,3 rad** : alignement partiel.
- **Occlusion** : la logique compte les obstacles, l'image ne les montre que pour une lampe à ombre (inchangé).
- **Salles sans plan d'étage** : une lampe porte 25 % plus loin à travers une cloison (constat H3 de docs/38, proposition B4 non faite).
