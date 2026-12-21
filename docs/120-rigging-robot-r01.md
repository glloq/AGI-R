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

## RIG-5 / RIG-5b — bras (fait ; corrigé d'après les GIF de greg, 2026-12-20 5 h 03)
Chaîne par côté, depuis la caisse (`ARM_JOINTS` en tête de `robot-beta.ts`, valeurs du bras
gauche en degrés ou mètres, le droit en miroir ; nœuds posés par `tools/robot-beta/convert.mjs`) :

| Articulation | Nœud | Axe au repos | Course |
|---|---|---|---|
| `plate` (plaque ronde) | `PIVOT_shoulder_{S}_yaw` (origine de la plaque) | X | ±190° |
| `shoulder` (tourne le bras sur son long axe) | `PIVOT_shoulder_{S}_pitch` (origine de `arm_upper`) | Z (vertical bras levé) | 0 → 180° |
| `reach` (tige du vérin d'épaule + demi-cylindre du haut) | `SLIDE_reach_{S}` | Z | 0 → 6 cm |
| `elbow` | `PIVOT_elbow_{S}` (milieu des deux demi-cylindres) | X | 0 → 90° (depuis replié) |
| `ram` (avant-bras sur son vérin) | `SLIDE_ram_{S}` | Z | 0 → 6 cm |
| `wrist` | `PIVOT_wrist_{S}` | Z | ±180° |
| `fingerA1` / `fingerA2` | `PIVOT_finger_{S}_A1/A2` | X | 0 → 180° / 0 → 90° |
| `fingerB1` / `fingerB2` | `PIVOT_finger_{S}_B1/B2` | X | 0 → 180° / 0 → 90° |

- Doigts : au repos ils pendent, à leur ouverture max ; ils se lèvent vers l'avant. Aucun vérin ne
  sort tant qu'ils pendent : `armPose` les lève d'abord à 90° (`FINGERS_UP`).
- Vérin d'épaule : la tige (pièce `pivot_elbow` de l'export, avec le demi-cylindre du haut)
  coulisse dans le bras, sans déformation (la première version étirait des sommets).
- Limites par mode (`MODE_ARMS`) : en compact et tank levé, plaque de 0 à −120° (bras vers le
  bas) et épaule fixe ; en humanoïde, tout est libre.
- Repos par mode (`ARM_REST`) : replié le long de la caisse en tank ; en humanoïde, bras
  pendants, épaule tournée de 180°, coude plié de 50° devant.
- Passage tank → humanoïde (`armsTo`, 1,6 s) : bras rentrés, levés devant à l'horizontale (plaque −90°),
  ouverts par l'épaule autour de son axe (alors l'axe avant-arrière, Y de Blender), redescendus, puis coude au repos ; l'inverse pour se
  recoucher. Pendant ce trajet, seules les limites des articulations comptent.

Rendu : les bras restent fusionnés à la caisse (aucun appel de dessin en plus) ; `armPose`
déplace leurs sommets sur le CPU quand la pose change (pose × repos⁻¹ de chaque pièce).
Les limites vivent dans le code ; les extras du GLB les reprennent pour information.
Pas fait : la prise d'objets (note 52), qui choisira `reach` ou `ram` selon la distance.

