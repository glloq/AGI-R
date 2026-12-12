# Correctif : pièce sans lampe noire porte fermée (2026-12-12)

Fil « Optimiser et embellir le jeu » ; détails dans [docs/61 § 20](../61-optimisation-et-rendu-du-jeu.md).

- Retour de greg : les deux pièces sombres de Complexe restaient éclairées porte fermée.
- Cause : la lumière qui déborde d'un passage ouvert traversait les murs vers les pièces voisines.
- Correction : la lumière d'une ouverture ne va que dans la pièce où elle mène (`room-mask.ts`, `darkRoomIds`, `agiDarkIds`).
- Schéma : inchangé. Poids du jeu : 415,6 ko (inchangé à 0,1 ko près). Shaders : même nombre de programmes.
- Où regarder dans Complexe : la réserve noire et la petite pièce sombre, portes fermées, lampe du robot éteinte : tout est noir sauf la LED du robot.

## Tests

- En entier : typecheck, lint, unitaires (332 fichiers, 3 994 tests).
- Ciblé : `tests/e2e/piece-noire.spec.ts` (nouveau ; échoue sans la correction : 1,51 > 0,8).
- Suite navigateur complète en CI avant fusion.
