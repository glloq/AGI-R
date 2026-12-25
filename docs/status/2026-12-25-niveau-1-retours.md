# 2026-12-25 — Niveau 01, premiers retours de jeu

greg a joué le niveau et l'a annoté pièce par pièce. Détail : [docs/183](../183-niveau-01-recrutement.md).

- **Pièces refaites** : stockage rempli, accueil décoré, tri par trous, parcours de 15 étapes, estrade de Rouge, débarras de fête, fin avec « niveau suivant » pour Big Z.
- **Plateau tournant** : nouveau réglage des plateformes rondes (champ facultatif `spin`, pas de migration).
- **Plateformes rondes** : R-01 ne bascule plus avant le bord dans les diagonales.
- **Vidéoprojecteur** : peut projeter le tableau des scores.
- **Reste ailleurs** : le menu des contacts du téléphone, dans son propre fil. Le formulaire de Big Z est hors du jeu.

## Bouton de la tête levée

Un mode du robot débloqué en cours de partie n'affichait son bouton qu'au changement de forme suivant :
au téléphone, sans la touche 2, R-01 restait bloqué en tank compact après la disquette. Le sélecteur de
modes suit désormais aussi les modes ouverts ou fermés par une réaction. Essai : `tests/e2e/robot-modes.spec.ts`.

## Rampes et escaliers peints

Une rampe ou un escalier avec une matière (`surface`) était dessiné comme sa boîte entière : la table du
tri, son toboggan et l'estrade de Rouge montraient un mur là où R-01 monte. `surfacePatches` suit
maintenant la pente et les marches, dans tous les niveaux. Essai : `tests/surfaces.test.ts`.
