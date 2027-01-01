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

## Rampes, marches et recherche plus lointaine (ROBOTS-7)

Demande de greg du 2026-12-30. Décision : [ADR 0318](adr/0318-robots-sur-les-pentes.md). Rien à cocher : poser une rampe suffit.

- **Trajet** : un trajet tracé à plat par-dessus une rampe la monte, continue à l'étage et redescend. La vue de Construire le montre le long de la pente ; pendant le tracé, le clic vise l'étage où le robot sera.
- **Suivre, porter, revenir** : il prend les rampes et les escaliers comme les ascenseurs, à la suite s'il le faut.
- **Marches** : les basses (7 cm au plus) pour tous. Les marches humaines, plus hautes, seulement pour le robot chien.
- **Place** : la pente doit être aussi large que lui et sa caisse, et libre sur toute sa longueur. Il ne prend ni tapis roulant en pente, ni pente de plus de 0,9 m de haut par mètre.
- Il penche dans la pente, sa caisse aussi. Sa boîte de collision reste droite.
- Si R-01 lui barre la pente 2 s, il recule jusqu'au bout.
- Il cherche jusqu'à **12,8 m** autour de lui (6,4 m avant). La recherche large ne part que si la petite ne trouve rien, puis attend 3 à 6 s avant de recommencer.

## Dans le code

`route.around` (mètres, facultatif, robots du kit seulement). `runtime/detours.ts` conduit le détour ; il n'est chargé que dans un niveau qui a ce réglage. La recherche est celle des slimes (`runtime/slime-paths.ts`). Le moteur d'animation tient le trajet en attente (`stray`, `carry`, `routeAt`). Un détour en cours est sauvegardé (`detours`).

ROBOTS-7 : `content/slope-line.ts` (la pente comme une ligne du pied au sommet, l'inclinaison), `content/route-clips.ts` (le trajet qui la suit), `content/rolling-stops.ts` (ce que le Lab dessine), `runtime/courier-lifts.ts` (`planRide` : ascenseurs et pentes), `runtime/slime-paths.ts` (`WIDE`, `flood`). La hauteur écrite des points ne change pas : retirer la rampe rend le trajet plat.

## Limites

- Le **détour** d'un trajet se cherche à 6,4 m, à sa hauteur ; il ne prend pas de rampe pendant un détour, et un drone ne passe pas par-dessus.
- Sa boîte de collision ne tourne pas.
- Un véhicule d'une chaîne de production garde sa file. Un robot chien à qui l'on demande d'attendre R-01 attend.
- Suivre R-01 ou porter une caisse est un réglage à part ([docs/229](229-robots-qui-suivent-et-portent.md)).

## Essayer

*Validé par greg le 2027-01-01 et sorti de Complexe ([docs/178](178-complexe-a-juger.md)) : ce qui suit décrit la carte de test `complexe-valides-accueil`.*

Complexe, accueil : l'aspirateur tourne au pied des actionneurs. Mettre R-01 sur son tour.
