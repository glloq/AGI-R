# ADR 0109 — Trajet enregistré en pilotant : lu dans la simulation, réduit, chronométré par les attentes

Date : 2026-12-07. Statut : accepté. Documents : docs/39 § 10.3. Suite de l'ADR 0108 (trajet barré).

## Contexte

Poser un trajet de R‑01 destination par destination est long dès que le chemin tourne. L'auteur sait déjà conduire le robot : c'est le jeu. Il faut transformer cette conduite en actions de la piste « Robot », sans enregistrer d'images et sans toucher au jeu.

## Décision

1. **Lire la simulation, pas les touches.** Pendant le test, l'atelier relève dix fois par seconde `world.seconds`, `world.player` et `world.heading`. Il n'y a ni rendu en plus ni crochet dans la boucle du jeu. Le trajet relevé est le vrai, collisions comprises. Un niveau relancé fait reculer le temps : l'enregistrement repart de là.
2. **Écrire des actions de haut niveau, pas des clés de position.** Le jeu ne téléporte jamais R‑01 : il roule vers des « Aller à ». Le trajet est donc réduit à quelques destinations (Douglas–Peucker, 12 cm). Une destination est aussi gardée là où la ligne droite toucherait un solide fixe, selon la règle de l'ADR 0108 : un trajet écrit n'est pas barré.
3. **Chronométrer par les attentes.** Un « Aller à » est une porte : l'animation s'arrête jusqu'à l'arrivée. Le temps passé à rouler n'est donc pas du temps d'animation. Chaque action est placée au temps cumulé où l'auteur a attendu, puis 0,05 s après la précédente : deux actions au même instant ne se suivraient pas.
4. **Une seule étape, à la tête de lecture.** Les actions suivantes sont décalées, l'animation est allongée si besoin, la tolérance est doublée pour tenir dans 32 actions, sinon c'est refusé.

## Conséquences

- Rejoué par le jeu, le trajet finit à moins de 15 cm du point d'arrêt enregistré et au même cap ; un interrupteur actionné pendant le pilotage est actionné au rejeu (tests d'intégration dans le vrai `World`). La forme exacte du chemin entre deux destinations est celle de la ligne droite, pas celle de la conduite.
- Un enregistrement commence là où est R‑01 au moment du clic. Si la piste le met ailleurs à cet instant, un « Aller à » vers ce départ est ajouté.
- Les actions sur place acceptées par le monde (Actionner, pince, lampe, saut, tête) sont écrites là où R‑01 se trouvait, avec un point de trajet gardé à cet endroit et un « Se tourner » avant si besoin. La session les signale par `onAction` (action et résultat), dans le même rappel que le reste de l'interface, sans rien ajouter à la boucle de simulation. Un saut pris en pleine course devient un saut à l'arrêt. Le regard (qui suit la caméra) n'est pas enregistré.
- Coût : la lecture coûte une poignée d'opérations par dixième de seconde. L'écriture de 10 minutes de pilotage avec 300 boîtes prend 14 ms en médiane et 39 ms au pire (Node, cas refusé, cinq tolérances essayées), une seule fois au clic.