## RIG-6 — genoux sur la barre, balancement depuis les pieds (fait, greg 2026-12-20 5 h 23 – 6 h 31)
- Genou : la barre en croix du haut du tibia est l'axe du genou. Le point du tibia = milieu de la
  barre (sommets extrêmes en X de l'étage haut) ; le point de la cuisse = centre du rond de son
  bout (cercle ajusté sur les sommets de l'avant, `kneeRound`) ; `fitLegs` les fait coïncider (au
  lieu du bout de la cuisse et du haut du tibia, 3,4 cm plus loin : la barre sortait de la cuisse).
- Balancement : sur ses jambes (tank levé, humanoïde), le tangage de `SWAY` tourne caisse et
  tibias ensemble autour des pieds (`footSway`) ; le genou ne plie presque plus.
- Cuisses : faces à l'envers dans l'export (volume signé négatif) ; `convert.mjs` retourne toute
  pièce fermée dans ce cas et le signale.
- Tank levé : cuisse plus penchée (`TALL_RELAX` 0,06 → 0,15) : elle ne rentre plus dans la caisse
  (0 sommet dedans, 12 avant) ; la caisse monte de 1,4 cm, le piston du cou garde les yeux à 34 cm.
- Humanoïde : caisse plus droite (`HUMANOID_LEAN` 0,17 → 0,10) ; les tibias sortent de toute leur
  course (12 cm) pour lever le robot.
- Bras : pour se dresser, levés devant à l'horizontale (plaque −90°), puis ouverts.

## RIG-7 — hanches à 3 axes, pencher vers où l'on va (fait, greg 2026-12-20 6 h 48 – 6 h 49)
- Hanches : la première version tournait les cuisses de ±10° sur Y et Z (`HIP_SWING`), mais les
  deux cuisses sont un seul maillage : retirée en RIG-8, le roulis passe aux chevilles.
- Pencher vers où l'on va (`LEAN_INTO`) : en roulant, la caisse penche en avant (tank levé
  0,025 rad par m/s, humanoïde 0,06) et dans le virage (tank levé au plus 0,06 rad, humanoïde 0,12) ;
  le compact garde l'ancien roulis vers l'extérieur. Le recul à l'accélération et la plongée au
  freinage restent, par-dessus.

## RIG-8 — chevilles, tibia à 3 pièces (fait, greg 2026-12-20 6 h 21 – 6 h 31)
- Tibia en 3 pièces, comme l'export : base du vérin (le cube gris du pied, lié à la chenille),
  partie du milieu (glisse de moitié), tige finale avec la barre du genou (glisse en entier).
- Le cube du pied (`foot_l`) n'est plus fixé à la chenille : nouvelle charnière `PIVOT_ankle_L/R`
  au centre du cube (convertisseur), il penche avec le tibia ; plus de carré qui sort de la chenille.
- Chevilles 3 axes : groupe `BODY_ankles` (ordre YZX) qui porte caisse et tibias. En tank levé et
  humanoïde, le roulis et la torsion de la caisse passent à ce groupe : tout le robot tourne autour
  des chevilles, les cuisses restent alignées avec les tibias (genou toujours sur la barre) ; la
  chenille du côté haut se lève d'autant (`trackBase`).
