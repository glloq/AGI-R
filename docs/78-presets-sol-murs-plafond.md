# 78 · Presets de sol, murs et plafond, lampes de plafond

Demande de greg (2026-12-11) : réduire les matériaux offerts aux sols, murs et plafonds à une
sélection claire, régler un preset dans un petit modal (couleur, motif, rotation, rugosité,
émission, réflexion), et poser au plafond un jeu de lampes par presets avec agencement
automatique, compatible avec le plan 2D. Questions : plage 260 à 279.

## 1. État des lieux (main e443aed, schéma v93)

- `content/surface-materials.ts` : 24 matières procédurales (peintes dans le navigateur, aucun
  téléchargement), toutes offertes partout : sol, murs, plafond, objets. Rien ne dit lesquelles
  vont au sol (« Briques » ou « Dalles de faux plafond » au sol sont possibles).
- Plan 2D : chaque pièce a `floor`, `walls`, `ceiling` = `{ material, tint }` seulement
  (`planFinish`). Les réglages fins (échelle, rotation, rugosité, émission, « Métal ») n'existent
  que sur l'objet 3D (`entities[].surface`) et sont **perdus** quand le plan redessine la pièce.
- Trois listes de matières différentes : thèmes du plan (`ROOM_THEMES`), styles de salle
  (`roomStyles`), liste déroulante « Plus… » du plan et inspecteur.
