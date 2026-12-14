# Volume général des sons (2026-12-13)

Retour de greg : tous les sons trop faibles. Cause : le maître du lecteur de sons était à 0,6 sur des recettes de 0,06 à 0,2, soit des crêtes vers −30 dBFS (à peine audibles sur des haut-parleurs de portable), avant même l'atténuation par la distance et les murs.

- Maître à `MASTER_GAIN` = 2 (×3,3, environ +10 dB), suivi d'un limiteur (`DynamicsCompressorNode`, seuil −6 dB, rapport 12) pour que plusieurs sons ensemble ne saturent pas.
- « Réglages » (jeu et Lab) : curseur « Volume général » de 0 à 200 % (100 % par défaut), gardé par le navigateur (`agi-r-volume`, src/audio/volume.ts), suivi en direct par les lecteurs ouverts et par les bips des mini-jeux.

## Où regarder dans Complexe

Porte, bouton rouge, tapis de la cage : plus forts qu'avant. Réglages → Volume général à 200 % pour vérifier qu'il n'y a pas de saturation.

## Tests

- vitest complet vert (4207) ; tests/master-volume.test.ts (maître, limiteur, suivi du réglage, bornes).
- e2e : volume-general.spec (nouveau), robot-view, studio-header.
