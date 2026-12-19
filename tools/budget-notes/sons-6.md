# SONS-6 : +0,9 ko gz (sous le seuil de 1,5 ko ; note gardée pour l’historique) au jeu

Quoi : servos de la tête et pas de l'humanoïde (`src/audio/robot-servos.ts`), sifflement, ralenti
et clac des moteurs de chenilles (`track-motors.ts`, `sound-player.ts`).
Pourquoi pas à la demande : joué à chaque image de la partie depuis le SoundPlayer, déjà dans le
jeu ; aucun fichier son, que des nombres et des nœuds Web Audio (rien de téléchargé).
