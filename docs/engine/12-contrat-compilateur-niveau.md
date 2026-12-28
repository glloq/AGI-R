# 12 — Contrat du compilateur de niveau

Code : `src/content/level-manifest.ts`. Tests : `tests/level-manifest.test.ts`. Décision : [ADR 0047](../adr/0047-compilateur-de-niveau.md).

## Rôle

Calculer une fois, à partir des données validées d'un niveau, tout ce que le moteur peut savoir avant de l'afficher. Le manifeste sert à **préparer** (quoi charger, quoi compiler) et à **diagnostiquer** (budgets, alertes du Lab). Il ne remplace la logique d'aucun mécanisme et ne contient aucun chiffre qu'il ne peut pas déduire des données.

## Entrée et sortie

`compileLevel(room)` prend une salle validée (`Room`) et rend un `LevelManifest` :

| Champ | Contenu | Utilisé par |
|---|---|---|
| `version` | version du format du manifeste (2 depuis le 2026-12-03 : `fixedLights` par profil, [22](22-lampes-fixes-au-sommet.md)) | invalidation |
| `source` | empreinte des données dont il dépend | invalidation |
| `needs`, `modules` | ce que le niveau utilise : photo, images des optiques, lasers, consoles, plan d'étage, ombre d'indice | plan de préchauffage de la session, onglet « Chargement » |
| `counts` | objets, décor fusionnable, objets séparés, corps mobiles, saisissables, actionnables, liens, lampes, marquages (dont cachés), capteurs, optiques, lasers, modèles importés | onglets « Géométrie » et « Optique » |
| `lighting.profiles` | par profil : lampes allumées, lampes laissées à leur luminaire, lumières par pixel, cartes d'ombre, vues à redessiner, ombre du soleil et de la lampe, filtrage, pire cas avec les trois projections | onglets « Éclairage » et « Ombres » |
| `lighting.dark`, `lampRule`, `clue`, `projector`, `adaptiveResolution` | salle sombre, règle de l'ombre de la lampe, spot d'indice, projecteur autorisé, résolution adaptative permise | vue, session, Lab |
| `critical` | objets dont l'image doit garder sa pleine qualité dans tous les profils : marquages, indices et lecteurs photo, matrices, fiches de lecture, spot d'indice | garde-fou de toute future réduction (LOD, mipmaps, compression) |
| `dependencies` | sources de signaux, et pour chaque sortie tout ce dont elle dépend, du plus proche au plus lointain ; profondeur de la plus longue chaîne | onglet « Validation », futur diagnostic « pourquoi » |
| `alerts` | avertissements et informations, par section | onglet du Lab ; les avertissements passent dans « Vérification » |

## Règles

1. **Pur et déterministe.** Ni DOM, ni rendu, ni horloge, ni hasard. Mêmes données, même manifeste.
2. **Une seule règle par notion.** Le plan de lumière vient de `planLights` (le même que la vue applique) ; « décor statique » vient de `staticEntity` (la même règle que la fusion de la vue). Les tests comparent le manifeste à ces fonctions.
3. **Invalidation.** `manifestSource` réduit en empreinte : version du manifeste, entités, liens, éclairage, réglages moteur, capacités, plan d'étage. `manifestCurrent(manifeste, salle)` dit si un manifeste gardé décrit encore la salle. Un titre ou un message de chargement ne l'invalident pas. En mémoire, le cache est par document de salle (les documents sont immuables).
4. **Aucune donnée générée dans le niveau.** Le manifeste se recalcule ; il n'est pas écrit dans le JSON de la salle. Aucune migration de contenu.
5. **Pas de mesure inventée.** Triangles, appels de rendu, mémoire des textures et temps ne figurent pas dans le manifeste : ils se lisent sur la vue (`data-*` du canevas) ou dans le Benchmark.
6. **Pire cas vérifié.** Les totaux de docs/03 (5 / 6 / 9 lumières, 5 / 5 / 6 cartes d'ombre, projections comprises) sont vérifiés pour toutes les salles livrées par un test.

## Ce que le compilateur ne fait pas encore

| Capacité demandée | État |
|---|---|
| Classement des lumières (ADR 0045 § 4) | **Fait** : `planLights` range chaque lampe par profil (par pixel, au sommet, luminaire seul) et le manifeste le porte (`dynamicLights`, `fixedLights`, lampes en trop) ; aucune lumière cuite ([22](22-lampes-fixes-au-sommet.md)) |
| Découpage du décor par zone de visibilité | Absent — écarté tant que les salles tiennent dans 6 000 triangles ([06 § 4](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/engine/06-audit-geometrie.md)) |
| Budget de triangles et de textures avant affichage | Absent : demande la géométrie du kit, donc le rendu ; mesuré par la vue |
| Manifeste écrit sur disque à la construction | Absent : le calcul coûte moins d'une milliseconde par salle (non chronométré séparément) |
| Graphe de dépendances des capteurs optiques (lumière, projection) | Partiel : seuls les liens de signaux sont suivis |
