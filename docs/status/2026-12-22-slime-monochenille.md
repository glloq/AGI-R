# 22/12/2026 — Préparation slime monochenille

- Base : main 2adacf4f56f7af5e469ded93eeb7fadbac936bc5. Branche dédiée, pas de merge.
- Démo validée convertie WebGL2 (20/30 FPS, logique 30 Hz), maillages 168 et 80, texture 64² avec deux bords noirs.
- Rendu natif Three instancié, pose et constructeur des deux clips Automatiser, banc dev et tests. Voir docs/slime-monochenille.md et docs/couts/slime-monochenille.md.
- Tests locaux ciblés : TypeScript strict/noUncheckedIndexedAccess, ESLint, 10 tests Vitest avec Three 0.187.0 (dépendances disponibles localement et schéma de clips lu sur main, autres dépendances issues d'une copie antérieure du dépôt) ; vérification du prototype isolé en JS simulé et compilation/rendu des shaders WebGL2 GLSL ES 3.00 via Mesa/EGL. Le test simulé enregistre 4 appels pour 128 balles LOD1 ; ce n'est pas une mesure de FPS. Pics simulés 0,1744 m et 0,8487 m. Le banc Three n'a pas pu être ouvert dans un vrai navigateur local : exécutable Chromium absent derrière le script de lancement. Aucun test visuel GPU du shader Three ni mesure sur ordinateur cible.
- Non exécutés sur un checkout exact de main : build global, lint global, suite de tests globale, budget jeu, E2E. Pas de qualification de collisions de saut en jeu ; pas de modèle publié dans le catalogue Studio/Lab ou dans le Complexe.
- Lot suivant : raccordement registre/chargeur et View, rôle de robot mobile, validation additive Y et cue de phase (collisions, retour, sauvegarde), banc Complexe et mesures de profil. Ne pas fusionner ce lot comme fonctionnalité terminée.
