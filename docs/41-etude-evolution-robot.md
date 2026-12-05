# Étude d’évolution du design du robot

Statut : **étude, rien n’est implémenté dans le jeu** (2026-12-04). Le runtime, `robot-lowpoly.ts` et les capacités ne sont pas modifiés. Cette étude sert à choisir le design à viser avant de refaire le modèle.

Demande du concepteur : repartir presque de zéro pour un robot qui évolue par déblocages, lisible sous tous les angles, facile à décliner en low poly, en gardant le code couleur jaune / noir / blanc.

## 1. Outil

`tools/robot-study/` (hors runtime, non chargé par le Player, le Studio ou le Lab) :

- `model.js` : un rig paramétrique unique (cotes dans `RIG`, étapes dans `STAGES`, séquences `ARM_SEQUENCE` et `LEG_SEQUENCE`) et trois habillages (`DESIGNS`).
- `study.js` + `index.html` : planches de rendu, et visionneuse (design, étape, glisser pour tourner) à `http://localhost:5173/tools/robot-study/` sous `npm run dev`. Rendu à la demande, aucune boucle.
- `render.mjs` : régénère les PNG de `docs/assets/robot-study/`. Commande : `AGI_R_CHROMIUM=/opt/pw-browsers/chromium node tools/robot-study/render.mjs` (38 planches, rendu logiciel SwiftShader). Un argument filtre par nom : `render.mjs R2 r2`.

## 0. État courant : rig R2 (2e retour du 2026-12-04)

Consignes du concepteur, appliquées dans `buildRobotR2` (`tools/robot-study/model.js`) :

1. **Visage simple, un seul œil.** Plus de lampe sur la joue, plus de projecteur sur la tête. Tête : boîte blanche, face noire, un œil.
2. **Cuisses plus larges, genou à l’intérieur.** La cuisse est une plaque de 10 cm de haut et 3 cm d’épaisseur : c’est le flanc du char. Tibia et genou sont cachés entre le châssis et cette plaque ; l’extérieur reste libre pour le bras.
3. **Tête escamotable.** En char compact elle est logée dans un puits à l’avant du châssis, ouvert vers l’avant (l’œil voit) et vers le haut ; le dessus de la tête affleure le pont. En char tourelle, le mât télescopique la sort vers le haut.
4. **Bras et cuisses intégrés.** Une épaulière prolonge le flanc jusqu’à l’avant et porte l’épaule ; le bras plié est plaqué contre le flanc, au-dessus de la chenille, sans support dessous.

Choix que j’ai dû faire, à valider :

- **Où vont lampe, caméra et projecteur ?** Dans l’œil. Il éclaire dès l’étape 0 ; la caméra ajoute une bague d’objectif jaune ; le projecteur ajoute un iris clair au centre. C’est cohérent avec la visée unique de la tête ([ADR 0025](adr/0025-visee-de-la-tete-dans-le-monde.md)), mais les étapes 2 et 4 se distinguent peu de loin.
- **Disquette** : lecteur sur le pont, derrière le puits (dans le dos en humanoïde).
- **Base** : coque jaune, bandes rayées, tête blanche. Deux trains de chenilles au choix : R2 (triangulaires) et R2o (ovales, celles du R‑01 actuel).
- **Passage en humanoïde** : le mât bascule vers l’avant par l’ouverture du puits, qui devient le haut du torse.

| # | Étape | Hauteur approx. |
|---|---|---|
| 0 | Mini tank compact, tête dans le châssis, tangage seul | 0,25 m |
| 1 | Tourelle + saut, tête sortie, lacet libre | 0,36 m |
| 2 | Caméra (bague autour de l’œil) | 0,36 m |
| 3 | Disquette (lecteur sur le pont) | 0,36 m |
| 4 | Projecteur (iris) | 0,36 m |
| 5 | Bras, pliés contre le flanc ou déployés | 0,25 à 0,36 m |
| 6 | Jambes, châssis levé de 20 cm | 0,56 m |
| 7 | Humanoïde | 0,96 m |

Triangles bruts : 1 392 (étape 0) à 1 876 (humanoïde), même réserve qu’au § 5.

Planches : `comparatif-r2.png`, `lisibilite-r2.png`, et `evolution-`, `planche-`, `bras-`, `jambes-{R2,R2o}.png`.

![Rig R2](assets/robot-study/comparatif-r2.png)

