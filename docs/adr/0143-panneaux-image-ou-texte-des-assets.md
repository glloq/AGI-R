# ADR 0143 — Panneaux image ou texte des assets Meshs

Date : 2026-12-08. Statut : accepté. Lot MR-6 (docs/59 § 7 bis).

## Contexte

greg veut poser, dans un assemblage de l'atelier Meshs, des plans portant une image ou un texte, sans gaspiller de ressources : l'image doit passer par l'outil d'optimisation des images du Lab et être stockée et utilisée à la taille qu'elle a à l'écran en jeu.

## Décision

1. Une image ou un texte est une propriété d'une **zone** (matériau) : `picture` dans le schéma des assets v7 (`{ kind: 'image', texture: 'tex-…' }` ou `{ kind: 'text', text, ink }`, plus une netteté). Les faces le montrent par leurs UV. Aucun nouveau type de nœud ; la migration v6 → v7 n'ajoute rien.
2. La source ne garde que la **référence** à l'image du Lab (magasin des textures, déjà contrôlé et passé en WebP sans perte, ADR 0099) ; le **modèle publié** contient l'image, dessinée à sa taille en jeu : mètres par unité d'UV mesurés sur l'asset × netteté (128, 256 ou 512 px/m), côtés entre 16 et 1 024 px, jamais au-delà des pixels d'origine. Réduction par moitiés avec l'outil des images du jeu (`shrink`).
3. Format dans le GLB : **WebP** (`EXT_texture_webp`, lu par GLTFLoader) pour une image, **PNG** pour un texte (aplats et bords nets). Sous une image, les couleurs de sommets sont blanches.
4. La vue de l'atelier montre l'image au même format et à la même taille que le jeu ; le coût compte sa mémoire (RGBA8 + mipmaps) dans une jauge « Images » propre, au budget du type visé.

## Conséquences

- Un panneau coûte un appel de dessin (une zone) et sa mémoire d'image, visibles avant publication.
- Le moteur du jeu ne change pas : un modèle publié est un GLB texturé comme un modèle importé (limite 2 048 px respectée par construction).
- Un asset copié sans son image dans un autre navigateur montre un panneau en couleur unie à l'édition ; l'export Blender ne porte pas encore les images.
