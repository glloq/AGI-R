# ADR 0299 · Une courbe de mouvement dessinée est une liste de points

Date : 2026-12-28. docs/227.

## Contexte

L'arrivée à une clé se choisissait parmi neuf allures. greg veut la dessiner librement.

## Décision

1. Le champ `ease` d'une clé accepte, en plus d'un nom, de 1 à 16 points `[temps, chemin]`. Le départ et l'arrivée sont implicites : une clé atteint toujours sa valeur.
2. Le moteur passe par tous les points avec une cubique monotone : entre deux points, la valeur ne les dépasse jamais. Un dépassement n'existe que si l'auteur l'a dessiné.
3. Un trait à la main est réduit au peu de points qui le suivent à 2,5 % près, avec le calcul du moteur : le cadre montre ce qui sera joué.
4. Aucun niveau existant ne change, donc aucune migration.

## Écarté

- Deux poignées de Bézier : ni deux rebonds, ni un arrêt en chemin, et des poignées à apprendre.
- Une bibliothèque de courbes nommées : un objet de plus à gérer ; la courbe se copie avec la clé.
- Garder le trait brut : des centaines de nombres par clé.