![R2 sous tous les angles](assets/robot-study/planche-R2.png)

### Pas de collision entre les pièces du robot (décision du 2026-12-04)

Le robot ne teste jamais ses pièces entre elles. Tout passe par les **degrés de liberté autorisés à chaque étape** : un axe verrouillé a une course nulle, un axe débloqué a des butées choisies pour que les poses restent propres. C’est moins coûteux, et un module pas encore débloqué n’a aucune trace dans la logique. La collision avec le monde reste celle du contrôleur (boîte et hauteur).

Axes du rig R2 et étape qui les libère (courses du modèle d’étude, à régler en jeu) :

| Axe | Nœud | Type | Course | Libre à partir de |
|---|---|---|---|---|
| Tangage de la tête | `PIVOT_Tete_Tangage` | rotation X | ±45° (réduit tête rentrée) | 0 |
| Sortie de la tête | `SLIDE_Tete_Lacet` | glissière Y | 0 à 12 cm | 1 |
| Lacet de la tête | `SLIDE_Tete_Lacet` | rotation Y | ±90°, seulement tête sortie | 1 |
| Épaule, moyeu | `PIVOT_Epaule_L/R` | rotation X | char : 0 à 192° par le haut ; debout : +30° (arrière) à −170° (levé devant) | 5 |
| Épaule, écartement | `PIVOT_Ecart_L/R` (porté par le moyeu) | rotation Y | −5° à 20° | 5 |
| Bras, roulis (si avant-bras au-dessus) | `PIVOT_Bras_Roulis_L/R` | rotation Z | 0 à 180°, bras déplié et écarté | 7 |
| Coude | `PIVOT_Coude_L/R` | rotation X | 0 à 180° | 5 |
| Poignet | `SLIDE_Poignet_L/R` | glissière Z | 0 à 3,5 cm | 5 |
| Palette, pouce | `PIVOT_Palette_L/R`, `PIVOT_Pouce_L/R` | rotation X | 0 à 25°, 0 à 40° | 5 |
| Genou | `SLIDE_Genou_L/R` | glissière Y | 0 à 20 cm | 6 |
| Cuisse | `PIVOT_Cuisse_L/R` | rotation X | 0 à 90° | 7 |
| Torse | `PIVOT_Chassis` | rotation X | 0 à 90° | 7 |
| Cou | `PIVOT_Cou` | rotation X | 0 à 90°, suit le torse | 7 |

Règles d’enchaînement (à la place des collisions) : lacet de la tête seulement tête sortie ; épaule levée seulement coudes écartés et pouce dégagé ; cuisse et torse seulement genou en haut.

### Épaule en moyeu (retenue le 2026-12-04)

Un **moyeu à six pans sur le flanc**, au coin avant haut et hors de la largeur du châssis, tourne autour de l’axe gauche-droite. Il porte une **charnière d’écartement** (0 à 20°) qui porte le bras. L’ordre compte : moyeu fixé au châssis, écartement porté par le moyeu.

Le même axe fait deux gestes parce que c’est le châssis qui tourne de 90° entre les postures : en char il fait passer le bras par le haut, de rangé à mains en avant ; debout il balance le bras, le tend et le lève. Le moyeu tourne dans un sens en char et dans l’autre debout : au total presque un tour.

![Épaule en moyeu](assets/robot-study/epaule-R2.png)

### Avant-bras au-dessus et roulis du bras (2026-12-05)

Le design Blender du concepteur replie l’avant-bras **au-dessus** du bras. Le coude plie alors vers le dessus du châssis, qui devient le dos une fois debout : en char les mains descendent vers le sol (utile), mais debout le coude part vers l’arrière. Un troisième axe corrige le sens : `PIVOT_Bras_Roulis_L/R`, rotation du bras sur sa longueur (0 à 180°), placé après la charnière d’écartement. Vérifié sur le rig d’étude (`pose.armTop`, `arms.roll`) :

![Avant-bras au-dessus](assets/robot-study/coude-R2.png)

### Modéliser dans Blender

**Format : GLB (glTF 2.0 binaire)**, comme tout le pipeline ([docs/05](05-blender.md), [docs/37](37-modeles-importes.md)).

