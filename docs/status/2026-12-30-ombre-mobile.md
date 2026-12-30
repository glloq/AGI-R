# OMBRE-MOBILE-1 : l'ombre au sol suit ce qui bouge

- **Demande** : greg, 2026-12-30. Détail et limites : [docs/244](../244-ombre-de-ce-qui-bouge.md). Aucun ADR, aucun changement de schéma.
- **Fait** : slime, robots, objets portés, animés ou poussés, portes, et objet glissé dans le Lab emportent leur ombre ; elle ne reste plus au point de départ.
- **Coût** : un appel de dessin pour toutes, au lieu d'un par caisse, porte ou ascenseur. Calcul mesuré sous Node, sur cette machine : Complexe (23 objets mobiles) 0,05 ms par image si tous bougent, 0,004 ms si rien ne bouge ; Usine (15) 0,04 ms. Poids du jeu : +0,9 ko (447,8 → 448,7 ko). Pas mesuré sur le PC de greg.
- **Tests** : `tests/moving-contacts.test.ts`, `tests/contact-shadows.test.ts`, `tests/e2e/ombres-mobiles.spec.ts` (en jeu et dans le Lab). Suite unitaire entière ; tests navigateur voisins seulement, la suite complète est celle du groupe de fusion.
- **Test instable, déjà là avant** : dans `mains.spec.ts`, « G court pose » et « la molette » attendent que la charge du lancer, qui va et vient, soit lue à 1,00 pile. Répétés ici : 8 échecs sur 10 sans ce lot, 5 sur 10 avec. Non touché.
- **À tester en direct** : carte Personnages, s'approcher du slime ; Construire, outil Déplacer, glisser un meuble.
