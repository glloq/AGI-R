# 25 — Reflets de l'environnement sur les seuls matériaux qui les montrent (E2)

État : **implémenté et testé** (unitaire, navigateur, banc de rendu). Gain mesuré en rendu logiciel seulement : **NON QUALIFIÉ**. **Aspect du profil « Qualité » changé, à valider à l'œil.** Décision : [ADR 0061](../adr/0061-reflets-cibles.md). Applique la proposition E2 de [docs/38](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/38-audit-eclairage-ombres.md) (lot LO-6) ; réduit le constat H10.

## 1. Le défaut

En « Qualité », l'environnement de reflets était donné à la scène entière (`scene.environment`). Chaque matériau éclairé le lisait à chaque pixel de chaque image : murs, sols, plafonds, objets peints et mats compris. Sur une face rugueuse, ce reflet ne se voit pas ; il ne restait qu'un éclaircissement diffus, qui tenait lieu de lumière d'ambiance et n'existait que dans ce profil.

Deux conséquences mesurées :

- le profil « Qualité » passait environ un tiers de son temps de rendu à lire un environnement que presque aucun pixel ne montrait ;
- une salle sombre était plus claire en « Qualité » que dans les autres profils (constat de [24 § 6.3](24-langage-lumineux.md)).

## 2. La règle

