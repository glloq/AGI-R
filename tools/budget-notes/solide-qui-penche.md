# Un solide qui penche porte R-01, une caisse est poussée (docs/224, ADR 0319)

+0,4 ko au démarrage pour ce lot (448,9 à 449,3 ko). L'écart de +1,6 ko avec main vient surtout du groupe de la PR 681, dont ce lot part.

Au démarrage : le sol lisse d'une face penchée, la glissade de R-01 et la caisse emmenée, dans des fonctions lues à chaque tick (`terrain.ts`, `world.ts`, `push-blocks.ts`). Une partie à la demande n'y gagnerait rien.

À la demande : le choix des caisses et leur poussée (`animation/turning.ts`) avec les animations ; le dessin couché de R-01 (`jacks/lot`) seulement dans un niveau qui a une piste « Rotation » ou des vérins.
