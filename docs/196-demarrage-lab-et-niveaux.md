# 196 · Démarrage du Lab et des niveaux (DEMARRAGE-1)

Demande de greg (2026-12-25) : « démarrage très lent du Lab et des niveaux ».

## Causes mesurées
- **Jeu** : 3,7 s d'une ouverture de 5,1 s étaient des pauses volontaires (`sliceGap` 110 ms × 18, `breathe` 450 ms × 4), posées pour garder le mini-monde fluide.
- **Lab** : la préparation de « Tester » (docs/154) comptait ses 2 s de repos depuis le montage de la page. Sur un chargement plus long, elle partait avant la fermeture de la fenêtre de chargement et prenait la carte graphique à l'éditeur.
- Écartés : le serveur (pages en moins de 0,5 s), le réseau (60 ms de latence en HTTP/2 ne changent presque rien), les fusions du jour (les versions du 24 décembre ouvrent le Lab plus lentement).

## Changements
- `BOOT_BREATH_MS` 450 → 120, `BOOT_SLICE_GAP_MS` 110 → 35 (`src/loading/browser.ts`).
- Derrière le Neural Boot, les shaders attendent que R-01 soit dans la scène (1,5 s au plus). Sans cela, avec des pauses courtes, son premier dessin tombait dans la première image : un gel de 0,6 s.
- La préparation de « Tester » attend que le niveau soit affiché, puis 4 s sans geste (`src/apps/play-warmup.ts`).

## Mesures
Chromium sans carte graphique, `navigator.webdriver` masqué, 1 à 3 passes : seules les proportions comptent.

| Ouverture | Avant | Après |
|---|---|---|
| Niveau 1 (jeu), prêt | 5,1 s | 2,9 s |
| Niveau 1, processeur 4 fois plus lent | 6,5 s | 4,6 s |
| Plus long gel du mini-monde | 0,28 à 0,33 s | 0,28 à 0,29 s |
| Lab, pièce vide, première visite | 4,4 s | 2,5 s |
| Lab, Complexe, première visite | 8,4 s | 5,4 à 6,1 s |

Non mesuré : Firefox et le PC de greg.
