# AUTO-2 · volet droit d'Automatiser : vue 3D + fiche de l'objet (2026-12-17)

Fil « Améliorer l'onglet Automatiser » (docs/97). Retour de greg (11 h 27) : il aime la vue 3D dans l'inspecteur de droite, pas la fenêtre volante.

- **Fenêtre volante retirée** : « Agrandir la vue 3D » fait grandir la vue dans le volet droit (55 % de la hauteur, 560 px au plus) ; « Réduire » la rend. Le bouton « Vue 3D » de la barre fait de même. Même canevas, même caméra (`room-preview.ts`).
- **Fiche de l'objet sous la 3D** : la fiche de l'objet choisi (connexions, guides « Choisir une cible / un déclencheur », « + Quand il… », « Le commandent / Il déclenche / Le lisent ») passe du volet gauche au volet droit. Elle suit la sélection quel que soit l'onglet de gauche (Arborescence ou Logique), et ne se cache plus quand on cherche ou décoche « Seulement ».
- **Tests** : `automatiser-qualification.spec.ts` (3 cas réécrits sans fenêtre) et `logique-niveau.spec.ts` (fiche visible à droite) : 27/27 avec les délais de la CI. Vitest complet : 411 fichiers, 4 356 tests. Lint et typecheck OK.
- **À tester** : Complexe → Automatiser → Arborescence → « Bouton de la salle rouge » : sa fiche apparaît sous la 3D à droite ; « Agrandir la vue 3D » puis « Réduire ».
- **Suite** : AUTO-3 (capacités à glisser à gauche), AUTO-4 (graphe unique).
