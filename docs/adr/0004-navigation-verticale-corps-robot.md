# 0004 — Navigation verticale, corps du robot et caméra de pièce fermée

## Décision

**Schéma v3.** La version 3 ajoute des champs facultatifs. Pour une salle : `lighting` (éclairage) et `battery` (batterie). Pour une entité : `shape: 'ramp'` et `slope` (`+x`, `-x`, `+z`, `-z`, sens de montée). Trois mécanismes s’ajoutent : `elevator`, `light` et `light-sensor`. La migration v2 → v3 ne change que le numéro de version. Les v1 passent par la migration v2 existante.

**Terrain cinématique** (`runtime/terrain.ts`). Le sol de référence est y = 0. Les surfaces porteuses sont :

- les solides dont le dessus est atteignable par une marche de 7 cm au plus ;
- les rampes, qui ne sont pas solides et dont la hauteur varie linéairement selon la pente.

Un solide plus haut qu’une marche reste un mur, et le flanc haut d’une rampe bloque aussi. Après chaque déplacement horizontal, le robot reste collé au sol jusqu’à une marche de dénivelé. Au-delà, il tombe avec une gravité de 9,81 m/s². La vitesse verticale fait partie de l’instantané. La normale du sol incline seulement le visuel du robot. Les collisions restent des AABB ; aucune physique dynamique n’est ajoutée.

**Corps du robot** (`runtime/robot-body.ts`). La hauteur de tête (−10 à +12 cm), la lampe et la batterie appartiennent au monde. Elles changent par des actions typées et rejouables. La hauteur de collision vaut 0,38 m plus la course de tête : un passage de 32 cm se franchit tête baissée. La tête ne remonte pas sous un obstacle.

**Batterie** (désactivée par défaut). Pour chaque salle, on règle la capacité et les coûts : par mètre, par radian, par seconde de lampe, par action et par seconde au repos. À zéro, la lampe s’éteint et toute action est refusée. Le Player propose alors « Recommencer la salle » : la salle repart de son état initial, au point d’entrée du robot. Le compteur d’essais et les points d’arrivée sont sauvegardés. Une jauge colorée figure la charge au dos du robot.

**Ascenseurs** (`runtime/elevators.ts`). Trois modes :

- `signal` : la plateforme monte tant que son entrée est active ;
- `cycle` : elle fait des allers-retours avec une pause à chaque arrêt ;
- `auto` : elle monte sous le robot et redescend après son départ.

L’état tient en trois nombres par ascenseur et figure dans l’instantané. Les ascenseurs bougent avant le robot ; le robot est porté par la règle de terrain, car la montée d’un tick reste inférieure à une marche. Une plateforme ne descend jamais sur le robot. Une montée qui écraserait sa tête est refusée. La sortie vaut « en haut ».

**Caméra** (`runtime/orbit-camera.ts`). L’orbite règle le lacet, le tangage et la distance. L’intérieur de la pièce correspond à l’enveloppe des solides, diminuée de la coque et d’une marge. La caméra n’en sort jamais et se place devant le premier solide. Le dézoom s’arrête au mur dans la direction courante. Près d’un mur, la caméra monte pour garder sa distance plutôt que de se coller au robot.

## Conséquences

Les salles existantes gardent leur comportement : sol plat et aucun solide de 7 cm ou moins sur le chemin. Le rejeu et la restauration restent identiques dans toutes les scènes, y compris pendant une chute ou un trajet d’ascenseur. Les blocs poussés et les objets restent sur le plan de leur hauteur initiale : ils ne tombent pas et ne montent pas sur les plateformes.
