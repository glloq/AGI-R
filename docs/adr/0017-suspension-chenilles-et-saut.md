# ADR 0017 — Chenilles suspendues et petit saut

Date : 2026-12-01. Statut : accepté. Complète l’[ADR 0004](0004-navigation-verticale-corps-robot.md) et l’[ADR 0013](0013-escaliers.md).

## Contexte

Sur une rampe, tout R-01 pivotait selon la normale du sol sous son centre : les chenilles ne touchaient le sol ni dans un dévers, ni sur une bosse, ni sur une marche, et le châssis penchait autant que la pente. Il n’y avait pas de saut.

## Décision

1. **Logique inchangée pour le déplacement** : une position, un sol (le plus haut sous l’empreinte), les collisions, les marches de 7 cm et la gravité restent dans `World`. La suspension est une présentation : elle lit le monde et ne le modifie jamais.
2. **Contacts par chenille** (`src/runtime/suspension.ts`, pur et testé). Le sol est échantillonné à l’avant et à l’arrière de chaque chenille (centres à 33 cm l’un de l’autre, contacts à 26 cm). Chaque chenille prend la hauteur moyenne de son sol et l’angle de sa longueur.
   - Sur une rampe ou un escalier, les contacts suivent la vraie pente jusqu’à 20 cm sous la position logique, qui est le point le plus haut sous l’empreinte.
   - Ailleurs, une chenille au-dessus d’un vide pend au plus de 5 cm (sa course).
3. **Châssis presque droit** : il repose entre ses deux chenilles et ne prend qu’une part de l’angle du sol, soit 30 % du roulis (au plus 0,12 rad, environ 7°) et 45 % du tangage (au plus 0,18 rad, environ 10°). Les chenilles prennent le reste. Dans un dévers, la chenille côté bas descend ; en montée et en descente, les deux chenilles se penchent dans le sens de la pente.
4. **Ressorts amortis** (`src/rendering/suspension-rig.ts`) sur la hauteur absolue de chaque chenille et du châssis, et sur les angles, calculés en sous-pas de 1/120 s pour se comporter de la même façon à 20 et à 30 images par seconde. Une bosse soulève une chenille, et l’atterrissage d’un saut enfonce le châssis puis le fait rebondir. Tant que les ressorts bougent, la vue demande des images, puis le rendu à la demande reprend.
5. **Modèle low poly** : chenilles séparées, chacune avec ses roues, ses courroies, son flanc, son bras de suspension et ses patins, sous un châssis séparé (coque, voyants, cou, tête, pince). Le budget reste sous 600 triangles. Le modèle détaillé (GLB), dont les chenilles font partie du maillage, prend la pose moyenne entière.
6. **Saut** : l’action rejouable `jump`, sur la touche Espace, donne une vitesse initiale de √(2 g h) pour h = 8 cm. Le saut part seulement du sol, jamais en l’air, et jamais si une poutre gênerait la tête pendant la montée. La gravité existante fait le reste, maintenant intégrée exactement sur le tick. Avec la marche de 7 cm, le robot atteint un rebord de 15 cm au plus. Le saut consomme la batterie comme une action.

## Conséquences

Les terrains accidentés se lisent : chaque chenille reste au contact de son sol et le châssis garde une assiette crédible. La salle « Terrain accidenté » et les pièces « Dévers », « Latte » et « Marche haute (saut) » du catalogue permettent d’en construire. Une marche de 8 à 15 cm devient franchissable en sautant : les salles existantes n’en ont pas, et une énigme qui doit bloquer le robot utilise un obstacle de plus de 15 cm. La lampe du robot et la logique gardent l’orientation de lacet seule : la suspension ne change pas ce que le robot éclaire ou détecte.
