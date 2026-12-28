# 0058 — Kit : faces cachées retirées à la construction, détails à plat

Date : 2026-12-03. Compte rendu de la revue des modèles : [docs/reviews/2026-12-03-modeles-3d.json](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/reviews/2026-12-03-modeles-3d.json).


> Numéro : cette décision portait le numéro 0045 sur la ligne principale ; elle a été renumérotée à la fusion avec la branche du moteur, qui avait déjà une ADR 0045 (budget de lumière complet).

## Contexte

Les modèles du kit sont décrits en code, par des volumes convexes qui s’emboîtent (boîtes, troncs, prismes). La revue du 3 décembre 2026 a mesuré deux défauts sur les 106 modèles :

- 22 % des triangles envoyés au GPU étaient invisibles, enfermés dans un autre volume du même modèle ou plaqués contre lui ;
- 182 zones, dans 33 modèles, où deux faces de couleurs différentes partagent le même plan et scintillent en jeu.

## Décision

- **Les faces qu’aucune caméra ne peut voir sont retirées quand le modèle est construit** (`buildKitAsset`). Le calcul est exact : une face est retirée seulement si elle est entièrement dans l’union des autres volumes du modèle. L’union reste fermée, donc ni l’image ni les ombres ne changent. Le code est partagé avec l’audit (`src/rendering/kit/solids.ts`).
- **Une face partiellement cachée reste entière.** La découper créerait des jonctions en T sur les arêtes du modèle, donc des pixels qui clignotent, et souvent plus de triangles qu’avant.
- **Le voyant ne cache jamais le corps.** Quand un mécanisme montre son état, le voyant est dessiné à part et ne projette pas d’ombre : le corps doit rester fermé sans lui. Le corps, lui, peut cacher des faces du voyant.
- **Deux faces visibles ne partagent jamais un plan.** Un détail dépasse de 2 mm (`skin`) de la face qu’il décore, ou cette face recule d’autant si le détail touche la limite de la boîte de l’entité. À 0,1 m de plan proche et 24 bits de profondeur, 2 mm restent séparés au-delà de 30 m.
- **Un détail plat est une face, pas un volume.** `Mesher.face` et `Mesher.disc` tracent une étiquette, une bande peinte ou un écran en 2 à 6 triangles, là où une boîte encastrée en coûtait 12.
- **Un test interdit le retour des deux défauts** (`tests/kit-geometry.test.ts`) : pour chaque modèle, à sa taille de catalogue et à une taille étirée, le jeu livre exactement les triangles que l’audit garde, dans la même boîte, sans aucune superposition visible.

## Conséquences

- Coût au chargement : 0,42 ms par modèle distinct sur la machine de développement (45 ms pour les 106 modèles, mesuré par dix constructions de tout le kit sous Node). Rien n’est recalculé ensuite : `KitLibrary` garde la géométrie par variante, et la fusion du décor statique ne maille plus qu’une fois les objets répétés. Ce coût n’est pas mesuré sur un ancien PC.
- Le budget de 600 triangles par modèle s’applique à ce qui est livré, après retrait.
- Un constructeur n’a plus à éviter les faces internes à la main, mais il doit poser ses détails devant leur support : le test échoue sinon.
- Le R‑01 low poly et les modèles importés ne passent pas par cette passe (pièces mobiles, maillages quelconques).
