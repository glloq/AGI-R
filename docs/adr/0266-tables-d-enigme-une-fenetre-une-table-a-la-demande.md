# ADR 0266 — Tables d'énigme : une fenêtre commune, une table chargée à la demande

Date : 2026-12-25. Lot TABLES-1 (docs/194).

## Décision

- Onze énigmes partagent un meuble (`logic-table`), une fenêtre (`apps/tables/bench-game.ts`) et un modèle de pièces posées sur des emplacements (`content/tables/bench.ts`). Une table n'apporte que ses règles pures et son dessin.
- Le niveau n'écrit que `terminal.table` : la table, la difficulté, la graine. Champ facultatif, sans montée de schéma ni migration.
- Le tirage vérifie sa solution : elle gagne, et chaque pièce posée sert.
- La fenêtre et la table ouverte se chargent à la première ouverture ; un niveau sans table n'en charge rien.
- Aucune boucle ni minuterie : le temps (relais, Grafcet, programme) est calculé d'un coup.

## Pourquoi

- Une seule façon de jouer à apprendre (glisser, ou cliquer puis poser), une seule fiche dans le Lab.
- 8 à 9 ko gz pour le joueur qui ouvre une table, rien pour les autres.
- Une table de plus demande un fichier de règles, un fichier de dessin et ses mots ; le typage signale ce qui manque.

## Limites

- La table ne donne qu'un signal oui/non : elle ne commande pas encore une machine ou un robot de la pièce.
- Pas de résultat écrit par l'auteur, contrairement à la table à composants (docs/164).
