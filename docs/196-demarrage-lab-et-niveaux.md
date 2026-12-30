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

## Ouverture de la capsule figée (DEMARRAGE-2, 2026-12-27)
Demande de greg : « ça devrait prendre 4 s, ça en prend 30, avec beaucoup d'images figées ».

### Causes mesurées
Un programme de shader n'est fini par la carte graphique qu'à son premier dessin (LAMPE-1). Ce préchauffage partait en même temps que le démarrage de R-01 : une vingtaine de gels de 0,25 à 1 s pendant les 4 s de la capsule, et longtemps après.
- La moitié des programmes n'existait que pour la lampe allumée : l'allumer changeait le nombre de lumières.
- Au premier dessin, la lampe n'avait pas encore de carte d'ombre. Les programmes étaient finis une seconde fois quand elle arrivait.
- La préparation de « Tester » construisait R-01 avec une lampe sans ombre (`noCachedShadow` la coupait) : ses programmes ne servaient pas à l'essai.

### Changements (`src/rendering/view.ts`, `src/apps/session.ts`)
- En jeu, si le niveau permet la lampe, elle compte toujours parmi les lumières, noire quand elle est éteinte (`lampSteady`) : un seul jeu de programmes. Éteinte, sa carte d'ombre n'est dessinée qu'une fois.
- `View.warmAhead` : pour une partie qui commence par le démarrage de R-01, les shaders se finissent derrière l'écran de chargement (étape « Lumières et effets », barre qui avance), sans dessiner la salle. Les yeux s'ouvrent ensuite. Au-delà de 30 s, le reste est payé image par image comme avant.
- La lampe garde son ombre dans la préparation de « Tester ».

### Mesures (niveau-1, Chromium sans carte graphique, 960×540, une passe)
| | Avant | Après |
|---|---|---|
| Images figées, « Tester » aussitôt | 13,8 s | 5 s de chargement, puis 3,8 s fluides |
| « Tester » après 25 s de repos | 10,6 s | 2,1 s de chargement, puis 3,5 s fluides |
| Processeur 4 fois plus lent, première visite | 22 s | 6,5 s de chargement, puis 3,7 s |
| Même chose, deuxième visite | 22 s | 9 s de chargement, puis 3,8 s |
| Jeu (N1), plus long gel après l'entrée | 0,7 à 0,8 s | 0,08 s |

Il reste en général un gel de 0,4 à 0,8 s au début, sous les paupières noires. La cadence en jeu, lampe éteinte, est la même avec et sans la lumière noire. Le jeu démarre plus tard quand on passe le boot aussitôt : la préparation est devant lui, plus dessous. Non mesuré : Firefox et le PC de greg.

## Gels à l'ouverture (OUVERTURE-1, 2026-12-30)

Rien ne change à l'image : seul le moment du travail change.

### Causes mesurées

- Relire une image juste après l'avoir dessinée (`toDataURL`, `getImageData`) attend tout le travail en cours de la carte graphique. À l'ouverture du Lab, la première vignette attendait donc le dessin de la pièce entière.
- L'inspecteur peignait à l'ouverture toutes les tuiles d'images, même repliées ou cachées.
- Le décor fusionné était construit deux fois : une première fois avec les objets du kit, puis encore quand les modèles importés arrivaient.

### Changements

- `src/rendering/thumbnails.ts` : la vignette n'est relue que lorsque la carte graphique dit l'avoir finie (`drawn`).
- `src/apps/image-picker.ts` : une tuile est peinte quand elle arrive à l'écran.
- Les petites toiles 2D relues aussitôt restent en mémoire centrale (`willReadFrequently`).
- `src/apps/active-models.ts` (`prepare`) et `src/rendering/view.ts` (`dressStatics`) : les modèles se chargent pendant que la pièce se prépare. S'ils sont là à temps, le décor n'est construit qu'une fois ; sinon rien n'attend, ils arrivent après, comme avant.

### Mesures (Chromium sans carte graphique, 1366×768, première visite ; pas mesuré sur un vrai PC)

| Lab, en édition | gel le plus long | temps bloqué total |
| --- | --- | --- |
| Complexe | 3,5 → 0,8 s | 7,2 → 2,5 s |
| Niveau 2 | 2,4 → 0,9 s | 6,1 → 3,0 s |
| Usine | 3,2 → 1,0 s | 6,0 → 3,0 s |

- Onglet Meshs, première ouverture : Complexe 1,6 → 0,8 s, niveau 2 1,2 → 0,6 s. Les autres onglets restent sous 0,7 s et changent peu.
- Jeu, niveau 1 prêt : 12,4 → 11,6 s (deux passes). Complexe et Usine : pas de gain net.
- Reste côté jeu : 5 s et plus à terminer les programmes de lumière un par un (`payWarmDraws`). C'est le travail du rendu logiciel ; à mesurer sur un PC avec carte graphique avant d'y toucher.
