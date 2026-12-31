# La pièce vide affiche 0 % de budget

- **Demande** (greg) : « Pièce vide » affichait déjà 25 % du budget.
- **Cause** : la lampe de R-01 compte pour une vraie lampe sur quatre.
- **Fait** : la jauge part de la pièce vide avec R-01 ([docs/180](../180-limites-d-un-niveau.md)). La limite reste à 100 %, donc aucun dépassement n'est caché. En édition, les triangles de R-01 ne sont plus multipliés comme ceux du décor.
- **Mesuré dans le Lab** : pièce vide 0 % sur les quatre machines visées, en test, en édition et ouverte directement en édition.
- **Poids du jeu** : inchangé, la jauge ne vit que dans le Lab.
- **Tests** : typecheck, lint et tests unitaires en entier ; navigateur : `resource-monitor.spec.ts`, le seul qui lit la jauge.
- **À tester en direct** : ouvrir « Pièce vide » (0 %) ; ajouter un projecteur à ombre (33 %) ; rouvrir Complexe, sa jauge est presque la même qu'avant.
