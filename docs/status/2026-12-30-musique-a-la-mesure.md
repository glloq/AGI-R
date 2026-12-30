# MUSIQUE-6 : pistes en début de mesure, musique sur toute la partie

Base : `6282caa8` (PR 681). docs/243, ADR 0320.

- Une piste entre et sort au début d'une mesure. « Temps par mesure » dans Sons › Musique, lu dans le MIDI.
- « Avec les objectifs de toute la partie » : les objectifs des autres niveaux du jeu comptent.
- Import MIDI : une boucle à trois temps finit sur une mesure entière, plus sur un multiple de quatre temps.

## Tests

`tests/music-layers.test.ts`, `tests/e2e/sons-musique.spec.ts`. Suite complète par la CI du groupe.

## Limites

Pas écouté : à juger à l'oreille par greg. Les niveaux 1 à 3 du site sont trois jeux séparés et ne se comptent pas entre eux.
