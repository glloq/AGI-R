# AUTO-4e.1 — blocs logiques dans le graphe (docs/97)

Date : 2026-12-18. Fil « Améliorer l'onglet Automatiser ».

## Fait
- Quand un objet est choisi, la barre du « Graphe » propose « + Bloc… » (les familles de la palette : Conditions, Mémoire, Temps…). Le bloc est posé branché à la sortie de l'objet choisi (`placeBlock`, mêmes règles que la palette du Câblage), puis choisi : il apparaît comme nœud avec son port, et on le tire vers ce qu'il commande (AUTO-4c). Ses réglages se font ensuite dans la règle, à droite (AUTO-4e.2).

## Tests
- tests/e2e/automatiser-graphe-fils.spec.ts (3e test : bloc « Après N s » puis fil vers la porte libre).
