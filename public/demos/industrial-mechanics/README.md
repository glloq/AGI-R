# Kit industriel low-poly — recherche et prévalidation

Date : 2026-12-10. Branche de prototypes uniquement. Aucun changement dans le runtime, le catalogue de production ni les assets livrés au joueur.

## Fichiers
- `catalogue-v3.html` : archive intégrale du démonstrateur V3 (33 modèles). Les éléments non sélectionnés ne sont pas prévalidés.
- `catalogue-v4.html` : démonstrateur autonome, 20 modèles sélectionnés + 20 propositions de combinaisons. Ouvrir le fichier localement dans un navigateur. Aucun réseau ni dépendance externe.
- `prevalidation.json` : registre des statuts, correspondances V3/V4 et résultat du test.

## Décisions
Les 20 modèles sélectionnés sont prévalidés sur le **principe** ; leur géométrie et leur cinématique restent à valider individuellement. Les 20 nouveaux assemblages sont uniquement des propositions. Le télescopique suspendu est reporté. Aucun modèle n'est considéré comme qualifié pour le jeu. Les axes électriques du catalogue précédent restent archivés, mais ne figurent pas dans cette sélection explicite.

## Réutilisation
Les deux géométries primitives (cube et cylindre à 8 faces) sont partagées. Les 33 références de pièces du dictionnaire V3 restent disponibles ; aucun nouveau type de pièce ni géométrie fondamentale n'a été ajouté pour les 20 propositions. Les tailles, orientations, positions et couleurs paramétriques produisent les variantes. Les fonctions de vérin, rail, pivot, tige, pince et support existantes sont réutilisées. Les nouveaux helpers combinent ces pièces, sans solveur physique ni cinématique inverse. Les noms d'assets AGI-R dans le dictionnaire sont des pistes de réutilisation, pas des meshes importés du dépôt.

## Contrôle
Chromium, rendu Canvas de secours : 40 modèles × 101 instants de cycle = 4040 états. Aucune coordonnée non finie, dimension nulle/négative ou erreur JavaScript observée pendant ce test et le contrôle manuel de l'interface. Les trajectoires multi-axes testées sont celles des cycles de démonstration ; toutes les combinaisons indépendantes, contacts, collisions et efforts ne sont pas qualifiés. WebGL et matériel ancien non qualifiés. Comptages de triangles du prototype, charges et supports inclus. Les pages sont du code source procédural, pas des fichiers GLB validés.

## Intégration future (hors de cette branche)
Après validation visuelle, rapprocher les pièces du catalogue AGI-R, exploiter les pivots et pièces mobiles (ADR 0111), les clips (ADR 0114) et les suites d'actions existantes (ADR 0077). Séparer géométrie, articulation, commande normalisée, points de montage, préhension et collision. Fusionner les parties fixes par matériau ; mesurer les draw calls et performances avant publication. Ne pas ajouter de nouveau moteur d'animation.
