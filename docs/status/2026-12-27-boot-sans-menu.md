# 2026-12-27 · BOOT-SANS-MENU · Le Neural Boot sans menu de départ

Demande de greg (2026-12-27) : « il faut retirer le menu ouvert au démarrage du neural boot […] aucun
blocage ou clic nécessaire, ça continue ou lance une nouvelle partie si pas de sauvegardes ».

## Ce qui change

- L'écran « Continuer / Nouvelle partie » n'existe plus, avec ou sans Neural Boot (`?boot=classique`).
  Une sauvegarde qui convient reprend seule. Sans sauvegarde, ou avec celle d'un autre jeu ou d'une version
  qui ne correspond plus, une nouvelle partie commence et la remplace.
- Le mini-monde et l'entrée dans le cube restent : le niveau attend toujours R-01 dehors, sans son ni temps
  qui passe (demande de greg du 2026-12-22).
- Fenêtre « Pause » (engrenage, « Pause, nouvelle partie ») : « Nouvelle partie », demandée deux fois, efface la
  sauvegarde et recharge la page. Elle remplace « Retour à l'accueil ».
- Jeu terminé (sortie prise dans une salle qui ne mène nulle part, `Journey.finished`) : la sauvegarde est
  effacée. Sans menu, la partie suivante s'ouvrirait sinon sur la fin.

## Tests

- Unitaires : journey, neural-boot. Navigateur : game-entry, neural-boot, touch-controls, jeu-heberge,
  niveaux-en-ligne, fin-de-niveau, player. Suite complète : celle de la PR.

## Limites

- Au téléphone tenu debout, l'invitation à tourner l'écran passe toujours avant le mini-monde (le plein écran
  demande un geste au navigateur).
