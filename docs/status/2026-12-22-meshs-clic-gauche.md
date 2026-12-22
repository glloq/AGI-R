# MESHS : clic gauche en Modélisation (2026-12-22)

Demande de greg : en Modélisation, le clic gauche déplace les points, lignes ou faces, jamais la vue
(clic molette et clic droit s'en chargent).

## Fait (`src/apps/mesh-editor/viewport.ts`)
- Glisser un point, une arête ou une face le déplace ; s'il n'est pas choisi, le même geste le choisit d'abord.
- Point : suit la souris dans le plan de l'écran, pas de 1 cm (Ctrl : libre).
- Face : poussée le long de sa normale ; vue de front, elle suit la souris (avant, la vue tournait).
- Arête : glisse le long de ses voisines ; si ce n'est pas possible, elle suit la souris.
- Alt, ou l'outil « Déplacer » : déplacement libre pour les trois.
- Glisser dans le vide : rectangle de sélection.
- Symétrie : l'image suit. Un geste = une étape d'historique.
- L'outil « Vue » (H) tourne toujours la vue au clic gauche. Les autres modes ne changent pas.

## Tests
- `tests/e2e/meshs-view-tools.spec.ts` : points, arête, face, rectangle, vue immobile, annuler.

- Lancés : typecheck, lint, tests unitaires en entier ; tests navigateur Meshs et clic molette (68, tous passés).

## Coût
- Rien par image affichée ; pas de champ de schéma.
