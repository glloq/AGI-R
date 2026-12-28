# 132 — Convoyeurs tracés par points 3D (lots CONVOYEURS)

Demande de greg (2026-12-21 10 h 29) : « gérer l'ajout de tapis roulants de façon paramétrique pour
l'onglet Industrie, avec des points 3D dans l'espace qui utilisent la logique des conduits, mais avec
juste un support, dans les pièces, plus des options (juste convoyeur nu, avec grilles, avec barre en
bas pour guider…) ; on devrait pouvoir gérer une usine qui déplace des cubes à la fin (les
convoyeurs iront dans tous les sens et angles possibles) ».

## Ce qui est fait

### CONVOYEURS-1 : la ligne tracée par points

- Donnée : `room.conveyorLines` (champ facultatif, pas de migration) : `id`, `points` (le dessus
  de la bande, en mètres, 2 à 24), `width`, `speed` (signe : du premier point vers le dernier),
  `sides` (habillage), `floor`, `color`. C'est une donnée d'édition : chaque côté entre deux points
  devient un convoyeur ordinaire du moteur, `<id>-1`, `<id>-2`… (`src/content/conveyor-line.ts`).
  Le jeu, l'inspecteur et « Orchestrer » ne voient que ces convoyeurs : rien de caché.
- Tronçon plat : un lit de 10 cm à sa hauteur, sur pieds jusqu'au sol (`mechanism.legs`) ; sous
  25 cm il descend au sol d'un bloc. Tronçon dont les deux bouts n'ont pas la même hauteur : une
  pente (convoyeur en rampe), 60 cm par mètre au plus.
- Virage : un des deux tronçons couvre le carré du coin (le plat après le coin, sinon le plat
  avant). Ce qui arrive passe le coin en diagonale et ressort centré sur le tronçon suivant ; les
  deux bandes sont décalées de 4 mm en hauteur pour ne jamais scintiller.
- Habillage (`mechanism.sides`, aspect seulement) : Nu, Barres de guidage (barre basse sur
  poteaux), Grilles (deux lisses et des barreaux), Rebords (côtés pleins de 12 cm). Aux virages, le
  côté tourné vers l'autre tronçon reste ouvert (`mechanism.sidesOpen`). Le même choix existe sur un
  convoyeur seul du catalogue (fiche « Convoyeur »).
- Collisions : la bande, et une boîte mince par paire de pieds (`conveyorLegBodies`, calculée, rien à
  régler). R-01 passe sous la bande entre deux paires. Ni la caméra ni la lumière ne les testent.
- Modèle `conveyor` du kit : le lit suit la pente, les pieds descendent sous la boîte de
  `legs` ; tout reste sous 450 triangles à 8 m (budget du kit : 600).
- Outil (depuis TAPIS-3, docs/168) : Outils › Interactions › Plateformes › Tapis, « Tapis tracé par points » (`src/apps/conveyor-tool.ts`).
  Hauteur, largeur, habillage et vitesse de la prochaine ligne ; « Tracer un convoyeur » puis des
  clics au sol à la hauteur choisie (coin à angle droit ajouté seul), Page↑ / Page↓ pour monter ou
  descendre le point suivant, Entrée ou double-clic pour finir, Échap pour annuler. Une ligne
  choisie : ses points en boules, une boule glissée se déplace à sa hauteur (les voisins suivent),
  Page↑ / Page↓ montent le point choisi, Suppr le retire, « Supprimer la ligne ».
- Inspecteur : un tronçon choisi montre « Convoyeur tracé » (habillage, largeur, vitesse et sens de
  toute la ligne).

### CONVOYEURS-2 : les caisses portées sur toute la ligne

- Une caisse posée sur un tronçon passe au suivant même s'ils diffèrent de quelques millimètres
  (`PushBlocks.carry` franchit 2 cm), tourne aux virages, monte et descend les pentes (une pente
  qui est un convoyeur porte toute caisse, sans réglage de physique), et tombe au bout de la ligne.

### TAPIS-2 : le rendu et l'aspect de la bande

