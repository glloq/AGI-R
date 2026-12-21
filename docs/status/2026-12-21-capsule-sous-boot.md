# Capsule de départ ouverte sous le démarrage de R-01

Demande de greg (2026-12-20) : dans la cinématique de départ en capsule (R-01 replié, mode compact),
la capsule doit finir de s'ouvrir au moment où le joueur voit arriver la vue du jeu.

- Avant : le démarrage des yeux (robot-boot, 3,8 s) gelait la simulation ; la capsule ne commençait
  à s'ouvrir qu'au premier tick après, manettes en main (« Ouverture de la capsule… » 1,6 s).
- Maintenant : la porte démarre `openSeconds` avant la fin du démarrage et finit son mouvement à
  l'instant où le démarrage rend la main (session.ts `openCapsuleUnderBoot`, World
  `openStartUnderBoot`, `EyesBoot.endsAt`, `bootLength` dans robot-boot-sequence.ts). Le son
  « Ouverture de la capsule de départ » joue au début de ce mouvement.
- Capsule en façade (Complexe) : on voit la façade se lever devant les yeux pendant que l'écran s'allume.
  Capsule ouverte en grand : le couvercle s'ouvre dans la fin du démarrage, R-01 se déplie au passage.
- Sans démarrage de R-01 (case décochée dans Réglages du Lab) : inchangé.
- Test : maps.spec « Complexe : départ dans la capsule… » vérifie `data-capsule-under-boot` et
  l'absence d'« Ouverture de la capsule… » après le démarrage.

## À tester en direct

Complexe (page joueur ou Lab avec le démarrage coché) : la façade se lève pendant la fin du
démarrage ; dès que les icônes sont en place, on peut rouler sans attendre.
