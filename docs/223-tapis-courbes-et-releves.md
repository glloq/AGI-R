# 223 · Tapis roulants courbes et virages relevés

Demande de greg du 2026-12-28 : « Ajouter des tapis roulants courbes : aujourd'hui, ils ne tournent qu'à angle droit », puis « permettre l'ajout de tapis roulants dans les conduits pour robot et préparer des angles levés pour les virages rapides […] limité pour les conduits hauts principalement ». Décision : [ADR 0295](adr/0295-tapis-courbe-quart-d-anneau.md).

## Ce que voit l'auteur

| Où | Réglage |
|---|---|
| **Outils › Interactions › Plateformes › Tapis**, « Réglages du prochain » | **Virages** : angle droit, courbe (par défaut) ou courbe relevée. Les clics restent les mêmes : un par point. |
| Fiche d'un tapis tracé | **Virages**, **Rayon** (30 cm à 3 m, au milieu de la bande), **Relevé** (10, 18 ou 26°). Une ligne dit jusqu'à quelle vitesse R-01 tient, et quels coins restent à angle droit faute de place. La vitesse va jusqu'à 3 m/s. |
| **Outils › Conduits**, un conduit à coin qui a un tapis | **Virages du tapis** : angle droit, courbes à plat, courbes relevées. Le relevé demande un conduit d'au moins 60 cm de haut. |

Un tapis de conduit posé pour la première fois tourne en courbe. Les tapis déjà posés, tracés ou en conduit, ne changent pas.

## En jeu

- La bande fait tourner ce qu'elle porte : R-01 pivote avec elle, les caisses et les pièces de production aussi (une pièce cubique se remet droite en sortant), les objets posés suivent.
- **À plat et trop vite, R-01 glisse vers l'extérieur** ; il tient jusqu'à √(g · rayon · (0,6 + pente du relevé)). Au rayon de 1,2 m : 2,6 m/s à plat, 3,5 m/s au plus relevé.
- Le relevé est nul aux deux bouts du virage et maximal au milieu : il se raccorde aux tronçons droits sans marche.
- R-01 passe sous un virage en hauteur, entre ses pieds.

## Données

Facultatives, sans montée de version :

- `conveyorLines[].curve: { radius, bank? }` et `floorPlan.ducts[].beltCurve: { bank? }` (degrés) ;
- l'entité posée : un convoyeur `shape: 'curve'`, non solide, dans une boîte carrée ; `mechanism.curve: { centre, inner, bank? }` (coin de la boîte autour duquel il tourne, rayon intérieur, hauteur du relevé en mètres). Une vitesse positive porte de X vers Z autour de ce coin.

Les virages d'une ligne s'appellent `<ligne>-v<point>` ; ses tronçons gardent leur nom, donc leurs liens.

## Code

- `src/content/belt-curve.ts` : toute la géométrie, partagée par le jeu, le dessin et le Lab.
- `src/content/conveyor-line.ts` (rayon par coin, pièces), `src/content/duct-belt.ts` (coins des conduits).
- `src/runtime/terrain.ts`, `world.ts`, `part-flow.ts` ; chargé avec la famille des machines seulement.
- `src/rendering/animation/belt.ts` (`curvedBeltGeometry`), `src/rendering/kit/assets-decor-2.ts` (`curvedConveyor`).

## Dans Complexe

*Validé par greg le 2027-01-01 et sorti de Complexe ([docs/178](178-complexe-a-juger.md)) : ce qui suit décrit la carte de test `complexe-valides-accueil`.*

Grand hall, au sol au sud : un tapis à flèches de 3 m/s avec un virage relevé de 26°. Passer « Virages » à « Courbe » le montre à plat : R-01 part vers l'extérieur.

## Raccord des bandes

Là où un tapis finit au début du suivant, dans le même sens et avec le même aspect, le motif continue sans saut et la bande ne plonge plus dans un tambour. `src/rendering/animation/belt-joins.ts` le trouve d'après la place des pièces : lignes tracées, pentes, conduits et tapis posés à la main se raccordent, sans rien d'enregistré dans le niveau. Calculé une fois en jeu, et à chaque tapis changé dans le Lab.

## Une seule commande par tapis de conduit

- Plats, pentes et virages d'un conduit suivent son premier plat, « Tapis roulant · conduit N · tout le tapis » (`mechanism.lead`, comme une ligne tracée, [docs/132](132-convoyeurs-par-points.md) TAPIS-4) : un fil ou une réaction met en marche, arrête ou inverse tout. Chaque côté garde sa vitesse, sauf si on commande l'entrée « vitesse » : elle vaut alors partout.
- La fiche d'un autre morceau dit qui le commande, avec un lien. « En marche sans commande », l'accélération et « Démarre à l'approche » se règlent sur le premier et restent quand le conduit est redessiné.
- Un morceau qui a son propre fil ou sa propre réaction, ou qu'on avait réglé à part, reste à part. Un ancien niveau prend la commande unique à la première modification de son plan.
- Code : `underOneCommand` et `ductBeltRun` (`src/content/duct-belt.ts`).

## Limites

- Un virage fait un quart de tour ; les côtés suivent X ou Z.
- Un coin de conduit percé d'un trou, ou d'où part un autre conduit, garde ses tapis à angle droit. Un coin avant ou après une montée tourne en courbe comme les autres.
- Des tapis posés en rond : les motifs se suivent partout, sauf à un endroit.
- Les tapis au sol prolongés pièce par pièce (docs/168) et la cage d'escalier à tapis tournent toujours à angle droit.
- Pas de moteur ni de prise à poser sur un virage : ils vont sur les tronçons droits.
