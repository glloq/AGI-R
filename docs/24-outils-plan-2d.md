# Outils d’édition du plan 2D — étude des besoins

Date : 2026-12-01, révisée le jour même : **deux modes (stylo et main)** au lieu d’une dizaine d’outils (§ 3). Statut : étude, à valider avant les lots PL-2 à PL-6. Complète la [conception du plan d’étage et des niveaux](23-plan-etage-et-niveaux.md) (§ 5 et § 8) et l’[ADR 0021](adr/0021-niveaux-et-ouvertures.md).

But : rendre la création et la modification des cartes (pièces, murs, ouvertures, niveaux) **rapide, précise et prévisible**, à la souris comme au clavier, sans jamais produire un plan que le moteur refuserait.

## 1. Point de départ

| Élément | État au 2026-12-01 |
|---|---|
| Fenêtre | `apps/floor-plan-dialog.ts` (544 lignes) : vue, outils, rendu et inspecteur dans un seul module |
| Opérations pures | `content/floor-plan.ts` : génération, validation, `wallRuns`, `wallAt`, `moveWall`, `moveRoom`, `slideOpening`, `applyRoomTheme` (testées) |
| Outils | Pièce (tracer), Ouverture (type et largeur, clic sur un mur), Choisir (pièce, mur ou ouverture ; glisser) |
| Vue | Cadrage automatique à l’ouverture seulement : pas de zoom ni de déplacement |
| Retours | Aperçu vert/rouge du tracé, cotes du tracé, problèmes en liste |
| Manques | Annuler, raccourcis, poignées, aimantation aux autres pièces, cotes permanentes, sélection multiple, copier/coller, niveaux, liaisons verticales, plein écran, liste accessible des éléments |

Problèmes d’usage observés :
- L’ouverture se pose à la position du clic, calée sur la grille, mais on ne voit sa largeur qu’après le clic.
- Un mur droit se choisit d’un bout à l’autre : c’est utile pour un couloir, mais on ne peut pas déplacer un seul tronçon (le mur d’un bureau sans celui du voisin).
- Sur un grand plan, sans zoom, les murs font quelques pixels et deviennent difficiles à attraper.
- Une erreur (un chevauchement, par exemple) n’est signalée que dans la liste, sans repère sur le plan.

## 2. Principes

1. **Les opérations sont pures, la fenêtre ne fait que les appeler.** Chaque geste devient une fonction `plan → plan` testée (`content/floor-plan*.ts`). La fenêtre gère l’état du geste, l’aperçu et l’historique, jamais la géométrie.
2. **Toujours un aperçu avant de valider** : ce qui va changer est dessiné en couleur (vert si valide, rouge sinon) avec la raison au survol. Relâcher applique, Échap annule le geste.
3. **Toujours valide après validation** : un geste qui rendrait le plan invalide est soit corrigé, soit refusé avec la raison. Exemples de correction : la pièce s’arrête au bord de sa voisine, la largeur est ramenée au minimum de 1 m. La liste des problèmes ne sert qu’aux plans importés ou anciens.
4. **Peu de boutons** : deux modes, et le geste décide de l’action (§ 3).
5. **Aimanter plutôt que demander la précision** : à la grille, aux bords et aux coins des autres pièces, aux axes des ouvertures. Maj désactive l’aimantation, et la saisie numérique reste disponible.
6. **Tout au clavier aussi** : P et V pour les modes, Tab pour parcourir les éléments, la barre contextuelle pour régler, une cote saisie pendant un geste.
7. **Économe** : le plan se redessine sur un événement et pas à chaque image ; aucune dépendance ajoutée (canvas 2D).

## 3. Outils dédiés et volets (révision du 2026-12-01, livrée)

Retour d’usage : le stylo unique cachait trop de choses derrière la forme du geste. Il est remplacé par **un bouton par chose à créer**. Les gestes du § 3 historique restent, chacun rangé sous son outil.

