# ADR 0315 · La musique évolue par pistes qui entrent et sortent

Date : 2026-12-30. docs/243.

## Contexte

greg a composé des morceaux à quatre pistes qui tiennent seules ou ensemble, et veut une musique qui change peu à peu avec l'avancement du joueur.

## Décision

1. Un seul nombre dit l'avancement : les objectifs accomplis, ou un compteur du niveau choisi par l'auteur.
2. Chaque piste porte l'étape où elle entre et celle où elle sort. Le morceau continue : seul le volume de la piste change.
3. Toute autre logique (zone, objet, minuterie) passe par un compteur écrit dans Orchestrer, où elle se voit.

## Écarté

- Une condition d'Orchestrer par piste : deux endroits pour écrire la même logique, et des liens à suivre à chaque suppression d'objet.
- Plusieurs haut-parleurs synchronisés : le moteur ne joue qu'une musique à la fois.
- Passer d'un morceau à un autre : une coupure, là où l'auteur demande une évolution.
