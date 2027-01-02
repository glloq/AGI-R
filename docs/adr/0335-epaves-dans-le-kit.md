# ADR 0335 — Les épaves de R-01 sont des objets du kit

Date : 2027-01-02. Statut : accepté. Demande de greg. Détail : [docs/258](../258-epaves-de-r01.md).

## Décision

Les modèles de greg sont convertis en objets du kit low-poly, pas fournis comme modèles importés (GLB). Les anciens `old-robot`, `robot-head` et `spare-track` gardent leur identifiant et changent de modèle. Une carcasse a droit à 2 000 triangles, le tas de rebut à 2 400, un châssis à 900.

## Pourquoi

Un GLB posé coûte au moins un appel de dessin et le chargeur de modèles. Un objet fixe du kit rejoint le décor de sa pièce : aucun appel de plus, contour et couleurs du jeu, collisions en boîtes. Garder les identifiants change tous les niveaux existants d'un coup, sans migration. À 1 400 triangles, les chenilles et les pinces se déformaient ; à 2 000, l'écart avec l'original ne se voit pas.

## Conséquences

Une carcasse pèse trois objets ordinaires au compteur de triangles. Un nouveau modèle demande de relancer l'outil de conversion.

## Retour arrière

Rendre leurs anciens constructeurs aux trois identifiants (git, avant EPAVES-1) et remplacer les `wreck-*` posés.
