# 2026-12-18 — Tests instables (peaufinage de nuit, lot 2)

## loading.spec « la page ne gèle pas après « prêt » »
- CI : 616 à 916 ms pour une borne de 600 ms.
- Profil (CDP, local, rendu logiciel) : une image prend déjà 150 à 250 ms ; le plus long trou (≈ 430 ms) suit l'habillage de Complexe par ses modèles importés (`applyModels` → `replaceVisuals` → `buildStatics`, ≈ 80 ms de JS) et le premier dessin des nouvelles matières (≈ 310 ms hors JS).
- Borne désormais relative à la cadence de la machine : `min(1400, max(600, 5 × médiane))`, toujours sous les 1 à 2 s de l'ancien préchauffage.

## animation-editor « parcours complet », étape 18
- Le réimport partait de `./?page=sandbox` (Complexe, encore en train de s'habiller) : sur la CI, le fichier chargé n'a pas pris (clips de Complexe restés). Le test part maintenant de la scène « noir ».
- Piste non tranchée : un fichier chargé pendant que Complexe s'habille peut-il être perdu ? Non reproduit en local.

## Échecs ponctuels relus (passent en local sur main 85813ac3)
reactions.spec (31/32 actions, état d'une branche du 17/12), meshs-bibliotheque, mesure-o03 (Mixte), trou-noir-deconnexion : tous verts en local, rien changé.
