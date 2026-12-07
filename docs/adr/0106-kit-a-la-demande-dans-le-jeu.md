# ADR 0106 — Le décor du kit et son catalogue hors du premier téléchargement du jeu

Date : 2026-12-07. Statut : accepté, implémenté et testé (unitaire, navigateur en rendu logiciel). Non qualifié sur matériel. Lot P2 (première tranche) de docs/52, DP8 de l'ADR 0101.

## Contexte

Après G8, la page du jeu téléchargeait 482,8 ko gz de JavaScript avant la première salle, pour un objectif de 350 ko (DP8). Le plus gros poste hors Three.js était le kit procédural.

`rendering/kit/assets.ts` importait statiquement les 25 lots de décor (`assets-decor-3` à `-27`), soit 366 objets : plantes, mobilier, cuisine, serre, etc. Les sept salles de la campagne n'en utilisent **aucun**.

Le catalogue du kit (`content/asset-kit.ts`) portait aussi, pour chacun des 515 objets, un libellé, une taille de référence et une catégorie. Seul le Studio s'en sert.

Mesures avant ce lot :
- Three.js : 145 ko gz pour un plancher mesuré de 136,6 ko (un rendu WebGL minimal). Il reste au mieux 8 ko à gagner de ce côté.
- Terser au lieu d'oxc : −2 ko sur 493 ko (0,4 %). Cela ne justifie pas une dépendance.

## Décision

### Les lots de décor à la demande

- `kit/decor-index.ts`, de la donnée seulement, dit dans quel lot vit chaque objet de décor. `tests/kit-decor-lots.test.ts` vérifie que l'index nomme exactement les objets de chaque lot.
- `kit/decor-lots.ts` importe un lot à la demande et ajoute ses constructeurs à `kitBuilders` :
  - `loadKitAssets(objets)` charge les lots de ces objets, chacun une seule fois ; un échec pourra être retenté ;
  - `loadAllKitAssets()` les charge tous.
- **Secours** : tant que son lot n'est pas chargé, un objet de décor est dessiné comme une boîte de sa taille et de sa couleur (le constructeur `block`). Une salle ne casse jamais. Un indice ne doit jamais reposer sur un objet de décor dessiné ainsi, et ce n'est pas le cas : le jeu charge les lots avant de dessiner.
- **Le jeu** (`player.ts`) charge, avant la première salle, les lots de toutes les salles de la visite. Entrer dans une salle n'attend donc jamais. Pour la campagne actuelle, cela ne fait aucun téléchargement. Si un lot échoue, ses objets restent des boîtes et la visite continue.
- **Le Studio** (`main.ts`, via `apps/studio-decor.ts`) charge tous les lots avec sa première page : son catalogue, ses tests et ses exports offrent tous les objets.
- Dans `assets.ts`, seuls le bloc d'imports et le début de `kitBuilders` changent. Le corps des constructeurs, que la branche `lowpoly-mesh-review` modifie, ne bouge pas. `build.ts`, `mesher.ts` et `scene.ts` ne changent pas.

### Le catalogue du Studio à part

- `content/asset-kit.ts` ne garde que ce que le moteur utilise : `kitAssetRules`, c'est-à-dire les mécanismes acceptés, la marque « décor » et la sortie des imprimantes. Les 281 objets de décor sans mécanisme partagent une même règle, `DECOR`.
- `content/kit-catalog.ts` (Studio) contient le libellé, la taille et la catégorie de chaque objet, et reconstruit `kitAssets` comme avant. Son type `Record<KitAssetId, …>` impose à TypeScript qu'aucun objet ne manque.
- Les identifiants (`KitAssetId`, `kitAssetIds`) ne changent pas, et aucune donnée n'est dupliquée.

### Garde-fous

`tests/architecture.test.ts` vérifie que :
- le premier téléchargement du jeu n'atteint aucun `assets-decor-*` ;
- les 25 lots restent atteignables à la demande ;
- le jeu n'atteint pas `kit-catalog`.

## Mesures (build de production, gzip niveau 9)

| | JavaScript initial du jeu |
| --- | --- |
| Avant (G8) | 482,8 ko |
| Lots de décor à la demande | **402,0 ko** (−80,8 ko ; l'index et le chargeur coûtent 4,7 ko par rapport à un jeu sans décor du tout) |
| Catalogue du Studio à part | **393,2 ko** (−8,8 ko) |
| Objectif DP8 | 350 ko |

Le plafond enregistré (`GAME_BUDGET.ceiling`) passe de 483 à **394 ko**. La page du Studio reste à 5,1 ko. En tout, le jeu perd **89,6 ko gz (−18,6 %)**, et il reste 43 ko pour atteindre l'objectif.

## Limites et suite

- Une campagne qui utilise du décor télécharge, avant sa première salle, les lots de toute la visite, jamais plus qu'avant ce lot. Les charger salle par salle demande les salles chargées à l'entrée (G5).
- Les caches de géométrie (`KitLibrary`, empreintes au sol) gardent une boîte calculée avant le chargement d'un lot. Le jeu et le Studio chargent les lots avant de dessiner, donc ce cas ne se présente pas.
- Les objets toujours présents dans le kit (mécanismes, structure, lampes) restent dans le premier téléchargement. Les ranger par famille relève de la suite de P2, après la fusion de `lowpoly-mesh-review`.
