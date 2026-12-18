# AUTO-4a — « Mixte » devient « Graphe » (docs/97)

Date : 2026-12-17. Fil « Améliorer l'onglet Automatiser », q. 920-939.

## Fait
- `src/content/logic-graph.ts` : `linesGraph(room, lines, builtins)` et `logicGraph(room)` transforment la logique du niveau (`levelLogic`) en graphe : un nœud par ligne (réaction, circuit, mémoire, message, objectif…) et par objet concerné ; arêtes `when` (déclenche), `do` (agit sur / écrit), `wire` (circuit « tant que »), `builtin` (logique intégrée à l'objet) ; colonnes par plus long chemin, pièce via `planRoomGroups`.
- `LogicLine.writes` : mémoires écrites et messages envoyés par une réaction (pour les flèches).
- `src/apps/automation-editor/logic-graph-view.ts` : dessin DOM + SVG (cartes de 220 px, courbes ; tirets orange = réactions, trait turquoise = fils, pointillés gris = intégré).
- Vue « Mixte » renommée « Graphe » : mêmes filtres, feuilles auteur et portée ; chaque ligne garde `data-mixed-line` et son clic (ouvre son atelier) ; un objet est un nœud cliquable qui le sélectionne.
- Objet choisi : sa chaîne est en tête de chaque colonne et le reste est atténué (ex. Complexe : interrupteur de la dalle → « Dalle sur interrupteur » et « Dalle qui apparaît »).

## Tests
- Vitest : `tests/logic-graph.test.ts` (+ suite complète).
- Navigateur (CI=1) : automatiser-synthese, automatiser-qualification, mesure-o03 : 30/30 (l'ordre des lignes n'est plus comparé, seul leur ensemble).

## Reste (AUTO-4b)
- Réactions et Câblage avancé fondus dans le graphe (tirer un fil d'un port, réaction comme nœud éditable), glisser une capacité dans le graphe, puis retirer les deux vues séparées.