- Un matériau lit l'environnement s'il est **lisse ou métallique** : rugosité ≤ 0,45 **ou** métallicité ≥ 0,4 (`reflective`, `src/rendering/reflections.ts`).
- Tous les autres matériaux sont dessinés sans environnement, avec le même shader que dans les profils « Économique » et « Normal ».
- La force des reflets reste celle de la salle (`lighting.reflections`, 0,3 par défaut, suivant l'ambiance dans une salle sombre).
- « Économique » et « Normal » : aucun environnement, comme avant.

Ce que cela donne dans le catalogue :

| Lit l'environnement | Ne le lit pas |
|---|---|
| Finitions du kit **métal** (0,38 / 0,6) et **brillant** (0,3 / 0,05) | Finitions **peint** (0,72 / 0,08) et **mat** (0,95 / 0) |
| Surfaces : métal brossé, tôle larmée, tôle ondulée, caillebotis, tôle perforée, marbre, terrazzo | Toutes les autres surfaces (béton, carrelage, damier, lino, moquette, pierre, rouille…) |
| R-01 (0,45 / 0,25) | Textures importées (0,8 / 0,05 par défaut) |

Un auteur fait briller une face en baissant sa rugosité ou en montant sa métallicité dans l'inspecteur, comme avant.

## 3. Fonctionnement

- `applyReflections(racine, environnement, force)` parcourt les maillages, donne l'environnement aux matériaux réfléchissants et le retire aux autres. Un matériau dont l'environnement change est recompilé.
- La vue l'appelle **avant l'image suivante** quand la salle, son éclairage ou le profil change, ou quand un objet entre dans la scène (construction, édition, modèle arrivé). Jamais à chaque image.
- Les matériaux partagés entre deux vues (modèles importés, pack de kit) sont remis en ordre par la vue suivante, de la même façon.
- Diagnostic : `data-reflective-materials` sur le canevas (nombre de matériaux qui lisent l'environnement).

## 4. Mesures

### 4.1 Cadence

`tools/engine-audit/draw-calls.mjs`, 1280×720, robot tournant sur place 6 s, profil « Qualité », deux passes alternées entre la construction d'avant et celle de ce lot, SwiftShader : **NON QUALIFIÉ**. Données : `data/draw-calls-e2-*.json`. Images par seconde, les deux passes :

| Scène | Avant | Après | Écart des moyennes |
|---|---|---|---|
| `lumieres` | 9,2 · 8,5 | 12,0 · 13,3 | **+43 %** |
| `hauteurs` | 9,6 · 8,3 | 12,1 · 12,0 | **+34 %** |
| `showcase` | 9,7 · 9,5 | 13,3 · 12,8 | **+36 %** |
| `demo` | 9,8 · 11,9 | 17,8 · 19,4 | **+72 %** |
| `lighting` | 8,6 · 8,4 | 13,1 · 13,7 | **+58 %** |

Tous les écarts dépassent le seuil de 15 % (D18) et vont dans le même sens. Une première passe du prototype donnait +35 à +63 %. Triangles et appels de dessin par image inchangés à la visée près.

« Économique » et « Normal » : chemin de rendu inchangé (aucun environnement avant comme après), non remesurés.

### 4.2 Image

Luminance moyenne de l'image au départ de la scène (0 à 1), 1280×720 :

| Scène | « Qualité » avant | « Qualité » après | « Normal » |
|---|---|---|---|
| `showcase` | 0,594 | 0,554 | 0,473 |
| `demo` | 0,550 | 0,514 | 0,485 |
| `hauteurs` | 0,479 | 0,443 | 0,414 |
| `kit` | 0,254 | 0,207 | 0,193 |
| `lumieres` | 0,164 | 0,112 | 0,093 |
| `lighting` | 0,140 | 0,090 | 0,074 |
| `materials` | 0,116 | 0,059 | 0,036 |

- Salles éclairées (`showcase`, `demo`, `hauteurs`) : −7 à −8 % ; à l'œil, le plafond est un peu plus sombre, le reste ne se distingue pas.
- Salle moyenne (`kit`) : −19 %.
- Salles peu éclairées (`lumieres`, `lighting`, `materials`) : −32 à −49 %. L'environnement y servait de lumière d'ambiance ; la salle retrouve l'obscurité voulue par ses réglages, celle des autres profils.
- Dans chaque scène, « Qualité » se rapproche de « Normal » : 1,06 à 1,64 fois sa luminance, au lieu de 1,13 à 3,22 fois. L'écart restant vient des lampes par pixel et des reflets gardés.
- Nombre de matériaux qui lisent l'environnement : 4 à 6 par scène.

### 4.3 Salle noire d'essai

`tools/engine-audit/night-glow.mjs` (salle de [24](24-langage-lumineux.md)), reste de l'image en « Qualité » : 0,135 à l'origine, 0,037 avec les reflets par défaut selon l'ambiance, 0,019 avec ce lot (0,013 dans les autres profils). Le témoin éteint de l'interrupteur, mat, prend exactement la valeur de « Normal » (tableau de [24 § 6.1](24-langage-lumineux.md)).

### 4.4 Suite : le reflet seul

Les captures de `materials` ont montré R‑01 et le métal encore éclairés par la part diffuse de l'environnement. Elle est retirée dans le lot suivant ([26 § 4](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/engine/26-tri-des-propositions-d-eclairage.md)) : les luminances de « Qualité » du § 4.2 baissent encore (tableau de 26 § 4.3), la cadence ne change pas.

## 5. Tests

- `tests/reflections.test.ts` (3) : seuils ; finitions du kit et surfaces du catalogue qui reflètent ; environnement donné et retiré, une recompilation par matériau changé, aucune au second passage.
- `tests/e2e/engine-settings.spec.ts`, « reflets » : aucun matériau en « Normal », quelques-uns en « Qualité », aucun en « Économique ».
- Les tests d'allers-retours de salles (environnement construit une fois par visite, aucune fuite) restent verts.

## 6. Limites

- **Aspect de « Qualité » changé** dans toutes les salles : plus sombre de 7 % (salle éclairée) à 49 % (salle peu éclairée). Voulu, mais à valider à l'œil.
- **Mesuré en rendu logiciel.** Sur une vraie carte, la lecture de l'environnement coûte moins par pixel : le gain sera plus faible. À mesurer avec la qualification matérielle.
- **Seuil net** : une face à 0,46 de rugosité ne reflète rien, une face à 0,45 reflète. Un auteur le règle face par face.
- **Recompilation** d'un matériau quand il gagne ou perd l'environnement : au changement de profil ou de salle seulement.
- **Reflets dans « Normal »** (ouverts par E2 dans l'audit) : essayés ensuite, −17 à −18 % sur trois scènes sur cinq en rendu logiciel, écartés ([26 § 2.3](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/engine/26-tri-des-propositions-d-eclairage.md)).
