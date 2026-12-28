# 2026-12-28 · Essai de la campagne (test instable)

Demande : savoir pourquoi `player.spec.ts` (campagne jouée au clavier) échouait parfois, vrai bug ou non (greg, point 3 du 28 décembre). Échec relevé trois fois de suite sur une machine GitHub pendant la PR 611.

## Cause

Le test, pas le jeu. Avec l'horloge en pause, les images de la première pièce sont calculées plus vite que le rendu logiciel ne les dessine. L'Annexe ne se prépare qu'une fois cette file finie, et `untilPlayable` lui laisse 30 s.

| Processeur de la machine GitHub | Ouverture de l'Annexe avant |
|---|---|
| AMD EPYC 7763 | 25 à 33 s |
| AMD EPYC 9V74 | 12 à 26 s |
| Intel Xeon 8573C | 19 à 24 s |
| Intel Xeon 6973P-C, 6975P-C, AMD EPYC 9V45 | 5 à 14 s |

File vidée avant de sortir, l'Annexe s'ouvre en 0,3 à 0,4 s sur les six machines mesurées. Dans le jeu, le navigateur attend chaque image avant la suivante : cette file ne se forme pas.

## Correction

`untilDrawn` (`tests/e2e/helpers.ts`) attend que les images envoyées soient dessinées. La campagne l'appelle avant « Continuer » (retiré de `goTo` pendant la PR 624 : les longs trajets devenaient trop lents). Aucun délai n'est allongé, rien ne change dans le jeu. Règle écrite dans [docs/114](../114-tests-par-reperes-stables.md).

## Tests

- `player.spec.ts` en entier sur des machines GitHub de processeurs différents, avec les délais de la CI.
- En local : `fin-de-niveau`, `focus`, `player`. Deux tests de `player.spec.ts` (visite de l'Annexe, salle de démo) dépassent ici les délais locaux de 30 s et 5 s, avec ou sans la correction ; ils passent sur GitHub.
- Suite complète : celle de la PR.
