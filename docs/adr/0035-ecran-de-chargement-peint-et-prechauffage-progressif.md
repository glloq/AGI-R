# 0035 — Écran de chargement peint avant le travail lourd, préchauffage des shaders en tâche de fond

## Contexte

Mesures de l'[audit de chargement](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/32-audit-chargement.md) § 6 : l'écran V5 et la carte compacte étaient dans le DOM, mais jamais peints pendant un changement de scène ou l'entrée en édition, car ils étaient affichés puis masqués dans une même tâche bloquante. Au premier démarrage, l'animation se figeait vers 0,35 s. Juste après « prêt », le préchauffage de ~100 programmes de shaders gelait la page 1 à 2 s. Les ~140 vignettes du catalogue étaient rendues au démarrage dans un second contexte WebGL, alors que le catalogue était masqué.

## Décision

- **Une image peinte avant chaque bloc lourd.** La session laisse passer une image avant son premier rendu (dont la compilation de shaders bloque la page). Le Lab affiche la carte puis attend une image peinte (`nextPaint()`, `src/loading/browser.ts`) avant de libérer la scène courante et de construire la suivante.
- **« Prêt » après la première image présentée.** `ready` est émis au rappel d'image suivant le premier rendu. Le travail facultatif part ensuite : modèle du robot, panneaux focalisés, préchauffage.
- **Préchauffage progressif et ciblé.** Un matériau par image, compilé seul avec les lumières de la scène (`compileAsync(mesh, camera, scene)`), pour les seules combinaisons atteignables : lampe et projecteur sauf s'ils sont interdits par le niveau, images du projecteur dans les miroirs seulement si la salle contient une optique capable d'en former une. Aucun préchauffage en édition. Un nouveau lancement (modèle du robot arrivé) ou `dispose()` arrête le précédent ; `data-shader-warmup="done"` le signale.
- **Vignettes du catalogue à la première apparition du catalogue**, entrées visibles d'abord, une vignette par image.
- **Accents du logo V5 précalculés** dans `index.html` (`tools/generate-boot-accents.mjs`) au lieu de 70 ms de calcul avant le premier import.

## Conséquences

Une à trois images de plus avant le premier rendu (~50 à 150 ms selon la cadence), en échange d'un écran visible. Un usage de F ou P avant la fin du préchauffage compile encore sa combinaison à ce moment-là. Le premier rendu reste synchrone (C3 de l'audit), le renderer n'est pas encore partagé entre sessions (C5) : la page peut encore se figer 0,5 à 0,9 s en rendu logiciel, mais derrière un écran de chargement déjà affiché.

## Complément (2026-12-02) : matériaux éclairés seulement

Le préchauffage des combinaisons de lumières à venir ne passe plus que les matériaux dont le programme dépend des lumières (`src/rendering/lit-material.ts`, même règle que `materialNeedsLights` de Three.js r187). Pour les autres, Three.js liait un programme au code identique sous une nouvelle clé de cache, qu'aucune image n'utiliserait : 28 liaisons par salle dans la Vitrine (83 → 55 programmes en Éco). Leur programme d'usage est compilé par `precompile`, avant la première image. Mesures et recensement : docs/engine/11 § 7.