- Six aspects (`mechanism.look`, facultatif, absent = chevrons) : Chevrons, Nervuré (`ribs`), Lattes
  d'acier (`slats`), Rouleaux (`rollers`, demi-cylindres dont l'image tourne), Maille plastique
  (`links`), Flèches lumineuses (`arrows`) ; `mechanism.tint` change la couleur des motifs.
- Images calculées (`src/rendering/animation/belt-patterns.ts`, 128 × 128, une par aspect et
  couleur), les mêmes pour les vignettes de l'inspecteur (`src/apps/belt-look-panel.ts`).
- Les motifs pointent dans le sens porté, vitesse négative comprise. La bande s'enroule sur un tambour
  aux bouts. Châssis : rails latéraux, âme en retrait, traverses des pieds hauts
  (`src/content/conveyor-frame.ts` : ce que châssis et bande partagent).
- Virages : le tronçon qui s'arrête au milieu du coin n'y est plus dessiné (`conveyorTrim`, lu dans
  `sidesOpen`, désormais écrit même sans habillage) ; la physique ne change pas.
- Se règle sur un convoyeur seul, une ligne tracée (`conveyorLines[].look`, `tint`), un tapis au sol
  (toute sa ligne) et le tapis d'un conduit (`ducts[].beltLook`). Pas sur la cage d'escalier à tapis.

### TAPIS-4 : un seul ordre pour toute la ligne

- Les tronçons 2, 3… portent `mechanism.lead` (facultatif, pas de migration) : l'id du premier, dont ils
  suivent la marche, le sens, la vitesse, l'accélération et le démarrage à l'approche (R-01 près de n'importe
  quel tronçon). Chacun garde son sens propre : une vitesse commandée est retournée là où la bande va
  vers −X ou −Z. La sortie du premier dit si quelque chose est n'importe où sur la ligne.
- Un fil ou une réaction sur un tronçon précis passe avant l'ordre de la ligne : rien ne change pour les niveaux
  déjà câblés tronçon par tronçon. Un tronçon arrêté exprès dans une ancienne ligne le reste.
- Lab : la ligne n'apparaît qu'une fois parmi ce qui se commande (« … · toute la ligne ») ; choisir n'importe
  quel tronçon dans la vue vise la ligne ; la fiche d'un tronçon dit par qui il est commandé, avec un lien.
  « Commande : Toute la ligne / Chaque tronçon » dans la fiche (`conveyorLines[].apart`). Vaut aussi pour
  les tapis au sol prolongés ; ceux posés avant ce lot se regroupent par ce même choix.
- Code : `src/content/belt-lead.ts` (qui commande), `src/runtime/animation/conveyors.ts` (jeu).
- Carte de test `complexe-valides` (docs/178) : l'interrupteur `bouton-convoyeur`, mur nord de l'accueil, arrête et relance la ligne du hall.

## Limites connues, pistes

- Virages en courbe ou relevés : [docs/223](223-tapis-courbes-et-releves.md).
- Les tronçons vont selon X ou Z (les convoyeurs du moteur portent selon un axe) ; un angle libre
  dans le plan (45°) demanderait des convoyeurs tournés dans le moteur : lot à part si greg le veut.
- Les points hors des pièces sont acceptés mais l'éditeur masque ce qui est hors pièce.
- « + Point » (TAPIS-3) ajoute un point au milieu du tronçon qui suit le point choisi.

## Tests

- `tests/conveyor-line.test.ts` : génération, refus, liens, R-01 porté (virage, pente), caisses
  (virage en hauteur, montée, descente).
- `tests/belt-lead.test.ts` : un ordre pour la ligne, sens, approche, tronçon à part, copie, export.
- `tests/conveyor-line-kit.test.ts` : budget de triangles du modèle.
- `tests/complexe-convoyeurs-traces.test.ts` : la ligne du hall de Complexe et sa caisse.
- `tests/e2e/convoyeurs-traces.spec.ts` : tracé dans le Lab (coin, pente, grilles).