**Base à importer** : `docs/assets/robot-study/r2-char.glb` (char tourelle, bras pliés) et `r2-humanoide.glb` (debout). Même hiérarchie, mêmes noms, deux poses. Dans Blender : Fichier › Importer › glTF 2.0. Le robot arrive à l’échelle (mètres), avant vers −Y, haut vers Z.

Ce qu’il faut conserver pour que je puisse le brancher ensuite :

- **Les noms et la hiérarchie des objets `PIVOT_…` et `SLIDE_…`** (table ci-dessus). Ce sont des « vides » ou des objets parents ; leurs propriétés personnalisées `agirRole`, `agirAxis`, `agirTravel` voyagent dans le GLB.
- **L’origine de chaque objet mobile sur son axe** (charnière ou départ de glissière). Ne pas appliquer les transformations sur ces objets.
- **Pose de repos = char, bras pliés**, comme `r2-char.glb`.
- **Échelle 1 = 1 m**, échelles uniformes, pas de modificateur non appliqué sur les maillages.
- **Couleurs unies, pas de texture** : un matériau par couleur (jaune `#f2b632`, jaune sombre `#c98b12`, noir `#1b2125`, anthracite `#2c3439`, blanc `#e9eef0`), plus un matériau émissif pour l’œil. Les rayures de la base sont une texture provisoire : les refaire en bandes de géométrie, ou me les laisser.
- **Facettes franches** (ombrage plat), pas de lissage ni de biseau fin.
- **Budget** : viser 1 000 à 1 200 triangles pour le robot complet (la base en a environ 1 850, non optimisée).
- **Pas d’armature ni de clips** : les poses viennent du jeu, par les axes.

Export : Fichier › Exporter › glTF 2.0, format « glTF Binary (.glb) », « +Y Up » coché, « Custom Properties » coché, animations décochées.

Limites à connaître :

- **Le jeu ne charge pas de GLB pour le robot aujourd’hui** : le robot est dessiné par du code (`robot-lowpoly.ts`) depuis le retrait du R‑01 détaillé ([ADR 0059](adr/0059-retrait-du-r01-detaille.md)). Le modèle Blender servira donc soit de référence que je retranscris dans le kit, soit de source chargée par un adaptateur à écrire. À décider quand le modèle existe.
- Dans la base, **le châssis n’est pas enfant des cuisses** : sa position est calculée depuis le genou et la cuisse. Si vous préférez une chaîne parentée chenille › genou › cuisse › châssis, c’est possible, dites-le.
- Les crampons des chenilles sont des objets séparés dans la base ; en jeu ils sont instanciés. Inutile de les soigner.
- Je n’ai pas ouvert ces GLB dans Blender (non installé ici) : j’ai seulement vérifié leur contenu (140 nœuds, 79 maillages, noms et propriétés présents).

Les sections suivantes gardent l’historique des deux premiers tours (directions A, B, C, puis mélanges A × B).

## 2. Étapes de déblocage

| # | Étape | Ce qui change sur le modèle | Hauteur approx. |
|---|---|---|---|
| 0 | Mini tank | Tête posée sur le pont, cou rentré. Tangage seul (pas de lacet). Lampe sur la joue gauche. Carters fins scellés à la place des bras. | 0,34 m |
| 1 | Cou + saut | Cou télescopique sorti, lacet libre. C’est l’état actuel du jeu. | 0,39 m |
| 2 | Caméra | Objectif sur la joue droite (symétrique de la lampe). | 0,39 m |
| 3 | Disquette | Lecteur à l’arrière du sommet de la tête, disquette à moitié engagée, visible de partout. | 0,43 m |
| 4 | Projecteur | Tourelle sortie au sommet, devant la disquette qu’elle lit ([ADR 0054](adr/0054-projecteur-a-disquette.md)). | 0,46 m |
| 5 | Bras | Les carters s’ouvrent : bras fins pliés en Z le long du flanc, main au coin avant bas. | 0,46 m |
| 6 | Jambes | Le genou monte droit, la cuisse reste horizontale jusqu’à l’arrière du châssis. Châssis levé de 20 cm. | 0,66 m |
| 7 | Humanoïde | Cuisse et torse à la verticale, bras le long du corps, tête haute. | 1,0 m |

Les hauteurs sont celles du modèle d’étude, pas des hitbox : `robotDimensions` et `RobotBody.height` restent à décider (§ 6).

## 3. Rig commun

Le même squelette porte les trois habillages. Avant du robot : −Z.

