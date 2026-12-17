# Porte cliquée dans Construire : tous ses réglages dans l'inspecteur (2026-12-17)

Demande de greg (2026-12-17 3 h 13) : un clic sur une porte dans « Construire » donne ses réglages dans l'inspecteur de droite, sans passer par le plan 2D.

## Fait (`src/apps/object-panel.ts`)
- `planDoorOf` : la porte du plan retrouvée quelle que soit la pièce cliquée (battant, 2e vantail, encadrement, linteau, seuil, marches, zone d'approche).
- Section « Portes et ouvertures » : type et modèle en images (comme avant), largeur et hauteur, encadrement, « S'ouvre à l'approche » (porte et coulissante avec une pièce derrière), essai de l'ouverture, « Supprimer l'ouverture ». Une porte commandée dans Automatiser n'est pas supprimée : un message dit de retirer la commande d'abord (Automatiser n'est pas touché).

## Tests
- `tests/e2e/porte-inspecteur.spec.ts` (nouveau) ; voisins verts : portes-mouvement, floor-plan-interior, agir-studio (42). tsc, lint, vitest complet.
