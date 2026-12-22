# ADR 0231 — Places partagées pour les tests navigateur, publication prioritaire

Date : 2026-12-22. Statut : accepté. Complète l'ADR 0160 ; détail et mesures dans docs/159.

## Contexte
Le compte GitHub a 20 machines à la fois. Une limite par PR ne protège pas `main` quand 15 PR sont prêtes.

## Décision
- Les tests navigateur des branches et des PR passent par 13 groupes `concurrency` (`queue: max`), communs à tout le dépôt ; `main` en joue 3 à la fois.
- Une fusion joue la suite légère sur `main`, la suite complète tourne deux fois par jour. La suite complète verte de la PR reste la condition de fusion.
- Un groupe de tests déjà vert sur les mêmes fichiers n'est pas rejoué, sauf lancement à la main.
- Les publications gardent leur place dans la file ; celles qu'une publication plus récente couvre s'arrêtent.

## Conséquences
La publication ne dépend plus du nombre de PR. Les suites des PR peuvent attendre plus longtemps. Écarté : une priorité entre tâches (GitHub n'en a pas) et des machines payantes.