- **Chenilles = pieds.** Deux nacelles (0,07 m de large, entraxe 0,35 m). Elles restent le seul contact au sol à toutes les étapes, donc la conduite ne change pas.
- **Jambe = bras de suspension.** Dès l’étape 0, la pièce qui relie la chenille au châssis est déjà la jambe : fourreau fixé au centre de la chenille, tige télescopique verticale, genou, cuisse de 0,15 m jusqu’à la hanche placée à l’arrière du châssis. Débloquer les jambes n’ajoute pas de pièce, cela allonge la tige (0,10 → 0,30 m) puis fait tourner la cuisse.
- **Châssis = torse.** Il pivote autour de la hanche. En posture humanoïde le nez du châssis devient le haut, le ventre devient le plastron (dessiné pour cela, invisible en mode char), le pont devient le dos.
- **Cou.** Articulé à l’avant du châssis, télescopique. Il se redresse de 90° quand le torse se lève, la tête reste droite.
- **Bras.** Fins : tubes de 22 × 20 mm, rotules de 32 à 36 mm. Épaule en haut à l’avant du flanc (elle devient l’épaule de l’humanoïde), bras 0,20 m vers l’arrière, coude, avant-bras 0,19 m replié dessous vers l’avant, poignet télescopique (3,5 cm), main.
- **Rien sous les bras.** Pas de garde-boue ni de planche : le bras rangé ne tient que par l’épaule et par le pouce, pour que l’épaule reste libre en posture humanoïde.
- **Main.** Une palette large et un pouce opposé plus étroit. Rangée, le pouce s’accroche à un ergot au coin avant bas du flanc.

Le télescope (cou, tibia, poignet) est le motif mécanique commun.

### Séquence d’ouverture des bras

1. Rangé. 2. Écarte les coudes (20° autour de l’épaule). 3. Ouvre les mains. 4. Recule : le poignet rentre de 3,5 cm et dégage le pouce. 5. Mains en avant (le bras passe par le haut, les chenilles interdisent le passage par le bas). Portée des mains : environ 0,75 m devant le centre, proche du `reach` actuel (0,85 m).

### Du char à l’humanoïde

1. Char. 2. Le genou monte droit. 3. Châssis levé. 4. Bascule (cuisse et torse à 45°). 5. Humanoïde.

## 4. Décision du 2026-12-04 : mélange A × B

Le concepteur retient **un mélange de A et de B**, avec deux corrections appliquées à tout le rig : **bras beaucoup plus fins**, et **aucune planche sous les bras** en mode char. Trois mélanges sont proposés ; le choix entre eux reste ouvert.

| | AB1 · Atelier blindé | AB2 · Chantier à visière | AB3 · Cyclope jaune |
|---|---|---|---|
| Châssis | A : coque jaune chanfreinée, + glacis et plastron rayés | B : coin noir, glacis rayé | A, + glacis et plastron rayés |
| Tête | A : visière, deux yeux | A : visière, deux yeux | B : blanche, casquette jaune, œil unique |
| Chenilles | B : triangulaires, flasque sombre | A : ovales, moyeux jaunes | B : triangulaires, flasque jaune |
| Membres | Blancs, avant-bras jaunes | Jaunes à bandes rayées | Blancs, avant-bras jaunes |
| Triangles bruts (étape 1 → 7) | 1 280 → 1 728 | 1 272 → 1 768 | 1 320 → 1 768 |

Planches : `comparatif-mix.png`, `lisibilite-mix.png`, et `evolution-`, `planche-`, `bras-`, `jambes-{AB1,AB2,AB3}.png`.

![Mélanges A × B](assets/robot-study/comparatif-mix.png)

![Lisibilité des mélanges](assets/robot-study/lisibilite-mix.png)

Avis : **AB1**. Il garde la coque jaune, qui porte la lecture sur sol sombre, et la tête que le joueur connaît ; les rayures et les chenilles triangulaires suffisent à lui donner le caractère d’engin de B. AB2 retrouve le défaut de B (châssis noir qui se perd de loin).

## 4 bis. Les trois directions de départ

