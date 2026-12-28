# ADR 0288 — Un bloc à paramètres est copié pour chaque appel différent, à l'ouverture

Date : 28 décembre 2026. Statut : accepté. Lot BLOCS-1 ([docs/216](../216-blocs-parametres.md)).

## Contexte

Un bloc ne s'appliquait qu'aux objets écrits dedans. Pour quatre touches, il fallait quatre blocs identiques.

## Décision

Le bloc est écrit avec de vrais objets, qui sont les valeurs par défaut de ses paramètres. Un appel peut en donner d'autres (`with`). À l'ouverture du niveau, chaque appel différent reçoit une copie du bloc où ses valeurs ont pris leur place.

## Raisons

- Le bloc se lit, s'essaie et se vérifie comme toute réaction : pas d'objet abstrait à imaginer.
- Le moteur, les mouvements et la sauvegarde ne voient que des réactions ordinaires. Rien n'est calculé en plus pendant le jeu.
- Chaque copie passe les contrôles du schéma : un objet qui ne comprend pas l'ordre est refusé avant de jouer.
- Champs facultatifs, aucune migration.
- Écarté : résoudre les paramètres pendant le jeu. Chaque action, condition et mouvement aurait dû chercher sa valeur, et deux appels simultanés auraient partagé un seul état.

## Conséquences

Un outil qui cherche ce qu'un niveau commande lit `playedReactions`. Le nombre de copies est borné (256).
