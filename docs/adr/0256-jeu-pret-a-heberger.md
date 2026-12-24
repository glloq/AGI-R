# ADR 0256 — Le jeu exporté emporte son moteur, en adresses relatives

Date : 2026-12-24. Statut : accepté. Demande de greg. Détail : [docs/184](../184-jeu-pret-a-heberger.md). Complète l'ADR 0104.

## Décision

1. Le jeu est construit avec des adresses relatives (`base: './'`) ; le Lab garde les siennes. Les mêmes fichiers servent le site, les aperçus et tout jeu exporté.
2. Le Lab copie le moteur publié à côté de lui, d'après `engine-files.json`, écrit par le build. Il ne prend que les parties utiles aux niveaux.
3. Le jeu se montre dans une page par un `iframe`.
4. La page d'un jeu exporté porte une marque ; ses sauvegardes prennent le nom de son dossier.

## Pourquoi

Un second build pour l'export pourrait différer du jeu testé. Un script à coller au lieu d'un `iframe` mêlerait les styles et les touches du jeu à ceux du site. Nommer les sauvegardes d'après l'identifiant du jeu casserait « Reprend les sauvegardes de » quand le titre change.

## Conséquences

Un export n'est possible que depuis un Lab construit. Si le site est republié pendant l'export, la version ne correspond plus et la fenêtre demande de recharger.

## Retour arrière

Remettre `base` à `/AGI-R/` pour le jeu, retirer le bouton : « Niveaux seuls » reste l'ancien export.
