# ADR 0321 — Le squelette est gardé à côté de la forme

Date : 2026-12-30. Statut : accepté. Demande de greg. Détail : [docs/225](../225-textures-des-modeles-blender.md).

## Décision

Ouvert dans Meshs, un GLB à squelette donne sa forme au repos, modifiable comme une autre, et un champ `skin` : ses os, ses animations et sa surface d'origine avec ses poids, en un petit GLB. À la publication et à l'export, chaque point de la forme prend les poids du point le plus proche de cette surface.

## Pourquoi

Porter des poids sur chaque sommet aurait obligé toutes les commandes de Meshs (couper, souder, chanfreiner, fusionner) à les entretenir, et les outils à venir aussi. La surface d'origine répond pour toute forme, même refaite.

## Conséquences

Champ facultatif, sans montée de version. Les poids ne se peignent pas dans Meshs. Le document est plus lourd de sa surface d'origine : le jeu exporté n'emporte plus le document (`withoutAuthorSource`).

## Retour arrière

« Retirer le squelette » dans Mouvement, ou garder le fichier comme modèle importé.
