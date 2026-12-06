# ADR 0095 — Palette du niveau et outils de peinture de l'atelier Meshs

Date : 2026-12-06. Statut : accepté. Implémenté et testé (unitaire, navigateur en rendu logiciel). Non qualifié sur matériel. Détail : [docs/49 § 5.4, 6, 7.5](../49-atelier-meshs.md).

## Contexte

La Peinture de l'atelier ne proposait qu'un sélecteur de couleur libre, une pipette en bouton et « Peindre la sélection ». Les outils de la vue étaient ceux de la construction (Déplacer, Tourner, Échelle), inutiles pour peindre. La demande : des boutons adaptés quand on peint plutôt qu'on modèle, et une palette spécialisée, limitée aux couleurs du niveau.

## Décision

1. **La palette est calculée, pas stockée.** `levelPalette(room)` (`content/mesh-palette.ts`, pur) lit les couleurs des entités et les teintes de surface de la salle en cours d'édition. Elle les classe par usage, réunit les nuances proches et en garde 12 au plus. L'asset ne garde que ses couleurs : il reste réutilisable dans un autre niveau, où il sera comparé à la palette de ce niveau.
2. **Les couleurs du langage lumineux sont réservées.** Elles ne sont jamais des couleurs du niveau, même quand des témoins de la salle les portent. Les choisir est permis (un témoin modelé en a besoin), avec un avertissement. « Ramener à la palette » ne les touche pas. Un corps peint en vert « Validé » se lirait comme un signal : c'est la règle d'indices du dépôt appliquée à la peinture.
3. **La palette d'outils de la vue est celle du mode.** En Peinture, Pinceau, Remplir et Pipette prennent la place des outils de transformation, et la Peinture s'ouvre pinceau en main. La barre du haut montre Point / Face / Élément, puis les pastilles du niveau, les signaux et la palette industrielle, dans cet ordre de priorité de repli.
4. **Un trait de pinceau fait une étape d'historique** (clé de geste, comme le gizmo). Une touche sur ce qui a déjà la couleur ne crée pas de document : un trait qui repasse ne gonfle pas l'historique.
5. **Distance de couleur « redmean »** pour le plus proche : une approximation connue et bon marché de la distance perçue, sans conversion Lab ni dépendance.

## Options écartées

- **Une palette enregistrée dans le niveau (schéma de salle)** : une migration et un réglage de plus pour l'auteur, alors que les couleurs sont déjà dans la salle.
- **Interdire les couleurs de signal** : un auteur qui modèle un témoin ou un voyant en a besoin.
- **Pinceau à rayon (plusieurs faces par touche)** : sur du low-poly, une face par touche est plus précise ; Remplir couvre les grandes zones.

## Conséquences

- Trait de pinceau sur 180 triangles : 0,1 ms médiane, 2,1 ms au maximum par mouvement (1024 × 600, SwiftShader).
- Le test navigateur de l'atelier a révélé que « Peindre » était replié dans « ⋯ » à 1280 px : il est passé en priorité 1.
- Prochain ADR libre : 0096.
