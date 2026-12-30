# MUSIQUE-5 : la musique évolue avec le joueur

Base : `70d7cb9b`. docs/243, ADR 0315.

- Sons › Musique : « Évolue avec le joueur » (objectifs ou compteur), étape d'entrée et de sortie de chaque piste, écoute étape par étape.
- Sept musiques de la branche `MidiCompoCouche` dans la liste des musiques prêtes (161 au total).
- Import MIDI : un nom de piste accentué écrit en UTF-8 est lu correctement.
- Complexe : interrupteur et haut-parleur sur le mur est de l'accueil.

## Tests

`tests/music-layers.test.ts`, `tests/complexe-musique-couches.test.ts`, `tests/music-catalogue.test.ts`, `tests/e2e/sons-musique.spec.ts`. Suite complète par la CI.

## Limites

Équilibre des volumes réglé sans écoute : à juger à l'oreille par greg. Pas mesuré sur un vrai vieux PC.
