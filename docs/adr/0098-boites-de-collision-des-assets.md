# ADR 0098 — Boîtes de collision des assets de l'atelier Meshs

Date : 2026-12-06. Statut : accepté. Implémenté et testé (unitaire jusqu'au robot dans `World`, aléatoire, navigateur en rendu logiciel). Non qualifié sur matériel : rien de nouveau n'est dessiné en jeu. Détail : [docs/49 § 7.7](../49-atelier-meshs.md).

## Contexte

Un objet fait dans l'atelier se heurtait par la boîte qui l'entoure : une table, une arche, un portique bloquaient R-01 en entier. Le moteur sait déjà mieux :

- les décors fixes peuvent porter des boîtes de collision (`entity.colliders`, en fractions de leur boîte) ;
- les modèles importés les reçoivent de leurs nœuds `COL_` (docs/37), par le manifeste.

Il manquait seulement un moyen de les faire dans l'atelier.

## Décision

1. **Une boîte de collision est un mesh de l'asset marqué `collider`.**
   - Pas d'objet nouveau : elle se place, se met à l'échelle et se modèle avec les outils existants.
   - Elle n'est pas dessinée en jeu, ni comptée dans les triangles, ni dans la boîte du modèle.
   - Sa boîte englobante, dans l'espace de l'asset, est ce qui compte.
2. **Publiée par le manifeste, pas par des nœuds `COL_` dans le GLB du jeu.**
   - `assetManifest` écrit les fractions, avec la même convention que l'importeur : boîte du modèle, valeurs limitées à [0, 1], boîtes vides retirées.
   - Le GLB publié reste celui du dessin. L'importeur relit le manifeste et le garde.
3. **La règle du moteur ne change pas.**
   - Boîtes alignées sur les axes, au plus 12.
   - Un décor fixe et solide seulement : sur un objet à pièces mobiles, non solide ou d'un autre rôle, les boîtes restent dans l'asset, sans être publiées, et la raison est affichée.
4. **Blender** : l'export de l'arborescence nomme la boîte `COL_<nom>` (convention de docs/05) et l'importeur de l'atelier relit les `COL_`. Le fichier va et revient sans réglage.
5. **Document v3**, migration explicite v2 → v3 (aucune boîte avant), appliquée au magasin et à la source embarquée d'un GLB.
6. **Dans la vue** : une boîte est transparente. Un clic choisit d'abord ce qui est dessiné derrière elle, pour qu'une boîte qui entoure tout ne prenne pas les clics.

## Options écartées

- **Des boîtes calculées par l'éditeur des salles** (« Config Mesh », cuisson `hull` / `simplified` / `precise`) : elles existent pour les modèles du kit. Un auteur d'asset veut décider lui-même où passe le robot, une fois pour toutes les salles.
- **Des nœuds `COL_` dans le GLB publié** : ils feraient double emploi avec le manifeste, que l'importeur fait déjà passer en premier.
- **Des boîtes orientées (OBB)** : le moteur ne heurte que des boîtes alignées ; une boîte tournée est comptée par la boîte droite qui l'entoure, et l'atelier le dit.

## Conséquences

- Une table faite dans l'atelier laisse passer R-01 dessous, comme la table du kit (test : asset → publication → salle → `World`).
- Pas de coût en jeu : aucun triangle, aucun appel de dessin. Dans l'atelier, un appel de dessin de plus par boîte, plus un pour ses arêtes (vue d'édition seulement).
- Prochain ADR libre : 0099.