- Le réglage « Métal » (`metalness`) donne en fait un reflet : le nom trompe.
- Pas de relief sur les surfaces (le relief GR-1 n'existe que sur les objets du kit).
- Matière physique (`physics`, v60) : déjà séparée de l'image, réglable sur un sol.
- Sons : aucun bruit de roulement de R-01 selon le sol (docs/76 n'en parle pas).
- Lampes : `rooms[].lights` (grille auto, ~1 lampe / 9 m², 6 au plus par rectangle) dans le
  style du thème ; `lamps[]` posées une à une (8 looks) ; `rooms[].light` (EX-1) règle la couleur
  et la force. Chaque lampe est un objet « lumière » : une trace de lumière, la lumière de la pièce
  vient des soleils d'appoint (ADR 0137).
- Budgets : Complexe est à 39 matériaux sur 40 et un couloir à 99 objets dessinés sur 100 en
  « PC modeste » ; 6 lumières en direct sur 6.

## 2. Principe : un preset par usage

Un **preset de surface** = une matière procédurale existante + une teinte + une finition par
défaut (rugosité, réflexion) + pour un sol, sa matière physique et son bruit de roulement.
Chaque usage (sol, murs, plafond) n'affiche **que ses presets**, en images. Le bouton
« Régler… » ouvre un petit modal avec tous les réglages du preset choisi, rangés en trois
blocs qui ne se mélangent pas :

| Bloc | Réglages |
|---|---|
| Couleur | teinte (palette du niveau dessous), bouton « Couleur du preset » |
| Motif | taille du motif (m), rotation 0/90/180/270° |
| Finition | rugosité, réflexion (ancien « Métal »), émission ; plus tard relief (MS-5) |

Un rappel en lecture seule dit ce que le sol fait d'autre : « Roulement : métal · Adhérence :
métal (modifier dans Physique) ».

Les réglages vivent **dans le plan** (`planFinish` élargi : `scale`, `rotation`, `roughness`,
`reflection`→`metalness` stocké tel quel, `emission`) et passent aux objets générés : ils ne
sont plus perdus. Moins de matières différentes = moins de matériaux GPU (le compteur
« Matériaux uniques » de Complexe ne peut que baisser).

### Sols (12, liste de greg)

| Preset | Matière | Physique | Roulement |
|---|---|---|---|
| Dalle béton | `concrete` (renommé) | béton | béton |
| Tôle à pastilles | `tread-plate` | métal | métal |
| Carrelage | `tiles` | plastique | carrelage |
| Bois en lames | `wood` | bois | bois |
| Caillebotis | `grating` | métal | grille |
| Panneaux industriels (carrés) | `panels`, motif carré | métal | métal |
| Moquette | `carpet` | caoutchouc | moquette |
| Moquette en dalles | `carpet-tiles` | caoutchouc | moquette |
| Sol siliconé | `resin` (nouvelle : grands tapis plastique jointés, fin motif en losanges) | plastique | caoutchouc |
| Damier | `checker` | plastique | carrelage |
| Tôle perforée | `perforated` | métal | grille |
| Sol caoutchouc à pastilles | `rubber-floor` | caoutchouc | caoutchouc |
| Marbre | `marble` | poli | carrelage |

« Panneaux industriels » devient carré pour tous ses usages (un panneau par repère, quatre
rivets aux coins) : le motif rectangulaire actuel n'a pas de raison d'être gardé.

### Murs (proposition, question 262)

Plâtre lisse, Peinture écaillée, Papier peint rayé, Briques, Panneaux industriels, Dalle béton,
Tôle ondulée, Carrelage, Bois en lames, Tissu acoustique, Pierre de taille, Métal rouillé, et
**Béton banché** (béton coulé contre des planches : relief des lames dans la texture, pas de
maillage en plus ; réponse 262) : 13.

### Plafond (proposition, question 263)

Dalles de faux plafond, Plâtre lisse, Dalle béton, Panneaux industriels, Caillebotis, Tôle
perforée, Tôle ondulée, Bois en lames (8). Les plafonds des conduits restent noirs (GR-11).

### Anciens niveaux

Une migration explicite (prochain schéma libre) remplace, **pour les sols, murs et plafonds des
pièces** (plan et objets `structure`), une matière hors de la liste par la plus proche, en
gardant teinte et réglages. Table des sols :

| Ancienne | Devient |
|---|---|
| Métal brossé, Tôle ondulée, Métal rouillé, Bandes de sécurité | Tôle à pastilles |
| Peinture écaillée, Plâtre lisse, Briques, Pierre de taille | Dalle béton |
| Linoléum | Sol siliconé |
| Terrazzo | Marbre |
| Papier peint rayé, Tissu acoustique | Moquette |
| Dalles de faux plafond | Panneaux industriels |

Les murs et plafonds suivent la même règle avec leurs listes (table dans le code,
`surface-presets.ts`, testée). Les **objets** (caisses, meubles, formes) gardent toutes les
matières (question 261) ; les images importées (`tex-…`, `img-…`) ne sont jamais migrées.

## 3. Lampes de plafond par presets

Le plafond d'une pièce reçoit un **jeu de lampes** au lieu de `lights: true` + un look :

| Famille | Looks |
|---|---|
| Pas de lampes | — |
| Plafonniers | plaque, réglette, dalle LED, tube néon (simple, nouveau), double tube, hublot grillagé, spot encastré (nouveau) |
| Suspensions | ampoule, suspension industrielle, globe, abat-jour émaillé (nouveau), réglette suspendue (nouvelle) |
| Plafond lumineux | tout le plafond est un panneau LED (émission de la surface) |

Curseurs d'agencement automatique : **densité** (une lampe pour 4 à 25 m²), **disposition**
(grille, ligne au centre, le long des murs), **marge aux murs** (0,3 à 2 m), **hauteur de
suspension** (suspensions, 0,2 à 1,2 m), **orientation** (réglettes et tubes selon la longueur
de la pièce ou en travers). La couleur et la force restent celles du mode de lumière de la pièce
(EX-1), réglable dans le même modal.

Schéma : `rooms[].lamps = { kind, look, density, layout, margin, drop, across }` remplace
`lights` + le look du thème (migration : `lights: true` → plafonniers du look du thème, densité
9 m², grille). Les lampes posées une à une (`plan.lamps`) restent ; « Modifier une lampe de la
grille » les rend posées comme aujourd'hui (ADR 0085).

Coût (règle : bon marché) : chaque lampe reste une **trace** sans ombre (chemin fixe des
lumières, hors budget dynamique) ; au-delà de 8 lampes vues, les suivantes n'ont plus que leur
émission. Les lampes d'une pièce sont **fusionnées en un seul objet dessiné** par look (elles le
sont déjà par le chemin de fusion du jeu ; à vérifier sur le couloir de Complexe à 99/100). Le
plafond lumineux coûte zéro lumière : émission de la surface + la lumière d'ambiance de la pièce
montée d'un cran. Plafond lumineux et lampes sont aussi éditables depuis le plan 2D (même
panneau), et depuis l'inspecteur quand on choisit le plafond.

