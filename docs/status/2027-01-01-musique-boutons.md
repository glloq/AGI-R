# MUSIQUE-7 : musique plus forte, un bouton par piste

Retours de greg du 2027-01-01 sur Complexe : trop faible même à 200 %, aucun changement entendu. docs/243.

- Cause : la basse jouait seule au départ, presque sans rien au-dessus de 250 Hz, et les pistes suivantes étaient plus faibles encore.
- Toutes les musiques montent de 4 dB, « Quart de nuit » est rééquilibrée.
- Sons › Musique, « Joue » sous chaque piste : toujours, selon une mémoire oui/non, ou avec un interrupteur du niveau.
- Complexe : un bouton, un voyant et une plaque par piste. Les portes et le code ne pilotent plus la musique.

## Tests

`tests/music-layers.test.ts`, `tests/complexe-musique-couches.test.ts`, `tests/e2e/sons-musique.spec.ts`.

## Limites

Niveau mesuré, pas écouté. Une piste change à la mesure suivante, 3,3 s au plus dans ce morceau. La musique du niveau 1 est aussi plus forte de 4 dB.
