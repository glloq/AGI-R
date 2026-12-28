# ADR 0140 — Raccords en té des tuyaux dans le jeu (+0,2 ko, sous le plafond de l'ADR 0139)

Date : 2026-12-08. Statut : **appliqué** (lot C4 du chantier « Construire », [docs/58](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/58-onglet-construire.md)). Le numéro 0139 est laissé au lot PL-10 du plan 2D.

## Contexte

Le lot C4 fait raccorder un tuyau sur un autre : l'extrémité posée sur l'axe d'un tuyau devient un té (manchon plus large, sans bouchon sur la branche). Rien n'est stocké : `src/content/tube-junctions.ts` retrouve les jonctions à partir des points, et `src/rendering/tube-mesh.ts` dessine le té. Ce rendu est celui du jeu, pas seulement du Studio : il entre dans le paquet initial du jeu.

Avant le lot, le jeu mesurait 420 896 octets gz (411,0 ko), à 10 octets de son plafond de 411 ko.

## Décision

- Les jonctions et les tés restent dans le paquet initial : ils font partie de la géométrie d'un niveau, comme les tuyaux eux-mêmes ; les charger à la demande retarderait l'affichage des tuyaux.
- Ce qui ne sert qu'au Studio en sort : les quatre icônes des aides de la vue (lot C2) vivent dans `src/apps/view-aids.ts` et non dans `icons.ts`, partagé avec le jeu ; deux attributs de diagnostic inutilisés de `view.ts` sont retirés.
- Le plafond ne bouge pas : avant la fusion, main est passé à 412 ko avec le lot PL-10 (ADR 0139, 411,1 ko mesurés). Les deux lots réunis mesurent 411,3 ko ; avec PL-11 (ADR 0141), **411,7 ko** (421 596 octets gz), toujours sous ce plafond. Sans PL-10, il aurait fallu le porter à 411,2 ko.

## Conséquences

- `npm run budget:game` passe ; les ≈ 0,2 ko ajoutés viennent des tés et du mode « Caméra libre » de `session.ts`. Il reste ≈ 0,3 ko de marge sous 412 ko.
- Une prochaine baisse du paquet du jeu redescend ce plafond, comme le veut `tools/bundle-budget.mjs`.
