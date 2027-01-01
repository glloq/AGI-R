# ADR 0329 — Une seule voie de tapis, dans le sens où R-01 arrive

Date : 2027-01-01. Statut : accepté. Demande de greg. Détail : [docs/252](../252-cages-comme-un-ascenseur.md).

## Décision

La cage à tapis roulant garde une seule voie. Une bande `twoWay` part toujours à l'opposé du bout où se tient R-01, et garde ce sens tant qu'il est dessus, même en partie.

## Pourquoi

Un tapis qui ne fait que monter s'oppose à la descente. Deux voies côte à côte doubleraient la largeur de la cage, ses bandes et ses entrées. Le choix du sens ne demande ni bouton ni capteur à câbler, et il se voit dans les réglages de la bande.

## Conséquences

Une caisse posée seule suit le dernier sens pris par la bande. Le sens est gardé dans la sauvegarde.

## Retour arrière

Décocher « monte et descend », ou ne plus mettre `twoWay` dans `cageIn` (`src/content/stair-cores.ts`).