| | A · Jouet d’atelier | B · Engin de chantier | C · Sonde blanche |
|---|---|---|---|
| Dominante | Jaune | Noir | Blanc |
| Châssis | Coque chanfreinée, pare-chocs blanc | Coin, glacis rayé jaune/noir | Pans coupés, deux ceintures jaunes |
| Tête | Visière noire, deux yeux (R‑01 actuel) | Boîte blanche, casquette jaune, œil unique | Capsule à huit pans, visière noire, deux yeux ronds |
| Chenilles | Ovales, moyeux jaunes | Triangulaires, flasque jaune | Ovales carénées de blanc |
| Membres | Poutres blanches, avant-bras jaunes, rotules noires | Poutres jaunes à bandes rayées | Prismes blancs, rotules jaunes |
| Triangles bruts (étape 1 → 7) | 1 280 → 1 752 | 1 288 → 1 808 | 1 496 → 2 088 |
| Lecture sur sol sombre | Bonne | Le châssis noir se perd, restent tête et flasques | Très bonne |
| Risque | Le plus proche de l’existant, peu de surprise | Les rayures demandent une texture ou des bandes en géométrie | Le plus de facettes ; le blanc sature sous la lampe |

Planches (dans `docs/assets/robot-study/`) :

- `comparatif.png` : les trois directions à cinq étapes.
- `lisibilite.png` : taille du jeu, plongée, sol sombre.
- `evolution-{A,B,C}.png` : les neuf états de chaque direction.
- `planche-{A,B,C}.png` : quatre étapes sous cinq angles.
- `bras-{A,B,C}.png` : séquence d’ouverture des bras, avec gros plan sur la main.
- `jambes-{A,B,C}.png` : du char à l’humanoïde, profil et 3/4.

![Comparatif](assets/robot-study/comparatif.png)

![Lisibilité](assets/robot-study/lisibilite.png)

### Recommandation initiale (remplacée par la décision ci-dessus)

**A pour la silhouette et les couleurs, avec deux emprunts** : les membres à rotules contrastées de C (les articulations se lisent mieux de loin) et l’idée du plastron de B (une marque forte sur le ventre, révélée en humanoïde). A garde la continuité avec le R‑01 que le joueur connaît déjà à l’étape 1, et sa dominante jaune reste lisible dans les salles sombres. B est la plus typée mais c’est celle qui se lit le moins bien de loin.

## 5. Limites de l’étude

- **Budget triangles non tenu.** Les compteurs sont bruts : primitives Three.js avec toutes leurs faces, sans fusion ni faces cachées. Le budget actuel est de 600 (`LOWPOLY_ROBOT_BUDGET`). Avec le `Mesher` du kit, les crampons instanciés et la suppression des faces cachées, l’étape 1 devrait revenir près de 600 ; bras, jambes et modules demanderont un budget relevé (ordre de grandeur 1 000 à 1 200, **non mesuré**).
- **Tige de jambe.** 20 cm de course pour un fourreau de 10 cm : il faut trois étages télescopiques, ou accepter que ce soit une convention de jeu.
- ~~Collisions entre pièces~~ : volontairement non gérées, voir § 0.
- **Rayures de B** faites avec une texture de canvas ; le robot du jeu n’a que des couleurs par sommet.
- **Yeux cyan** conservés comme lumière fonctionnelle, hors du code jaune / noir / blanc. À confirmer.
- Rendu logiciel, éclairage de studio : aucune mesure de performance, aucune qualification matérielle.

## 6. Décisions attendues du concepteur

1. ~~Direction~~ : rig R2 (§ 0). Reste à choisir les chenilles (triangulaires ou ovales) et à valider l’œil unique qui porte lampe, caméra et projecteur.
2. Les yeux et voyants restent-ils cyan ?
3. Hauteurs de collision par étape (le robot debout fait 1 m : passages, portes, portée de la pince).
4. La posture humanoïde roule-t-elle sur ses chenilles, ou est-ce une pose à l’arrêt ?
5. Tige télescopique à trois étages, ou genou pliant ?

## 7. Suite proposée (après décision)

1. Réécrire `robot-lowpoly.ts` sur ce rig avec le `Mesher`, étape 0 et 1 d’abord, à iso-comportement (suspension, saut, humeurs, crampons) ; mesurer triangles et draw calls.
2. Brancher la visibilité des modules sur les capacités existantes ([ADR 0033](adr/0033-capacites-par-niveau-et-disquette.md)).
3. Bras, puis jambes, chacun avec sa scène du Lab et ses clips dans l’atelier d’animation ([docs/39](39-atelier-animation.md)).
4. ADR pour le nouveau rig et le relèvement du budget.
