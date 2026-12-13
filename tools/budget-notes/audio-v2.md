# Audio v2 (A1 à A8) : +5,2 ko gz au jeu

- **Mesure** : `node tools/bundle-budget.mjs` le 2026-12-13. JavaScript initial sans le boot : 433,3 ko sur main (après fusion de bb7c66e3), 438,5 ko sur `feat/audio-v2-optimized`.
- **Répartition** (d'après `npm run budget:parts`) :
  - `audio/sound-player.ts` passe à 5,3 ko : priorités, plafonds de profil, sons de banque (composés, ZzFX, importés), boucles de banque, hystérésis ;
  - `audio/pcm-cache.ts` 0,7 ko ;
  - `audio/loop-hearing.ts` 0,3 ko ;
  - `content/sound-bank.ts` 0,3 ko ;
  - `audio/context.ts` 0,2 ko ;
  - profils, priorités et fichiers de sons 0,3 ko ;
  - schéma (`soundFiles`, pistes, `soundEvents`) dans `content/room.ts`.
- **Déjà à la demande** : le générateur ZzFX (−0,8 ko) et le décodage des fichiers. L'atelier, l'import, l'encodeur Ogg et le compilateur ne sont pas dans le jeu.
- **Pourquoi pas plus à la demande** : le lecteur sert dès le premier son. La validation de la banque fait partie du schéma que le jeu lit.
- **Écart à la cible du brief** : moins de 5 Kio visés, 5,1 Kio mesurés.
- **Piste** : un module « banque » chargé seulement par les niveaux qui ont des sons ZzFX, importés ou composés. Cela gagnerait environ 1,5 ko pour les autres.

## A9 et volume général (2026-12-13 soir)

440,1 ko après A9 (+1,6 ko depuis 438,5) : familles de matières (content/material-sounds.ts), 7 recettes de choc (audio/impacts.ts), boucle du roulement par famille, volume général et limiteur. Le jeu en a besoin à chaque choc et à chaque pas : rien à charger à la demande.
