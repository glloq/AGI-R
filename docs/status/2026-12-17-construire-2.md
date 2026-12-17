# CONSTRUIRE-2 — « Nouvelle scène » compacte (2026-12-17)

Notes de greg 77 et 78 du plan global : quelques boutons de styles prêts, le plan de l'exemple dessiné dessous et modifiable.

## Ce qui change
- `src/content/new-scene-styles.ts` : six styles de départ, chacun un plan d'étage valide (Petite pièce, Grande pièce, Deux pièces et une porte, Avec un conduit, Deux étages, Étage de bureau).
- `src/apps/plan-preview.ts` : aperçu SVG du plan vu de dessus (pièces nommées, portes, passage bas en orange, conduit en pointillé, piliers, escalier ; étage du dessus en pointillé jaune). `data-plan-preview-rooms`.
- Fenêtre « Nouvelle scène » (`studio-shell.ts`, `lab-editing.ts`) : boutons `data-new-style` (aria-pressed), aperçu `data-new-preview`, ligne `data-new-summary`, « Créer ce plan » (`data-new-create`, salle construite depuis le plan), « Modifier ce plan… » (`data-open-floor-plan`, le plan 2D s'ouvre sur ce style, nommé d'après lui). Les modèles de salle 3D restent, repliés sous « Depuis un modèle de salle 3D… » (`data-new-template`).
- `mountFloorPlan(...).open(focus?, start?)` : `start = { plan, title }` ouvre un plan neuf, quelle que soit la salle éditée. Corrige aussi « pièce dans la pièce » côté création.

## Tests
- `tests/new-scene-styles.test.ts` (chaque style passe `checkFloorPlan` et se construit).
- `tests/e2e/nouvelle-scene.spec.ts` ; les tests qui passent par un modèle ouvrent d'abord le repli `data-new-template`.
- texture-webp et vue-stable-edition partent de `scene=noir` (Complexe par défaut trop lente à charger hors CI).
