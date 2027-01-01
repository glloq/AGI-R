# ADR 0327 — Une tuile cliquée est en main, puis posée d'un clic

Date : 2027-01-01. Statut : accepté. Demande de greg. Détail : [docs/250](../250-poser-en-deux-clics.md).

## Décision

Un clic sur une tuile ne pose plus l'objet au centre de la vue : il le met au bout de la souris. La molette le tourne, un clic le pose, autant de fois que voulu, Échap arrête. Au clavier, Entrée sur la tuile garde la pose au centre.

## Pourquoi

Posé au centre, l'objet devait ensuite être déplacé puis tourné : trois gestes pour un. Le glisser le posait au bon endroit, mais sans le tourner, et il fallait retourner à la tuile pour chaque exemplaire.

L'aperçu est dessiné par la vue et n'entre pas dans le niveau : il ne compte ni dans l'annulation, ni dans le brouillon, ni dans les budgets.

## Conséquences

La molette ne zoome plus tant qu'un objet qui tourne est en main : Ctrl + molette le fait. Une place refusée ne pose rien et dit pourquoi, comme au glisser.

## Retour arrière

Ne plus fournir `pick` aux hôtes des tuiles (`src/apps/lab-editing.ts`) : `clickTile` rappelle alors `add`, la pose au centre.
