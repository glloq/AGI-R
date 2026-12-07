# ADR 0111 — Pièces mobiles et pivots des assets de l'atelier Meshs

Date : 2026-12-06. Statut : accepté. Implémenté et testé (unitaire, navigateur en rendu logiciel). Non qualifié sur matériel. Détail : [docs/53 § 7.6](../53-atelier-meshs.md).

## Contexte

Un asset de l'atelier se publiait comme un bloc : le rôle « Modèle articulé » était choisissable mais publié comme décor fixe. Pour animer un objet fait dans AGI-R (une porte d'armoire, un couvercle, un levier), il fallait le refaire dans Blender avec des nœuds nommés, puis l'importer. Le moteur sait pourtant déjà animer des pièces : le manifeste des modèles importés (P3) décrit des pièces, `ModelRig` les pose dans les salles, et la piste « Pièce articulée » de l'atelier Animer les commande.

## Décision

1. **Une pièce de l'asset a la forme d'une pièce de modèle importé.** `config.parts` reprend les champs du manifeste : id, kind, axis, travel, input, seconds. Ils désignent un nœud de l'asset au lieu d'un nom de nœud GLB. Il n'y a pas de nouveau modèle de mouvement : la publication traduit ces pièces une à une. Limite : 8 pièces, une par nœud.
2. **Le pivot est l'origine du nœud.** `setPivot` déplace l'origine sans rien déplacer à l'écran : la géométrie et les enfants compensent. Il n'y a pas de champ « pivot » séparé, ni dans le document ni dans le GLB. Le GLB reste lisible par Blender et par le rig, qui tournent tous deux autour de l'origine du nœud.
3. **La publication découpe l'asset.** Le GLB contient un corps fixe fusionné par matériau. Il contient aussi un nœud `PIVOT_<id>` par pièce, imbriqué comme les pièces, avec ses meshes fusionnés par matériau. Le coût en appels de dessin est d'un appel par matériau et par pièce ; il est affiché avant publication.
4. **« Essayer » est un état de vue.** La pose n'entre ni dans le document ni dans l'historique, et elle s'efface en quittant Configuration. Elle est calculée par `posedMatrices`, la même formule que `ModelRig`. Un test vérifie la parité entre le modèle publié, posé par le rig, et la vue de l'atelier.
5. **Document v2** avec une migration explicite : v1 → v2 ajoute `parts: []`. La migration s'applique à la lecture du magasin et de la source embarquée d'un GLB.
6. **Animer est guidé par le manifeste chargé.** La piste « Pièce articulée » propose les pièces et clips du modèle, au lieu d'un nom tapé. Le nom tapé ne sert plus qu'en secours, quand le modèle n'est pas encore chargé.

## Options écartées

- **Un champ « pivot » séparé de l'origine** : il faudrait l'écrire dans le GLB (nœud intermédiaire) ou l'appliquer au rig ; deux vérités pour un même point, et un GLB moins lisible dans Blender.
- **Un squelette (os, skinning)** : coûteux sur les vieux PC, inutile pour des pièces rigides ; le dépôt a déjà choisi « des pivots plutôt que des squelettes ».
- **Des clips d'animation dans l'asset** : l'atelier Animer en est l'endroit ; les clips GLB restent possibles par import.

## Conséquences

- Pose de 7 pièces (800 triangles, 1366 × 768, SwiftShader) : ≤ 0,3 ms de JavaScript par mouvement du curseur. L'image coûte 23,2 ms de médiane, autant que sans pose.
- Un asset articulé coûte un appel de dessin de plus par pièce et par matériau.
- Le test navigateur couvre toute la chaîne : Meshs, Configuration, publication, salle, Animer, jeu.
- Prochain ADR libre : 0112.
