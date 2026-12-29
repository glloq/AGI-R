# ADR 0303 · Les textes du niveau sont lus dans le document, jamais recopiés

Date : 2026-12-29. docs/231.

## Contexte

Les textes d'un niveau vivent dans une quarantaine de champs : nœuds, réactions, objets, réglages. L'auteur veut les relire au même endroit.

## Décision

1. Aucune table de textes dans le niveau. La liste est calculée à l'ouverture ; chaque texte connaît son chemin, et une correction s'écrit à ce chemin. Le format du niveau ne change pas.
2. Une valeur de mémoire garde son identifiant, comme dans l'ADR 0286, y compris dans un champ où le jeu ne la montre pas encore.
3. Un test parcourt le schéma : tout champ de texte est soit dans la liste, soit écarté avec une raison écrite.
4. L'onglet est dans les Réglages du niveau, car ces textes viennent de tous les ateliers.

## Écarté

- Une table de textes avec des clés : il faudrait migrer chaque niveau, et un texte ne se lirait plus sur son objet. À revoir si des langues sont demandées ; les chemins peuvent alors servir de clés.
- Un septième atelier : trop pour une liste.

## Conséquences

Un chemin dépend de la place d'un objet dans le niveau : il sert le temps d'une correction, pas d'identifiant durable. Un texte changé entre-temps est refusé.
