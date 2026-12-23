# ESSAI-RAPIDE : le premier « Tester » préparé pendant que l'éditeur est au repos (2026-12-22)

docs/154 § « Le premier « Tester », préparé au repos ». Une vue de jeu hors écran compile et dessine une fois les programmes de l'essai, puis disparaît ; l'essai construit toujours sa vue et son monde.

## Tests
- Typecheck, lint, `tests/play-warmup.test.ts`, `tests/e2e/play-warmup.spec.ts` (vue d'édition inchangée, moins de programmes compilés à l'essai, essai lancé pendant la préparation). Suite complète jouée par la CI de la PR.

## Mesures
- Complexe, rendu logiciel seulement : premier « Tester » 6,6 s → 1,4 à 1,7 s, 41 → 6 programmes ; mémoire stable. Pas de mesure sur le PC de greg ni sous Firefox.
- Jeu : 443,9 ko, sous la cible de 450 ko ; le module n'y est pas.

## Limites
- Un essai lancé avant la fin de la préparation attend ce qui manque.
- Blocage de 0,4 s de la page (rendu logiciel) quand la vue hors écran se construit.
