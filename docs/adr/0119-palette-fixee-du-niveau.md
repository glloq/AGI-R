# ADR 0119 — Palette fixée du niveau, gardée avec la salle (v52)

Date : 2026-12-07. Statut : accepté. Documents : docs/53 § 7.5 bis. Suite du § 7.5 (palette calculée).

## Contexte

En Peinture, l'atelier Meshs propose la « palette du niveau ». Jusqu'ici, elle est **calculée** à chaque ouverture depuis les couleurs que la salle utilise : les 12 plus fréquentes, nuances proches réunies, sans les couleurs de signal. Rien n'est stocké.

Ce calcul aide à démarrer, mais il ne peut pas tenir un niveau aux couleurs limitées :

- elle change dès qu'un objet est peint d'une autre couleur ;
- un objet d'appoint suffit à y faire entrer une couleur ;
- l'auteur ne peut ni retirer une couleur ni en réserver une pas encore utilisée ;
- la palette industrielle reste toujours permise.

## Décision

1. La salle porte une palette facultative `palette` (schéma **v52**) : 1 à 16 couleurs `#rrggbb`, sans double. La migration v51 → v52 ne change rien au document. C'est de la présentation : le runtime et la simulation ne la lisent pas.
2. `levelPalette` renvoie la palette fixée quand elle existe (`fixed: true`), dans l'ordre de l'auteur et avec ses usages. Une couleur de signal n'y entre jamais. Une palette fixée est **stricte** : `allowedColors` ne rend qu'elle, sans la palette industrielle.
3. Les modifications sont des fonctions pures de `content/mesh-palette.ts` (`fixPalette`, `addToPalette`, `removeFromPalette`). Elles rendent la nouvelle palette ou un refus expliqué. Retirer la dernière couleur libère la palette.
4. L'atelier n'écrit pas la salle lui-même. Le modèle appelle `writeRoomPalette`, fourni par l'hôte (`apps/mesh-editor/index.ts`), qui passe par `commit` de l'éditeur de salle. L'écriture est donc validée par le schéma et devient une étape de l'historique **de la salle**, pas de l'asset.

## Conséquences

- Ctrl + Z dans Meshs annule l'asset, pas la palette. La palette s'annule dans l'éditeur de salle, une fois l'atelier fermé.
- Un asset ne garde aucune trace de la palette : le même asset peut servir dans des salles de palettes différentes. « Remplacer » et « Ramener à la palette » le font passer de l'une à l'autre.
- Construire montre la palette (fixée ou calculée) sous ses champs de couleur, sans l'imposer (docs/53 § 7.5 ter).
- Tenue hors de Meshs (avertissements, « Tout ramener à la palette », pastilles dans Animer et Réagir) : ADR 0122.
