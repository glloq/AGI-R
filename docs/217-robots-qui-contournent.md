# 217 · Robots mobiles qui contournent un obstacle (ROBOTS-2)

Demande de greg du 2026-12-28, après la liste de ce qui n'existe pas ([capacités](reference/capacites.md)). Décision : [ADR 0289](adr/0289-robots-detour-hors-du-trajet.md). Les robots et leur trajet : [docs/133](133-robots-mobiles.md).

## Pour l'auteur

Fiche d'un robot mobile (AGV, aspirateur, quadrupède, drone…) › « Déplacement » : **« Contourne ce qui lui barre le chemin »**, puis **« Détour au plus »** (1 à 10 m, 4 au départ). Décoché, il s'arrête et attend, comme avant.

Ce qu'il fait :

1. Devant R-01 ou une caisse, il s'arrête 0,6 s.
2. Il cherche un passage jusqu'au premier endroit libre de son trajet, plus loin. Murs, meubles, caisses, rampes, trous et R-01 comptent.
3. Il tourne, passe à sa vitesse, se remet dans l'axe et reprend son trajet.
4. Si quelque chose vient sur son détour, il cherche de nouveau. Sans passage assez court, il attend et regarde chaque seconde.

Il ne saute jamais un point où il attend (attente, feu vert) ni la fin de son trajet : occupé, il attend devant. Un point où il ne fait que tourner peut être sauté.

## Dans le code

`route.around` (mètres, facultatif, robots du kit seulement). `runtime/detours.ts` conduit le détour ; il n'est chargé que dans un niveau qui a ce réglage. La recherche est celle des slimes (`runtime/slime-paths.ts`). Le moteur d'animation tient le trajet en attente (`stray`, `carry`, `routeAt`). Un détour en cours est sauvegardé (`detours`).

## Limites

- Il cherche dans un carré de 6,4 m autour de lui, à sa hauteur ; il ne prend pas de rampe pendant un détour, et un drone ne passe pas par-dessus.
- Sa boîte de collision ne tourne pas.
- Un véhicule d'une chaîne de production garde sa file. Un robot chien à qui l'on demande d'attendre R-01 attend.
- Suivre R-01 ou porter une caisse est un réglage à part ([docs/229](229-robots-qui-suivent-et-portent.md)).

## Essayer

Complexe, accueil : l'aspirateur tourne au pied des actionneurs. Mettre R-01 sur son tour.