- Mesure (banc d'essai, virages tank levé et humanoïde) : écart barre-centre du genou 0 mm en 3D.

## RIG-9 — bras sur leur charnière, châssis jaune (fait, greg 2026-12-20 15 h 21)
- Épaule : le bras ne tourne que sur la charnière de la plaque qui tient son haut (cylindre à
  l'origine de `arm_upper`, axe vertical dans la pose repliée, Z de Blender). `PIVOT_shoulder_L_pitch`
  passe de l'axe long du bras à cet axe (convertisseur).
- Passage vers l'humanoïde : bras levés devant (plaque −90°), ouverts sur les côtés par la charnière
  (90°), puis plaque et charnière ensemble jusqu'à −180° / 180° : bras pendants, coudes pliés devant.
  Le retour refait le chemin à l'envers. Repos humanoïde : plaque −180°, épaule 180°, coude 50°.
- Normales : le convertisseur compresse les positions avec une échelle par axe sur le nœud ; les
  normales étaient écrites sans cette échelle, donc tournées de travers à l'affichage (châssis
  long et plat surtout). Elles sont maintenant écrites multipliées par l'échelle.
- Couleurs : les panneaux gris du châssis passent en jaune, ses deux flancs en noir (`RECOLOR`).

## RIG-10 — bras du tank levé coude en haut, pince (fait, greg 2026-12-20 19 h 54)
- Tank levé : comme en humanoïde, le bras est tourné d'un demi-tour sur la plaque et d'un demi-tour
  sur la charnière d'épaule (180° / 180°) : replié le long de la caisse, le coude est en haut et
  l'avant-bras s'ouvre vers le bas. La plaque lève le bras de 180° (replié) à 60° (haut, devant).
- Passage compact ↔ tank levé : bras ouverts sur les côtés par la charnière (90°), demi-tour de la
  plaque (le bras tourne sur lui-même, rien ne frôle la caisse), repli coude en haut. Tank levé ↔
  humanoïde : les bras gardent ce tour, seuls les coudes plient.
- Pince : `hand(côté, ouvrir, fermer)`. Doigts levés le long de l'avant-bras (90°), ouverture en
  les écartant (A vers le haut, B vers le bas, jusqu'à 90° chacun), fermeture par les deuxièmes
  phalanges l'une vers l'autre. Contact des bouts mesuré sur l'export : 12° de fermeture doigts
  joints, + 2,4° par degré d'écart (`fingerContact`) ; `armPose` arrête les phalanges là. Un vérin
  qui sort lève la paire en gardant son écart. Objet porté : pince un peu ouverte, phalanges fermées.

## RIG-11 — prise d'objets avec les bras (fait, greg 2026-12-21 5 h 23)
- Le jeu décide toujours seul ce qui est pris et où c'est posé (`Gripper`, inchangé) ; les bras
  ne font que le montrer. La vue (`drawHeld`) dit au modèle « pris là », « posé là »
  (`RobotRig.grip`) et dessine l'objet où le modèle le tient (`heldPoint`).
- Atteinte (`robot-grip.ts`, `reachPose`) : recherche sur la plaque, le coude et les deux vérins
  (grille grossière puis pas divisés par deux), une fois par geste. Un vérin ne sort que s'il
  rapproche la main d'environ 2 cm, celui de l'épaule avant celui de l'avant-bras.
- Geste : main ouverte jusqu'à l'objet (0,35 s), pince fermée (0,15 s), retour en pose de
  transport (0,35 s), vers le point où le jeu tient l'objet. Poser : l'inverse, la main s'ouvre
  au-dessus de la place visée. Ouverture de la pince selon la largeur ; au-delà de 12 cm, les deux
  mains. Porté, l'objet suit la main, donc l'inertie et les secousses de la caisse.
- RIG-11b (retour greg 5 h 53) :
  - Compact : aucun geste, les bras restent repliés ; l'objet est là où le jeu le tient. En se
    dépliant, les bras viennent le prendre en main (geste « hold »).
  - Tank levé (corrigé à 6 h 42) : les bras gardent la pose d'origine du compact (plaque et
    charnière à 0°) au repos ; prise = le geste du compact, la plaque descend le bras devant
    (−150° au plus), coude en haut, l'avant-bras descend sur l'objet. Limites : plaque −150..0,
    charnière 0. Plus de passage par le côté entre compact et tank levé.
  - Humanoïde (5 h 53, 6 h 42, 6 h 46) : au repos, haut du bras un peu reculé (plaque −190°),
    coude presque ouvert (150°, le coude s'ouvre jusqu'à 180° debout, 90° en tank), avant-bras
    presque vertical un peu en avant, vérin d'épaule sorti de 2 cm, vérin d'avant-bras rentré,
    doigts dans l'axe de l'avant-bras (90°). Prise : les deux vérins à fond (`GRIP_RAMS`), les
    genoux plient (`pickLegs` : caisse −20 cm, 0,6 rad, tibias rentrés, mesurés comme la charge du
    saut) et le buste se penche encore de 0,5 rad (`PICK.lean`) ; plaque −190..−60 (le bras va vers
    l'avant sans butée). La main arrive sur l'objet.
  - `armsTo` part de la charnière réelle (un bras retourné repasse par le côté).
- Coût : aucun appel de dessin ; ~600 poses essayées par geste (une fois), rien à chaque image
  hors du placement de la main.

## Banc d'essai

Hors dépôt (scripts de fil) : une page Vite qui charge `public/robot/r01-beta.glb`, joue des
scénarios (rouler, freiner, tourner sur place, sauter, chuter de 60 cm, changer de mode) en
appelant le rig dans l'ordre de `view.ts`, mesure à chaque image l'écart genou/tibia, la course du
tibia et la hauteur du haut du tibia par rapport à la tête, et sort des GIF avant/après
(`/mnt/project-files/robot-rigging/`). Les mêmes mesures sont dans `tests/robot-beta.test.ts`.