| Outil | Touche | Ce qu’il crée |
|---|---|---|
| **Main** | V | Rien : choisir, glisser une pièce, un mur, une ouverture ou un pilier, Suppr |
| **Pièce rectangle** | R | Une pièce en glissant dans le vide ; collée à un mur si le geste part d’un mur ; agrandir (de l’intérieur vers l’extérieur) ; entailler (de l’extérieur vers l’intérieur) |
| **Murs** | M | Une pièce de toute forme, angle par angle (clic dans le vide, puis un clic par angle) ; **un mur intérieur** (clic dans une pièce ou sur un de ses murs, un clic par angle, **Entrée** valide) ; une cloison d’un mur à l’autre d’une pièce, qui la divise ; **un mur à angles qui ferme une partie de la pièce la coupe en deux pièces** (PL-9, [docs/57](57-refonte-plan-2d.md)) |
| **Pilier** | I | Un pilier du sol au plafond, au clic dans une pièce, à distance des murs (aperçu vert ou rouge). **Forme** (carré, rond, avec base, octogonal, métal en H, industriel) et côté (10 cm à 2 m) |
| **Portes et ouvertures** | O | Une ouverture au clic sur un mur, ou de la largeur du geste (sur un mur extérieur : une porte ou une chatière, fermées). Type (1 à 5) et aspect **en images** (pictogrammes des types, vignettes des modèles du kit), largeur, et **« S’ouvre à l’approche »** (coché par défaut) |
| **Conduits** | D | Un conduit de ventilation (60 cm de large, hauteur intérieure libre de 23 cm à 1,5 m : 34 cm, R-01 replié ; 45 cm et plus, debout ; PL-10b-1, PL-10c ; habillage métallique et lumière au choix), posé au sol ou sur un socle jusqu'à 1 m avec rampe ou marches aux bouches (« Posé à », PL-10b-2), un clic par angle, Entrée valide ; un passage bas est posé là où il traverse un mur ; trappes commandées aux bouts (PL-10, [docs/57](57-refonte-plan-2d.md)) |
| **Téléportation** | T | Glisser d'un conduit à un autre : R-01 passe de l'un à l'autre sans le voir ; le plan choisit l'endroit et le montre par une flèche violette ; la barre de la flèche règle l'arrivée et « Dans les deux sens » ; tirer la pointe de la flèche sur un autre conduit change l'arrivée (PL-10c) (PL-11, [ADR 0141](adr/0141-teleportation-cachee-entre-conduits.md)) |
| **Lampes** | L | Clic dans une pièce : une lampe au plafond, du modèle choisi **en images** (vignettes des lampes du kit, sans nom à l'écran). Clic sur une lampe : la choisir, la glisser ; Suppr la retire ; quart de tour pour une lampe longue ; « ce modèle pour toute la pièce » ([ADR 0085](adr/0085-lampes-du-plan-en-images.md)) |

**Murs intérieurs** ([ADR 0083](adr/0083-murs-interieurs-piliers-et-ouvertures-exterieures.md)). Un mur tracé dans une pièce ne la divise pas : paravent, recoin, chicane, labyrinthe. Depuis PL-9, s'il ferme une partie de la pièce (d'un mur à un autre), la pièce est coupée en deux : la plus grande partie garde la pièce, l'autre devient « Pièce N » ; un mur intérieur existant compte comme bord (PL-9b).
- Avec l'outil Murs, un clic dans une pièce (ou sur un de ses murs) commence le mur ; un clic par angle, sur la grille, le long de X ou de Z. **Entrée** ou un double-clic le valide, Échap retire le dernier point. L'aperçu est vert, ou rouge avec la raison : mur en biais, qui sort de la pièce, qui longe un de ses murs, qui revient sur lui-même ou qui bouche une ouverture.
- Un bout posé contre un mur de la pièce s'y raccorde ; les angles sont fermés sans faces qui se chevauchent.
- Il va du sol au plafond. La Main le choisit, le glisse et le supprime.
- Il suit sa pièce quand elle bouge, part avec elle, compte dans le budget de 110 éléments. Il n'a pas d'ouverture : laissez un espace entre deux murs.

