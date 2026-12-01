# ADR 0023 — Rotation libre du décor, collisions en tranches

Date : 2026-12-01. Statut : accepté. Prolonge l’E2 (quarts de tour, schéma v4) en attendant les collisions orientées (S6).

## Contexte

Dans l’éditeur, le curseur « Rotation » proposait des pas de 1° à 90°, puis revenait à 90°. Le schéma ne stockait que des quarts de tour (`yaw` de 0 à 3), et toute la physique travaille sur des boîtes alignées sur les axes : collisions, sol, poussée, rayons, ombres de contact, placement. On veut pourtant poser une étagère, une caisse ou une cloison de biais.

## Décision

1. **Schéma v7** : champ optionnel `angle`, en degrés de −45 à 45, ajouté aux quarts de tour de `yaw`. La migration v6 → v7 ne change rien d’autre. `size` reste la boîte avant cet angle.
2. **Objets concernés** : seulement les objets sans mécanisme, debout, qui ne sont ni des rampes ni des escaliers (validation du schéma). Un mécanisme garde ses quarts de tour : ses directions (sens d’ouverture, rayon, capteur) suivent les axes du monde.
3. **Collisions en tranches** (`runtime/collision-bodies.ts`) : l’empreinte tournée est découpée, le long de son plus grand côté, en tranches de 10 cm au plus (16 au plus). Chaque tranche est une boîte alignée, aussi profonde que l’objet à cet endroit. La physique savait déjà gérer plusieurs boîtes par objet (mobilier composé) : collisions, sol, poussée, rayons, ombres de contact, supports et placement suivent sans changement. Le dépassement est au plus d’une largeur de tranche multipliée par la pente du côté (quelques centimètres), jamais un trou.
4. **Édition** : l’anneau vertical et R tournent du pas du curseur (`turnEntity`). Les quarts de tour entiers passent par `rotateEntity` (boîte exacte, largeur et profondeur permutées), le reste devient `angle`. Les objets liés suivent leur parent, en position et, s’ils le peuvent, en orientation. Le clic choisit l’objet par sa vraie forme, et le cadre de sélection entoure l’empreinte tournée.
5. **Rendu** : un objet tourné librement n’est pas fusionné avec le décor statique, il est dessiné seul et tourné de son angle. Cela ajoute un appel de rendu par objet de biais, et seulement pour eux.

## Conséquences

- Un mécanisme ne tourne pas librement : avec un pas plus fin que 90°, l’éditeur refuse et dit pourquoi. Les OBB (S6) restent nécessaires pour aller plus loin.
- Un objet tourné ne se couche pas sur le côté (et inversement) tant qu’il n’est pas ramené à un quart de tour.
- Les surfaces projetables (photo) et l’éclairage des marquages voient encore la boîte avant l’angle pour un objet de biais. Cela reste sans effet sur les indices, qui sont portés par des mécanismes (marquages, lecteurs) et ne tournent donc pas librement.
- Tests : couverture de l’empreinte par les tranches et débordement borné, répartition quarts de tour / angle, refus pour un mécanisme, sélection au clic, robot arrêté par un mur à 45° là où il passe (une boîte englobante l’aurait arrêté 50 cm plus tôt), e2e « R deux fois à 15° → angle de 30° » et refus sur un interrupteur.
