# CONSTRUIRE-3 — réglages du niveau dans l'inspecteur, renommer au clic droit (2026-12-17)

Notes de greg 16 et 17 du plan global.

## Ce qui change
- **Réglages du niveau à la place de l'inspecteur** (`level-dialog.ts`, `lab-editing.ts`) : ouverts depuis l'arborescence (« Réglages du niveau » et ses onglets, lumière globale), ils prennent la colonne de droite (`.level-docked`, `[data-panel="right"][data-level-docked]` cache l'inspecteur), sans fenêtre modale : la vue 3D reste utilisable. « Agrandir les réglages » rouvre la grande fenêtre. Échap ou « Fermer » rend l'inspecteur. Le bouton « Réglages niveau » de l'en-tête garde la grande fenêtre. Colonne de droite repliée : grande fenêtre.
- **Clic droit pour renommer** (`scene-tree.ts`) : sur une ligne d'objet (son nom) ou sur la racine « Niveau » (titre du niveau). Champ `data-tree-rename` sur place, Entrée ou sortie du champ garde (une étape d'annulation), Échap rend l'ancien nom.

## Tests
- `tests/e2e/construire-niveau.spec.ts` (réglages ancrés, « Agrandir », renommer objet et niveau) ; agir-studio « lumière globale » lit l'état ancré au lieu de cliquer « Aperçu dans la vue ».
