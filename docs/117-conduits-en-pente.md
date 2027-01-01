# 117 — Conduits en pente continue, hauteur à la souris, rampe en option (CONDUITS-5)

Fil « Refondre la pose des conduits », demande de greg du 2026-12-19 (22 h 10 UTC) :

> je n'arrive pas non plus a gerer les conduites en 3D (c'est parfait comme ca pour la gestion sur un
> plan !) on ne peut que gerer la hauteur arrivé ou depart mais ca ajoute une rampe (que je ne veut pas
> par defaut) + les monté desente sont très mal géré dans les conduits ; il faut qu'on puisse gerer la
> monté et descente si on le souhaite (adapter mesh murs conduits pour eviter de doubler le mesh, il
> faut utiliser un angle adapté aux demandes de l'hauteur) ; il faudrait permettre l'utilisation de
> l'outils translation pour gerer la hauteur ? ; il faut aussi bien gerer l'ajout de grilles, culs de
> sac, monté/descente droite dans les conduite.

L'ascenseur à boutons sur plusieurs étages est traité dans un autre fil.

## 1. Constat

- Une montée (PL-14a, `sideClimb`) était une rampe courte (≤ 0,3) ou des marches (≤ 0,6) **au milieu
  du côté**, le toit relevé autour : deux coques l'une dans l'autre, d'où l'impression de « mesh
  doublé ».
- Monter un bout (`levels` > 0 à un bout ouvert) ajoutait d'office une rampe ou des marches dans la
  pièce (`ductRamps`).
- La hauteur ne se réglait qu'en choisissant un point puis ▲▼ / Page↑↓.

## 2. Choix faits

1. **Pente continue** (`ducts[].incline: true`, champ facultatif, sans migration) : la montée d'un
   côté occupe toute sa longueur (moins l'épaisseur des coudes) ; sol = rampe (≤ 0,3) ou marches
   (≤ 0,6, `DUCT_STEEPEST`), **murs et toit inclinés du même angle**. Tout conduit tracé dans
   l'outil 3D est en pente continue ; une case « Montées en pente continue » le rend à l'ancien
   modèle. Les anciens conduits ne changent pas.
2. **Murs et toit inclinés sans maillage nouveau** : un champ moteur facultatif `entities[].shear`
   (`{ axis: 'x'|'z', rise }`) cisaille une boîte à surface (`surfacePatches`, faces planes, normales
   du dessus/dessous penchées). Une paroi en pente = 1 entité solide (collisions : sa boîte
   englobante, sous le toit), un toit en pente = 1 entité non solide. ADR 0189.
3. **Pente d'un côté en degrés** : la fiche d'un côté (clic sur le conduit) a un choix −30° à +30°
   (au-delà de 16° : marches). Le point d'arrivée du côté monte ou descend, les suivants suivent.
4. **Rampe d'accès en option** : un bout surélevé ouvert sur une pièce n'a plus de rampe tant que la
   case « Rampe d'accès dans la pièce » (fiche du bout) n'est pas cochée (`ducts[].rampless`
   [départ, arrivée], facultatif ; pour les nouveaux conduits les deux sont sans rampe).
5. **« Outil translation » pour la hauteur** : une flèche verte au-dessus de la poignée centrale se
   glisse vers le haut ou le bas : tout le conduit suit (par 5 cm, 0 à 20 m depuis [docs/212](212-conduits-hauts.md)). Aussi ▲▼ en tête de la
   fiche et Page↑/Page↓ sans point choisi. Un point choisi garde Page↑/Page↓ pour lui seul.
6. Grilles, trous (chute), ventilateurs, culs-de-sac : déjà posés d'un clic sur le côté ou le bout
   (CONDUITS-3). « Montée/descente droite » = côté en pente continue ; une chute verticale = « Trou ».

## 3. Limites

- Le moteur garde 0,6 de pente au plus (marches) : au-delà, refus « monte trop raide » (levé au § 18 : descente seulement).
- Une pente qui traverse un mur : le trou du mur couvre la hauteur sur son épaisseur.
- Complexe n'a pas encore de conduit en pente (budget PC modeste à 100 %) : à tester dans
  « Plan : conduit de ventilation ».

## 4. Pistes

- Conduit en pente dans Complexe quand un matériau existant le permet.
- Vrai puits vertical : § 19 (R-01 y tombe) ; pour monter, un ascenseur.

## 5. CONDUITS-5b (2026-12-20) : Complexe et pied de pente

- Le conduit de l'étage de ZIA dans Complexe (`conduit-chute`) monte ses 40 cm en pente continue.
- Pied de pente : un robot est une boîte ; son avant monte alors que son arrière est encore sous le toit
  plat. Dans un conduit de 34 cm, R-01 replié (28 cm) restait coincé. Le toit est relevé de
  `pente × 40 cm` sur les 40 cm avant le bas de la pente (`SLOPE_LEAD`).
- Le toit en pente (non solide) projette son ombre comme le reste de la coque : il est dessiné dans le
  même lot fusionné, aucun objet de plus (Complexe reste à 100 % de « PC modeste »).

## 6. Suite demandée par greg (2026-12-20, 8 h)

Lots prévus, dans cet ordre :

1. **CONDUITS-6, poser et déplacer** : hauteur de départ choisie avant de tracer ; sélection de
   plusieurs points (Maj + clic, ou un côté entier) ; poignée 3 axes visible par défaut sur la
   sélection (X, Y, Z), pour déplacer un conduit entier ou une partie.
2. **CONDUITS-7, transitions douces** : entre deux pentes différentes, une suite de facettes (pas
   d'arête brutale pour le joueur ni la caméra) ; plusieurs pentes sur un même côté.
3. **CONDUITS-8, grilles** : grille de vue/lumière (déjà posée d'un clic) et grille piège qui cède quand
   R-01 roule dessus (chute ou déconnexion).
4. **CONDUITS-9, tapis** : conduit à tapis roulant (montée, descente ou plat), succession
   d'accélérations ; virages relevés vers l'intérieur.
5. **CONDUITS-10, culs-de-sac** : fermé (existe), à ventilateur (bout fermé + ventilateur), pente trop
   raide où R-01 glisse et repart en arrière.
6. Tailles : largeur et hauteur intérieures au choix (hauteur déjà réglable de 23 cm à 1,5 m).

## 7. CONDUITS-6 (2026-12-20) : poser et déplacer

- **Départ à** (outil Conduits, avant de tracer) : hauteur du premier point, du sol à 2 m ; Page↑ Page↓
  pendant le tracé règlent toujours le point suivant.
- Les nouveaux conduits n'ont **pas de rampe d'accès** à leurs bouches (`rampless: [true, true]`) :
  avant, un conduit posé en hauteur était refusé faute de place pour sa rampe. La case « Rampe d'accès
  dans la pièce » de la fiche d'un bout la remet.
- **Poignée 3 axes** (celle de l'outil Déplacer de la vue) visible dès qu'un conduit est choisi : sur sa
  poignée centrale elle déplace tout le conduit (X, Z au pas de la grille, Y par 5 cm) ; sur des points
  pris elle ne déplace qu'eux. Elle remplace la flèche verte de CONDUITS-5.
- **Maj + clic** sur un point : pris avec les autres (boules orange) ; Échap les lâche. Les voisins non
  pris suivent en travers pour que chaque côté reste selon X ou Z (`movedGroup`, duct-edit.ts).
- Schéma : `ducts[].elevation` accepte jusqu'à 2 m comme ses points (un conduit monté d'un bloc
  au-delà de 1 m était refusé par le schéma) ; assouplissement, sans migration.

## 8. CONDUITS-7 (2026-12-20) : pentes qui s'enchaînent

- Deux côtés en ligne droite qui montent ou descendent tous les deux se rejoignent au point, sans palier
  plat entre eux : une pente douce passe directement à une plus raide (un seul pli). Un palier reste
  aux bouches, aux coudes et à côté d'un côté plat.
- Le contrôle « côté trop court » ne compte plus de palier pour une pente continue.
- Piste suivante : une facette intermédiaire (pente moyenne) au pli quand l'écart de pente est grand.

## 9. CONDUITS-8 (2026-12-20) : grilles pièges

- `ducts[].openings[]` en bas avec `grate: true` (refusé jusque-là) : une **grille piège** sur le trou.
  Une trappe (porte à charnière, `floor-hatch`) bascule vers le bas, commandée par un volume qui
  déborde de 25 cm de chaque côté (`plan-duct-<id>-opening-<n>-sensor` → `-trap`, `trapGrateLinks`).
  R-01 tombe dans la pièce dessous (conduit en hauteur) ou dans le noir (déconnexion, ou conduit
  choisi), comme par un trou.
- Outil : bouton « Grille piège » sur un côté (1 m de long, `TRAP_LENGTH` : R-01 ne la franchit pas
  d'élan ; un trou de 60 cm se traverse à pleine vitesse), case « Piège » sur la ligne d'un trou.
- Poignée 3 axes : une flèche pressée sans glisser vaut un clic sur le conduit dessous.
- Grilles de vue et de lumière : la grille du toit (PL-21) reste posée par « Grille ».
- Limite : dans le noir, la porte de déconnexion est au milieu du trou ; R-01 y passe même si la grille
  ne s'ouvrait pas (elle s'ouvre toujours à son arrivée).

## 10. CONDUITS-10 (2026-12-20) : culs-de-sac

- **Pente glissante** (`ducts[].slick`, numéros de côtés, champ optionnel sans montée de schéma) : la
  montée du côté reste une rampe lisse, jamais des marches, jusqu'à 60 cm par mètre, en matériau
  physique `oily` (adhérence 0,25). La validation des rampes (room.ts) admet 60 cm par mètre pour une
  rampe glissante (adhérence ≤ celle d'un tapis arrêté), comme sous un tapis. Mesuré : à 39 cm par
  mètre, R-01 monte d'environ 54 cm puis redescend au pied ; à 26 cm par mètre il monte encore
  (l'effet commence vers 20°).
- **Cul-de-sac à ventilateur** : sur un bout « Fermé », case « Ventilateur au fond » = ventilateur
  (PL-14b) sur le dernier côté, au milieu du côté.
- **Cul-de-sac fermé** : existait (bout « Fermé », `capped`).
- Outil : case « Pente glissante » dans la fiche d'un côté qui monte ; l'option de pente affiche
  « (glissante) » au lieu de « (marches) » au-delà de 16°.

## 11. CONDUITS-9 (2026-12-20) : tapis côté par côté

- `ducts[].beltSides` (champ optionnel) : vitesse du tapis de chaque côté, sans signe (le sens reste
  celui de `belt`) ; un côté au-delà de la liste garde la vitesse du conduit, 0 = pas de tapis sur ce
  côté (ni virage relevé à ses coins). La montée d'un côté porte sa vitesse (`sideBelt`).
- Outil : « Tapis ici » dans la fiche d'un côté d'un conduit à tapis : comme le conduit, aucun, 0,5,
  0,8, 1,4 ou 2,2 m/s (accélération). Le moteur fait déjà passer R-01 d'un tapis à l'autre avec
  l'accélération du tapis (2 m/s²).
- Virages relevés : existaient (TAPIS-37) ; ils restent tant que les deux côtés du coin ont un tapis.

## 12. CONDUITS-7b (2026-12-20) : plis adoucis

- `softenDuctPoint` (floor-plan-ops) : à un point entre deux côtés en ligne droite qui montent de
  pentes différentes, deux points à 80 cm de part et d'autre (moins si les côtés sont courts, 30 cm
  au moins) reliés par la pente moyenne ; chaque pli tourne moitié moins. Recommencer adoucit encore.
- Outil : bouton « ◠ Adoucir » dans la fiche d'un tel point.
- `insertDuctPoint`, `removeDuctPoint`, `extendDuct` et `softenDuctPoint` recalent maintenant
  `slick` et `beltSides` (numéros de côtés) comme les ventilateurs et ouvertures.

## 13. CONDUITS-11 (2026-12-20) : largeur au choix

- `ducts[].width` (champ optionnel, 0,5 à 1,2 m ; absent 0,6) : intérieur, coque, rampes, trous des
  murs, trappes, ventilateurs et volumes suivent (`ductSpan(duct)` remplace les constantes HALF/OUTER
  dans chaque fonction de floor-plan-ducts.ts).
- Un embranchement ou une téléportation relie deux conduits de même largeur (refus sinon).
- Outil : « Largeur intérieure » dans la carte Style (prochain conduit ou conduit choisi :
  `setDuctWidth`). Proposées : 50, 60, 80, 100, 120 cm.
- Limite : le tracé fantôme pendant le dessin (`ductOutline`) garde la largeur de 60 cm.

## 14. CONDUITS-12 (2026-12-20) : tracer les montées en 3D, conduit suspendu, pentes sans marches

Retours de greg (2026-12-20, 15 h 25) : « si je monte le conduit en hauteur il ne faut pas créer de
support dessous », « tracer des montées et descentes dans le volume 3D », « pas besoin d'escaliers
dans un conduit », « bien placer les lumières ».

- Conduit en hauteur : son sol est une dalle de 5 cm (`DUCT_SLAB`) au lieu d'un socle jusqu'au sol.
- Pente continue : jamais de marches ; une rampe lisse jusqu'à 60 cm par mètre, `open: true`
  (plaque en pente, rien dessous). La validation des rampes admet 60 cm/m pour une rampe ouverte
  dessous (mesuré : R-01 replié et debout montent 52 cm/m).
- Lumière d'un côté en pente : courte (30 cm), à la hauteur du milieu du côté, sous le toit.
- Tracé : le point suivant se pose sur le plan de sa hauteur (le curseur reste sous la boule) ;
  **Maj tenu** : le point reste sur place et monte ou descend avec la souris, clic pour le poser ;
  fiche du tracé : hauteur du point suivant (▼ liste ▲) et pente du côté en cours, en rouge avec la
  longueur nécessaire si elle dépasse 30°.
- GIF du geste et de R-01 dans la montée : /mnt/project-files/conduits-3d/montee-3d.gif.

## 15. CONDUITS-13 (2026-12-21) : côtés propres des pentes

Retour de greg : les côtés des conduits en pente « pas bien faits du tout » dans Complexe. Parois
inclinées sans bandes ni traits cassés (encre mesurée sur leurs bords), toit d'un seul trait depuis
`SLOPE_LEAD` avant la pente (`shear.top` pour les parois au sol plat sous ce toit), sol du conduit
incliné au lieu de la rampe rayée, socle incliné dessous. Détails : docs/status/2026-12-21-conduits-13.md.

CONDUITS-13c : toit à part entre les parois (un seul trait, caché avec « Masquer les plafonds »),
parois coupées en entier par la vue en coupe, bouton « Téléporteur » direct sur les bouts.

## 16. CONDUITS-14 (2026-12-21) : grille piège dans un seul sens

`openings[].oneWay` (1 vers l'arrivée, −1 vers le départ) : capteur avant la grille du côté
piégé, minuterie de 2 s en coulisses, une seule porte de téléportation. Dans l'autre sens la grille
tient. Compte rendu : docs/status/2026-12-21-conduits-14.md.

## 17. CONDUITS-16 (2026-12-28) : lumière et sol propres

Demande de greg : « un conduit simple sans contamination de lumière non voulue ».

- **Un conduit est fermé à la lumière des pièces**, éclairé ou non : lampes, ambiance, teinte de la
  pièce, soleil et reflets s'arrêtent à sa coque. Un conduit sans lumière est noir, sauf la lueur de
  la pièce près de ses bouches et la lampe de R-01.
- **Un conduit éclairé a une lumière égale d'un bout à l'autre.** Ses bandeaux ne sont plus des
  lampes : ils donnent une lueur au conduit entier (moyenne de ses bandeaux, avec leur couleur, leur
  état et leur animation), et ne prennent plus de place parmi les lampes du niveau. Dans une pièce
  sombre, la lueur sort par les bouches et les grilles.
- **Le volume suit la pente d'un trait** (`ductShells`, room-mask.ts) : une boîte inclinée par pente
  et une sous le toit qui monte déjà (`DUCT_SLOPE_LEAD`). Avant, jusqu'à 8 marches plates : elles
  dessinaient les triangles, et chacune passait pour une bouche sur ses côtés.
- **Le sol d'un conduit en hauteur traverse les murs** comme son toit : le trou du mur descend sous la
  dalle (`holeBottom`), et la dalle va jusqu'au bord d'une bouche murale. Avant, on voyait le mur.
- Les parois n'ombrent plus le sol de leur propre conduit (contact-shadows.ts).

Un niveau enregistré avant ce lot a la nouvelle lumière tout de suite ; le nouveau sol vient à la
première modification de son plan.

## 18. CONDUITS-17 (2026-12-28) : partir d'un conduit partout, pentes à descendre

Demandes de greg : « trop de points sur le conduit, ça m'a empêché de démarrer proche d'un point »,
« ça bloque aussi l'ajout d'un conduit sur un côté proche de la fin », « permettre des conduits qui
ont un angle trop important pour être monté mais ne pas bloquer pour la descente ».

- **Un embranchement se pose partout le long d'un conduit à plat** (`joinSpots`) : sur un point en
  ligne droite, sur un coin, et jusqu'à une paroi (35 cm pour un conduit de 60 cm) de son bout. Là où
  la place manque (dans le creux d'un coin, contre une pente, un ventilateur ou une autre branche),
  la branche glisse au plus près au lieu d'être refusée.
- **Les poignées ne prennent plus le clic du côté.** Sur le conduit, une boule se saisit seulement
  quand le pointeur est dessus (8 px) ; les « + » s'effacent quand un côté est allumé.
- **« ⎇ Conduit d'ici »** (`data-duct-here="branch"`) dans la fiche d'un endroit cliqué : le tracé
  part de là, et les clics suivants le mènent.
- **Au-delà de 31° (0,6), une pente se descend seulement** (`downOnly`), jusqu'à 72° (`DUCT_SLIDE`,
  3 m par mètre). Elle est huilée d'office, sans tapis. Le tracé et la fiche du côté le disent.
  Mesuré en conduisant R-01 : il descend jusqu'au bout de 35° à 72°, et ne remonte pas.
- Le toit d'une pente raide garde la hauteur du conduit d'équerre au sol (`ductRoofShort`).

Ni champ nouveau, ni conversion : les niveaux enregistrés ne changent pas.

## 19. CONDUITS-18 (2026-12-28) : conduits tout droit vers le haut ou vers le bas

Demande de greg : « il manque la capacité de faire des conduits vers le haut ou vers le bas ».

- **Le geste.** Un clic sur une partie à plat d'un conduit y met une boule orange à deux flèches ;
  tirée vers le haut ou vers le bas, une gaine droite en sort (`pulledShaft`). Près d'un conduit
  au-dessus ou au-dessous (25 cm), ou au-delà, elle s'y raccorde. Sinon les clics suivants mènent le
  conduit de son bout (`leadShaft`) ; Échap laisse la gaine ouverte, si sa sortie est à 50 cm du sol.
- **Les boutons** « ↑ Vers le haut » et « ↓ Vers le bas » de la fiche de l'endroit font la même chose :
  un mètre vers le haut, ou jusqu'au conduit ou au sol dessous. La gaine se retire dans la même fiche.
- **La donnée** : `ducts[].openings[].shaft`, longueur en mètres, facultative. Avec `to`, la gaine
  suit le conduit qu'elle rejoint quand il change de hauteur (`ductShafts`) ; elle part avec lui.
- **En jeu**, R-01 tombe par la gaine et repart en bas ; il n'y remonte pas. Lancé à pleine vitesse,
  il peut franchir une ouverture de 60 cm en ligne droite.
- Elle restait dans son étage et partait d'une partie à plat : levé par CONDUITS-19 (§ 20).
- La lampe d'un conduit s'écarte de la gaine qui y arrive. Dans le Lab, le volume d'un conduit se
  montre par parties, plus par une grande boîte autour de tout.

## 20. CONDUITS-19 (2026-12-28) : d'un étage à l'autre, et depuis une pente

Demande de greg : « Ok pour les 3 premiers points » (un conduit vertical qui traverse plusieurs étages,
un départ depuis une partie en pente).

- **À travers les étages.** La boule orange tirée au-delà du plafond ou du sol perce les dalles
  (`withShaftHoles`) : la gaine rejoint un conduit d'un autre étage, ou arrive au ras du sol de la
  pièce au-dessus, au plafond ou plus bas dans celle du dessous. Elle ne finit jamais dans
  l'épaisseur d'une dalle, ni hors du bâtiment (`pulledShaft`). Les clics suivants mènent le conduit
  dans l'étage où elle arrive (`storeyAt`).
- **« ↓ Vers le bas »** s'arrête au premier conduit dessous, sinon au sol de la pièce, sinon à l'étage dessous.
- **La donnée** ne change pas : `openings[].to` peut nommer un conduit d'un autre étage. Un étage
  modifié seul garde ce lien ; le bâtiment entier le vérifie. Un mur, un pilier ou un conduit sur le
  chemin, à n'importe quel étage, est refusé avec sa raison.
- **Depuis une pente.** Une branche tirée du côté, « Conduit d'ici » ou une gaine creusent un **palier à
  plat** à l'endroit choisi (`src/content/duct-landing.ts`), posé avec le nouveau conduit et pas avant.
  C'est deux points de plus sur le conduit ; les deux pentes restantes gardent la même raideur, un peu
  plus forte. Vitesses de tapis, côtés huilés, ventilateurs et ouvertures restent à leur place.
- **Refusé, avec la raison** : une pente trop courte (environ 2 m pour un conduit de 60 cm), une pente
  que R-01 ne pourrait plus remonter, un conduit de 16 points, une ancienne rampe au milieu d'un côté.
- **Limite** : R-01 tombe par une gaine et n'y remonte pas.

## 21. CONDUITS-20 (2026-12-29) : la même hauteur à l'intérieur, quel que soit l'angle

Demande de greg : « que la hauteur du conduit soit similaire au conduit branché des deux côtés […] peu
importe leurs angles, il faut adapter le mesh des conduits pour que ça reste propre et léger ».

- Le toit suit le sol, à la même distance **mesurée d'équerre**. Les plis sont coupés à la bissectrice
  (`ductBend`, `src/content/room-rects.ts`), sur le sol comme sur le toit.
- Une pente tient en **cinq objets** (deux parois, un toit, un socle, un sol) quelle que soit sa raideur :
  les raccords sont dans les pièces elles-mêmes (`entities[].shear.bends`, ADR 0189, complément).
- L'ombre du conduit et la lumière de l'intérieur suivent les mêmes plis (`ductShells`).
- Un niveau déjà enregistré prend la nouvelle forme à la première modification de son plan.

## 22. CONDUITS-21 : le conduit pointé s'allume

- Pointer un conduit, même vu de dessus, l'allume en entier et montre d'où partirait une branche. Le
  tirer de côté la pose ; lâchée sur un autre conduit, elle s'y raccorde.
- Pendant un tracé, le conduit visé s'allume et le chemin pour le rejoindre se voit **avant** le clic.

## 23. CONDUITS-22 : l'aimant des murs

- Un mur pointé montre un cadre vert, là où le conduit s'y ouvrirait : au sol, dans l'axe d'un
  conduit, en face du dernier point, au milieu du mur, sinon tous les 5 cm (`src/content/duct-walls.ts`).
- « Dans un mur » choisit ce que devient ce bout : ouverture, trappe, ou trappe automatique.
- Un clic sur un mur puis « Simple ouverture » (ou double-clic) perce une ouverture sans conduit.
- L'outil Portes et trappes a le même aimant pour un passage bas.
- **Pendant un tracé**, un mur ne prend le conduit qu'à la hauteur du tracé (à 30 cm près). Pointé plus
  haut, il laisse passer le clic vers le sol derrière lui : c'est ainsi qu'on trace à travers un mur.

## 24. CONDUITS-23 : des trappes dans le conduit

- « 🔒 Trappe », à l'endroit cliqué d'un conduit : en travers, n'importe où sur une partie droite et
  plate, 8 par conduit (`ducts[].hatches`). Elle se glisse le long du conduit et s'aimante au
  milieu d'un côté ou dans l'épaisseur d'un mur traversé.
- Elle s'ouvre sur un signal, à l'approche de R-01, ou selon un **niveau d'accès** de 1 à 5. Son
  aspect, son sens et sa couleur se choisissent comme ceux d'un bout.
- Le niveau d'accès de R-01 est une mémoire du niveau, lisible et modifiable dans Orchestrer, groupe
  « Niveaux d'accès ». Un objet quelconque peut le donner (`src/content/duct-access.ts`).

## 25. CONDUITS-24 : la carte « Conduits », et les limites

Demande de greg : une carte de deux ou trois pièces avec un étage qui montre tous les types de
conduits, tous leurs raccords, les culs-de-sac et les limites. Charger → « Conduits »
(`src/content/maps/conduits.ts`) : atelier, réserve, étage, 20 conduits, un panneau au-dessus de
chaque entrée. `tests/conduits-24.test.ts` conduit R-01 dans chacun.

### Ce qui se combine

| Raccord | Dans la carte |
|---|---|
| Conduit et pièce, au sol ou en hauteur, avec ou sans marches | tous |
| À travers un mur, avec ou sans trappe | trappes, grand, tapis, réseau |
| Branche d'équerre, à plat | réseau, le plus large |
| Branche en pente, qui arrive à plat | réseau |
| Branche à tapis sur un conduit à tapis | tapis |
| L'un au-dessus de l'autre, sans se toucher (45 cm d'écart pour le petit gabarit) | pont |
| D'un étage à l'autre : pente, pente à tapis, gaine droite, descente seulement | montée, gaine, toboggan |
| Chute : trou, piège à sens unique, trou noir, dans une pièce ou un autre conduit | grille-piège-trou, trou noir |
| Cul-de-sac : fermé, ventilateur, pente huilée, téléporteur | trois sur le mur du fond |

### Ce qui n'est pas possible, et pourquoi

| Impossible | Raison | À la place |
|---|---|---|
| Joindre deux gabarits ou deux largeurs | les parois ne se raccordent pas, il resterait un trou ou une marche | une pièce entre les deux |
| Croiser un conduit à la même hauteur | chacun couperait les parois de l'autre | deux branches face à face, ou passer 45 cm au-dessus |
| Brancher sur une pente telle quelle | le côté n'est pas à plat | l'outil y creuse un palier (environ 2 m de pente) |
| Brancher contre un bout, un coude ou un ventilateur | l'ouverture mordrait dessus | s'en écarter d'une largeur |
| Arriver à une autre hauteur que le conduit rejoint | il y aurait une marche | une pente avant l'arrivée |
| Remonter une pente de plus de 31° | R-01 patine : descente seulement | allonger la pente, ou un second conduit pour remonter |
| Une pente de plus de 72° | ce n'est plus une pente | une gaine droite |
| Remonter une gaine droite | R-01 y tombe, il ne grimpe pas | un escalier, une pente ou un ascenseur |
| Trou, grille, trappe ou ventilateur sur une pente ou un coude | ces pièces sont droites et plates | les poser sur une partie plate |
| Tapis sur une pente de plus de 31° | R-01 n'y tient pas | une pente plus douce |
| Traverser une porte à battant ou coulissante | le battant se fermerait dessus | un passage sans battant, ou le mur à côté |
| Téléporteur entre deux conduits différents | le saut doit être invisible : même gabarit, largeur, aspect et lumière | leur donner le même style |
| Aspect ou gabarit qui change au milieu d'un conduit | un conduit a un seul style | une branche d'un autre aspect, du même gabarit |
| Virages arrondis | le tracé est à angle droit ; seuls les tapis tournent en courbe | un tapis courbe ou relevé |

Nombres : 24 conduits par étage (8 avant), 16 points, 8 ouvertures et 8 trappes par conduit, 20 m de haut.
Une carte graphique modeste garde l'ombre intérieure des 32 premiers morceaux de conduit, les autres
prennent la lumière de la pièce (`ductBoxesFor`) ; une carte courante en tient 72.

### Corrigé au passage

- R-01 accrochait le cadre d'une bouche en longeant la paroi, donc aussi porté par un tapis sorti d'un
  virage : le trou du mur est plus large de 9 mm de chaque côté, le cadre ne dépasse plus.
- Le volume intérieur d'un conduit n'est plus dessiné dans l'éditeur : en pente, ses marches bleues le cachaient.

## 26. CONDUITS-25 (2026-12-29) : les fortes pentes

Retours de greg après la carte « Conduits » : « un blocage à la base d'une montée trop forte dans un petit
conduit », « la caméra et/ou le robot doivent se pencher avec l'angle pour éviter de sortir du conduit »,
« les lampes style néon restent droites dans les pentes ».

- **Blocage au pied.** L'avant de R-01, levé par la pente, mettait son dos dans le toit : plus aucun
  mouvement n'était libre, même reculer. `World.backsOut` le laisse redescendre, sans jamais entrer dans un
  solide où il n'est pas déjà. En venant d'en haut, c'est le bord du toit plat du côté suivant qui
  l'arrêtait : dans un conduit étroit, la longueur dégagée au pied de la pente dépasse son point, et le toit
  de la pente couvre maintenant ce bout (`roofOver`).
- **Sortie du conduit.** Au-delà d'une marche (7 cm) de descente par pas de calcul, R-01 perdait le sol,
  volait, et traversait le toit. `World.settle` le garde sur une rampe à toute vitesse.
- **Vue et corps.** L'œil replié suit la pente quel que soit son angle (la limite était de 60 cm par mètre),
  la coque se penche autant que les chenilles (`World.lying`), et le toit en pente arrête la caméra de dehors
  (`roofCameraBoxes`).
- **Lampes.** Sur une pente, la bande lumineuse est au milieu de la pente, le long de son toit : champ
  facultatif `lean` de l'éclairage, en radians.
- **Vu d'en bas**, le haut d'un conduit qui monte à l'étage était coupé avec l'étage : `cutAbove` va
  maintenant jusqu'au haut du conduit où se trouve R-01.
- Carte « Conduits » : le toboggan descend de 3,16 m sur 3,7 m (environ 40°).

Les pentes ne changent pas : jusqu'à 31° dans les deux sens, au-delà en descente seulement. Dans un niveau
enregistré, les corrections du moteur jouent tout de suite ; le toit et les lampes, à la première
modification de son plan. Essais : `conduits-25.test.ts`.

## 27. CONDUITS-26 (2026-12-29) : le conduit se voit pendant qu'on le trace

Retour de greg : « il manque le tracé au survol encore une fois, et ça n'affiche rien que des points quand
[on crée] un conduit avec angles », « je n'arrive pas non plus à faire une branche sur un conduit en hauteur ».

- **Cause.** Le bouton « Traits » de la vue (retenu d'une visite à l'autre) cachait aussi ce que dessine
  l'outil ouvert : tracé, surlignage, lieu d'une branche. Seules les boules restaient. `View.setGuides(…, tool)`
  distingue maintenant ce qu'un outil dessine, toujours montré, des traits d'aide du niveau. Vaut pour tous
  les outils de Construire (tuyaux, lignes, tapis, pièces).
- **Volume plein.** `ductGhost` (duct-glow.ts) dessine le conduit en surfaces, arêtes en bandes de 5 cm : dès
  le survol du sol (une boîte à sa taille), entre les clics, après un clic refusé, pendant qu'on tire ou
  déplace un conduit. En hauteur, des poteaux et une bande au sol montrent sa place. En rouge, avec la
  raison, là où un clic serait refusé.
- **Branche en deux clics.** Un endroit d'un conduit cliqué, puis le sol : la branche en part, à la hauteur
  du conduit, montrée avant le clic (comme « Conduit d'ici »). Un bout choisi montre de même la suite.
- **Par-dessus un autre conduit.** Une branche tirée ou un tracé en hauteur ne plonge plus dans un conduit
  plus bas quand la pente serait impossible : il passe au-dessus. S'il y a la place d'une pente, il s'y
  raccorde comme avant, et l'aperçu la montre.

Essais : `conduits-26.test.ts`, `tests/e2e/conduits-26.spec.ts` (« Traits » éteint). Diagnostics :
`data-duct-ghost`, `data-guide-fills`.

## 28. CONDUITS-27 (2026-12-31) : le tapis roulant, facile à trouver

Retour de greg : « dans les conduits, je ne vois pas où régler l'ajout de tapis roulant ». Le réglage
n'existait que dans la fiche d'un conduit déjà choisi, tout en bas. Puis : « pouvoir changer ce réglage depuis
l'inspecteur, pour le conduit sélectionné, de façon simple ».

- **« Tapis roulant » dans « Ajouter ici »** (`data-duct-here="belt"`), avec Trappe, Trou et Ventilateur : le
  tapis va dans tout le conduit, vers l'arrivée ; un second clic le retire. Sur un côté mis à « aucun », il y
  revient. Grisé sur une pente au-delà de 31°.
- **Section « Tapis roulant » de l'inspecteur** (`src/apps/duct-belt-card.ts`), toujours visible sous « Ici » : le
  sens (Aucun, Vers l'arrivée, Vers le départ) et la vitesse (Lent, Normal, Rapide) en boutons, puis « Tapis
  ici » pour le côté cliqué, l'aspect et les virages.
- **La même section avec l'outil Sélection** : un clic sur un conduit, ou sur son tapis (`planElementOf` connaît
  `belt`, `curve` et `bank`), la montre en tête de sa fiche. Le tapis retiré, le conduit reste choisi.
- **Dans « Style des prochains conduits »** (`data-duct-next-belt`) : les mêmes boutons. Le
  conduit suivant est posé avec, virages en courbe. « Garder pour les prochains » reprend aussi le tapis du
  conduit choisi, avec son aspect. Une branche garde le style de son conduit : sans tapis au départ.

Essai : `tests/e2e/conduits-27.spec.ts`.

## 29. CONDUITS-28 (2027-01-01) : une seule gaine vue de dehors

Retour de greg : « apparence extérieure des conduits de ventilation trop découpée (sol, mur, plafond) ». Trois
causes, toutes de dessin ; la pose et le nombre d'objets ne changent pas.

- **Un trait noir entre la paroi et le dessous, dans les pentes.** La paroi s'arrêtait au sol du conduit, et la dalle
  de 5 cm dépassait dessous. Les parois descendent maintenant jusque sous la dalle (`wallFoot`), qui tient entre
  elles comme le toit. Au sol, et sur le sol d'un étage, elles s'arrêtent au sol.
- **Un trait vertical à chaque changement de pente.** Une paroi inclinée ne voyait pas la paroi à plat qui la prolonge
  (`rimOf`, `slanted`, `shearEnds`). Seuls les vrais bouts et coins gardent leur trait.
- **Un motif décalé au pli** (briques, pierre, tôle). Il pend maintenant du dessus de la gaine (`hung`, patches.ts), à
  plat comme en pente.
- Un conduit en hauteur a aussi son trait de contour dessous, comme au sol (`FacePatch.base`).

Un niveau enregistré prend les parois prolongées à la première modification de son plan ; les traits et le motif,
tout de suite. Essai : `tests/conduits-28.test.ts`.

## 30. CONDUITS-29 (2027-01-01) : une tôle de gaine

Retour de greg sur l'image du § 29 : « conduit métal très moche comme ça ». La tôle ondulée serrée faisait penser à
un conteneur, et le dessous était noir. Il a choisi, parmi trois tôles montrées sur la même vue, la plus unie.

- **Matériau « Tôle de gaine »** (`duct-sheet`, `procedural.ts`) : tôle lisse, une bride tous les 1,20 m. Murs, toit
  et dessous de l'alu brossé, de la tôle galvanisée et de la tôle peinte la partagent, chacun avec sa teinte.
  L'inox, la rouille, la pierre et la brique gardent leur matériau.
- **Les brides font le tour** : sur le dessus et le dessous d'une boîte plus longue selon z, le motif tourne d'un
  quart (`turned`, patches.ts).
- **Le dessous se lit** : sa normale penche (`UNDERSIDE`), il prend un peu de la lumière de la pièce au lieu de celle
  du sol seul. Rien de plus par image.

Un niveau enregistré prend la nouvelle tôle à la première modification de son plan. Essai : `tests/conduits-29.test.ts`.

## 31. CONDUITS-30 (2027-01-01) : plus de blocage au pied d'une pente

Retour de greg sur la pente huilée de la carte « Conduits » : sans boost, R-01 redescend et ressort ; avec le boost,
il monte plus haut, puis reste bloqué à la jonction avec le plat.

- **Cause.** La pente commence au ras de la bouche. L'avant de R-01 encore sur la pente levait toute sa boîte de
  collision, dont l'arrière, déjà sous le cadre de la bouche, touchait ce cadre. À pleine vitesse, il le passait d'un
  pas à l'aller, puis restait coincé au retour, quoi que fasse le joueur.
- **Correction** (`World.hits`, `rampUnder` de terrain.ts) : replié sur une rampe, R-01 est couché le long d'elle. Ce
  qui est au-dessus de lui se compare à la hauteur de la rampe à cet endroit, et non à celle de son avant.
- **Effet à connaître** : une pente collée à une bouche dans un mur, que R-01 refusait sans raison visible, se monte
  maintenant normalement si elle n'est ni huilée ni trop raide.

Rien à refaire dans les niveaux. Essai : `tests/conduits-30.test.ts`.

## 32. CONDUITS-31 (2027-01-01) : des collisions au plus près des pentes

Retour de greg : il avait la place de passer sous un conduit en pente, mais un mur invisible l'arrêtait ; et sur le toit
d'un conduit, il passait à travers dès la pente.

- **Causes.** Une paroi inclinée bloquait comme la grande boîte qui la contient. Le toit d'une pente n'avait, lui,
  aucune collision.
- **Parois** : `slantSlices` (slant-bodies.ts) remplace la grande boîte par une rangée de petites qui suivent la pente
  (un pas de 12 cm, 40 au plus). On passe dessous dès que la hauteur y est.
- **Toits et fonds** : dehors, le toit d'une pente est un sol qui monte avec elle (`roofGround`), et son fond un
  plafond. Dedans, R-01 ne les voit pas : rien n'y change, ni la hauteur libre ni les sauts (`World.underRoof`).
- **Un toit de plus de 31°** ne se monte pas ; R-01 y glisse sans passer au travers.
- **Tapis** : celui d'une pente n'entraîne que ce qui est posé dessus. Il portait aussi R-01 roulant sur le toit du
  conduit.

Calculé au départ du niveau : rien à refaire dans les niveaux enregistrés. Essai : `tests/conduits-31.test.ts`.

## 33. CONDUITS-32 (2027-01-01) : câbles et tuyaux au plafond, d'un seul tenant

Demande de greg : « au plafond ou sur le côté et sans coupures de continuité ».

- Les câbles et tuyaux d'un conduit étaient des boîtes au pied des murs, coupées à chaque virage et absentes des pentes.
  Ce sont maintenant des tracés du niveau (docs/55), faits par le plan : `src/content/duct-tubes.ts`.
- **Place** : au ras du plafond, trois câbles le long d'une paroi, deux tuyaux le long de l'autre. R-01 passe dessous,
  ils ne bloquent rien.
- **Continuité** : un même câble va d'un bout à l'autre, par les virages et les pentes. Dans une branche, il rejoint le
  même câble du conduit principal (un té pour les tuyaux). Aux bouts, il rentre dans le toit.
- **Poids** : plus aucun objet pour eux, et un seul maillage pour tous ceux du niveau. Un niveau a 128 tracés au plus,
  ceux de l'auteur d'abord ; à court, chaque conduit garde un câble et un tuyau avant qu'un autre en ait plusieurs.
- **Réglage** : toujours « Intérieur » dans la fiche du conduit. Ils n'apparaissent pas dans la liste des tracés.
- La carte « Conduits » en montre dans le réseau, sa branche et sa branche en pente.

Un niveau enregistré les prend à la première modification de son plan. Essai : `tests/conduits-32.test.ts`.
