# CHARGEMENT-1 : la partie attend R-01 et les modèles du niveau

- **Signalé** (greg, 2027-01-01) : sur « Retrait de la camisole », un cube jaune contre le robot, le R-01 low poly pendant une seconde, un plateau qui tourne mal, la scène jouée sans camisole. Tout allait bien après Ctrl+Maj+R.
- **Cause** : la partie démarrait sans attendre les modèles. Reproduit en retardant `r01-beta.glb` et `agi-r-bras-pince.glb` : le bloc jaune est le remplaçant du bras robotisé, la dalle carrée celui du disque (les formes attendaient dans la même file que le bras), le low poly celui de R-01. Ce qui a retardé les fichiers chez greg n'est pas connu.
- **Fait** : en jeu et dans « Tester », la première image attend R-01, sa camisole et les modèles du niveau (`allArrived`, `src/apps/session.ts`), derrière la fenêtre de chargement, 20 s au plus. Le low poly reste caché, sauf si le vrai modèle est impossible à charger ou dépasse ces 20 s. Un téléchargement raté est réessayé deux fois (`src/loading/model-file.ts`) ; un modèle perdu ne bloque plus les autres et est redemandé à l'essai suivant.
- **Limites** : la vue d'édition n'attend pas ; un objet y garde son remplaçant le temps que son modèle arrive. Au-delà de 20 s, la partie s'ouvre avec ce qui est là.
- **Tests** : `tests/model-file.test.ts`, `tests/e2e/chargement-modeles.spec.ts` (chaque fichier perdu une fois puis lent ; R-01 introuvable).
- **À tester en direct** : `/AGI-R/Lab/camisole`, « Tester » : dès la première image, vrai R-01 en camisole, bras articulé, plateau rond.
