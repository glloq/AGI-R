# ADR 0297 — Les images d'un GLB rejoignent celles du Lab

Date : 2026-12-28. Statut : accepté. Demande de greg. Détail : [docs/225](../225-textures-des-modeles-blender.md).

## Décision

À l'ouverture d'un GLB dans Meshs, ses images entrent dans le magasin d'images du Lab et chaque zone nomme la sienne par le champ `picture`, celui des panneaux image.

## Pourquoi

Les panneaux savent déjà réduire, montrer, publier et chiffrer une image. Garder les images dans l'asset l'aurait alourdi de plusieurs Mio à chaque brouillon et à chaque pas d'historique. Le magasin reconnaît une image à son empreinte : la même, importée deux fois, n'est gardée qu'une fois.

## Conséquences

Deux champs facultatifs (`repeat`, `cutout`), sans montée de version. Une image retirée du navigateur manque à l'asset ; le modèle publié la rend à sa taille en jeu.

## Retour arrière

Ne plus passer de `PictureKeeper` à `editableFromGlb` : les zones s'ouvrent en couleur unie.
