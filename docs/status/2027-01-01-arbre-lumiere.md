# ARBRE-LUMIERE : les lampes rangées dans leur pièce

- **Demande** (greg, 2027-01-01) : dans l'arborescence de Construire, les lumières de chaque pièce dans la partie lumière de la pièce ; la lumière du niveau à part, en tête, sans elles.
- **Fait** : « Lumière du niveau » n'a plus de liste. « Lumière » d'une pièce se déplie sur ses lampes (`scene-tree.ts`, `splitLamps`, `lightBranch`) ; une lampe accrochée à un plafond, un mur ou un meuble y est aussi, une seule fois. Choisir une lampe dans la vue ouvre cette ligne. Hors des pièces : ligne « Lumières » seulement s'il y a des lampes.
- **Inchangé** : les données du niveau, le jeu, l'inspecteur.
- **Tests** : unitaires et lint en entier ; navigateur ciblé (`lumiere-pieces`, `construire-niveau`, `mesh-config`, `robot-inspecteur`, `agir-studio` pour l'arborescence et la lumière) ; suite complète par la CI de la PR.
- **À tester en direct** : Complexe, Arborescence, Accueil, flèche de « Lumière ».
