# 2026-12-12 · Escaliers fermés et cage à tapis close

Retour de greg (2026-12-12, 15 h 06) sur les escaliers d'étage de Complexe.

## Escalier humain

- **Vide entre les étages fermé.** Entre le plafond du rez-de-chaussée et le sol de l'étage, les
  bords de la trémie laissaient voir l'intérieur du niveau. Quatre boîtes de doublage (5 cm, juste
  hors de la trémie) vont du dessous de la plus basse dalle coupée au sol de l'étage. Elles sont
  rangées dans l'objet `plan-stairs-<id>-garde-corps` (colliders, panneaux, sans ombre) : toujours
  un seul objet, aucun dessin en plus (`withStairs`, floor-plan-storeys.ts).
- **Rambarde jusqu'en haut.** La rambarde (côté `rail`) est maintenant posée dans l'escalier, côté
  intérieur de la trémie ; posée dehors, son haut traversait les dalles de l'étage
  (floor-plan-stair-trims.ts).

## Cage à tapis (escalier du tank)

- **Murs fermés pendant la montée.** L'entrée était une fente sur toute la hauteur jusqu'à l'étage :
  le palier des lacets passait à côté et on voyait dehors. L'entrée est une porte de 1,4 m
  (`CAGE.door`), le mur se referme au-dessus.
- **Dessus fermé.** À l'étage, murs de 1,5 m et couvercle (`CAGE.roof`, 8 cm) sur toute la cage.
  Seules restent ouvertes l'entrée et la sortie.
- **Cages superposées.** Si une autre cage est posée sur la même emprise à l'étage du dessus, pas de
  couvercle : la montée continue (prévu pour 3 étages).

Pas de changement de schéma, pas d'objet de plus dans Complexe (278), budget « PC modeste » tenu
(game-export vert). Poids du jeu 415,5 ko.

## À tester dans Complexe

1. Escalier de l'accueil en humanoïde (touche 3) : en montant, plus de jour entre plafond et
   étage ; la rambarde suit jusqu'en haut.
2. Cage à tapis (coin nord-ouest de l'accueil) en compact : entrée par une porte, murs fermés
   pendant la montée, cage couverte à l'étage, sortie seule ouverte.