**Portes sur un mur extérieur.** Sur un mur sans pièce derrière, on pose une porte qui monte, une porte coulissante ou un passage bas. Un clic avec « Passage » ou « Arche » y pose une porte, et l'aperçu le dit :
- Elle est construite **fermée et sans mécanisme** (« Porte condamnée ») : rien ne l'ouvre, rien ne s'y câble, aucun volume d'approche. Elle sert à personnaliser le niveau ou à préparer une suite.
- Le plan 2D la trace en gris pointillé, et sa barre indique « Condamnée : ne mène nulle part ».
- Dès qu'une pièce est ajoutée derrière, elle redevient une vraie porte, avec son réglage « S'ouvre à l'approche ». Si cette pièce disparaît, la porte se referme, et ce que l'auteur y avait câblé est retiré.
- Un **passage bas** sur l'extérieur est fermé par la chatière du kit (`robot-flap`), tournée vers la pièce (« Chatière condamnée »). Une pièce ajoutée derrière en refait un passage ouvert.
- Un passage ou une arche ouverts sur l'extérieur restent impossibles, car ils laisseraient sortir le robot. Une porte à cheval entre un mur intérieur et l'extérieur est refusée aussi.

**Types et aspects en images ([ADR 0084](adr/0084-portes-du-plan-en-images.md)).** Les types (passage, porte qui monte, coulissante, arche, passage bas) sont des pictogrammes ; les aspects sont les vignettes des modèles du kit (bois, bureau, vitrée, coupe-feu, industrielle, étanche, sas, rideau métallique, grille, chambre froide, grange, ascenseur ; murée ; chatière, grille d'aération, trappe pour un passage bas). Trois endroits, la même rangée :
- la barre de l'outil Portes : tout est proposé, l'aspect s'applique s'il va au mur cliqué ;
- la barre de la porte choisie : ce que son mur permet. Avec une pièce derrière : tous les types, et les aspects qui s'ouvrent. Sur un mur extérieur : porte ou passage bas, et les aspects fermés en plus (murée, chatière, grille, trappe) ;
- l'**inspecteur** de la vue 3D, quand une porte du plan est choisie (« Portes et ouvertures ») : les mêmes images, et la structure est reconstruite depuis le plan (Ctrl+Z revient).
Une porte murée qui reçoit une pièce derrière redevient une porte lisse qui s'ouvre ; une chatière, un passage bas ouvert.

**Lampes ([ADR 0085](adr/0085-lampes-du-plan-en-images.md)).** Une pièce éclairée par son style a une grille de lampes générée. Les lampes se posent aussi une à une avec l'outil Lampes (`floorPlan.lamps`).
- Changer, glisser ou retirer une lampe générée rend toutes celles de sa pièce « posées », à la même place : l'éclairage ne bouge pas, puis la modification s'applique.
- Huit modèles en images : plafonnier, ampoule, réglette, suspension industrielle, suspension globe, dalle LED, double tube, hublot grillagé. La première case garde la lampe du style de la pièce.
- Le même choix en images est dans l'**inspecteur** (Éclairage, « Modèle de lampe ») pour toute lumière de plafond. Une lampe du plan y change dans le plan ; une autre lumière change de modèle directement.

**Portes automatiques.** Toute porte à battant ou coulissante s’ouvre à l’approche du robot : le plan génère devant elle un volume de déclenchement (`zone`, 0,9 m de chaque côté) relié à la porte. Décochée, la porte attend un signal à câbler dans l’éditeur. Une porte que l’auteur a déjà câblée garde son signal : le plan ne remet pas de volume d’approche.

**Volets à gauche** (un bouton chacun, à droite de la barre d’outils) :

| Volet | Contenu |
|---|---|
| **Styles** | Les huit thèmes de pièce (sol, murs, plafond en vignettes, style de lumière). S’applique à la pièce choisie, sinon à toutes. « Avec les lumières du style » ajoute des lumières au plafond : plafonniers, ampoules ou réglettes selon le thème, une pour 9 m² environ (1 à 6 par rectangle, grille complète) |
| **Lumière** | Lumière ambiante du niveau (0 à 2) ; ombres projetées (une lumière par pièce les demande) ; éclairer toutes les pièces ou retirer les lumières. Les lumières générées ne sont dessinées sur le plan (petits soleils) que pendant que ce volet est ouvert : ailleurs, un point au sol passerait pour une colonne. Depuis l'[ADR 0137](adr/0137-lumiere-sans-soleil-lampes-traces.md) : la lumière ambiante règle les trois soleils d'ambiance du niveau (0,9 = lumière standard) ; les lampes sont des « traces » qui montrent le luminaire sans éclairer la pièce ; une pièce sans lampe allumée, quand une autre en a, est **sombre** (30 % de l'ambiance) et la lampe du robot y projette son ombre |
| **Paramètres** | Hauteur sous plafond, épaisseur des murs, grille |

**Modèles dans l’en-tête (cinq au plus)** : Pièce simple, Étage de bureau, Appartement, Laboratoire, Hall à piliers (`content/floor-plan-presets.ts`). Chacun est valide, thématisé, éclairé et tient dans le budget (9 à 79 éléments sur 110). Choisir un modèle remplace le plan, en une étape d’annulation.

**Finitions autour des ouvertures.** Les tableaux d’une ouverture (les faces de bout de mur) prennent la finition d’une des deux pièces, plus le béton extérieur. Le linteau prend la finition de chaque côté et de la pièce dessous.

**Budget des lumières générées.** Le profil n’allume que 1 à 5 lumières dynamiques à la fois. Les lumières de l’auteur gardent leurs créneaux dans l’ordre du document. Celles du plan se partagent le reste : allumées d’abord, puis celles de la pièce du robot (de la caméra dans l’éditeur), puis les plus proches. Le nombre de lumières par type ne change jamais : aucun shader n’est recompilé ([ADR 0024](adr/0024-lumieres-du-plan-qui-suivent-le-robot.md)).

## 3 bis. Choix initial : deux modes, un stylo et une main (remplacé)

Retour du 2026-12-01 : la première version de l’étude listait trop d’outils (Pièce, Diviser, Ouverture, Mur, Liaison, Mesurer, Pipette, Pinceau…). L’édition doit tenir en **deux modes** ; tout le reste se décide par **où commence et où finit le geste**, et se règle dans une **petite barre contextuelle** posée à côté de la sélection.

| Mode | Touche | Ce qu’il fait |
|---|---|---|
| **Stylo** | P | Tout ce qui crée : pièces, cloisons, ouvertures |
| **Main** | V | Tout ce qui modifie : choisir, déplacer, redimensionner, supprimer, régler |

La navigation n’est pas un mode : molette pour zoomer, clic droit ou espace + glisser pour déplacer la vue, F pour tout voir.

### Le stylo : le geste décide

| Geste du stylo | Résultat |
|---|---|
| Glisser dans le vide | Une **pièce** (boîte rectangulaire), aperçu vert ou rouge, cotes en direct |
| Glisser en partant d’un mur vers l’extérieur | Une pièce **collée à ce mur** : le mur devient partagé, sans espace entre les deux |
| Tracer un trait d’un mur à l’autre à travers une pièce | Une **cloison** : la pièce est divisée en deux |
| Cliquer sur un mur entre deux pièces | Une **ouverture** du type courant, à la largeur courante ; le fantôme suit le pointeur avant le clic |
| Glisser le long d’un mur | Une ouverture dont la **largeur** suit le geste |

Le type d’ouverture courant (passage, porte, coulissante, arche, passage bas) se change dans la barre du stylo (une rangée d’icônes) ou avec les touches 1 à 5. Rien d’autre à choisir avant de dessiner.

### La main : on prend et on tire

| Geste de la main | Résultat |
|---|---|
| Clic | Choisit une pièce, un mur (tronçon ; double-clic : le mur droit entier) ou une ouverture |
| Glisser une pièce | La déplace avec ses ouvertures ; elle s’aimante aux bords voisins et s’arrête au contact |
| Glisser un mur | Le déplace : les pièces des deux côtés suivent, les ouvertures restent dessus |
| Glisser un coin ou un bord de la pièce choisie | La redimensionne (poignées) |
| Glisser une ouverture | La fait coulisser le long de son mur |
| Suppr | Supprime la sélection (un mur supprimé fusionne les deux pièces) |
| Ctrl+D, Ctrl+C / Ctrl+V | Duplique, copie, colle |

### La barre contextuelle (à côté de la sélection)

- **Pièce** : nom, thème (vignettes), « Appliquer ce thème à… » (puis clic sur d’autres pièces), hauteur du sol (« Sol à … », de 15 cm à 1 m : seuil sous ses ouvertures, rampe jusqu’à 30 cm ou marches au-delà dans la pièce plus basse, PL-10b-3), supprimer.
- **Ouverture** : type (icônes), largeur, hauteur, supprimer.
- **Mur** : position au centimètre, épaisseur (plus tard : type bas ou garde-corps), supprimer (fusion).

L’inspecteur latéral disparaît : ce qui se règle apparaît là où l’on regarde. Les finitions détaillées (matériau et teinte du sol, du plafond, des murs) restent dans un volet « Plus… » de la barre de la pièce.

### Disposition

```text
┌──────────────────────────────────────────────────────────────────────────┐
│ Plan — Nom   [✎ Stylo][✋ Main]  ↶ ↷   [Niveau 0][+]        [⛶ Tout voir] [×]│
├──────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│     plan (grille, pièces, murs, ouvertures, cotes)                        │
│                    ┌─────────────────────────────┐                       │
│                    │ Bureau 1 · Thème ▾ · Plus… 🗑│  ← barre contextuelle  │
│                    └─────────────────────────────┘                       │
├──────────────────────────────────────────────────────────────────────────┤
│ Grille 50 cm · 8 pièces · 56/110 · ⚠ 0                [Créer] [Appliquer] │
└──────────────────────────────────────────────────────────────────────────┘
```

Quand le stylo est actif, une barre étroite apparaît sous l’en-tête : les cinq icônes d’ouverture et la largeur. C’est le seul réglage avant de dessiner.

### Pourquoi des pièces-boîtes et pas des murs dessinés librement

| Approche | Pour | Contre |
|---|---|---|
| **Pièces-boîtes** (retenue), avec cloisons au stylo pour diviser | Toujours fermées ; correspond au modèle (pièces → murs générés) ; validation simple ; aucun mur orphelin | Les formes (L, T, U) demandent des pièces composées : livrées (PL-3), voir ci-dessous |
| Murs dessinés, pièces déduites des contours fermés | Proche du papier | Murs qui ne ferment rien, contours ambigus, détection de régions à écrire et à tester, beaucoup de cas d’erreur pour l’auteur |

**Formes de pièce (PL-3, livré).** Une pièce est un rectangle principal plus des parties (`parts`) qui le touchent. Trois gestes du stylo les font, sans nouveau bouton :
- **polygone** : un clic dans le vide pose le premier angle, puis un clic par angle. Chaque côté suit X ou Z (le point est ramené sur l’axe le plus proche). Le premier point, un double-clic ou Entrée ferment la forme, en ajoutant l’angle manquant. Le tracé qui se croise est refusé. La forme est découpée en rectangles (grille des angles, cellules intérieures, regroupement) ;
- **agrandir** : glisser de l’intérieur d’une pièce vers l’extérieur ajoute le rectangle du geste ;
- **entailler** : glisser de l’extérieur ou d’un mur vers l’intérieur retire ce rectangle, sauf si la pièce disparaissait ou se coupait en deux (la cloison sert à ça).

Avec la main, déplacer un mur transfère la surface balayée d’une pièce à l’autre : un seul côté d’un L bouge. Supprimer un mur fusionne deux pièces voisines quelle que soit leur forme. Les rectangles d’une pièce sont regroupés dès qu’ils peuvent l’être (`plan-rects.ts`, `normalize`), le plus grand devient le rectangle principal. Les murs restent droits : le biais attend les collisions orientées (S6).

Le stylo garde le geste « mur » là où il est sûr (la cloison va d’un mur à un autre, donc elle ferme toujours deux pièces). Le dessin de murs libres reste une piste pour plus tard, si le besoin apparaît à l’usage.

## 4. Navigation dans le plan

| Besoin | Geste |
|---|---|
| Zoom | Molette (centré sur le pointeur), de 5 à 400 px/m |
| Déplacer la vue | Clic droit glissé, ou espace + glisser |
| Tout voir | Touche F, ou le bouton « Tout voir » |

Sous 20 px/m, les noms des pièces se réduisent et les cotes se masquent. Les murs gardent au moins 3 px d’épaisseur à l’écran, pour rester faciles à attraper.

## 5. Sélection

- **Priorité sous le pointeur** : poignée, ouverture, mur, pièce. La cible survolée s’éclaire avant le clic.
- **Mur** : un clic prend le tronçon, un double-clic le mur droit entier.
- **Plusieurs éléments** : Maj+clic, ou un rectangle tracé dans le vide avec la main.
- **Échap** : désélectionne, et annule le geste en cours.

## 6. Retours visuels

- **Cotes en direct** pendant un geste. On peut taper une valeur au clavier pendant le geste (« 3.5 ⏎ »), comme en CAO.
- **Guides** : un trait fin apparaît quand un bord s’aligne sur celui d’une autre pièce.
- **Problèmes sur le plan** : l’élément fautif est hachuré en rouge. Un clic sur le compteur ⚠ le sélectionne et le cadre.
- **Budget** : la jauge passe à l’orange à 90 éléments de structure et au rouge à 110.

## 7. Ce qui est volontairement retiré

- **Outils séparés** Pièce, Ouverture, Choisir, Diviser, Mur, Mesurer, Pipette, Pinceau : leurs gestes passent dans le stylo, la main ou la barre contextuelle.
- **Inspecteur latéral** de la fenêtre et champs numériques permanents : seule la barre contextuelle reste, avec la saisie de cote pendant un geste.
- **Mesurer** : les cotes en direct suffisent.
- **Liste des éléments** : l’arborescence de l’éditeur (par pièces) joue ce rôle hors de la fenêtre. Au clavier, Tab parcourt les éléments du plan.

## 8. Historique et sûreté

- Annuler et Rétablir (Ctrl+Z, Ctrl+Y) dans la fenêtre, sur 100 pas. Un geste vaut un pas, l’aperçu n’en est pas un.
- **Brouillon** : la fenêtre travaille sur une copie, et « Fermer » avec des changements non appliqués demande confirmation. Le brouillon de la salle est gardé localement par le navigateur, ce qui ne sert qu’au confort : rien ne casse sans stockage.
- « Appliquer à la salle en cours » donne un seul pas d’annulation dans l’éditeur 3D (c’est déjà le cas).

## 9. Niveaux (lot PL-5)

- Onglets de niveaux en haut. Le niveau du dessous apparaît en filigrane pour superposer les cages et les murs porteurs.
- Ajouter un niveau au-dessus ou en dessous, en copiant ou non les murs extérieurs du niveau actif. On le renomme, on change son altitude et sa hauteur.
- Les liaisons verticales sont visibles sur les deux niveaux. Supprimer un niveau qui en porte demande confirmation.
- Une liaison verticale se pose au stylo : glisser en gardant L enfoncée trace son emprise. C’est un geste, pas un bouton de plus.

## 10. Architecture proposée

| Module | Rôle | Testé par |
|---|---|---|
| `content/floor-plan.ts` | Modèle, génération, validation | Vitest (existant) |
| `content/floor-plan-ops.ts` | Opérations pures : pièce collée à un mur, cloison (diviser), suppression de mur (fusionner), redimensionnement par poignée, aimantation, dupliquer, coller | Vitest |
| `apps/plan/view.ts` | Plan ↔ écran, zoom, déplacement de la vue, cadrage | Vitest (pur) |
| `apps/plan/pen.ts` | Mode stylo : interprète le geste (où il commence et où il finit) et choisit l’opération | Vitest (décision pure : geste → opération) + e2e |
| `apps/plan/hand.ts` | Mode main : choix, glisser, poignées | Vitest + e2e |
| `apps/plan/context-bar.ts` | Barre contextuelle de la sélection | e2e |
| `apps/plan/render.ts` | Dessin : grille, pièces, murs, ouvertures, cotes, fantômes, problèmes | e2e (captures) |
| `apps/plan/history.ts` | Annuler, rétablir, brouillon | Vitest |
| `apps/floor-plan-dialog.ts` | Assemblage de la fenêtre | e2e |

Le cœur du stylo est une fonction pure `interpretStroke(plan, départ, arrivée) → { opération, aperçu, raison? }`. Elle est testée sur tous les cas du tableau du § 3 : dans le vide, depuis un mur, à travers une pièce, clic sur un mur, glisser le long d’un mur.

## 11. Lots affinés

| Lot | Contenu | Critères |
|---|---|---|
| PL-2a | ✅ Livré : découpage en modules (`plan/view.ts`, `plan/history.ts`, `plan/render.ts`, `content/floor-plan-ops.ts`) ; deux modes Stylo/Main ; zoom, déplacement de la vue, Tout voir ; Annuler/Rétablir ; P, V, F, Échap, Suppr, 1 à 5 | Tests purs de la vue, de l’historique et de `interpretStroke` (pièce dans le vide, ouverture au clic) ; e2e existants adaptés |
| PL-2b | 🟡 Livré : pièce collée à un mur, cloison qui divise, ouverture au clic ou de la largeur du geste, ouverture qui suit le pointeur, suppression d’un mur qui réunit, barre contextuelle. Reste à faire : poignées, aimantation aux autres pièces | Tests de toutes les branches de `interpretStroke` et des opérations ; e2e « dessiner un petit étage au stylo » |
| PL-2c | Cotes en direct et saisie au clavier pendant un geste, guides, problèmes sur le plan, budget | e2e (cote saisie, problème cliqué) |
| PL-2d | Plusieurs éléments à la fois, dupliquer, copier/coller, « Appliquer ce thème à… » | Tests des opérations ; e2e |
| PL-3 | ✅ Livré : pièces composées (L, T, U et toute forme à murs droits), polygone au stylo, agrandir et entailler, mur déplacé sur une pièce de forme, fusion de pièces voisines quelconques, un sol et un plafond par rectangle. Reste à faire : hauteur par pièce, pièce sans plafond, finitions par mur | Tests de formes (génération sans mur intérieur, chevauchement, pièce en morceaux, polygone, U, agrandir, entailler, mur d’un L, division d’un L) ; e2e « agrandir en L et tracer une pièce angle par angle » |
| PL-2e | ✅ Livré : outils dédiés (Pièce rectangle, Murs, Pilier, Portes et ouvertures), volets Styles, Lumière, Paramètres, cinq modèles dans l’en-tête, portes automatiques, lumières par thème et par surface, piliers | Tests purs (piliers, lumières, volumes d’approche, liaisons de l’auteur prioritaires, tableaux, budget qui suit le robot) ; e2e « modèles, piliers, styles, lumière, porte à signal » |
| PL-2f | ✅ Livré : murs intérieurs (outil Murs, Entrée), formes de pilier, porte et chatière sur l'extérieur, lumières dessinées avec leur volet ([ADR 0083](adr/0083-murs-interieurs-piliers-et-ouvertures-exterieures.md)) | Tests purs (`tests/floor-plan-interior.test.ts`) ; e2e « mur intérieur validé par Entrée, pilier rond, chatière » ; scène `?scene=plan-interieur` |
| PL-2g | ✅ Livré : types et aspects des portes en images, dans la barre de l'outil, la barre de la porte choisie et l'inspecteur, selon la pièce derrière ([ADR 0084](adr/0084-portes-du-plan-en-images.md)) | Tests purs (`tests/floor-plan-door-looks.test.ts`) ; e2e « des portes vers l'extérieur choisies en images » ; scène `?scene=plan-interieur` |
| PL-2h | ✅ Livré : lampes au plafond posées, déplacées, retirées et choisies en images dans le plan (outil Lampes) et dans l'inspecteur ; 5 lampes low poly au kit (lot 28) ([ADR 0085](adr/0085-lampes-du-plan-en-images.md)) | Tests purs (`tests/floor-plan-lamps.test.ts`) ; e2e « lampes au plafond en images » ; scène `?scene=plan-interieur` |
| PL-5, PL-6 | Niveaux, liaisons verticales | Voir docs/23 |

## 12. Hors périmètre, et pourquoi

- **Murs en biais et pièces courbes** : les collisions sont des boîtes alignées sur les axes. Il faut attendre les boîtes orientées (S6).
- **Import d’un plan dessiné (image de fond à calquer)** : utile, mais demande une image de référence à l’échelle. Prévu comme option du lot PL-2c si le besoin est confirmé (aucune dépendance ajoutée : une image dessinée sous la grille).
- **Édition du plan directement dans la vue 3D** : la vue 3D règle l’apparence et le contenu, la forme reste dans le plan. Les responsabilités restent séparées.
