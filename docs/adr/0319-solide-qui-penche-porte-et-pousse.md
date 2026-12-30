# ADR 0319 · Un solide qui penche porte R-01, un solide qui tourne pousse les caisses

Date : 2026-12-30. docs/224. Suite de l'ADR 0296.

## Contexte

Un solide qui penche glissait sous R-01, qui le montait par petites marches sans pencher. Une caisse, même légère, arrêtait tout solide qui tourne.

## Décision

1. La face du dessus d'une boîte penchée de 55° au plus est un **sol lisse**, à sa hauteur exacte. R-01 la suit, s'y couche, y ralentit en montée. Au-delà, elle reste un mur.
2. R-01 posé dessus suit le mouvement exact du solide. Il ne tourne que de la part à plat de ce mouvement.
3. Passé 40°, ses chenilles lâchent. Sinon le béton le tiendrait à tout angle, et le solide resterait arrêté sous lui.
4. Une caisse dans le chemin est poussée **au sol, par le plus court**, avec la même physique que la poussée de R-01 (ADR 0151). Jamais plus loin que le solide n'a bougé : une barrière qui descend dessus s'arrête au lieu de l'éjecter.
5. Une caisse dont le milieu est au-dessus du solide le suit, avec sa pile.
6. Tout ou rien : si une caisse ne peut pas partir, rien ne bouge et le solide attend, comme devant R-01.

## Écarté

- Comparer le poids de la caisse à une force du solide : un réglage de plus, sans usage demandé.
- Pencher les caisses : toute la physique des caisses les suppose droites.
- Pousser R-01 : il pourrait être coincé contre un mur. Le solide s'arrête devant lui, comme avant.

## Conséquences

Un niveau où une caisse servait de cale à un solide qui tourne change : la caisse doit être contre un mur.
