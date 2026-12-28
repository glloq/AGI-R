# 2026-12-28 · Long trajet de Complexe (essai trop lent)

`maps.spec.ts:58` (R-01 replié, de l'accueil à la pièce sombre par le conduit) dépassait ses 360 s sur les machines GitHub lentes : 154 à 369 s selon la machine le 28 décembre.

**Cause.** Le dessin sans carte graphique : 84 % du temps mesuré sur un trajet, contre 9 % pour les calculs du jeu.

**Correction.** Ce test se joue dans une vue de 640 × 360. Les gestes, le trajet et les vérifications sont les mêmes. Le test voisin joue toujours la carte en taille normale.

| Machine GitHub | Avant | Après |
|---|---|---|
| AMD EPYC 9V74 | 4,5 min | 1,9 min |
| Intel Xeon 6973P-C, 6975P-C (trois machines) | 3,2 à 3,3 min | 1,3 à 1,5 min |

L'AMD EPYC 7763, le plus lent relevé, n'était pas dans ce tirage.

**Un vrai ralentissement ?** Par rapport au 27 décembre (f3514871), le même trajet dans l'accueil de Complexe prend environ 30 % de plus : 42 appels de dessin par image au lieu de 32. Noir, Usine et Atelier des cubes n'ont pas plus d'appels qu'avant. La hausse accompagne les nouveautés ajoutées à Complexe ce jour-là ; je n'ai pas cherché laquelle pèse le plus.

**Tests.** Typecheck, lint, `tests/doc-reference.test.ts`, et `maps.spec.ts:58` avant et après sur quatre machines GitHub. Rien ne change dans le jeu. Suite complète : avec le groupe de fusion.
