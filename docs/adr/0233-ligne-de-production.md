# ADR 0233 — Une ligne de production faite de mécanismes simples

Date : 2026-12-22. Statut : accepté. Détail : docs/161.

## Contexte
greg veut une usine où des formes arrivent, sont traitées et repartent sur palette. Des caisses physiques coûteraient une collision et un appel de dessin chacune, et une logique propre à la carte serait cachée à l'auteur.

## Décision
- Six mécanismes généraux (`part-source`, `part-station`, `part-merge`, `part-arm`, `part-stock`, `part-exit`), réglés dans l'inspecteur et listés par Orchestrer.
- Les pièces ne sont pas des objets du niveau : une famille du moteur chargée à la demande (`runtime/part-flow.ts`) les déplace, un seul mesh les dessine. Leur nombre est fixe et elles recommencent leur tour.
- Les véhicules sont ceux du trajet existant, avec une attente de signal par point.
- Un convoyeur ne bouge pas : il est fusionné avec le décor, et les bandes de même aspect partagent un mesh dont seules les coordonnées de texture défilent.

## Conséquences
Champs facultatifs, pas de montée de schéma. La sauvegarde retient chaque pièce. R-01 ne peut pas prendre une pièce de la ligne.
Écarté : des caisses poussées par la physique ; une animation enregistrée, que l'auteur n'aurait pas pu régler.

## Complément du 2026-12-23 (USINE-2)
Une machine de ligne a un `passage` facultatif (`stop`, `top`, `through`) : la broyeuse se remplit par le dessus, le four se traverse. C'est un réglage du même mécanisme, pas un mécanisme de plus. Le terminal de la ligne n'est qu'un meuble : ses boutons, ses voyants et sa logique sont des objets et des fils ordinaires. Écarté : un mécanisme « ligne » qui commanderait tout sans que l'auteur voie comment.
