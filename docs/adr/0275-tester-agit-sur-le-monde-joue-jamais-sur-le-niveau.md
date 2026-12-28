# ADR 0275 — Tester agit sur le monde joué, jamais sur le niveau

Date : 2026-12-27. Lot TEST-1 (docs/203).

## Décision

- « Contrôles du test » n'écrit rien dans le niveau : il agit sur le monde en cours (`World`) et finit avec le test.
- Passer une étape lance la réaction du niveau qui la donne. Écrire la mémoire ou tenir un signal ne sert que si aucune réaction ne le fait.
- Un repère est un instantané du monde (`World.snapshot`), le même que celui des parties sauvées.
- Le panneau est une colonne à côté de la vue, chargée à la demande, et n'entre pas dans le jeu.

## Pourquoi

- Donner seulement la valeur attendue laissait les portes fermées et les personnages muets : l'auteur aurait testé un état que le joueur ne voit jamais.
- Une fenêtre par-dessus la vue arrête la partie et cache ce que l'on règle.

## Limites

- Une étape passée ne prouve pas que l'énigme est faisable : seul un essai joué le montre.
- Un instantané ne va plus avec un niveau modifié ; seule la place de R-01 est alors reprise.
