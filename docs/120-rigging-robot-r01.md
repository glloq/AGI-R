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

## RIG-3 / RIG-4 — transitions, prêt pour le maillage final (fait)
- Changement de mode en séquence (`CHANGE_SECONDS`, `WINDOWS`) : piston d'abord, jambes au
  milieu, cou avec les jambes ; genou sur le tibia à chaque image.
- Course du tibia lue sur le modèle (`agirMax` de `SLIDE_knee_L`) ; procédure du nouvel export
  dans `tools/robot-beta/README.md`.

## RIG-5 — bras (fait, greg 2026-12-20 2 h 46 et 2 h 50)
Chaîne par côté, depuis la caisse (`ARM_JOINTS` en tête de `robot-beta.ts`, valeurs du bras
gauche en degrés ou mètres, le droit en miroir) :

| Articulation | Nœud de l'export | Course |
|---|---|---|
| `plate` (plaque ronde, axe à 90° du flanc) | `PIVOT_shoulder_{S}_yaw` | ±190° |
| `shoulder` (ouvre le bras vers l'avant) | `PIVOT_shoulder_{S}_pitch` | 0 → 180° |
| `reach` (vérin d'épaule : la tige pousse le coude) | `PIVOT_elbow_{S}` (glisse) | 0 → 6 cm |
| `elbow` | `PIVOT_elbow_{S}` | −90 → 90° |
| `ram` (avant-bras sur son vérin) | `SLIDE_ram_{S}` | 0 → 6 cm |
| `wrist` | `PIVOT_wrist_{S}` | ±180° |
| `fingerA1` / `fingerA2` | `PIVOT_finger_{S}_A1/A2` | 0 → 180° / 0 → 90° |
| `fingerB1` / `fingerB2` | `PIVOT_finger_{S}_B1/B2` | −180 → 0° / −90 → 0° |

Limites par mode (`MODE_ARMS`) : en compact et tank levé, plaque de 0 à −120° (bras vers le bas
seulement) et coude de 0 à 90° ; en humanoïde, plaque ±190° (380°) et coude de −90 à 0° : le coude
plie devant comme un bras humain. Au changement de mode la pose est ramenée dans les nouvelles
limites. Les deux vérins (`reach`, `ram`) sont libres : le choix selon la distance de l'objet
viendra avec la prise d'objets (note 52, pas faite).

Rendu : les bras restent fusionnés à la caisse (aucun appel de dessin en plus) ; `armPose`
déplace leurs sommets sur le CPU, une fois par changement de pose (pose × repos⁻¹ de chaque
segment, la moitié éloignée de la tige d'épaule s'allonge de `reach`). Les limites vivent dans le
code : les `agirMin/agirMax` du GLB ne sont pas lus pour les bras (le GLB reste identique).
API : `armPose(side, pose)`, `armLimits(side)` ; `holdObject` ferme les deux doigts à 30°.

## Banc d'essai

Hors dépôt (scripts de fil) : une page Vite qui charge `public/robot/r01-beta.glb`, joue des
scénarios (rouler, freiner, tourner sur place, sauter, chuter de 60 cm, changer de mode) en
appelant le rig dans l'ordre de `view.ts`, mesure à chaque image l'écart genou/tibia, la course du
tibia et la hauteur du haut du tibia par rapport à la tête, et sort des GIF avant/après
(`/mnt/project-files/robot-rigging/`). Les mêmes mesures sont dans `tests/robot-beta.test.ts`.
