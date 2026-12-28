# ADR 0296 · L'obstacle qui tourne : une boîte exacte, couverte de cellules droites

Date : 2026-12-28. docs/224.

## Contexte

Toutes les collisions du jeu se font contre des boîtes droites. Une rotation d'« Animer » ne tournait donc que l'image : une barrière levée bloquait encore, une pale traversait R-01. Le Lab le signalait sans pouvoir le régler.

## Décision

1. La rotation d'un **solide simple** (sans mécanisme, ni prise, ni trajet) est simulée à chaque tick : elle s'arrête devant R-01 et les caisses, comme « Déplacement », et se sauvegarde.
2. Chaque boîte est tenue deux fois. **Exacte**, à son angle, pour R-01 et les caisses (axes séparateurs). **En cellules droites**, des tranches de 12 cm (24 au plus), pour tout ce qui existe déjà : sol, vue, caméras, lasers, slimes. À un quart de tour, une seule cellule est la boîte même.
3. Une boîte seule, carrée autour de l'axe et centrée, ne change pas : aucun coût. Des boîtes dessinées tournent toujours.
4. L'image et l'obstacle lisent les mêmes angles du moteur.
5. L'action « tourne avec ce qui le porte » d'une séquence reste maître du cap de R-01 : le plateau ne le tourne pas deux fois.

## Écarté

- Les cellules seules : leurs marches dépassent la boîte, R-01 s'y coinçait et une barrière ne se rouvrait pas.
- Des boîtes à tout angle partout : il faudrait réécrire chaque essai du moteur.
- Un réglage « l'obstacle suit » : un choix de plus à connaître, dont l'ancien sens n'a pas d'usage.

## Conséquences

Un niveau existant où R-01 se tient dans le chemin d'un solide qui tourne voit ce solide s'arrêter. Parmi les niveaux publiés, seul le plateau de la sortie de boîte est concerné, et sa scène se joue pareil (testée).
