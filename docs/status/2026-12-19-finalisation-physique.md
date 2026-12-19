# Finalisation — matière physique par défaut et bloc à pousser (2026-12-19)

Norme : docs/103. Fil « Préparer la passe de finalisation du Lab ».

## Fait
- `kitPhysics` (src/content/physics-authoring.ts) : un meuble posé depuis le catalogue prend la matière qu'il montre. Bois : chaise, table, bureau, étagère, bibliothèque, table basse, meuble télé, table à dessin, portemanteau, cartons. Plastique : fauteuil de bureau, chaises empilées, corbeille, seau, chariot de ménage. Métal : rayonnage, caisse à outils, diable, bouteilles, réfrigérateur, distributeur, machines, lits d'hôpital, escabeau… Les objets déjà posés ne changent pas.
- Le cône de balisage reste sans matière : Complexe en pose un non solide sur une plateforme (une matière sur un objet non solide est refusée par le schéma).
- Bloc à pousser : bouton « Masse, inertie et glissade › » (`[data-push-physics]`) dans sa fiche ; il déplie « Physique et collisions › Propriétés physiques » et l'amène à l'écran : le bloc se règle depuis un seul endroit.

## Tests
- vitest complet : 448 fichiers verts (physics-materials vérifie chaque entrée de `kitPhysics` et la chaise en bois).
- e2e inspecteur-ordre (nouvelle vérification du bouton), physics, construire-collisions, game-export : 7/7.
