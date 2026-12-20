# 120 — Rigging et animations de R-01 bêta (lots RIG)

Demande de greg (2026-12-20) : reprendre le rigging et les animations du robot dans ses deux
modes ouverts (tank levé et humanoïde) ; bien assembler la chaîne des jambes (chenille,
pied/cheville, tibia télescopique, cuisse, châssis) ; plus de souplesse dans les déplacements
(accélérer, freiner, tourner, sauter, se réceptionner) ; plus de trous dans les jambes ni de tibia
qui monte au-dessus de la tête pendant une chute ; tout prêt pour le maillage final, très proche
de l'actuel. Le poids du jeu ne monte pas : le rig vit dans `src/rendering/robot-beta.ts`, chargé
à la demande. Décision : ADR 0192. Règle des jambes : docs/12 § « Règle des jambes ».

## Défauts relevés (banc d'essai hors jeu, 20 images/s)

| Défaut | Cause | Lot |
| --- | --- | --- |
| En chute, la caisse reste au-dessus des chenilles puis le tibia sort de 18 cm (course 12) et s'ouvre en deux | ressorts de la suspension sur la hauteur absolue : en chute à v m/s la caisse traîne de v/13 m | RIG-1 |
| En tank, le fourreau du tibia ne suit pas le pied quand une chenille rebondit | les tibias ne suivaient les pieds qu'en humanoïde | RIG-1 |
| Le genou quitte le tibia dès que la caisse bouge (humeur, saut, suspension, changement de mode) | pose des jambes lue dans une table mesurée pour une caisse immobile | RIG-1 |
| Humanoïde raide : aucune réaction à l'accélération, au freinage, aux virages ; réception sans flexion | balancement de la suspension coupé en humanoïde ; rien ne lit la vitesse | RIG-2 |

## RIG-1 — jambes liées (fait)

- **Jambes résolues à chaque image** (`fitLegs`) : où que soit la caisse, le genou (bout avant de
  la cuisse) est reposé sur le haut de son tibia. Parmi les façons d'y arriver, la plus proche de
  la pose voulue : debout, le télescope travaille et l'inclinaison du tibia reste ; replié en
  tank, le télescope reste et le tibia s'incline. Le tibia ne sort jamais de sa course (0 à 12 cm)
  ni de son angle (−0,75 à +0,35 rad) ; si rien ne suffit, la caisse est ramenée sur ses jambes.
  En 2D (les deux jambes tournent sur la même ligne), quelques dizaines de racines par image.
- **Pieds sur les chenilles dans tous les modes** : les tibias partent toujours de la hauteur
  moyenne des chenilles.
- **Suspension relative au robot** (`src/rendering/suspension-rig.ts`) : en l'air tout le robot
  tombe ensemble ; à la réception la caisse est enfoncée d'une part de la vitesse de chute, dans
  sa course (6 cm vers le bas, 5 vers le haut) ; une marche est toujours amortie comme avant.

## RIG-2 — souplesse (fait)

- La vitesse et la vitesse de virage sont lues dans les positions que la vue donne (lissées
  0,08 s ; un bond de plus de 4 m/s est un téléport, pas une vitesse).
- La caisse porte son inertie, sur des ressorts un peu lâches (7,5 Hz, amortissement 0,42 : une
  petite oscillation puis l'arrêt) : elle recule à l'accélération et plonge au freinage
  (0,04 rad par m/s², 0,12 au plus), penche vers l'extérieur d'un virage (0,07 rad par m/s ×
  rad/s, 0,07 au plus) et se tord un peu derrière les chenilles en tournant sur place
  (0,035 rad par rad/s, 0,08 au plus). Mêmes réglages dans les deux modes ouverts et le compact.
- Debout, une réception qui enfonce la caisse la penche aussi vers l'avant (2,2 rad par m) : les
  genoux plient, le tibia rentre.
- La caisse tourne autour des axes du robot (ordre `YZX`) : penchée ou dressée, elle roule et se
  tord pareil. Les jambes suivent par `fitLegs`, la caméra ne bouge pas (elle lit le monde).
- Réglages en tête de `robot-beta.ts` : `SWAY`, `SWAY_SPRING`, `SPEED_SMOOTH`.

## Suite prévue
- **RIG-3 — transitions** : changements de mode sans trou ni croisement, mesurés à chaque image.
- **RIG-4 — prêt pour le maillage final** : contrôle automatique d'un nouvel export (noms,
  charnières, longueur de cuisse, course du tibia, budget) et calibrage lu sur le modèle, pas en
  dur.

## Banc d'essai

Hors dépôt (scripts de fil) : une page Vite qui charge `public/robot/r01-beta.glb`, joue des
scénarios (rouler, freiner, tourner sur place, sauter, chuter de 60 cm, changer de mode) en
appelant le rig dans l'ordre de `view.ts`, mesure à chaque image l'écart genou/tibia, la course du
tibia et la hauteur du haut du tibia par rapport à la tête, et sort des GIF avant/après
(`/mnt/project-files/robot-rigging/`). Les mêmes mesures sont dans `tests/robot-beta.test.ts`.
