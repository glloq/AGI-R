# ADR 0106 — Booléens de l'atelier Meshs : BSP écrit dans le dépôt, résultat fermé ou refusé

Date : 2026-12-07. Statut : accepté. Documents : docs/49 § 7.3 septies. Suite des ADR 0092 (atelier Meshs).

## Contexte

La matrice de docs/49 § 21 proposait des booléens (union, différence, intersection) pour percer, assembler ou rogner des pièces sans passer par Blender. Les outils de l'atelier (diagnostic, nettoyage, peinture, biseau, publication) supposent un mesh **fermé** et **manifold** : un booléen qui rend une coque trouée casserait tout ce qui suit sans que l'auteur le voie. Les règles du dépôt (AGENTS.md) excluent toute dépendance lourde sans justification ni mesure, et la logique doit rester séparée du rendu.

## Décision

1. **Méthode BSP de csg.js**, réécrite en TypeScript strict dans `geometry/boolean.ts`, pure et sans three.js. Aucune bibliothèque CSG n'est ajoutée : les noyaux exacts (Manifold, CGAL) sont lourds, en WebAssembly, et dépassent largement le besoin (pièces de décor de quelques centaines à quelques milliers de faces).
2. **Garde-fous de forme** :
   - une face non plane ou non convexe entre sous forme de triangles ;
   - une face loin de l'autre solide n'est pas coupée ;
   - les morceaux d'une face coupée pour rien sont recollés ;
   - les points sont soudés par distance et les jonctions en T réparées.
3. **Bornes, sans récursion** : 4 000 faces à deux et 60 000 polygones par arbre au plus. Les parcours sont des boucles : l'arbre d'un solide convexe est une chaîne aussi longue que ses faces, et une récursion déborderait de la pile.
4. **Résultat fermé ou refusé** : la vérification passe par le diagnostic de l'atelier (`diagnose().closed`), appliquée aux deux entrées et au résultat, avant toute écriture. Un résultat ouvert est refusé avec un message qui explique comment corriger (décaler l'outil, nettoyer), et l'asset reste intact. Il n'y a pas de réparation silencieuse.
5. **Indices protégés** : un élément avec des faces protégées est refusé, comme pour les autres opérations qui pourraient les couper.

## Conséquences

- Les cas dégénérés sont refusés, pas résolus : contact par une arête seule (formes tangentes), faces gauches avec des points presque confondus. Il faudrait une arithmétique exacte pour les traiter ; ce n'est pas justifié aujourd'hui, et ce choix est à revoir si les auteurs y butent souvent.
- Le coût d'un solide convexe croît avec le carré de ses faces : 0,5 s sous Node pour une union de 2 × 1 920 faces. C'est une opération ponctuelle, hors de toute image, mais non mesurée sur un vieux PC.
- La chasse de l'atelier (`mesh-editor-chaos.test.ts`) vérifie que l'asset reste fermé après chaque booléen, accepté ou refusé.
