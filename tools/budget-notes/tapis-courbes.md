# Tapis courbes et virages relevés (+1,6 ko gz au jeu)

- **Quoi** : la géométrie d'un virage de tapis (`content/belt-curve.ts`), le découpage des lignes tracées et des conduits en tronçons et virages (`conveyor-line.ts`, `duct-belt.ts`), l'entraînement en courbe de R-01, des caisses et des pièces de production, le dessin de la bande et du châssis courbes, et les champs `curve` et `beltCurve` du schéma. Les réglages, les fiches et la vitesse de tenue restent dans le Lab.
- **Mesure** (2026-12-28, CI de la PR 623) : +1,6 ko contre main (d17cac0) ; JavaScript initial 439 ko gz sans le boot, sous la cible de 450.
- **Pourquoi pas à la demande** : le sol et les vitesses d'un virage sont lus à chaque pas de la simulation, et les tronçons se calculent à la lecture du niveau, avant la première image. Un tapis courbe chargé après laisserait R-01 traverser le virage.