## 4. Lots

| Lot | Contenu | Schéma |
|---|---|---|
| **MS-1** | Sols : 12 presets en images (plan 2D + inspecteur), modal « Régler le sol », `planFinish` élargi, « Réflexion », sol siliconé, panneaux carrés, migration des sols, physique et roulement liés au preset, thèmes et styles réalignés, Complexe : un sol différent par salle | oui |
| **MS-2** | Murs et plafond : mêmes cartes et même modal, listes par usage, béton banché, migration des murs et plafonds (même conversion `surface-presets`) ; Complexe : chaufferie et réserve en béton banché | oui |
| **MS-3** | Lampes de plafond en presets, curseurs, plafond lumineux, plan 2D + inspecteur, 4 nouveaux looks légers ; Complexe : un couloir en plafond lumineux, une salle en suspensions | oui |
| **MS-4** | Bruit de roulement de R-01 selon le preset du sol (synthèse, 1 voix, avec l'atelier Sons) | non |
| **MS-5** | Relief des surfaces (option du modal, Normal et Qualité seulement, la texture peinte sert de relief : aucune image en plus) | non |

Chaque lot : tests unitaires (migration, presets, plan → objets), navigateur ciblé (modal,
cartes), Complexe adapté et mesuré « PC modeste », suite complète avant fusion.

## 5. Réponses de greg (2026-12-11)

- **260** Sol siliconé = sol industriel en **tapis plastique jointés** : grands rectangles,
  motif simple d'usine, joints entre les plaques ; il demande une plinthe où le bord du tapis
  remonte sur le mur. Fait en MS-1 : texture refaite, plinthes « En remontée du sol (12 cm) »
  (`rooms[].skirting = 'cove'`, la finition du sol sur une bande de 12 cm, sans matériau en plus).
- **261** Liste réduite seulement pour les murs, sols et plafonds ; les objets gardent tout.
- **262** Murs OK, plus un **béton banché** (MS-2). **263** Plafonds OK.
- **264** Migrer les anciens niveaux et les garder à jour. **265, 266, 267** OK.

La physique conseillée n'est jamais appliquée d'office (une énigme peut compter sur
l'adhérence) : le modal l'affiche, « Physique » la règle.

## 6. Questions posées (recommandation en premier)

- **260** « Sol siliconé » : un sol coulé lisse et satiné (résine/époxy de labo, sans joints),
  teinte unie gris clair ? *Recommandé : oui, nouvelle matière `resin`.*
- **261** Objets (caisses, meubles, formes) : *recommandé : ils gardent toutes les matières*
  (une caisse en métal brossé reste possible) ; ou la même liste réduite ?
- **262** Liste des murs (§ 2) : *recommandé : telle quelle* ; à couper ou compléter ?
- **263** Liste des plafonds (§ 2) : *recommandé : telle quelle* ?
- **264** Migration : *recommandé : les anciens sols/murs/plafonds hors liste passent au plus
  proche (table § 2)* ; ou garder l'ancienne matière tant qu'on n'y touche pas ?
- **265** Plafond lumineux : *recommandé : émission du plafond + ambiance de la pièce un cran
  plus haute, sans aucune lampe* ?
- **266** Relief/profondeur : *recommandé : lot à part (MS-5), après les lampes, désactivé en
  Éco* ?
- **267** Roulement selon le sol : *recommandé : la donnée est posée dès MS-1, le son vient en
  MS-4 avec l'atelier Sons* ?
