# ADR 0302 — Le parcours du joueur se lit par étapes, avec les calculs de l'export et d'« À vérifier »

Date : 29 décembre 2026. Statut : accepté. Lot PARCOURS-1 ([docs/230](../230-parcours-du-joueur.md)).

## Contexte

L'auteur voulait voir les pièces dans l'ordre du joueur. Deux calculs voisins existaient : la portée de l'export (ce que rien ne permet d'atteindre) et « À vérifier » (les pièces sans passage). Aucun ne disait dans quel ordre, ni avec quoi une porte s'ouvre.

## Décision

- Une étape est tout ce que R-01 visite sans rien ouvrir de plus. Ce qu'il y touche ouvre l'étape suivante.
- Les règles communes sont dans deux modules, `level-means.ts` et `level-passages.ts`. L'export, « À vérifier » et le parcours les lisent.
- Le parcours lit ces règles strictement : une mémoire compte une fois écrite, un dialogue une fois lancé, un guichet une fois ses conditions remplies. L'export garde sa lecture large, où une erreur retirerait une pièce du jeu.
- Il est relu à chaque changement et n'est jamais enregistré.

## Raisons

- Trois calculs séparés finiraient par se contredire.
- Écarté : simuler une partie. Trop lent dans l'éditeur, et un échec ne dirait pas quelle clé manque.
- Écarté : un ordre écrit par l'auteur. Il deviendrait faux au premier changement.

## Conséquences

Un nouveau mécanisme qui ouvre une porte ou déplace R-01 s'ajoute à `level-means.ts` ou à `level-passages.ts`, et les trois lectures le suivent.
