# Obstacles qui tournent, robots porteurs, courbes dessinées (+2,5 ko gz à trois)

- **Quoi** : trois lots réunis dans la PR 644, chacun sous le seuil quand il est seul. ROBOTS-3 (+1,3 ko) : champs `courier`, ordres et déclencheurs des robots qui suivent ou portent. Obstacles qui tournent (+0,6 ko) : la boîte tournée d'un objet solide et ses tranches droites. ANIMER-12 (+0,4 ko) : une courbe de mouvement en liste de points.
- **Mesure** (2026-12-28, CI de la PR 644) : +2,5 ko contre main (b97776c) ; JavaScript initial 446,9 ko gz sans le boot, sous la cible de 450.
- **Pourquoi pas à la demande** : le schéma vérifie un niveau avant de l'ouvrir, et l'obstacle tourné comme la courbe sont lus à chaque pas de la simulation. Le moteur des robots porteurs (`runtime/couriers.ts`) est déjà chargé à la demande.
