# Nouveaux assets low poly : bureau, technique, signalétique

Date : 2026-12-03. Complète [docs/21](21-assets-a-prevoir.md), qui reste la liste de référence par famille et par priorité. Ce document suit la liste demandée par le concepteur pour étoffer le kit, et l’avancement de chaque lot de modèles jusqu’à leur validation.

Règles : celles de docs/21 et de l’[ADR 0045](adr/0045-faces-cachees-du-kit.md). Modèle procédural dans `src/rendering/kit/assets.ts`, entrée de catalogue dans `src/content/asset-kit.ts`, au plus 600 triangles livrés, avant de l’objet en +Z, aucune face superposée visible, le modèle reste dans la boîte de l’entité à toutes les tailles (tests `kit-geometry`, `asset-kit`, `rotation`, `kit-pack`). Un indice porté par un modèle (heure d’une pointeuse, casier vide, crochet sans clé) est en géométrie, jamais dans une texture qu’un mode économique pourrait réduire.

Légende — **État** : ✅ validé par le concepteur · 🟡 construit, en revue · ⬜ à créer. **Mécanique** : contrat moteur existant que le modèle peut représenter, ou « à créer ».

## Lot 1 : validé

Page de revue : [Nouveaux modèles, lot 1](https://claude.ai/artifact/35V9aHv9hhqjULY5PkzYqG) (verdicts dans la collection `verdicts-decor-1`). Validé le 2026-12-03 : onze verdicts « OK », sans remarque ([compte rendu](reviews/2026-12-03-lot-1-nouveaux-modeles.json)). Triangles : ceux que reçoit la carte graphique à la taille du catalogue, après retrait des faces cachées.

| Asset (id) | Taille (m) | Triangles | Mécanique | Usage en énigme | État |
|---|---|---|---|---|---|
| Pointeuse (`time-clock`) | 0,30 × 0,40 × 0,18 | 104 | décor | Cadran arrêté à 7 h 20, une carte dans la fente du haut | ✅ |
| Casier de cartes de pointage (`timecard-rack`) | 0,36 × 0,60 × 0,06 | 146 | décor | Dix poches numérotables, deux vides, une carte rose qui se distingue | ✅ |
| Poste radio à ondes courtes (`shortwave-radio`) | 0,42 × 0,26 × 0,20 | 134 | décor | Cadran de fréquence avec son aiguille rouge | ✅ |
| Magnétophone à cassette (`cassette-recorder`) | 0,30 × 0,09 × 0,20 | 128 | objet (`item`) | Cassette visible, touche lecture enfoncée, voyant d’enregistrement | ✅ |
| Dictaphone (`dictaphone`) | 0,06 × 0,022 × 0,12 | 62 | objet (`item`) | Petit objet à trouver et rapporter | ✅ |
| Boîte à clés murale (`key-cabinet`) | 0,40 × 0,45 × 0,08 | 296 | décor | Douze crochets étiquetés, huit clés à étiquette de couleur, quatre crochets vides | ✅ |
| Manomètre à aiguille (`pressure-gauge`) | 0,16 × 0,22 × 0,08 | 154 | décor | Cadran gradué, zone rouge, aiguille dans la zone sûre | ✅ |
| Radiateur en fonte (`cast-iron-radiator`) | 0,80 × 0,60 × 0,16 | 268 | décor | Éléments arrondis (un tous les 8 cm environ), tuyau qui entre dans le sol | ✅ |
| Climatiseur mural (`wall-ac`) | 0,80 × 0,28 × 0,22 | 32 | décor | Placé à 2 m par le Studio ; afficheur | ✅ |
| Bande de marquage au sol (`floor-tape`) | 1,20 × 0,004 × 0,08 | 38 | décor | Chevrons à 45° dans la couleur de l’entité ; le robot roule dessus (non solide) | ✅ |
| Arrêt d’urgence sous capot (`emergency-stop`) | 0,16 × 0,24 × 0,20 | 124 | interrupteur, compteur, bouton temporisé, bouton à crans | Tête rouge = voyant : elle s’allume quand le mécanisme est actif ; capot transparent relevé | ✅ |

Total du lot : 1 486 triangles, 135 en moyenne. Trois modèles dépassent le seuil « lourd » de la page de revue (150) : boîte à clés, radiateur, manomètre ; tous restent sous la moitié du budget.

Placement dans le Studio : pointeuse, casier, boîte à clés, manomètre, climatiseur et arrêt d’urgence se posent au mur ; la bande au sol n’est pas solide, comme le tapis.

Limites du lot 1 :

- Le contenu des indices est figé dans la géométrie : heure de la pointeuse, poches vides du casier, crochets vides de la boîte à clés, position de l’aiguille du manomètre. Les rendre réglables par entité demande un paramètre de modèle (variante) que le kit n’a pas encore (même limite que la plante, docs/STATUS).
- L’aiguille du manomètre ne suit aucun signal. La piloter par un nombre ([docs/35](35-signaux-crans-et-nombres.md)) est un mécanisme à créer.
- La boîte à clés n’a pas de porte ; les clés ne sont pas des objets saisissables séparés.
- Le poste radio, le magnétophone et le dictaphone ne jouent aucun son : l’audio en jeu est à créer (docs/21 § 5 et § 9).
- Aucun de ces modèles n’est encore utilisé dans une salle livrée ni dans une scène du Lab.

## Lot 2 : validé

Choisis par le concepteur le 2026-12-03 dans une liste complémentaire. Premier passage : [Nouveaux modèles, lot 2](https://claude.ai/artifact/2icEpu8raTTc8PPrAUgoJA) (collection `verdicts-decor-2`) ; 18 « OK », 6 à retravailler, 1 à refaire, 1 à retirer ; verdicts, notes et réponses dans [docs/reviews/2026-12-03-lot-2-nouveaux-modeles.json](reviews/2026-12-03-lot-2-nouveaux-modeles.json). Second passage sur les sept modèles repris : [Lot 2 — second passage](https://claude.ai/artifact/2e5AUw7W3ppCw9yC8VfQMb) (collection `verdicts-decor-2b`), qui montre l’ancienne forme à côté de la nouvelle.

Second passage : 5 « OK » (ventilateur, panneau à outils, chariot de soudure, gravats, globe), le réveil sans ses pieds, le téléphone à cadran retiré ([compte rendu](reviews/2026-12-03-lot-2-second-passage.json)). Le réveil repris est revu dans la page du lot 3.

La boîte à lunch (`lunch-box`) et le téléphone à cadran (`rotary-phone`) sont retirés du kit à la demande du concepteur. Ils n’ont jamais été livrés sur `main` ni posés dans une salle : aucune migration de schéma.

| Asset (id) | Taille (m) | Triangles | Mécanique | Usage en énigme | État |
|---|---|---|---|---|---|
| Corbeille à courrier (`letter-tray`) | 0,34 × 0,24 × 0,26 | 100 | décor | Trois étages, celui du milieu vide | ✅ |
| Lampe d’architecte à pince (`architect-lamp`) | 0,35 × 0,75 × 0,25 | 146 | décor | Pince en C, deux bras, abat-jour conique | ✅ |
| Tableau de disjoncteurs (`breaker-panel`) | 0,40 × 0,50 × 0,10 | 180 | décor | Douze disjoncteurs, un déclenché (manette basse) | ✅ |
| Compteur électrique (`electric-meter`) | 0,20 × 0,32 × 0,12 | 120 | décor | Index 04172 en chiffres à sept segments, repère du disque | ✅ |
| Boîte de dérivation (`junction-box`) | 0,20 × 0,30 × 0,08 | 136 | décor | Trois câbles de couleur qui descendent | ✅ |
| Ventilateur sur pied (`pedestal-fan`) | 0,45 × 1,30 × 0,35 | 186 | décor | Sans grille ; grande hélice à trois pales inclinées | ✅ |
| Extracteur d’air (`extractor-fan`) | 0,30 × 0,30 × 0,10 | 128 | décor | Platine murale, cinq lames | ✅ |
| Plaque d’égout (`manhole-cover`) | 0,70 × 0,03 × 0,70 | 66 | décor | À plat, non solide ; deux trous de levage | ✅ |
| Grille de caniveau (`drain-grate`) | 0,60 × 0,02 × 0,25 | 34 | décor | À plat, non solide ; barreaux selon la longueur | ✅ |
| Étau (`bench-vise`) | 0,22 × 0,18 × 0,30 | 144 | décor | Mâchoires ouvertes, vis et levier | ✅ |
| Panneau à outils (`tool-pegboard`) | 1,00 × 0,60 × 0,05 | 366 | décor | Marteau, trois pinces, quatre clés mixtes, trois tournevis, clé à molette | ✅ |
| Marteau (`hammer`) | 0,30 × 0,035 × 0,11 | 62 | objet (`item`) | | ✅ |
| Clé à molette (`adjustable-wrench`) | 0,25 × 0,02 × 0,07 | 52 | objet (`item`) | | ✅ |
| Tournevis (`screwdriver`) | 0,20 × 0,025 × 0,025 | 64 | objet (`item`) | | ✅ |
| Diable (`hand-truck`) | 0,50 × 1,20 × 0,45 | 176 | décor | | ✅ |
| Chariot de soudure (`welding-cart`) | 0,50 × 1,10 × 0,60 | 476 | décor | Tuyaux des bouteilles regroupés, tuyau enroulé au sol jusqu’au chalumeau posé | ✅ |
| Câbles pendants (`hanging-cables`) | 0,60 × 0,80 × 0,30 | 116 | décor | Placés au plafond (centre à 2 m), non solides ; cuivre à nu au bout de trois câbles | ✅ |
| Dalle de plafond tombée (`fallen-ceiling-tile`) | 0,60 × 0,03 × 0,60 | 54 | décor | Cassée en deux, à plat, non solide | ✅ |
| Tas de gravats (`rubble-pile`) | 0,60 × 0,30 × 0,50 | 140 | décor | Deux monticules, blocs basculés, dalle appuyée, fers à béton | ✅ |
| Réveil mécanique (`alarm-clock`) | 0,12 × 0,14 × 0,06 | 112 | objet (`item`) | Aiguilles arrêtées à 4 h 50 ; sans pieds | ✅ |
| Thermos (`thermos`) | 0,09 × 0,30 × 0,09 | 148 | objet (`item`) | | ✅ |
| Radio-cassette portable (`boombox`) | 0,50 × 0,25 × 0,14 | 202 | décor | Deux haut-parleurs, platine cassette | ✅ |
| Jeu de cartes étalé (`playing-cards`) | 0,40 × 0,012 × 0,18 | 38 | décor | Quatre cartes face visible (couleurs rouge et noire), paquet retourné ; non solide | ✅ |
| Globe terrestre (`desk-globe`) | 0,30 × 0,45 × 0,30 | 208 | décor | Sphère à facettes inclinée à 23,5°, continents peints, demi-méridien | ✅ |

Total du lot : 3 454 triangles pour vingt-quatre modèles, 144 en moyenne ; le plus lourd est le chariot de soudure (476, sous le budget de 600), qui porte son tuyau enroulé et le chalumeau.

Placement dans le Studio : disjoncteurs, compteur, boîte de dérivation, extracteur et panneau à outils se posent au mur ; les câbles pendants au plafond ; la plaque d’égout, la grille, la dalle tombée et les cartes ne bloquent pas le robot.

Limites du lot 2 :

- Comme au lot 1, les indices sont figés dans la géométrie : index du compteur, disjoncteur déclenché, heure du réveil, cartes visibles.
- Le tableau de disjoncteurs n’est pas un mécanisme : ses manettes ne commandent rien.
- Le panneau à outils est complet et ses outils font partie du décor : ils ne se décrochent pas (le marteau, la clé à molette et le tournevis saisissables sont des modèles à part).
- L’hélice du ventilateur ne tourne pas.
- Le globe ne tourne pas ; ses continents sont schématiques (une facette par lettre d’une carte 10 × 6) et ne servent pas de carte.

## Lot 3 : validé

Pris le 2026-12-03 dans la liste du concepteur (section suivante) : tout ce qui ne demande aucune mécanique nouvelle. Page de revue : [Nouveaux modèles, lot 3](https://claude.ai/artifact/7mm8o3Z4fVwGbR8ngmfd4f) (verdicts dans la collection `verdicts-decor-3`) ; le réveil repris du lot 2 y figure aussi.

Premier passage : 20 « OK » (dont le réveil, qui clôt le lot 2), 5 à reprendre, 3 à retirer ; verdicts, notes et réponses dans [docs/reviews/2026-12-03-lot-3-nouveaux-modeles.json](reviews/2026-12-03-lot-3-nouveaux-modeles.json). Second passage sur les cinq modèles repris : [Lot 3 — second passage](https://claude.ai/artifact/2FtWncwhfSdSJY4Qmg2BJW) (collection `verdicts-decor-3b`), ancienne forme à côté de la nouvelle.

Le bidon (`plastic-drum`), la paire de bottes (`rubber-boots`) et le sac de couchage (`sleeping-bag`) sont retirés du kit à la demande du concepteur ; jamais livrés sur `main` : aucune migration.

Second passage : coude, extincteur, cible et chariot de ménage « OK » ; le badge d’accès (`access-badge`) est retiré à son tour ([compte rendu](reviews/2026-12-03-lot-3-second-passage.json)).

| Asset (id) | Taille (m) | Triangles | Mécanique | Usage en énigme | État |
|---|---|---|---|---|---|
| Coude de conduite (`pipe-elbow`) | 0,60 × 0,60 × 0,30 | 104 | décor | Raccorde les conduites droite verticale et horizontale ; un seul tuyau plié par deux onglets à 45°, colliers aux deux bouts | ✅ |
| Té de conduite (`pipe-tee`) | 0,90 × 0,60 × 0,30 | 144 | décor | Piquage vers le bas au milieu | ✅ |
| Bride de conduite (`pipe-flange`) | 0,20 × 0,36 × 0,36 | 208 | décor | Deux brides, joint noir, six boulons ; sur une conduite horizontale | ✅ |
| Extincteur (`fire-extinguisher`) | 0,18 × 0,55 × 0,16 | 200 | objet (`item`) | Étiquette, manomètre, goupille jaune ; poignée et levier sur la tête, tuyau collé à la bouteille jusqu’à la lance | ✅ |
| Jerrican (`jerrycan`) | 0,36 × 0,46 × 0,17 | 116 | bloc poussable, objet | Croix emboutie des deux côtés, poignée à trois barres | ✅ |
| Bouteille de gaz (`gas-bottle`) | 0,30 × 0,60 × 0,30 | 206 | bloc poussable | Collerette de protection percée, robinet, étiquette | ✅ |
| Poteaux et chaîne (`chain-posts`) | 1,20 × 0,90 × 0,30 | 256 | décor | Chaîne rouge et blanche qui pend entre deux poteaux | ✅ |
| Barrière de chantier (`site-barrier`) | 1,50 × 1,00 × 0,45 | 116 | décor | Deux lisses rayées rouge et blanc sur les deux faces | ✅ |
| Bloc de secours « sortie » (`exit-sign`) | 0,36 × 0,14 × 0,08 | 43 | voyant (`lamp`) | Mural ; diffuseur vert allumé par un signal, homme qui court, porte, flèche | ✅ |
| Gyrophare (`rotating-beacon`) | 0,16 × 0,20 × 0,16 | 88 | voyant (`lamp`) | Dôme orange allumé par un signal (il ne tourne pas) | ✅ |
| Veilleuse au sol (`floor-nightlight`) | 0,18 × 0,02 × 0,18 | 60 | voyant (`lamp`) | Encastrée, non solide ; verre allumé par un signal | ✅ |
| Photo instantanée (`instant-photo`) | 0,088 × 0,006 × 0,11 | 22 | objet (`item`) | Paysage avec une porte sombre, légende ; non solide | ✅ |
| Post-it (`sticky-note`) | 0,076 × 0,004 × 0,076 | 19 | objet (`item`) | Trois lignes écrites, coin relevé ; non solide | ✅ |
| Calendrier mural (`wall-calendar`) | 0,30 × 0,45 × 0,02 | 66 | décor | Mural ; un jour entouré en rouge (3e ligne, 5e colonne) | ✅ |
| Planning à fiches (`planning-board`) | 0,90 × 0,60 × 0,04 | 122 | décor | Mural ; huit colonnes, dix lignes, fiches de cinq couleurs | ✅ |
| Échiquier (`chessboard`) | 0,40 × 0,10 × 0,40 | 358 | décor | Partie en cours : onze pièces (Blancs Rg1 Dh5 Te1 f2 g2 ; Noirs Rg8 Tf8 Fe7 Cc6 g7 h7) | ✅ |
| Cible de fléchettes (`dartboard`) | 0,45 × 0,45 × 0,18 | 306 | décor | Murale ; vingt secteurs, doubles et triples, trois fléchettes plantées qui sortent de 14 cm | ✅ |
| Parapluie (`umbrella`) | 0,10 × 0,85 × 0,10 | 120 | objet (`item`) | Fermé, debout sur sa pointe, poignée en crosse | ✅ |
| Sac à dos (`backpack`) | 0,32 × 0,45 × 0,20 | 120 | objet (`item`) | Rabat à deux boucles, poche avant, bretelles au dos | ✅ |
| Lit de camp (`camp-bed`) | 1,90 × 0,42 × 0,75 | 128 | décor | Toile sur pieds en X, oreiller, couverture pliée | ✅ |
| Seau et serpillière (`mop-bucket`) | 0,40 × 1,20 × 0,35 | 134 | bloc poussable | Eau sale, anse, balai appuyé | ✅ |
| Chariot de ménage (`cleaning-cart`) | 0,90 × 1,00 × 0,50 | 302 | bloc poussable | Poubelle rigide accrochée au côté, planche sur le dessus, vaporisateurs, seau | ✅ |
| Escabeau (`stepladder`) | 0,50 × 1,20 × 0,70 | 120 | décor | Trois marches, entretoises | ✅ |

Total du lot : 3 358 triangles pour vingt-trois modèles, 146 en moyenne ; le plus lourd est l’échiquier (358).

Placement dans le Studio : bloc de secours, calendrier, planning et cible se posent au mur ; la veilleuse, la photo et le post-it ne bloquent pas le robot.

Nouveaux outils de construction : `Mesher.tube` (cylindre entre deux points quelconques : manche, crosse, tuyau), `Mesher.loft` (volume convexe entre deux anneaux : tronçons à onglets du coude) et le module `src/rendering/kit/parts.ts` (palette, `fitted`, `rod`, `flatQuad`, `tri`) partagé par `assets.ts` et le fichier du lot, `src/rendering/kit/assets-decor-3.ts`.

Limites du lot 3 :

- Indices figés dans la géométrie : jour entouré, fiches du planning, position d’échecs, photo, lignes du post-it. Les rendre réglables demande une variante par entité.
- Le gyrophare ne tourne pas ; le bloc de secours, le gyrophare et la veilleuse n’éclairent pas la salle (voyants, pas lumières).
- Les fléchettes ne se retirent pas ; le planning n’est pas un mécanisme d’ordre.
- Écrits illisibles : le texte du post-it, du badge et de la photo est figuré par des traits.

## Lot 4 : validé

Pris le 2026-12-03 dans les pistes proposées au concepteur (section « Pistes ») : ceux d’avant, supports d’indices, labo photo, échelle du robot ; aucune mécanique nouvelle. Page de revue : [Nouveaux modèles, lot 4](https://claude.ai/artifact/S2mjVGUrUhnriUjd2njD4m) (verdicts dans la collection `verdicts-decor-4`) ; vingt « OK » au premier passage ([compte rendu](reviews/2026-12-03-lot-4-nouveaux-modeles.json)).

| Asset (id) | Taille (m) | Triangles | Mécanique | Usage en énigme | État |
|---|---|---|---|---|---|
| Carcasse de robot (`old-robot`) | 0,50 × 0,42 × 0,45 | 262 | bloc poussable | Robot d’avant éteint : chenilles, trappe ouverte et fils, tête affaissée, un bras arraché | ✅ |
| Station de recharge (`charging-dock`) | 0,50 × 0,24 × 0,35 | 66 | voyant (`lamp`) | Socle à deux rails de contact, tour avec voyant de charge et éclair | ✅ |
| Bras robotisé d’atelier (`robot-arm`) | 0,60 × 1,20 × 0,50 | 236 | décor | Figé en plein geste : socle, tourelle, bras, avant-bras, pince à deux doigts | ✅ |
| Bac de pièces détachées (`parts-bin`) | 0,50 × 0,25 × 0,35 | 212 | bloc poussable | Engrenages, moteur, carte électronique, boulons ; étiquette vierge en façade | ✅ |
| Plan d’évacuation (`evacuation-plan`) | 0,60 × 0,42 × 0,02 | 84 | décor | Mural ; cinq salles autour d’un couloir, « vous êtes ici », itinéraire vert vers la sortie, légende | ✅ |
| Plaque de salle (`room-plate`) | 0,30 × 0,12 × 0,02 | 43 | décor | Murale ; pictogramme de fiole, numéro 107 en sept segments | ✅ |
| Flèche au sol (`floor-arrow`) | 0,60 × 0,004 × 0,30 | 42 | décor | Peinte, non solide ; deux tirets de queue | ✅ |
| Machine à écrire (`typewriter`) | 0,45 × 0,20 × 0,38 | 232 | décor | Rangées de touches en gradins, barre d’espace, rouleau, feuille tapée, levier de retour | ✅ |
| Tampon et encreur (`rubber-stamp`) | 0,12 × 0,10 × 0,08 | 88 | objet (`item`) | Tampon debout sur son caoutchouc, encreur ouvert | ✅ |
| Pile de dossiers (`file-stack`) | 0,32 × 0,18 × 0,25 | 114 | décor | Six chemises de travers, feuilles qui dépassent, étiquette, élastique | ✅ |
| Tableau d’enquête (`investigation-board`) | 1,00 × 0,70 × 0,04 | 160 | décor | Mural ; trois photos, deux notes, une carte entourée, six fils rouges entre les punaises | ✅ |
| Table à dessin (`drafting-table`) | 1,20 × 1,00 × 0,80 | 134 | décor | Plateau incliné, plan bleu tracé en blanc, règle parallèle, crayon | ✅ |
| Agrandisseur photo (`photo-enlarger`) | 0,40 × 0,90 × 0,50 | 206 | décor | Colonne, tête, soufflet plissé, objectif, filtre rouge ; margeur jaune avec une feuille | ✅ |
| Bacs de développement (`developing-trays`) | 0,90 × 0,06 × 0,35 | 224 | décor | Révélateur, arrêt, fixateur ; un tirage qui trempe, deux pinces | ✅ |
| Fil de séchage et tirages (`drying-line`) | 1,20 × 0,35 × 0,06 | 172 | décor | Mural ; quatre tirages pincés : paysage à la porte, cercle, grille, tirage sous-exposé | ✅ |
| Lampe inactinique (`safelight`) | 0,18 × 0,18 × 0,12 | 84 | voyant (`lamp`) | Murale ; vitre rouge en retrait dans sa lunette, étrier | ✅ |
| Rétroprojecteur (`overhead-projector`) | 0,40 × 0,60 × 0,40 | 114 | voyant (`lamp`) | La vitre s’allume sur signal ; colonne, molette, tête à miroir. Ne projette rien (docs/27) | ✅ |
| Passe-câbles au sol (`cable-protector`) | 0,90 × 0,06 × 0,30 | 96 | décor | Non solide : le robot passe dessus ; chevrons jaunes, deux câbles | ✅ |
| Pile de livres (`book-stack`) | 0,30 × 0,26 × 0,22 | 248 | bloc poussable | Six livres de travers : plats, dos, bloc de pages en retrait | ✅ |
| Trappe de visite (`wall-hatch`) | 0,40 × 0,40 × 0,04 | 139 | décor | Murale, à hauteur du robot ; deux serrures quart de tour, charnières, pictogramme de danger, étiquette | ✅ |

Total du lot : 2 956 triangles pour vingt modèles, 148 en moyenne ; le plus lourd est la carcasse de robot (262).

Placement dans le Studio : plan d’évacuation, plaque de salle, tableau d’enquête, fil de séchage, lampe inactinique et trappe se posent au mur ; la flèche et le passe-câbles ne bloquent pas le robot.

Règle reprise de la revue du lot 3 : tout ce qui est posé à plat (feuilles, étiquette, tirage dans son bac) est une plaque fine posée sur son support, jamais une feuille qui flotte au-dessus. Les impressions murales restent des faces à `skin` de leur support.

Limites du lot 4 :

- Indices figés dans la géométrie : plan d’évacuation, numéro de salle, tableau d’enquête, plan de la table à dessin, tirages. Les rendre réglables demande une variante par entité.
- Le rétroprojecteur et l’agrandisseur ne projettent rien : il faudra le moteur optique (docs/27, lots O).
- Le passe-câbles est un décor plat : le robot ne monte pas dessus, il le traverse.
- Le bras robotisé est figé.

## Lot 5 : électrique et technique, validé, quatre modèles repris (second passage)

Demandé par le concepteur le 2026-12-03 (« un lot sur le thème électrique / technique ») ; aucune mécanique nouvelle. Reprend de la liste du concepteur le transformateur, le rack de cartes et la carte seule, le poste à souder, la loupe, le multimètre, le lecteur à bandes, la pompe, le compresseur et la chaudière ; de la liste des pistes, l’oscilloscope. Page de revue : [Nouveaux modèles, lot 5](https://claude.ai/artifact/XXgF3K8iK4cCftsbxYcRWo) (verdicts dans la collection `verdicts-decor-5`).

Premier passage : 14 « OK », 4 à reprendre, 2 à retirer (armoire électrique ouverte, platine d’essai, jamais livrées sur `main` : pas de migration) ; verdicts, notes et réponses dans [docs/reviews/2026-12-03-lot-5-nouveaux-modeles.json](reviews/2026-12-03-lot-5-nouveaux-modeles.json). Second passage sur les quatre modèles repris : [Lot 5, second passage](https://claude.ai/artifact/G1fwBo1Cgmjbkou2vS13RY) (collection `verdicts-decor-5b`), ancienne forme à côté de la nouvelle : les quatre « OK » ([compte rendu](reviews/2026-12-03-lot-5-second-passage.json)).

| Asset (id) | Taille (m) | Triangles | Mécanique | Usage en énigme | État |
|---|---|---|---|---|---|
| Transformateur (`transformer`) | 0,80 × 1,00 × 0,60 | 443 | décor | Cuve sur patins, ailettes des deux côtés, trois traversées haute tension, plaque signalétique, pictogramme | ✅ |
| Panneau de brassage (`patch-panel`) | 0,50 × 0,20 × 0,10 | 368 | décor | Mural ; deux rangées de douze ports, huit cordons de couleur branchés (ports 1, 3, 4, 6, 9, 14, 17, 22) | ✅ |
| Prises industrielles (`industrial-socket`) | 0,22 × 0,30 × 0,14 | 144 | décor | Murales ; prise bleue (monophasé) et rouge (triphasé), clapets relevés, fenêtre de disjoncteurs | ✅ |
| Sectionneur rotatif (`disconnect-switch`) | 0,25 × 0,40 × 0,18 | 122 | décor | Mural ; poignée rouge sur 0, cadenassée ; plaque jaune marquée 0 et I | ✅ |
| Panneau danger électrique (`danger-sign`) | 0,30 × 0,27 × 0,01 | 18 | décor | Mural ; triangle jaune bordé de noir, éclair plein | ✅ |
| Rack de batteries (`battery-rack`) | 0,80 × 0,45 × 0,40 | 260 | décor | Une étagère de quatre batteries reliées en série, bornes rouges et noires, étiquettes | ✅ |
| Rallonge enroulée (`cable-coil`) | 0,50 × 0,05 × 0,50 | 312 | décor | Au sol, non solide ; trois boucles et la fiche | ✅ |
| Rack de cartes électroniques (`card-rack`) | 0,50 × 0,40 × 0,35 | 270 | décor | Huit cartes à voyants (une en défaut, voyant rouge), un emplacement vide qui montre le connecteur | ✅ |
| Carte électronique (`circuit-card`) | 0,16 × 0,012 × 0,10 | 134 | objet (`item`) | Non solide ; doigts dorés, trois puces, condensateurs, pistes. Peut aller dans un socle | ✅ |
| Station de soudage (`soldering-station`) | 0,25 × 0,12 × 0,18 | 178 | décor | Afficheur vide, bouton, support en spirale avec le fer, éponge ; cordon du fer jusqu’à la prise en façade | ✅ |
| Loupe lumineuse à bras (`magnifier-lamp`) | 0,40 × 0,60 × 0,30 | 230 | voyant (`lamp`) | Socle lesté, bras à ressort, tête ronde : l’anneau s’allume sur signal, lentille dessus et dessous | ✅ |
| Multimètre (`multimeter`) | 0,13 × 0,04 × 0,17 | 272 | objet (`item`) | Couché, non solide ; écran vide en retrait, sélecteur, bornes, deux pointes de touche reliées à leur borne | ✅ |
| Oscilloscope (`oscilloscope`) | 0,40 × 0,22 × 0,35 | 280 | voyant (`lamp`) | L’écran s’allume sur signal ; graticule, une sinusoïde, six boutons, deux prises BNC | ✅ |
| Multiprise (`power-strip`) | 0,35 × 0,04 × 0,07 | 102 | décor | Au sol, non solide ; quatre prises, interrupteur rouge, deux fiches branchées | ✅ |
| Lecteur à bandes (`tape-drive`) | 0,60 × 1,70 × 0,60 | 292 | décor | Deux bobines (l’une presque pleine), tête et chemin de bande, boutons et voyants, grille | ✅ |
| Compresseur (`compressor`) | 0,70 × 0,60 × 0,35 | 394 | bloc poussable | Cuve horizontale, moteur et tête à ailettes, manomètre, roues et poignée | ✅ |
| Pompe (`pump`) | 0,60 × 0,40 × 0,30 | 362 | décor | Moteur à ailettes et capot de ventilateur, protecteur d’accouplement jaune, volute, brides d’aspiration et de refoulement | ✅ |
| Chaudière murale (`boiler`) | 0,60 × 1,20 × 0,50 | 226 | voyant (`lamp`) | Murale ; la fenêtre de flamme s’allume sur signal ; manomètre, bouton, conduit, départ rouge et retour bleu | ✅ |

Total du lot : 4 407 triangles pour dix-huit modèles, 245 en moyenne ; le plus lourd est le transformateur (443, sous le budget de 600).

Placement dans le Studio : panneau de brassage, prises industrielles, sectionneur, panneau danger et chaudière se posent au mur ; la rallonge, la carte, le multimètre et la multiprise ne bloquent pas le robot.

Les écrans (multimètre, station de soudage, oscilloscope) sont en retrait dans leur cadre : leurs couches imprimées ne montrent jamais de vide de profil. Sur demande du concepteur, le multimètre et la station de soudage n’affichent plus de chiffres.

Limites du lot 5 :

- Indices figés dans la géométrie : cordons branchés, carte en défaut, sinusoïde. Les rendre réglables demande une variante par entité.
- Le sectionneur, les disjoncteurs des prises et les boutons sont du décor : pour les manœuvrer, poser un levier, un interrupteur ou un bouton du moteur à côté.
- La loupe ne grossit rien ; l’oscilloscope n’affiche pas de signal réel.

## Lot 6 : infirmerie, validé

Demandé par le concepteur le 2026-12-03 (« infirmerie », dans les pistes de la section suivante) ; aucune mécanique nouvelle. Page de revue : [Nouveaux modèles, lot 6](https://claude.ai/artifact/SkhC1y4bQbpDzcxziQsspK) (verdicts dans la collection `verdicts-decor-6`) ; vingt « OK » au premier passage ([compte rendu](reviews/2026-12-03-lot-6-nouveaux-modeles.json)).

| Asset (id) | Taille (m) | Triangles | Mécanique | Usage en énigme | État |
|---|---|---|---|---|---|
| Lit médicalisé (`hospital-bed`) | 0,95 × 0,95 × 2,10 | 312 | décor | Dossier relevé à 35° sur deux vérins, barrières latérales, roulettes, couverture pliée, feuille de soins sur le pied de lit | ✅ |
| Pied à perfusion (`iv-stand`) | 0,55 × 1,90 × 0,55 | 388 | décor | Piètement à cinq roulettes, deux crochets, poche à moitié pleine, chambre compte-gouttes, tubulure, pompe à perfusion | ✅ |
| Brancard (`stretcher`) | 0,62 × 0,90 × 1,95 | 274 | bloc poussable | Colonnes sur châssis à roulettes, matelas et oreiller, barrières, barre de poussée côté tête, drap plié | ✅ |
| Trousse de secours murale (`first-aid-cabinet`) | 0,36 × 0,42 × 0,14 | 54 | décor | Murale ; porte blanche à croix verte, poignée, charnières | ✅ |
| Armoire à pharmacie (`medicine-cabinet`) | 0,70 × 1,80 × 0,40 | 342 | décor | Portes vitrées (cadres seuls) sur trois niveaux de flacons et de boîtes de couleur, bas fermé à croix verte | ✅ |
| Paravent (`folding-screen`) | 1,50 × 1,70 × 0,42 | 284 | décor | Trois panneaux de toile en zigzag sur cadre tubulaire, patins | ✅ |
| Fauteuil roulant (`wheelchair`) | 0,65 × 0,92 × 0,95 | 388 | bloc poussable | Grandes roues, roulettes avant, accoudoirs, repose-pieds, poignées de poussée | ✅ |
| Balance à toise (`medical-scale`) | 0,42 × 1,95 × 0,50 | 162 | décor | Deux fléaux gradués et leurs curseurs (une pesée lisible), index rouge, toise graduée et son curseur | ✅ |
| Échelle d’acuité visuelle (`eye-chart`) | 0,32 × 0,56 × 0,012 | 136 | décor | Murale ; cinq rangées de E dans quatre orientations, de plus en plus petits, trait rouge | ✅ |
| Stéthoscope (`stethoscope`) | 0,28 × 0,03 × 0,24 | 174 | objet (`item`) | Couché, non solide ; pavillon, tubulure, embouts auriculaires | ✅ |
| Flacons de médicaments (`pill-bottles`) | 0,16 × 0,11 × 0,07 | 162 | objet (`item`) | Non solide ; trois flacons de hauteurs et couleurs différentes, bouchons, étiquettes à bande de couleur | ✅ |
| Moniteur de surveillance (`patient-monitor`) | 0,36 × 0,30 × 0,24 | 202 | voyant (`lamp`) | L’écran s’allume sur signal ; tracés ECG, pouls et respiration, touches, poignée | ✅ |
| Défibrillateur mural (`defibrillator`) | 0,36 × 0,44 × 0,16 | 130 | voyant (`lamp`) | Mural ; bandeau lumineux au cœur vert, appareil visible dans le cadre, cœur rouge à éclair | ✅ |
| Poubelle à déchets de soins (`medical-waste-bin`) | 0,36 × 0,50 × 0,34 | 100 | décor | Jaune, couvercle, charnière, pédale, étiquette au pictogramme de risque biologique | ✅ |
| Lampe d’examen sur pied (`exam-lamp`) | 0,50 × 1,70 × 0,50 | 366 | voyant (`lamp`) | Piètement à roulettes, bras coudé, coupole ; le disque sous la coupole s’allume sur signal | ✅ |
| Lave-mains sur colonne (`hand-basin`) | 0,55 × 1,35 × 0,45 | 184 | décor | Vasque, robinet à levier coude, distributeurs de savon et d’essuie-mains, crédence carrelée | ✅ |
| Chariot de soins (`treatment-cart`) | 0,65 × 1,00 × 0,48 | 310 | bloc poussable | Cinq tiroirs aux poignées de couleur (rouge, jaune, vert, bleu, gris), plateau à rebord, boîte de gants, haricot | ✅ |
| Négatoscope (`xray-viewer`) | 0,80 × 0,55 × 0,10 | 158 | voyant (`lamp`) | Mural ; deux vitres qui s’allument sur signal, radio du thorax avec une clé avalée, radio d’une main | ✅ |
| Béquilles (`crutches`) | 0,32 × 1,25 × 0,25 | 176 | décor | Paire appuyée au mur ; poignées, manchettes, embouts | ✅ |
| Bouteille d’oxygène sur chariot (`oxygen-cylinder`) | 0,35 × 1,20 × 0,35 | 322 | bloc poussable | Ogive blanche, détendeur à manomètre, débitmètre, tuyau, chariot à deux roues et poignée | ✅ |

Total du lot : 4 624 triangles pour vingt modèles, 231 en moyenne ; les plus lourds sont le pied à perfusion et le fauteuil roulant (388, sous le budget de 600).

Placement dans le Studio : trousse murale, échelle d’acuité, défibrillateur et négatoscope se posent au mur ; le stéthoscope et les flacons ne bloquent pas le robot.

Supports d’indices : pesée sur les fléaux de la balance, orientation des E de l’échelle, couleurs des tiroirs du chariot et des étiquettes des flacons, clé visible sur la radio du thorax.

Limites du lot 6 :

- Indices figés dans la géométrie : position des curseurs de la balance, orientations des E, clé de la radio. Les rendre réglables demande une variante par entité.
- Les portes vitrées de l’armoire à pharmacie n’ont que leurs cadres : pas de vitre, pour que les flacons restent lisibles dans tous les profils.
- La poche de perfusion, la tubulure et le débitmètre sont opaques ; aucun liquide ne coule.

## Lot 7 : labo scientifique, validé

Demandé par le concepteur le 2026-12-03 (thème déjà présent à enrichir : le labo scientifique, autour du microscope et du portoir à béchers) ; aucune mécanique nouvelle. Page de revue : [Nouveaux modèles, lot 7](https://claude.ai/artifact/26XefvbVxA6s5SUtYhSc6D) (verdicts dans la collection `verdicts-decor-7`). Premier passage : dix-sept « OK », trois reprises ([compte rendu](reviews/2026-12-03-lot-7-nouveaux-modeles.json)). Second passage : [Lot 7 — labo, second passage](https://claude.ai/artifact/BVXR2qFpT3uSkXuKu1dXTk) (collection `verdicts-decor-7b`) : agitateur « OK », bec et balance repris ([compte rendu](reviews/2026-12-03-lot-7-second-passage.json)). Troisième passage : [Lot 7 — labo, troisième passage](https://claude.ai/artifact/7zzwuvFngQhJgKkczV5cma) (collection `verdicts-decor-7c`) : bec et balance « OK » ([compte rendu](reviews/2026-12-03-lot-7-troisieme-passage.json)).

| Asset (id) | Taille (m) | Triangles | Mécanique | Usage en énigme | État |
|---|---|---|---|---|---|
| Paillasse de laboratoire (`lab-bench`) | 1,80 × 1,50 × 0,75 | 382 | décor | Trois tiroirs et deux portes, plan noir, étagère à réactifs et sept flacons, robinet et vanne de gaz, cahier ouvert | ✅ |
| Sorbonne (`fume-hood`) | 1,20 × 2,20 × 0,80 | 262 | voyant (`lamp`) | Le plafond de l’enceinte s’allume sur signal ; guillotine à mi-hauteur (cadre seul), voyant de débit, verrerie à l’intérieur, gaine | ✅ |
| Centrifugeuse (`centrifuge`) | 0,45 × 0,35 × 0,50 | 144 | décor | Couvercle rond à hublot, afficheur vide, deux touches, bouton | ✅ |
| Incubateur (`incubator`) | 0,70 × 0,90 × 0,65 | 252 | voyant (`lamp`) | Le fond s’allume sur signal ; porte à fenêtre, deux niveaux de boîtes de Petri, afficheur | ✅ |
| Bocaux d’échantillons (`specimen-jars`) | 0,40 × 0,25 × 0,15 | 112 | objet (`item`) | Trois bocaux carrés : grenouille, cerveau, serpent enroulé, étiquettes | ✅ |
| Bonbonne d’azote liquide (`nitrogen-dewar`) | 0,45 × 0,90 × 0,45 | 304 | bloc poussable | Sur chariot à roulettes ; poignées, bouchon, étiquette bleue, triangle de danger | ✅ |
| Boîte à gants (`glovebox`) | 1,20 × 1,10 × 0,70 | 348 | décor | Sur piètement ; vitre fumée, deux hublots à gants, sas latéral à volant, manomètre | ✅ |
| Douche de sécurité et rince-œil (`safety-shower`) | 0,70 × 2,30 × 0,60 | 320 | décor | Pommeau et tirette, vasque rince-œil à palette, panneau vert | ✅ |
| Armoire à produits inflammables (`chemical-cabinet`) | 0,60 × 1,00 × 0,50 | 95 | décor | Deux portes jaunes, pictogrammes flamme et point d’exclamation, bande rouge, aérations | ✅ |
| Boîtes de Petri (`petri-dishes`) | 0,12 × 0,06 × 0,12 | 136 | objet (`item`) | Non solide ; pile de trois, la dernière ouverte sur la gélose : cinq colonies de couleur | ✅ |
| Portoir à tubes à essai (`test-tube-rack`) | 0,25 × 0,14 × 0,08 | 240 | objet (`item`) | Six tubes, liquides de couleurs et de niveaux différents, deux bouchés | ✅ |
| Support de micropipettes (`pipette-stand`) | 0,20 × 0,30 × 0,12 | 314 | décor | Trois micropipettes à poussoir bleu, jaune, rouge | ✅ |
| Bec Bunsen (`bunsen-burner`) | 0,12 × 0,18 × 0,24 | 246 | décor | Éteint, sans flamme ; socle rond, canon haut et bague d’air, tuyau de gaz complet jusqu’au robinet arrière | ✅ |
| Balance de précision (`precision-balance`) | 0,20 × 0,06 × 0,26 | 70 | décor | Corps bas, afficheur vide et deux touches, plateau en simple disque plat, bulle de niveau | ✅ |
| Tabouret de laboratoire (`lab-stool`) | 0,40 × 0,65 × 0,40 | 412 | décor | Piètement à roulettes, vérin, repose-pieds, assise ronde | ✅ |
| Agitateur chauffant (`stirrer-hotplate`) | 0,20 × 0,20 × 0,28 | 182 | voyant (`lamp`) | La plaque rougeoie sur signal ; façade inclinée à deux boutons et deux voyants, haut bécher (liquide bleu, verre clair, bec, graduations) | ✅ |
| Tableau périodique (`periodic-table`) | 1,00 × 0,60 × 0,01 | 254 | décor | Mural ; blocs s, d, p, gaz nobles et bloc f en couleur, une case en rouge (période 4, colonne 8) | ✅ |
| Blouse sur sa patère (`lab-coat`) | 0,55 × 1,10 × 0,18 | 144 | décor | Murale ; revers, boutons, poches, deux stylos, badge de chercheur | ✅ |
| Montage de distillation (`distillation-setup`) | 0,70 × 0,70 × 0,30 | 388 | décor | Chauffe-ballon, ballon à demi plein, thermomètre, réfrigérant et tuyaux, erlenmeyer de recette, potences | ✅ |
| Autoclave (`autoclave`) | 0,60 × 0,50 × 0,60 | 248 | décor | Porte ronde à volant, afficheur, voyants, manomètre, soupape | ✅ |

Total du lot : 4 853 triangles pour vingt modèles, 243 en moyenne ; le plus lourd est le tabouret (412, sous le budget de 600).

Placement dans le Studio : tableau périodique et blouse se posent au mur ; les boîtes de Petri ne bloquent pas le robot.

Supports d’indices : niveaux et couleurs des tubes, colonies de la boîte ouverte, case rouge du tableau périodique, couleurs des poussoirs de micropipettes, contenu des bocaux, badge de la blouse.

Vitres : aucune vitre transparente. La sorbonne et la balance n’ont que leurs cadres ; la boîte à gants et la centrifugeuse ont une vitre fumée opaque ; la verrerie est d’une teinte pâle opaque, et le liquide se lit sur sa face avant.

Limites du lot 7 :

- Indices figés dans la géométrie (niveaux, colonies, case rouge, couleurs) ; les rendre réglables demande une variante par entité.
- La plaque chauffante est un voyant : elle s’allume, sans chaleur ni effet sur le reste du niveau. Le bec Bunsen est un décor éteint.

## Lot 8 : bureau et archives, validé

Demandé par le concepteur le 2026-12-03 (thème déjà présent à enrichir : bureau, classeur à tiroirs, imprimante, piles de dossiers) ; aucune mécanique nouvelle, aucun doublon des modèles existants. Page de revue : [Nouveaux modèles, lot 8](https://claude.ai/artifact/YHBCXkVWcBGbT6uZSdkQM4) (verdicts dans la collection `verdicts-decor-8`). Dix-sept « OK » ; massicot, téléphone à cadran, agrafeuse et perforatrice retirés ([compte rendu](reviews/2026-12-03-lot-8-nouveaux-modeles.json)).

| Asset (id) | Taille (m) | Triangles | Mécanique | Usage en énigme | État |
|---|---|---|---|---|---|
| Rayonnages mobiles d’archives (`mobile-shelving`) | 1,80 × 2,00 × 1,20 | 378 | décor | Trois blocs sur rails, volants de manœuvre, étiquettes ; allée ouverte sur les étagères et les dos de boîtes | ✅ |
| Destructeur de documents (`shredder`) | 0,40 × 0,65 × 0,30 | 74 | voyant (`lamp`) | Le voyant « prêt » s’allume sur signal ; feuille dans la fente, lanières visibles par la fenêtre | ✅ |
| Photocopieur (`photocopier`) | 0,70 × 1,15 × 0,65 | 122 | voyant (`lamp`) | L’écran du pupitre s’allume sur signal ; deux bacs à papier, bac de sortie latéral, touches | ✅ |
| Coffre-fort (`office-safe`) | 0,55 × 0,75 × 0,55 | 243 | décor | Cadran gradué et son index rouge, poignée à trois branches, charnières, plaque de laiton, serrure | ✅ |
| Standard téléphonique à fiches (`switchboard`) | 0,90 × 1,30 × 0,70 | 208 | voyant (`lamp`) | Les quinze lampes du panneau s’allument sur signal ; deux cordons branchés, fiches, tickets | ✅ |
| Distributeur de tickets d’attente (`ticket-dispenser`) | 0,35 × 1,30 × 0,35 | 105 | décor | Ticket « 57 » qui pend de la fente, flèche, socle lesté | ✅ |
| Afficheur de file d’attente (`queue-display`) | 0,50 × 0,25 × 0,08 | 66 | voyant (`lamp`) | Mural ; les chiffres « 042 » s’allument sur signal (couleur de l’entité), bandeau écrit | ✅ |
| Boîtes d’archives (`archive-boxes`) | 0,40 × 0,40 × 0,35 | 78 | décor | Trois boîtes debout (une sortie du rang), une couchée dessus ; étiquettes et trous de préhension | ✅ |
| Meuble à fiches (`card-catalog`) | 0,80 × 1,10 × 0,50 | 268 | décor | Vingt-quatre tiroirs à porte-étiquette en laiton, un tiroir sorti sur ses fiches | ✅ |
| Casier de tri du courrier (`pigeonhole-rack`) | 0,80 × 0,60 × 0,30 | 212 | décor | Douze cases, lettres dans huit d’entre elles, bandes de noms | ✅ |
| Télécopieur (`fax-machine`) | 0,36 × 0,14 × 0,32 | 116 | décor | Feuille qui sort à l’avant, chargeur incliné à l’arrière, clavier, écran, combiné | ✅ |
| Étagère de classeurs (`binder-shelf`) | 1,00 × 1,20 × 0,35 | 330 | décor | Dix-sept classeurs de six couleurs, étiquettes, trous de doigt ; un classeur penché | ✅ |
| Lecteur de microfiches (`microfiche-reader`) | 0,45 × 0,55 × 0,50 | 108 | voyant (`lamp`) | L’écran s’allume sur signal et montre des lignes de texte ; porte-fiche vitré, molettes | ✅ |
| Poste pneumatique (`pneumatic-station`) | 0,40 × 0,90 × 0,30 | 244 | décor | Mural ; tube d’arrivée, porte à hublot, deux boutons, cartouche dans le panier | ✅ |
| Comptoir d’accueil (`reception-counter`) | 1,60 × 1,10 × 0,70 | 176 | décor | Tablette haute, sonnette, chevalet écrit, bandeau ; plan de travail avec registre | ✅ |
| Chariot d’archives (`archive-cart`) | 0,90 × 1,00 × 0,45 | 340 | bloc poussable (`push-block`) | Trois plateaux de boîtes étiquetées et de classeurs, poignée, roulettes | ✅ |
| Armoire à rideau (`tambour-cabinet`) | 1,00 × 1,00 × 0,45 | 92 | décor | Rideau droit à lames, rideau gauche ouvert sur trois rangs de classeurs, poignée, serrure | ✅ |

Total du lot : 3 160 triangles pour dix-sept modèles, 186 en moyenne ; le plus lourd est le rayonnage mobile (378, sous le budget de 600).

Placement dans le Studio : afficheur de file d’attente et poste pneumatique se posent au mur.

Supports d’indices : numéro de l’afficheur et du ticket, cordons du standard (quelle fiche dans quel jack), tiroir sorti du meuble à fiches, couleurs et ordre des classeurs, lettres présentes dans le casier, dos de boîtes de l’allée ouverte.

Limites du lot 8 :

- Indices figés dans la géométrie (numéros, cordons, tiroir sorti) ; les rendre réglables demande une variante par entité.
- Rayonnages et coffre ne bougent pas : leurs volants et leur porte sont décoratifs.

## Lot 9 : robotique et IA, validé

Demandé par le concepteur le 2026-12-03 (thème déjà présent à enrichir : bras robotisé, carcasse de robot, station de recharge, console AGI-R) ; aucune mécanique nouvelle. Page de revue : [Nouveaux modèles, lot 9](https://claude.ai/artifact/4LgGApdJfLkmMZztqjUydR) (verdicts dans la collection `verdicts-decor-9`). Quatorze « OK » ; servomoteur repris (plus petit, sans fils) ; buste humanoïde, écran visage, pince, exosquelette et cœur d’IA retirés ([compte rendu](reviews/2026-12-03-lot-9-nouveaux-modeles.json)).

| Asset (id) | Taille (m) | Triangles | Mécanique | Usage en énigme | État |
|---|---|---|---|---|---|
| Barrière de cellule robotisée (`safety-fence`) | 1,20 × 1,80 × 0,06 | 204 | décor | Poteaux jaunes, grillage dans son cadre, plaque d’avertissement | ✅ |
| Robot mobile autonome (`agv`) | 0,80 × 0,45 × 0,60 | 292 | bloc poussable (`push-block`) | Pare-chocs, plateau caoutchouté, lidar, arrêt d’urgence, bandeau d’état vert | ✅ |
| Tête de robot démontée (`robot-head`) | 0,30 × 0,28 × 0,30 | 212 | objet (`item`) | Visière et deux yeux, grille de bouche, oreilles, antenne, trois câbles de couleur | ✅ |
| Servomoteur (`servo-motor`) | 0,07 × 0,055 × 0,04 | 102 | objet (`item`) | Petit boîtier à pattes de fixation, étiquette, palonnier en croix ; sans fils | ✅ |
| Drone quadrirotor (`drone`) | 0,50 × 0,15 × 0,50 | 298 | décor | Quatre bras, moteurs et hélices, patins, nacelle de caméra, feux vert avant et rouge arrière | ✅ |
| Robot quadrupède (`quadruped`) | 0,80 × 0,60 × 0,35 | 394 | décor | Tête à deux caméras, quatre pattes articulées (hanche, genou, pied) | ✅ |
| Scanner lidar sur trépied (`lidar-scanner`) | 0,50 × 1,60 × 0,50 | 260 | voyant (`lamp`) | La bande de la tête s’allume sur signal ; trépied, colonne | ✅ |
| Pupitre d’apprentissage (`teach-pendant`) | 0,30 × 0,06 × 0,22 | 102 | objet (`item`) | Posé à plat : écran à quatre barres, huit touches, arrêt d’urgence, câble | ✅ |
| Baie de calcul IA refroidie (`ai-compute-rack`) | 0,70 × 2,00 × 1,00 | 214 | voyant (`lamp`) | Les huit voyants des tiroirs s’allument sur signal ; tuyaux bleu et rouge, collecteur, flexibles | ✅ |
| Caméra de vision sur pied (`vision-camera`) | 0,30 × 1,50 × 0,30 | 156 | voyant (`lamp`) | L’anneau lumineux autour de l’objectif s’allume sur signal ; socle lesté, câble | ✅ |
| Robot aspirateur (`robot-vacuum`) | 0,34 × 0,09 × 0,34 | 176 | objet (`item`) | Jupe noire, couvercle, tourelle lidar, bouton, voyant vert | ✅ |
| Armoire de commande robot (`robot-controller`) | 0,60 × 1,20 × 0,50 | 214 | voyant (`lamp`) | La colonne lumineuse (vert, orange, rouge) s’allume sur signal ; écran, arrêt d’urgence, clé | ✅ |
| Imprimante 3D (`printer-3d`) | 0,50 × 0,60 × 0,50 | 222 | voyant (`lamp`) | Le plateau chauffant rougeoie sur signal ; portique, tête et buse, pièce imprimée, bobine et filament | ✅ |
| Pack batterie de robot (`battery-pack`) | 0,30 × 0,15 × 0,20 | 72 | objet (`item`) | Jauge de charge à trois barres sur quatre, poignée, embouts, pictogramme | ✅ |
| Mire de calibration sur pied (`calibration-target`) | 0,60 × 1,40 × 0,30 | 108 | décor | Damier de huit sur cinq, quatre marqueurs d’angle | ✅ |

Total du lot : 3 026 triangles pour quinze modèles, 202 en moyenne ; le plus lourd est le quadrupède (394, sous le budget de 600).

Placement dans le Studio : servomoteur et pupitre d’apprentissage ne bloquent pas le robot.

Supports d’indices : couleurs des câbles de la tête, jauge de la batterie, colonne lumineuse, voyants de la baie, damier et marqueurs de la mire, feux du drone.

Limites du lot 9 :

- Indices figés dans la géométrie (jauge, couleurs des fils) ; les rendre réglables demande une variante par entité.
- Robots et drone étaient immobiles ; l’AGV, l’aspirateur, le quadrupède et le drone ont été redessinés et se déplacent depuis ROBOTS-1 (docs/133, qui donne leurs tailles actuelles).

## Lot 10 : sanitaires et structure, validé

Demandé par le concepteur le 2026-12-03 (« washrooms & structure », pistes « Autres pièces » et « Structure » ci-dessous) ; sans doublon du lavabo, de la douche de sécurité, du pilier, de la poutre, des tuyaux, de l’échelle, de la porte industrielle ni du rideau métallique. Aucune mécanique nouvelle : la porte coupe-feu reprend `door` et `slider` comme la porte industrielle. Page de revue : [Nouveaux modèles, lot 10](https://claude.ai/artifact/214AP3xZq7JNqX9HRZ2XBf) (verdicts dans la collection `verdicts-decor-10`). Premier passage : dix-huit « OK » ; cuvette et urinoir à refaire, sans note ([compte rendu](reviews/2026-12-03-lot-10-nouveaux-modeles.json)). Second passage : [Lots 10 à 13 — second passage](https://claude.ai/artifact/9eLD3B1TfzsoLXssj6fPZh) (collection `verdicts-decor-10-13b`), ancienne forme à côté de la nouvelle. Au second passage, les deux sont jugés « pas assez réalistes » ([compte rendu](reviews/2026-12-03-lots-10-13-second-passage.json)) ; troisième passage : [WC et urinoir — troisième passage](https://claude.ai/artifact/7tSJQB1kEyAMRPgsUB3iwu) (collection `verdicts-decor-10-13c`). Urinoir « OK » ; WC à alléger ([compte rendu](reviews/2026-12-03-wc-urinoir-troisieme-passage.json)) ; quatrième passage : [WC — quatrième passage](https://claude.ai/artifact/9y4qVwKSY9CgizQbQwyps2) (collection `verdicts-decor-10-13d`). WC « OK » ([compte rendu](reviews/2026-12-03-wc-quatrieme-passage.json)).

| Asset (id) | Taille (m) | Triangles | Mécanique | Usage en énigme | État |
|---|---|---|---|---|---|
| WC au sol (`toilet`) | 0,40 × 0,80 × 0,70 | 298 | décor | WC à réservoir attenant : cuvette galbée sur pied évasé, lunette, abattant relevé contre le réservoir, double chasse, robinet d’arrêt et flexible | ✅ |
| Urinoir mural (`urinal`) | 0,40 × 0,80 × 0,35 | 342 | décor | Mural à capot : cuve galbée, grande ouverture en façade, lèvre, fond et bonde, robinet de chasse apparent sortant du mur | ✅ |
| Meuble vasque double (`sink-counter`) | 1,40 × 0,95 × 0,55 | 186 | décor | Quatre portes, plan clair, deux vasques avec bonde, deux mitigeurs, crédence | ✅ |
| Cabine de WC (`toilet-cubicle`) | 0,90 × 2,00 × 1,50 | 161 | voyant (`lamp`) | Le témoin « occupé » du verrou rougeoie sur signal ; cloisons sur pieds, porte et pictogramme | ✅ |
| Sèche-mains mural (`hand-dryer`) | 0,30 × 0,30 × 0,20 | 62 | décor | Capot à ouïes, fenêtre du capteur, buse de sortie | ✅ |
| Distributeur d’essuie-mains (`towel-dispenser`) | 0,30 × 0,40 × 0,12 | 34 | décor | Fenêtre de niveau, serrure, fente et feuille qui dépasse | ✅ |
| Distributeur de savon (`soap-dispenser`) | 0,12 × 0,20 × 0,10 | 58 | décor | Réservoir dépoli avec le niveau de savon rose, bouton, bec | ✅ |
| Cabine de douche (`shower-stall`) | 0,90 × 2,10 × 0,90 | 268 | décor | Receveur et bonde, faïence à joints, mitigeur et pomme, rideau à plis sur sa tringle | ✅ |
| Banc de vestiaire à patères (`changing-bench`) | 1,20 × 1,80 × 0,45 | 234 | décor | Assise à lattes, range-chaussures, dosseret à six patères, serviette, tablette | ✅ |
| Plaque sanitaires (`restroom-sign`) | 0,30 × 0,20 × 0,02 | 41 | décor | Plaque bleue, pictogrammes homme et femme, séparateur | ✅ |
| Poteau métallique en H (`steel-column`) | 0,30 × 3,00 × 0,30 | 132 | décor | Profil en H sur platine boulonnée, chapeau, bande de danger, plaque de repère « 12 » | ✅ |
| Poutre treillis (`truss-beam`) | 3,00 × 0,50 × 0,10 | 104 | décor | Membrures haute et basse, montants, diagonales en zigzag | ✅ |
| Gaine de ventilation droite (`duct-straight`) | 1,50 × 0,40 × 0,50 | 71 | décor | Brides, joint central, trappe de visite vissée, flèche de sens d’air, étiquette | ✅ |
| Coude de gaine de ventilation (`duct-elbow`) | 0,60 × 0,40 × 0,60 | 52 | décor | Deux bras en équerre, brides aux deux bouts, traits de sens d’air, étiquette | ✅ |
| Porte coupe-feu coulissante (`fire-door`) | 1,00 × 2,10 × 0,08 | 78 | porte, coulisse (`door`, `slider`) | Vantail rouge, hublot dépoli des deux côtés, barre antipanique, plinthes, plaque | ✅ |
| Garde-corps (`guard-rail`) | 1,50 × 1,10 × 0,08 | 88 | décor | Trois poteaux sur platines, lisse haute et intermédiaire, plinthe jaune | ✅ |
| Échelle à crinoline (`cage-ladder`) | 0,80 × 3,00 × 0,80 | 464 | décor | Montants, barreaux, pattes murales, trois arceaux et cinq filants de crinoline | ✅ |
| Caillebotis (`floor-grating`) | 1,00 × 0,04 × 1,00 | 168 | décor | Cadre, barres porteuses et entretoises | ✅ |
| Colonne sèche (`dry-riser`) | 0,50 × 0,60 × 0,30 | 218 | décor | Coffret rouge ouvert, colonne et collecteur, deux raccords laiton bouchés, plaque | ✅ |
| Fenêtre d’atelier (`industrial-window`) | 1,50 × 1,20 × 0,12 | 142 | décor | Châssis acier à douze carreaux dépolis, un ouvrant basculé, appui | ✅ |

Total du lot : 3 201 triangles pour vingt modèles, 160 en moyenne ; le plus lourd est l’échelle à crinoline (464, sous le budget de 600).

Placement dans le Studio :

- Au mur : urinoir, sèche-mains, distributeurs d’essuie-mains et de savon, plaque sanitaires, colonne sèche, fenêtre d’atelier.
- En hauteur : poutre treillis (2,3 m) et gaines (2,2 m).
- Plat, sans bloquer le robot : caillebotis.

Supports d’indices : témoin « occupé » de la cabine, repère « 12 » du poteau, flèches de sens d’air des gaines, niveau du distributeur de savon, carreau ouvert de la fenêtre.

Limites du lot 10 :

- Vitres de la porte coupe-feu et de la fenêtre opaques et dépolies : aucune transparence.
- Rideau de douche, ouvrant de la fenêtre et témoin de la cabine figés dans la géométrie ; seul le témoin s’allume.
- Gaine non praticable : le robot ne peut pas y entrer (piste « Échelle du robot » à part).

## Lot 11 : portes, sas et trappes, validé

Demandé par le concepteur le 2026-12-03 (« portes, sas, trappes… en rapport avec une ouverture ») ; sans doublon de la porte industrielle, de la porte coupe-feu, du rideau métallique à lames d’optique, de la trappe de sortie, de la trappe de visite ni de la plaque d’égout. Aucune mécanique nouvelle. Page de revue : [Nouveaux modèles, lot 11](https://claude.ai/artifact/8oRdC4DLCye9wxELQGhAKP) (verdicts dans la collection `verdicts-decor-11`). Dix-neuf « OK » ; rideau à lanières retiré ([compte rendu](reviews/2026-12-03-lot-11-nouveaux-modeles.json)).

Deux familles :

- **Neuf vantaux** (`door`, `slider`, catégorie structure). Le mécanisme de porte déplace toute l’entité de sa course quand le signal est vrai ; un vantail ne porte donc ni cadre ni mur. Il est dessiné sur ses deux faces et se choisit comme modèle d’une porte dans le Studio ou le Lab.
- **Dix cadres et accessoires**, fixes. L’huisserie, l’encadrement de sas et le palier d’ascenseur ont des collisions sur les montants et la traverse seulement : le robot passe dans l’ouverture. Chaque cadre a la taille de son vantail :

| Cadre | Ouverture (m) | Vantail |
|---|---|---|
| Huisserie de porte | 0,96 × 2,14 | porte en bois, porte vitrée (1,00 m, recouvre les chambranles) |
| Encadrement de sas | 1,40 × 2,41 | porte de sas |
| Encadrement palier d’ascenseur | 1,00 × 2,10 | portes palières |

| Asset (id) | Taille (m) | Triangles | Mécanique | Usage en énigme | État |
|---|---|---|---|---|---|
| Porte en bois à panneaux (`wooden-door`) | 1,00 × 2,20 × 0,05 | 140 | vantail (`door`, `slider`) | Quatre panneaux en relief sur chaque face, béquilles, entrée de clé | ✅ |
| Porte vitrée coulissante (`glass-door`) | 1,00 × 2,20 × 0,05 | 144 | vantail (`door`, `slider`) | Cadre aluminium, verre dépoli avec bande de repérage, barres de tirage sur entretoises | ✅ |
| Porte de coffre-fort ronde (`vault-door`) | 1,40 × 1,40 × 0,35 | 318 | vantail (`door`, `slider`) | Disque épais, huit têtes de pênes, moyeu, volant à six branches, cadran de combinaison | ✅ |
| Porte étanche à volant (`bulkhead-door`) | 0,80 × 1,80 × 0,12 | 440 | vantail (`door`, `slider`) | Coins arrondis, quatre taquets, hublot et volant rouge sur chaque face | ✅ |
| Porte de sas pressurisé (`airlock-door`) | 1,40 × 2,40 × 0,15 | 102 | vantail (`door`, `slider`) | Bande de chevrons, fente de vision, deux raidisseurs, numéro « 02 » | ✅ |
| Rideau métallique à lames (`rollup-door`) | 2,00 × 2,20 × 0,08 | 214 | vantail (`door`, `slider`) | Quatorze lames, barre basse, serrure et poignées | ✅ |
| Grille de cellule (`cell-bars`) | 1,00 × 2,10 × 0,06 | 176 | vantail (`door`, `slider`) | Cadre, traverse, sept barreaux ronds, boîtier de serrure | ✅ |
| Trappe de sol (`floor-hatch`) | 0,80 × 0,06 × 0,80 | 114 | vantail (`door`, `slider`) | Tôle à pointes de diamant, poignée encastrée, deux charnières | ✅ |
| Portes palières d’ascenseur (`elevator-doors`) | 1,00 × 2,10 × 0,06 | 44 | vantail (`door`, `slider`) | Deux vantaux inox et leur joint, panneaux, autocollants d’avertissement | ✅ |
| Huisserie de porte (`door-frame`) | 1,20 × 2,30 × 0,20 | 142 | décor | Montants, traverse, chambranles sur les deux faces, trois paumelles, gâche, seuil, numéro ; passage libre | ✅ |
| Encadrement de sas (`airlock-frame`) | 2,00 × 2,80 × 0,50 | 216 | voyant (`lamp`) | Les deux gyrophares et le voyant vert s’allument sur signal ; montants épais, chevrons, boîtier de commande ; passage libre | ✅ |
| Pupitre de cycle de sas (`airlock-panel`) | 0,30 × 0,40 × 0,08 | 120 | voyant (`lamp`) | La barre d’état s’allume sur signal ; manomètre, bouton de cycle vert, chevrons | ✅ |
| Lecteur de badge (`badge-reader`) | 0,08 × 0,14 × 0,04 | 28 | voyant (`lamp`) | La diode verte s’allume sur signal ; plage de lecture et ondes sans contact | ✅ |
| Interphone de porte (`intercom`) | 0,12 × 0,25 × 0,04 | 78 | décor | Caméra, grille de haut-parleur, étiquette, bouton d’appel | ✅ |
| Seuil de porte en rampe (`door-threshold`) | 1,00 × 0,04 × 0,30 | 18 | décor | Rampe aluminium à rainures antidérapantes ; plate, sans bloquer le robot | ✅ |
| Cale de porte (`door-wedge`) | 0,06 × 0,04 × 0,14 | 18 | objet (`item`) | Cale en caoutchouc à trois nervures | ✅ |
| Porte murée (`bricked-doorway`) | 1,20 × 2,30 × 0,25 | 150 | décor | Ancien cadre en bois, briques en quinconce, deux briques sombres, croix rouge | ✅ |
| Guichet passe-plat (`pass-through-hatch`) | 0,60 × 0,50 × 0,30 | 162 | décor | Tablette sur consoles, volet dépoli à moitié levé, sonnette, plaque | ✅ |
| Encadrement palier d’ascenseur (`elevator-landing`) | 1,60 × 2,50 × 0,20 | 81 | voyant (`lamp`) | La flèche de l’indicateur et les boutons d’appel s’allument sur signal ; indicateur « 3 » ; passage libre | ✅ |

Total du lot : 2 705 triangles pour dix-neuf modèles, 142 en moyenne ; le plus lourd est la porte étanche (440, sous le budget de 600).

Placement dans le Studio :

- Au mur : pupitre de sas, lecteur de badge, interphone, guichet.
- Plats, sans bloquer le robot : seuil, cale.

Supports d’indices : numéro « 02 » de la porte de sas, indicateur « 3 » du palier, cadran du coffre, voyants du sas et du lecteur, briques sombres de la porte murée.

Limites du lot 11 :

- Les vantaux coulissent ou montent comme toute porte du moteur : pas de rotation sur des gonds, pas d’ouverture en iris.
- Le volant, les taquets et le cadran sont figés ; seule la porte entière bouge.
- Verres opaques et dépolis.

## Lot 12 : abandon et ruine, validé

Demandé par le concepteur le 2026-12-03 (piste « Abandon » ci-dessous, plus le néon décroché de la liste à créer) ; sans doublon du tas de gravats, de la dalle de plafond tombée ni des câbles pendants. Règle d’auteur : jamais devant un indice. Page de revue : [Nouveaux modèles, lot 12](https://claude.ai/artifact/4eFr71hpiiQJsJuvka9upd) (verdicts dans la collection `verdicts-decor-12`). Huit « OK » ; papiers éparpillés à reprendre, sans note ; onze retirés : fenêtre condamnée, mur percé, panneau tagué, feuilles mortes, matelas, étagère et chaise renversées, écran fissuré, poutre effondrée, fauteuil sous un drap, conduite rompue ([compte rendu](reviews/2026-12-03-lot-12-nouveaux-modeles.json)). Second passage des papiers : [Lots 10 à 13 — second passage](https://claude.ai/artifact/9eLD3B1TfzsoLXssj6fPZh) (collection `verdicts-decor-10-13b`), ancienne forme à côté de la nouvelle. Papiers « OK ».

| Asset (id) | Taille (m) | Triangles | Mécanique | Usage en énigme | État |
|---|---|---|---|---|---|
| Lierre grimpant (`ivy-wall`) | 1,20 × 1,60 × 0,08 | 360 | décor | Trois tiges ligneuses depuis le sol, feuilles en trois verts ; se pose contre un mur | ✅ |
| Toile d’araignée (`cobweb`) | 0,60 × 0,60 × 0,04 | 248 | décor | Six rayons, quatre spirales de soie, petite araignée ; coin haut d’un mur | ✅ |
| Éclats de verre (`broken-glass`) | 0,60 × 0,03 × 0,50 | 128 | décor | Seize éclats plats de deux teintes ; plat, sans bloquer le robot | ✅ |
| Flaque d’eau (`puddle`) | 1,00 × 0,01 × 0,70 | 23 | décor | Flaque sombre au reflet clair ; plat | ✅ |
| Papiers éparpillés (`scattered-papers`) | 0,80 × 0,04 × 0,60 | 176 | décor | Chemise ouverte, petite pile, feuilles éparses tournées en tous sens, deux boulettes ; plat | ✅ |
| Herbes dans une fissure (`weeds-tuft`) | 0,50 × 0,25 × 0,40 | 52 | décor | Fissure sombre en zigzag et trois touffes d’herbe ; plat | ✅ |
| Néon décroché (`hanging-neon`) | 1,20 × 0,80 × 0,12 | 78 | voyant (`lamp`) | Le tube s’allume sur signal ; réglette pendue à une chaîne, l’autre cassée, fil qui pend | ✅ |
| Fût renversé qui fuit (`leaking-barrel`) | 0,90 × 0,60 × 0,60 | 186 | décor | Fût couché, cerclages rouillés, bonde ouverte, filet et flaque verte | ✅ |
| Caisse éventrée (`smashed-crate`) | 0,60 × 0,45 × 0,60 | 181 | décor | Caisse en bois aux planches cassées ou manquantes, paille, planche tombée dedans | ✅ |

Total du lot : 1 432 triangles pour neuf modèles, 159 en moyenne ; le plus lourd est le lierre (360, sous le budget de 600).

Placement dans le Studio :

- Au mur : toile d’araignée.
- Au plafond, à 2 m : néon décroché.
- Plats, sans bloquer le robot : éclats de verre, flaque, papiers, herbes.
- Le lierre part du sol : on le pose au pied d’un mur.

Dispersion (éclats, papiers, lierre) tirée d’une suite pseudo-aléatoire fixe : chaque construction est identique.

Limites du lot 12 :

- Aucun mouvement : le néon ne grésille pas, la fuite ne goutte pas.
- Flaques et taches sont des aplats ; ni reflet réel ni transparence.

## Lot 13 : les robots d’avant, validé

Demandé par le concepteur le 2026-12-03 (thème « Lore : robots d’avant ») : les robots qui ont précédé R-01, leurs traces, celles des chercheurs et la capsule où R-01 s’est réveillé (docs/01, docs/21 § 8). Sans doublon de la carcasse de robot, du socle de recharge, du bras d’atelier ni de la tête de robot déjà dans le kit. Page de revue : [Nouveaux modèles, lot 13](https://claude.ai/artifact/UmEutLtvgBFdLhAcE3GMPU) (verdicts dans la collection `verdicts-decor-13`). Neuf « OK » ; la chenille de rechange n’a pas reçu de verdict ; dix retirés : les trois prototypes, banc d’essai, bras sur tréteaux, gabarit de montage, table à dessin, tableau d’évolution, plaque et vitrine ([compte rendu](reviews/2026-12-03-lot-13-nouveaux-modeles.json)). La chenille est présentée de nouveau, inchangée : [Lots 10 à 13 — second passage](https://claude.ai/artifact/9eLD3B1TfzsoLXssj6fPZh) (collection `verdicts-decor-10-13b`), ancienne forme à côté de la nouvelle. Aucun verdict saisi sur la page ; validée par le message du concepteur « tout ok » ([compte rendu](reviews/2026-12-03-wc-quatrieme-passage.json)).

| Asset (id) | Taille (m) | Triangles | Mécanique | Usage en énigme | État |
|---|---|---|---|---|---|
| Capsule de réveil (`wake-pod`) | 0,70 × 1,00 × 0,90 | 136 | voyant (`lamp`) | Capsule ouverte où R-01 s’est réveillé : empreinte du robot dans le coussin, couvercle relevé, bandeau d’état qui s’allume | ✅ |
| Poste de diagnostic (`diagnostic-station`) | 0,80 × 1,40 × 0,60 | 158 | voyant (`lamp`) | Socle bas à guides de chenilles et empreinte peinte, colonne, écran, câble et fiche | ✅ |
| Casiers de robots (`robot-lockers`) | 1,20 × 1,00 × 0,50 | 362 | décor | Six casiers numérotés 00 à 05 ; le 01 est ouvert et vide | ✅ |
| Piste d’essai (`test-track`) | 2,00 × 0,04 × 1,00 | 82 | décor | Tapis à deux couloirs, ligne de départ, arrivée en damier, repères et flèches ; plat | ✅ |
| Traces de chenilles (`track-marks`) | 1,50 × 0,01 × 0,60 | 88 | décor | Deux bandes de traces d’un petit robot qui tournent sur le sol ; plat | ✅ |
| Carnet de chercheur (`researcher-notebook`) | 0,22 × 0,02 × 0,16 | 82 | objet (`item`) | Carnet ouvert : croquis de robot à gauche, notes à droite, une soulignée en rouge | ✅ |
| Bac de pièces de robot (`robot-parts-bin`) | 0,50 × 0,30 × 0,35 | 204 | décor | Bac plastique plein : roue, engrenage, module de chenille, étiquette (distinct du bac de pièces détachées) | ✅ |
| Chenille de rechange (`spare-track`) | 0,12 × 0,08 × 0,40 | 140 | objet (`item`) | Boucle de chenille à crampons, à ramasser | ✅ |
| Plateau d’yeux-caméras (`eye-tray`) | 0,30 × 0,05 × 0,20 | 224 | objet (`item`) | Six modules caméra, un logement vide, une lentille fêlée | ✅ |
| Caisse d’expédition de robot (`robot-crate`) | 0,60 × 0,50 × 0,60 | 86 | décor | Caisse ouverte : mousse à l’empreinte du robot, vide ; couvercle appuyé sur le côté ; « 01 » | ✅ |

Total du lot : 1 562 triangles pour dix modèles, 156 en moyenne ; le plus lourd est le bloc de casiers (362, sous le budget de 600).

Placement dans le Studio :

- Plats, sans bloquer le robot : piste d’essai, traces de chenilles, carnet, chenille de rechange, plateau d’yeux.
- Objets à ramasser (`item`) : carnet, chenille de rechange, plateau d’yeux.

Les numéros peints (casiers 00 à 05, caisse 01) sont du récit. Ils ne deviennent un indice que si l’auteur de la salle le décide.

Limites du lot 13 :

- Rien ne bouge : seuls la capsule et le poste de diagnostic ont un voyant.
- Le premier `parts-bin` du kit garde son nom ; celui du lot 13 s’appelle `robot-parts-bin`.

## Lot 14 : cantine et cuisine collective, validé

Demandé par le concepteur le 2026-12-03 (piste « cantine et cuisine collective » de la proposition sur les pièces peu couvertes) ; sans doublon du réfrigérateur, du plan de travail avec évier, de la machine à café, du micro-ondes, du distributeur, de la fontaine à eau, de la table, de la chaise ni de la tasse. Aucune mécanique nouvelle. Page de revue : [Nouveaux modèles, lot 14](https://claude.ai/artifact/FZNEPSqJiSvgoJSxtBKZ2k) (verdicts dans la collection `verdicts-decor-14`). Vingt « OK » ([compte rendu](reviews/2026-12-03-lot-14-nouveaux-modeles.json)).

| Asset (id) | Taille (m) | Triangles | Mécanique | Usage en énigme | État |
|---|---|---|---|---|---|
| Table de cantine à bancs (`canteen-table`) | 1,80 × 0,75 × 1,40 | 138 | décor | Plateau stratifié, deux bancs fixés au même piètement acier | ✅ |
| Pile de chaises empilables (`stacked-chairs`) | 0,50 × 1,30 × 0,55 | 264 | décor | Cinq coques en plastique emboîtées sur piètements chromés | ✅ |
| Comptoir de self (`serving-counter`) | 1,80 × 1,30 × 0,80 | 186 | voyant (`lamp`) | Meuble chauffant, trois bacs de plats, glissière à plateaux, pare-haleine ; les lampes chauffantes s’allument | ✅ |
| Pile de plateaux (`tray-stack`) | 0,45 × 0,35 × 0,35 | 316 | décor | Seize plateaux sur un chariot bas à roulettes | ✅ |
| Chariot de débarrassage (`tray-return`) | 0,70 × 1,60 × 0,60 | 458 | bloc poussable (`push-block`) | Huit glissières, quatre plateaux laissés avec assiette, tasse et couverts | ✅ |
| Fourneau à six feux (`industrial-stove`) | 1,20 × 0,90 × 0,80 | 396 | voyant (`lamp`) | Deux portes de four, manettes, grilles en fonte ; les flammes bleues s’allument | ✅ |
| Hotte de cuisine (`range-hood`) | 1,40 × 0,60 × 0,90 | 58 | voyant (`lamp`) | Hotte murale à façade inclinée, cheminée, filtres à graisse et deux lumières dessous | ✅ |
| Marmite de soupe (`stockpot`) | 0,45 × 0,45 × 0,45 | 192 | décor | Grande marmite ouverte, soupe, deux anses, louche | ✅ |
| Lave-vaisselle à capot (`dishwasher-hood`) | 0,70 × 1,50 × 0,75 | 268 | décor | Capot relevé sur ses montants, panier d’assiettes dans la cuve | ✅ |
| Table de préparation (`prep-table`) | 1,40 × 1,00 × 0,70 | 266 | décor | Inox à dosseret, étagère basse et bacs, planche, couteau, légumes, cul-de-poule | ✅ |
| Porte de chambre froide (`cold-room-door`) | 1,00 × 2,00 × 0,12 | 202 | porte (`door`, `slider`) | Vantail isolé, joints, poignée à levier, thermomètre « 04 », bouton rouge de sécurité côté intérieur | ✅ |
| Étagère de réserve (`dry-store-shelf`) | 1,20 × 1,80 × 0,50 | 338 | décor | Rayonnage chromé : sacs de farine, grosses boîtes, cartons, fût d’huile, plateaux | ✅ |
| Ardoise du menu (`menu-board`) | 0,80 × 0,60 × 0,03 | 136 | décor | Ardoise encadrée : titre, quatre plats et leurs prix à deux chiffres | ✅ |
| Desserte à couverts (`cutlery-station`) | 0,50 × 0,90 × 0,40 | 360 | décor | Meuble, trois godets de couverts, distributeur de serviettes, verres | ✅ |
| Plateau-repas abandonné (`meal-tray`) | 0,45 × 0,08 × 0,35 | 176 | décor | Assiette entamée, bol, verre, couverts, serviette froissée ; plat | ✅ |
| Caisses de pain (`bread-crates`) | 0,60 × 0,50 × 0,40 | 272 | décor | Deux caisses ajourées empilées, baguettes et pain rond | ✅ |
| Barre à casseroles (`pan-rack`) | 1,00 × 0,60 × 0,25 | 288 | décor | Barre murale, crochets, deux poêles, une casserole, louche et fouet | ✅ |
| Échelle à bacs gastro (`gastronorm-trolley`) | 0,50 × 1,70 × 0,65 | 386 | décor | Échelle roulante, huit glissières, cinq bacs à couvercle, poignée | ✅ |
| Poubelles de tri (`waste-sorting`) | 1,00 × 1,00 × 0,45 | 142 | décor | Quatre bacs aux couvercles de couleur, fentes et pictogrammes (verre, papier, emballages, déchets alimentaires) | ✅ |
| Fontaine à jus (`drink-dispenser`) | 0,40 × 0,60 × 0,40 | 144 | décor | Deux cuves (orange, rouge), couvercles, robinets, égouttoir | ✅ |

Total du lot : 4 986 triangles pour vingt modèles, 249 en moyenne ; le plus lourd est le chariot de débarrassage (458, sous le budget de 600).

Placement dans le Studio :

- Au mur : ardoise du menu, barre à casseroles, hotte.
- Plat, sans bloquer le robot : plateau-repas.
- Porte de chambre froide : vantail `door`/`slider` dessiné sur ses deux faces, comme ceux du lot 11.

Supports d’indices : prix de l’ardoise, thermomètre de la chambre froide, couleurs et pictogrammes des poubelles de tri.

Limites du lot 14 :

- Pare-haleine et cuves de la fontaine opaques : aucune transparence.
- Rien ne bout ni ne fume ; seules les flammes et les lampes s’allument.
- Glissières des chariots en deux faces chacune, pour tenir le budget.

## Lot 15 : salle de réunion et accueil, validé (sauf l’écran de visio, refait)

Demandé par le concepteur le 2026-12-03 (« d’autres assets », thème choisi : salle de réunion et accueil). Sans doublon du comptoir d’accueil, du tableau blanc, du rétroprojecteur, du panneau de liège, du planning, du plan d’évacuation, du canapé, du fauteuil, de la table basse, des plantes, de l’horloge, de la fontaine à eau, du portemanteau, du parapluie, des poteaux à chaîne ni du standard. Aucune mécanique nouvelle. Page de revue : [Nouveaux modèles, lot 15](https://claude.ai/artifact/9VPnXYBxUaEhZHWhN9JFXv) (verdicts dans la collection `verdicts-decor-15`). Dix-neuf « OK », écran de visioconférence « à refaire » ([compte rendu](reviews/2026-12-03-lot-15-nouveaux-modeles.json)).

| Asset (id) | Taille (m) | Triangles | Mécanique | Usage en énigme | État |
|---|---|---|---|---|---|
| Table de conférence (`conference-table`) | 2,40 × 0,75 × 1,10 | 175 | décor | Plateau à bouts arrondis sur deux pieds-panneaux, pieuvre de conférence triangulaire, boîtier de prises, blocs-notes | ✅ |
| Chaise de réunion (`meeting-chair`) | 0,55 × 0,85 × 0,55 | 146 | décor | Piètement luge chromé, assise et dossier rembourrés, accoudoirs | ✅ |
| Vidéoprojecteur au plafond (`ceiling-projector`) | 0,40 × 0,50 × 0,35 | 94 | voyant (`lamp`) | Platine, tube de descente, berceau, objectif qui s’allume, ouïes | ✅ |
| Paperboard (`flipchart`) | 0,70 × 1,80 × 0,60 | 94 | décor | Trépied, bloc de papier avec histogramme à quatre barres, pince, auget, feuilles rabattues derrière | ✅ |
| Écran de visioconférence (`video-conference-screen`) | 1,40 × 0,95 × 0,12 | 54 | voyant (`lamp`) | Refait : un seul plan d’écran qui s’allume, sans visages ; on y pose une image (marquage `decal`, image ou œuvre, environ 1,34 × 0,72 m). Caméra au-dessus, barre de son dessous | ✅ lot 16 |
| Pupitre d’orateur (`lectern`) | 0,60 × 1,20 × 0,50 | 78 | décor | Façade évasée à bandeau bleu, tablette inclinée, micro col-de-cygne, socle | ✅ |
| Écran de réservation de salle (`room-booking-panel`) | 0,30 × 0,22 × 0,04 | 78 | voyant (`lamp`) | Heure « 14:30 », bandeau d’état vert, liserés lumineux | ✅ |
| Plateau carafe et verres (`carafe-tray`) | 0,40 × 0,30 × 0,40 | 256 | décor | Plateau rond, carafe, quatre verres sur sous-verres | ✅ |
| Présentoir à brochures (`brochure-rack`) | 0,50 × 1,40 × 0,40 | 202 | décor | Panneau incliné, six poches acryliques de dépliants colorés, pied | ✅ |
| Banquette d’attente (`waiting-bench`) | 1,80 × 0,85 × 0,65 | 244 | décor | Trois sièges en tôle rainurée sur poutre, deux pieds en T, accoudoirs | ✅ |
| Tourniquet d’accès (`turnstile`) | 0,90 × 1,00 × 0,50 | 86 | voyant (`lamp`) | Caisson inox, tripode, lecteur de badge, flèche verte qui s’allume | ✅ |
| Registre des visiteurs (`visitor-register`) | 0,50 × 1,10 × 0,40 | 100 | décor | Pupitre sur colonne, registre ouvert à lignes de noms et d’heures, stylo | ✅ |
| Logo AGI-R mural (`logo-wall`) | 1,60 × 0,60 × 0,08 | 156 | décor | Lettres « AGI-R » en relief sur plaque brossée, trait dessous | ✅ |
| Maquette du site (`site-model`) | 1,20 × 1,20 × 0,90 | 184 | voyant (`lamp`) | Socle, terrain, routes, cinq bâtiments, arbres, vitrine en cadres seuls ; les fenêtres d’un bâtiment s’allument | ✅ |
| Totem d’orientation (`directory-totem`) | 0,60 × 1,80 × 0,20 | 150 | décor | Bandeau, cinq lignes flèche + numéro de salle (01, 02, 07, 12, 15) + nom | ✅ |
| Casiers à courrier (`staff-mailboxes`) | 0,90 × 0,60 × 0,30 | 94 | décor | Douze portillons à étiquette et serrure, un ouvert avec une lettre | ✅ |
| Porte-parapluies (`umbrella-stand`) | 0,30 × 0,75 × 0,30 | 184 | décor | Seau acier creux, deux parapluies fermés à poignée-canne | ✅ |
| Téléphone de bureau (`desk-phone`) | 0,22 × 0,10 × 0,20 | 154 | décor | Socle incliné, douze touches, afficheur, combiné sur son support, cordon spiralé | ✅ |
| Vitrine à trophées (`trophy-cabinet`) | 1,00 × 1,80 × 0,40 | 386 | décor | Portes en cadres seuls, étagères en verre dépoli, trois coupes, deux plaques, médaille, diplôme | ✅ |
| Tapis d’entrée (`entrance-mat`) | 1,50 × 0,015 × 0,90 | 56 | décor | Bordure caoutchouc, champ rainuré, « AGI-R » tissé lisible depuis l’entrée | ✅ |

Total du lot : 2 971 triangles pour vingt modèles (écran refait compris), 149 en moyenne ; le plus lourd est la vitrine à trophées (386, sous le budget de 600).

Placement dans le Studio :

- Au plafond : vidéoprojecteur (hauteur 2,2 m).
- Au mur : écran de visioconférence, écran de réservation, logo, casiers à courrier.
- Plat, sans bloquer le robot : tapis d’entrée.

Supports d’indices : heure de l’écran de réservation, numéros de salle du totem, histogramme du paperboard, bâtiment allumé de la maquette, casier ouvert.

Limites du lot 15 :

- Écran de visioconférence : l’image affichée est un marquage posé sur l’écran, pas une texture du modèle.
- Verres, carafe, poches et étagères en verre opaques et pâles ; vitrine et maquette en cadres seuls.
- Le téléphone est un décor fixe ; il pourra devenir un objet (`item`) si une énigme le demande.
- Le tripode du tourniquet ne tourne pas.

## Lot 16 : serre et jardin intérieur, validé

Lancé le 2026-12-03 sur « plus d’assets », dans la piste « serre » de la proposition sur les pièces peu couvertes ; sans doublon de la plante en pot, de la sansevière, du cactus ni des herbes dans une fissure. Aucune mécanique nouvelle. Page de revue : [Nouveaux modèles, lot 16](https://claude.ai/artifact/MGebeTPxDK7JEJ73td7Hg5) (verdicts dans la collection `verdicts-decor-16`), avec l’écran de visioconférence refait du lot 15. Validé le 2026-12-03 : dix-neuf « OK » sur la page, le régulateur climatique et le meuble à graines par message ([compte rendu](reviews/2026-12-03-lot-16-nouveaux-modeles.json)).

| Asset (id) | Taille (m) | Triangles | Mécanique | Usage en énigme | État |
|---|---|---|---|---|---|
| Étagère de culture à LED (`grow-shelf`) | 1,20 × 1,80 × 0,50 | 384 | voyant (`lamp`) | Quatre niveaux acier, six plaques de semis, barres LED magenta qui s’allument sous chaque niveau | ✅ |
| Plaque de semis (`seedling-tray`) | 0,50 × 0,12 × 0,30 | 366 | décor | Vingt-quatre alvéoles, plants de hauteurs inégales à deux feuilles, trois alvéoles vides | ✅ |
| Arrosoir (`watering-can`) | 0,45 × 0,30 × 0,18 | 154 | objet (`item`) | Arrosoir galvanisé, long bec et pomme, anse en arc | ✅ |
| Dévidoir de tuyau (`hose-reel`) | 0,50 × 0,70 × 0,40 | 252 | décor | Chariot en A, tambour de tuyau vert, manivelle, tuyau jusqu’au pistolet | ✅ |
| Établi de rempotage (`potting-bench`) | 1,40 × 1,30 × 0,60 | 468 | décor | Plateau à lattes, tas de terreau, trois pots dont un planté, transplantoir, dosseret et étagère, pots empilés dessous | ✅ |
| Sacs de terreau (`soil-bags`) | 0,80 × 0,45 × 0,60 | 72 | décor | Trois sacs imprimés, celui du dessus ouvert, terre renversée | ✅ |
| Pots en terre cuite (`terracotta-pots`) | 0,45 × 0,40 × 0,45 | 296 | décor | Pile de pots emboîtés, pot couché, soucoupes empilées | ✅ |
| Bac potager surélevé (`raised-bed`) | 1,40 × 0,70 × 0,70 | 312 | décor | Planches et poteaux, deux rangs de salades, un rang de fanes de carottes | ✅ |
| Tour hydroponique (`hydroponic-rack`) | 1,20 × 1,60 × 0,50 | 504 | décor | Quatre gouttières PVC, seize salades, réservoir, colonne de pompe et retours | ✅ |
| Lampe horticole suspendue (`grow-lamp`) | 1,20 × 0,60 × 0,30 | 150 | voyant (`lamp`) | Boîtier, alimentation, trois barres LED magenta qui s’allument, suspentes en V | ✅ |
| Régulateur climatique (`climate-controller`) | 0,35 × 0,30 × 0,06 | 82 | voyant (`lamp`) | Écran lumineux : température « 24 » et humidité « 68 » avec pictogrammes, trois boutons | ✅ |
| Brouette (`wheelbarrow`) | 0,60 × 0,60 × 1,30 | 188 | bloc poussable (`push-block`) | Caisse pleine de terre, roue, cadre tubulaire, béquilles et poignées | ✅ |
| Râtelier d’outils de jardin (`garden-tools-rack`) | 1,00 × 1,20 × 0,12 | 224 | décor | Râteau, bêche, fourche et binette accrochés à une barre | ✅ |
| Pied de tomates tuteuré (`tomato-plant`) | 0,50 × 1,40 × 0,50 | 410 | décor | Grand pot, trois tuteurs liés, tige en zigzag, feuilles, tomates mûres et vertes | ✅ |
| Composteur à lattes (`compost-bin`) | 0,80 × 0,80 × 0,80 | 212 | décor | Lattes (celle du haut à l’avant retirée), compost, épluchures, fourche plantée | ✅ |
| Récupérateur d’eau de pluie (`rain-barrel`) | 0,55 × 0,95 × 0,55 | 224 | décor | Fût cerclé sur parpaings, descente de gouttière, robinet, tube de niveau (eau aux deux tiers) | ✅ |
| Meuble à graines (`seed-cabinet`) | 0,80 × 1,00 × 0,40 | 218 | décor | Seize tiroirs étiquetés à pastille de couleur, un tiroir tiré avec des sachets | ✅ |
| Ventilateur de serre (`greenhouse-fan`) | 0,60 × 0,60 × 0,30 | 162 | décor | Caisson carré, moteur sur traverses, trois pales, grille | ✅ |
| Chariot à plantes (`plant-trolley`) | 0,56 × 1,80 × 1,30 | 480 | bloc poussable (`push-block`) | Chariot galvanisé à roulettes, deux étagères, dix plantes en godet dont certaines fleuries | ✅ |
| Station de solution nutritive (`nutrient-tank`) | 0,60 × 1,00 × 0,50 | 388 | voyant (`lamp`) | Cuve à tube de niveau, trois pompes doseuses à voyant, afficheur pH « 6.2 » qui s’allume, trois bidons | ✅ |

Total du lot : 5 546 triangles pour vingt modèles, 277 en moyenne ; le plus lourd est la tour hydroponique (504, sous le budget de 600).

Placement dans le Studio :

- Au plafond : lampe horticole (hauteur 2,1 m).
- Au mur : régulateur climatique, râtelier d’outils, ventilateur.

Supports d’indices : température et humidité du régulateur, pH de la station, niveau d’eau du récupérateur, pastilles de couleur des tiroirs à graines, alvéoles vides de la plaque de semis.

Limites du lot 16 :

- Feuillages en volumes facettés et en plaques, sans découpe transparente.
- Rien ne pousse, ne coule ni ne tourne ; seules les LED et les écrans s’allument.

## Lot 17 : agriculture hydroponique, validé (trois modèles retirés, cuve IBC reprise et validée)

Lancé le 2026-12-03 sur « plus d’assets agriculture hydroponie », à la suite de la serre du lot 16 ; sans doublon de l’étagère à LED, de la tour hydroponique, de la lampe horticole, de la station nutritive ni de la plaque de semis. Aucune mécanique nouvelle. Page de revue : [Nouveaux modèles, lot 17](https://claude.ai/artifact/Ai3UEdFBKc168Mb7rv8qW2) (verdicts dans la collection `verdicts-decor-17`). Verdicts du 2026-12-03 : seize « OK », la cuve IBC « à reprendre » (« niveau eau autour »), la ruche, la perche de sonde climatique et le bassin d’aquaponie « à retirer » ([compte rendu](reviews/2026-12-03-lot-17-nouveaux-modeles.json)).

| Asset (id) | Taille (m) | Triangles | Mécanique | Usage en énigme | État |
|---|---|---|---|---|---|
| Table NFT à gouttières (`nft-table`) | 2,40 × 1,00 × 1,20 | 406 | décor | Six gouttières blanches en pente sur un banc acier, salades en rang, rampe d’alimentation et gouttière de reprise | ✅ |
| Bassin à radeaux flottants (`dwc-raft-bed`) | 2,00 × 0,50 × 1,00 | 278 | décor | Bac doublé, eau nutritive, deux radeaux de salades, bulles d’aération | ✅ |
| Tour aéroponique (`aeroponic-tower`) | 0,60 × 1,80 × 0,60 | 382 | décor | Réservoir, colonne blanche à vingt-quatre poches de culture en spirale décalée | ✅ |
| Table à marée (`ebb-flow-table`) | 1,60 × 0,90 × 1,00 | 304 | décor | Bac inondable sur pieds avec film d’eau, six plantes en pot, réservoir et tuyaux dessous | ✅ |
| Armoire de germination (`germination-cabinet`) | 0,80 × 1,80 × 0,60 | 238 | voyant (`lamp`) | Carcasse acier, porte en cadre seul, quatre plateaux de pousses, réglettes LED et afficheur d’humidité « 85 » qui s’allument | ✅ |
| Palette de laine de roche (`rockwool-pallet`) | 1,20 × 1,00 × 0,80 | 130 | décor | Palette bois, six ballots imprimés, celui du dessus ouvert sur sa grille de cubes | ✅ |
| Testeur de pH de poche (`ph-meter`) | 0,05 × 0,20 × 0,03 | 76 | objet (`item`) | Sonde, boîtier, écran gris-vert « 5.8 », deux boutons | ✅ |
| Cuve IBC de 1 000 L (`ibc-tank`) | 1,20 × 1,15 × 1,00 | 322 | décor | Palette plastique, cuve dépolie, niveau d’eau visible sur les quatre faces, graduations, bouchon, vanne de vidange, cage galvanisée | ✅ lot 18 |
| Refroidisseur d’eau (`water-chiller`) | 0,70 × 0,80 × 0,50 | 156 | décor | Caisson sur pieds, ventilateur sous grille sur le dessus, ouïes latérales, afficheur « 18 », piquages colorés | ✅ |
| Station de filtration UV (`uv-filter-skid`) | 1,20 × 1,20 × 0,60 | 360 | voyant (`lamp`) | Filtre à sable avec vanne et manomètre, pompe, stérilisateur UV dont la fenêtre s’allume, coffret de commande | ✅ |
| Chariot de récolte (`harvest-cart`) | 0,60 × 1,00 × 1,20 | 392 | bloc poussable (`push-block`) | Plateau à roulettes et poignée, trois caisses dont deux pleines de salades | ✅ |
| Caisses de récolte (`harvest-crates`) | 0,60 × 0,50 × 0,40 | 200 | décor | Deux caisses empilées, celle du haut pleine de salades | ✅ |
| Plateaux de micro-pousses (`microgreens-trays`) | 0,55 × 0,30 × 0,30 | 138 | décor | Trois plateaux empilés, celui du haut en tapis vert dense | ✅ |
| Étagère de culture de champignons (`mushroom-rack`) | 1,00 × 1,80 × 0,50 | 432 | décor | Rayonnage acier, sacs de substrat à grappes de pleurotes, rampe de brumisation sous le haut | ✅ |
| Ruche de pollinisation (`beehive`) | 0,55 × 0,75 × 0,45 | 116 | décor | Support, planche d’envol et entrée, corps et hausse, toit lesté d’une brique, quelques abeilles | ❌ retiré |
| Gouttière de fraisiers (`strawberry-gutter`) | 1,60 × 1,20 × 0,40 | 294 | décor | Gouttière sur deux pieds en T, sac de culture, cinq fraisiers à fleurs blanches, fraises pendantes, goutte-à-goutte | ✅ |
| Semoir de plaques (`tray-seeder`) | 1,40 × 1,30 × 0,60 | 228 | décor | Bâti sur pieds, convoyeur à deux plaques (une semée), trémie sur portique, tambour, coffret | ✅ |
| Collecteur d’irrigation (`irrigation-manifold`) | 1,20 × 0,90 × 0,20 | 388 | décor | Panneau mural : arrivée, filtre, manomètre, débitmètre « 12 », quatre vannes de zone (la 2 fermée) à étiquettes numérotées | ✅ |
| Perche de sonde climatique (`climate-sensor-pole`) | 0,40 × 1,80 × 0,40 | 194 | voyant (`lamp`) | Socle lesté, mât, abri de sonde sur bras, enregistreur à lecture « 23 » qui s’allume, petit panneau solaire | ❌ retiré |
| Bassin d’aquaponie (`aquaponic-tank`) | 1,20 × 0,90 × 0,70 | 222 | décor | Bac à poissons avec bulles, bac de billes d’argile sur pieds, colonne de pompe et siphon de retour | ❌ retiré |

Total du lot : 5 250 triangles pour vingt modèles, 262 en moyenne ; le plus lourd est l’étagère à champignons (432, sous le budget de 600). Après revue : dix-sept modèles, 4 724 triangles.

Placement dans le Studio :

- Au mur : collecteur d’irrigation.

Supports d’indices : vanne de zone fermée et étiquettes numérotées du collecteur, débitmètre, pH du testeur (5.8), humidité de l’armoire (85), température du refroidisseur (18), niveau de la cuve IBC.

Limites du lot 17 :

- Eau, plastique dépoli et cuve en volumes opaques ; pas de réfraction.
- Rien ne coule ni ne tourne ; seules les LED, la fenêtre UV et les afficheurs s’allument.

## Lot 18 : quartiers du personnel, dortoir et buanderie, validé (lit superposé repris et validé)

Lancé le 2026-12-03 sur « go suite thème suivant », dans une pièce encore absente du kit : les quartiers où dormait et se changeait le personnel. Sans doublon du lit de camp, du casier, du portemanteau, du tapis, du réveil ni du chariot de ménage. Aucune mécanique nouvelle. Page de revue : [Nouveaux modèles, lot 18](https://claude.ai/artifact/LPiaD4CqsUNZu12wjtPvq8) (verdicts dans la collection `verdicts-decor-18`), avec la cuve IBC reprise du lot 17. Verdicts du 2026-12-03 : seize « OK » sur la page dont la cuve IBC, le lit superposé « à reprendre » sans commentaire ; vide-linge, bac des objets trouvés, valises et étagère à produits validés par message (« Ok ») ([compte rendu](reviews/2026-12-03-lot-18-nouveaux-modeles.json)).

| Asset (id) | Taille (m) | Triangles | Mécanique | Usage en énigme | État |
|---|---|---|---|---|---|
| Lit superposé (`bunk-bed`) | 2,00 × 1,75 × 1,00 | 314 | décor | Montants acier, deux sommiers en contreplaqué à matelas, oreillers, couvertures rabattues (marine et bordeaux), garde-corps à deux lisses sur trois côtés, échelle fixée au longeron du lit du haut | ✅ lot 19 |
| Armoire penderie (`wardrobe`) | 1,00 × 2,00 × 0,60 | 80 | décor | Socle, corniche, deux portes à panneaux et poignées, tiroir du bas, serrure, étiquette nominative | ✅ |
| Table de chevet (`nightstand`) | 0,45 × 0,60 × 0,40 | 170 | décor | Pieds, tiroir à bouton, niche à livres, lampe de lecture, livre et verre d’eau | ✅ |
| Commode (`dresser`) | 1,00 × 0,85 × 0,50 | 204 | décor | Six tiroirs, celui du haut à droite tiré avec des vêtements pliés, cadre photo et serviette dessus | ✅ |
| Cantine de pied de lit (`footlocker`) | 0,80 × 0,42 × 0,45 | 194 | décor | Malle kaki sur patins, coins métalliques, deux sangles, fermoir, poignées, plaque nominative | ✅ |
| Meuble à chaussures (`shoe-rack`) | 0,80 × 0,55 × 0,30 | 306 | décor | Deux étagères à lattes, cinq paires de chaussures et une botte | ✅ |
| Panier à linge (`laundry-hamper`) | 0,45 × 0,60 × 0,35 | 98 | décor | Panier tressé à bandes, couvercle soulevé par le linge, manche qui dépasse | ✅ |
| Lave-linge (`washing-machine`) | 0,60 × 0,85 × 0,60 | 176 | voyant (`lamp`) | Hublot avec linge, bac à lessive, bouton de programme, afficheur « 40 » qui s’allume | ✅ |
| Sèche-linge (`tumble-dryer`) | 0,60 × 0,85 × 0,60 | 180 | voyant (`lamp`) | Porte à anneau blanc, tambour sombre, filtre, ouïes, afficheur « 45 » qui s’allume | ✅ |
| Planche à repasser (`ironing-board`) | 1,30 × 0,95 × 0,40 | 196 | décor | Plateau effilé à housse rayée, pieds croisés, fer et son cordon, chemise pliée | ✅ |
| Chariot à linge (`laundry-cart`) | 0,90 × 0,90 × 0,55 | 288 | bloc poussable (`push-block`) | Cadre acier à roulettes, sac en toile étiqueté, draps et serviettes en tas | ✅ |
| Étendoir à linge (`drying-rack`) | 1,40 × 1,00 × 0,60 | 270 | décor | Deux cadres en A, barreaux sur les deux pans, trois serviettes étendues, chaussettes en haut | ✅ |
| Piles de linge plié (`folded-linen`) | 0,50 × 0,40 × 0,40 | 160 | décor | Pile de serviettes en couleurs alternées et pile de draps, plis visibles | ✅ |
| Étagère à produits de lessive (`detergent-shelf`) | 0,90 × 1,60 × 0,40 | 412 | décor | Rayonnage acier, bidons étiquetés, barils de poudre, vaporisateur, chiffons, boîte de pastilles | ✅ |
| Bac à laver (`laundry-sink`) | 0,70 × 0,90 × 0,60 | 236 | décor | Bac profond en inox sur pieds, mitigeur à poignées rouge et bleue, savon, seau sur l’étagère basse | ✅ |
| Portant à vêtements (`clothes-rail`) | 1,40 × 1,70 × 0,50 | 460 | décor | Portant à roulettes, sept vêtements sur cintres (blouses, combinaison orange, vestes), bottes sur la barre basse | ✅ |
| Aspirateur traîneau (`vacuum-cleaner`) | 0,50 × 0,90 × 0,35 | 222 | décor | Corps rouge sur roues, flexible en arc, tube debout sur sa brosse, boutons | ✅ |
| Vide-linge mural (`laundry-chute`) | 0,50 × 0,70 × 0,20 | 54 | décor | Plaque murale, trappe basculante entrouverte à poignée, ouverture sombre, étiquette et pictogramme | ✅ |
| Bac des objets trouvés (`lost-and-found`) | 0,60 × 0,50 × 0,40 | 208 | décor | Bac étiqueté : écharpe sur le bord, casquette, gourde, téléphone, parapluie plié | ✅ |
| Valises (`suitcases`) | 0,70 × 0,75 × 0,35 | 186 | décor | Deux valises couchées (dont une en cuir sanglée), une rigide debout à roulettes, poignée sortie, étiquette | ✅ |

Total du lot : 4 380 triangles pour vingt modèles, 219 en moyenne ; le plus lourd est le portant à vêtements (460, sous le budget de 600).

Placement dans le Studio :

- Au mur : vide-linge.

Supports d’indices : étiquettes nominatives (armoire, cantine), afficheurs du lave-linge (40) et du sèche-linge (45), objets du bac des objets trouvés, étiquette de la valise, tiroir ouvert de la commode, ordre des couleurs des serviettes.

Limites du lot 18 :

- Tissus en volumes facettés et opaques ; rien ne pend ni ne se plie de façon souple.
- Portes, tiroirs et couvercles fixes ; seuls les afficheurs des machines s’allument.

## Lot 19 : salle de contrôle et poste de sécurité, validé (fauteuil d’opérateur retiré)

Lancé le 2026-12-03 (« 1 go », première des pistes proposées). Sans doublon de l’écran, de la console terminal, du clavier mural, du lecteur de badge, de l’interphone de porte, de la boîte à clés ni du gyrophare. Les écrans, voyants et afficheurs sont des faces `lamp` ; ce qu’ils montrent (vues de caméras, plans, mesures) est dessiné sur la même géométrie lumineuse. Aucune mécanique nouvelle : les caméras sont fixes, celle qui suit le joueur reste à faire (capteur d’orientation). Page de revue : [Nouveaux modèles, lot 19](https://claude.ai/artifact/Kk7SdEVoSQcn69x5StKyyX) (verdicts dans la collection `verdicts-decor-19`), avec le lit superposé repris du lot 18. Verdicts du 2026-12-03 : dix-neuf « OK » et le lit superposé repris « OK » (après une seconde reprise : échelle fixée au longeron), le fauteuil d’opérateur « à retirer » ([compte rendu](reviews/2026-12-03-lot-19-nouveaux-modeles.json)).

| Asset (id) | Taille (m) | Triangles | Mécanique | Usage en énigme | État |
|---|---|---|---|---|---|
| Mur d’écrans de surveillance (`monitor-wall`) | 2,40 × 1,60 × 0,30 | 236 | voyant (`lamp`) | Pieds, montants, neuf écrans numérotés de 1 à 9 qui s’allument : couloirs, salles, clôture, mire | ✅ |
| Pupitre de supervision (`supervision-desk`) | 2,40 × 1,20 × 1,00 | 244 | voyant (`lamp`) | Deux caissons, voile de fond, trois écrans (caméras, plan avec une alerte rouge, journal d’événements), claviers, joystick de caméra | ✅ |
| Tableau synoptique du site (`mimic-board`) | 2,00 × 1,40 × 0,12 | 158 | voyant (`lamp`) | Plan de six salles, réseaux d’eau et d’électricité, voyants de salle (un rouge, un orange), titre, légende | ✅ |
| Fauteuil d’opérateur (`operator-chair`) | 0,65 × 1,20 × 0,65 | 308 | décor | Piétement étoile, vérin, assise, haut dossier incliné à appui-tête, accoudoirs | ❌ retiré |
| Pupitre de commande (`control-console`) | 0,90 × 1,10 × 0,70 | 298 | voyant (`lamp`) | Pupitre incliné : six boutons, arrêt d’urgence, trois inverseurs (un baissé), serrure à clé, cinq voyants ; trois cadrans | ✅ |
| Baie radio (`radio-rack`) | 0,60 × 1,60 × 0,60 | 316 | voyant (`lamp`) | Deux émetteurs-récepteurs aux canaux « 14 » et « 27 » qui s’allument, alimentation à cadran, haut-parleur, micro à main suspendu | ✅ |
| Casque-micro d’opérateur (`headset`) | 0,20 × 0,22 × 0,10 | 200 | objet (`item`) | Arceau rembourré, deux écouteurs, perche de micro | ✅ |
| Registre de ronde (`patrol-clipboard`) | 0,35 × 0,45 × 0,04 | 126 | décor | Planchette à pince, feuille de ronde à colonnes, six passages cochés, crayon au bout d’une ficelle | ✅ |
| Caméra de surveillance murale (`cctv-camera`) | 0,15 × 0,15 × 0,35 | 64 | voyant (`lamp`) | Platine, bras, caisson à pare-soleil, objectif, voyant rouge qui s’allume | ✅ |
| Caméra dôme au plafond (`dome-camera`) | 0,20 × 0,12 × 0,20 | 136 | voyant (`lamp`) | Embase, dôme fumé, voyant rouge qui s’allume | ✅ |
| Téléphone d’urgence mural (`hotline-phone`) | 0,25 × 0,35 × 0,12 | 152 | voyant (`lamp`) | Boîtier rouge, combiné sur son crochet, cordon spiralé, étiquette, feu rouge qui s’allume | ✅ |
| Centrale d’alarme incendie (`fire-alarm-panel`) | 0,50 × 0,60 × 0,15 | 174 | voyant (`lamp`) | Écran lumineux, huit voyants de zone numérotés (zone 3 en alarme), boutons, serrure à clé | ✅ |
| Sirène à flash (`strobe-siren`) | 0,20 × 0,25 × 0,15 | 104 | voyant (`lamp`) | Socle rouge, diffuseur à anneaux, flash orange qui s’allume | ✅ |
| Onduleur (`ups-unit`) | 0,45 × 0,80 × 0,70 | 118 | voyant (`lamp`) | Tour noire sur patins, afficheur « 230 » et jauge de batterie qui s’allument, boutons, ouïes | ✅ |
| Barrière levante (`boom-barrier`) | 3,00 × 1,10 × 0,40 | 182 | voyant (`lamp`) | Coffret à porte, feu orange qui s’allume, pivot, lisse rouge et blanche posée sur sa fourche | ✅ |
| Portique de détection (`metal-detector`) | 0,90 × 2,20 × 0,70 | 108 | voyant (`lamp`) | Deux panneaux à rampes de LED (vert, orange, rouge), compteur « 07 », tapis de sol | ✅ |
| Scanner à bagages (`xray-scanner`) | 2,20 × 1,30 × 0,90 | 234 | voyant (`lamp`) | Tunnel à rideaux plombés, convoyeurs d’entrée et de sortie, bac avec un sac, écran d’opérateur à image radioscopique, arrêt d’urgence | ✅ |
| Guérite de gardien (`guard-booth`) | 1,40 × 2,40 × 1,40 | 202 | décor | Soubassement, poteaux d’angle, fenêtres en cadres seuls sur trois côtés, porte à hublot, toit à enseigne, bureau et écran à l’intérieur | ✅ |
| Chargeur de talkies-walkies (`radio-charger`) | 0,40 × 0,25 × 0,15 | 178 | voyant (`lamp`) | Socle à quatre logements et voyants (vert, orange, rouge), trois talkies-walkies, un logement vide | ✅ |
| Table à plans du site (`site-map-table`) | 1,40 × 0,95 × 1,00 | 278 | décor | Plan de cinq salles sous cadre, épingles de couleur, cercle rouge, règle et feutre | ✅ |

Total du lot : 3 816 triangles pour vingt modèles, 191 en moyenne ; le plus lourd est la baie radio (316, sous le budget de 600). Après revue : dix-neuf modèles, 3 508 triangles.

Placement dans le Studio :

- Au plafond : caméra dôme (2,34 m).
- Au mur : tableau synoptique, registre de ronde, caméra murale, téléphone d’urgence, centrale d’alarme, sirène.

Supports d’indices : numéros des neuf caméras, voyants du synoptique, zone 3 de la centrale, canaux radio « 14 » et « 27 », inverseur baissé et serrure du pupitre, rondes cochées du registre, épingles et cercle rouge de la table à plans, compteur du portique, logement vide du chargeur.

Limites du lot 19 :

- Les images des écrans sont fixes et dessinées en aplats ; une image du jeu peut se poser par-dessus avec un marquage, comme pour l’écran de visioconférence.
- Les caméras ne tournent pas ; la lisse de la barrière ne se lève pas.
- Fenêtres de la guérite en cadres seuls, sans vitre.

## Lot 20 : toit et extérieur technique, validé (trois modèles retirés)

Lancé le 2026-12-03 (« ok, lots suivant ? »), deuxième des pistes proposées ; reprend l’antenne relais et la parabole de la liste du concepteur. Sans doublon du climatiseur mural, de l’extracteur d’air, de la citerne, du récupérateur d’eau de pluie, du garde-corps, de l’échelle à crinoline ni du caillebotis. Aucune mécanique nouvelle : rien ne tourne (anémomètre, ventilateurs, manche à air). Page de revue : [Nouveaux modèles, lot 20](https://claude.ai/artifact/31AJ5EX7DUFHZbLTuuQFYi) (verdicts dans la collection `verdicts-decor-20`). Verdicts du 2026-12-04 : dix-sept « OK » ; l’enseigne lumineuse, les pigeons et la manche à air « à retirer » ([compte rendu](reviews/2026-12-04-lot-20-nouveaux-modeles.json)). Le concepteur garde ces modèles validés, mais note que le moteur actuel joue en pièce fermée sans fenêtre : les lots suivants reviennent à l’intérieur.

| Asset (id) | Taille (m) | Triangles | Mécanique | Usage en énigme | État |
|---|---|---|---|---|---|
| Antenne relais (`relay-antenna`) | 0,90 × 3,20 × 0,90 | 456 | voyant (`lamp`) | Pylône en treillis sur plots béton, trois panneaux d’antenne, faisceau hertzien, feu d’obstacle rouge qui s’allume | ✅ |
| Parabole sur châssis lesté (`satellite-dish`) | 1,20 × 1,50 × 1,10 | 256 | décor | Châssis à quatre lests, mât et jambes de force, réflecteur incliné, bras et tête de réception, câble coaxial | ✅ |
| Paratonnerre (`lightning-rod`) | 0,30 × 2,20 × 0,30 | 114 | décor | Plot béton, mât effilé, tête à amorçage, pointe en cuivre, feuillard de descente jusqu’au toit | ✅ |
| Station météo (`weather-station`) | 0,70 × 2,00 × 0,70 | 464 | voyant (`lamp`) | Trépied, anémomètre à coupelles, girouette, abri à coupelles, pluviomètre, petit panneau solaire, enregistreur à afficheur « 12 » | ✅ |
| Panneau solaire sur châssis (`solar-panel`) | 1,70 × 1,00 × 1,10 | 142 | décor | Module incliné à cellules quadrillées, cadres en A sur bacs lestés, boîte de jonction et câble | ✅ |
| Onduleur solaire mural (`solar-inverter`) | 0,45 × 0,55 × 0,20 | 248 | voyant (`lamp`) | Boîtier à ailettes, afficheur « 3.2 » et trois voyants qui s’allument, sectionneur rouge sur fond jaune, presse-étoupes et gaines | ✅ |
| Groupe de climatisation de toiture (`rooftop-ac-unit`) | 1,60 × 1,10 × 0,90 | 358 | décor | Caisson sur longrines, batteries à ailettes, deux ventilateurs grillagés sur le dessus, coffret électrique étiqueté, liaisons frigorifiques | ✅ |
| Ventilation champignon (`mushroom-vent`) | 0,50 × 0,70 × 0,50 | 222 | décor | Bavette en plomb, conduit, grillage, quatre entretoises, chapeau conique | ✅ |
| Lanterneau (`skylight-dome`) | 1,10 × 0,55 × 1,10 | 66 | décor | Relevé d’étanchéité, costière, dôme opale à deux pans, vérin d’ouverture, étiquette | ✅ |
| Réservoir d’eau sur pylône (`water-tower`) | 1,30 × 2,60 × 1,30 | 430 | décor | Quatre pieds contreventés, plancher, cuve cerclée à toit conique, échelle, jauge graduée à flotteur orange, descente | ✅ |
| Passerelle de franchissement (`roof-walkway`) | 2,00 × 1,20 × 0,80 | 388 | décor | Deux volées de trois marches, palier au-dessus de deux tuyaux, limons, garde-corps jaunes des deux côtés | ✅ |
| Souche de cheminée en briques (`brick-chimney`) | 0,70 × 1,40 × 0,70 | 208 | décor | Bavette en plomb, briques à joints décalés, chapeau béton, deux mitrons en terre cuite noircis | ✅ |
| Exutoire de désenfumage (`smoke-vent`) | 1,00 × 0,80 × 1,00 | 100 | décor | Costière à bandeau rouge, capot ouvert sur sa charnière arrière, deux vérins à gaz, intérieur noir | ✅ |
| Ligne de vie (`lifeline`) | 2,40 × 0,60 × 0,25 | 218 | décor | Trois potelets sur platines, câble acier, absorbeur jaune, coulisseau et longe orange, plaque de point d’ancrage | ✅ |
| Tour aéroréfrigérante (`cooling-tower`) | 1,30 × 2,00 × 1,30 | 264 | décor | Socle, persiennes d’entrée d’air sur quatre côtés, porte de visite, virole de ventilateur grillagée, tuyaux d’eau | ✅ |
| Enseigne lumineuse de toit (`rooftop-sign`) | 2,60 × 1,30 × 0,50 | 114 | voyant (`lamp`) | Charpente sur lests, caisson noir, lettres « AGI-R » qui s’allument | ❌ retiré |
| Gouttière et descente d’eau (`downpipe`) | 0,35 × 2,40 × 0,30 | 210 | décor | Bandeau, gouttière, col de cygne, descente à trois colliers, dauphin et dalle de rejet | ✅ |
| Pigeons (`pigeons`) | 0,90 × 0,30 × 0,50 | 455 | décor | Deux pigeons debout et un tassé, cou irisé, fientes | ❌ retiré |
| Armoire technique extérieure (`outdoor-cabinet`) | 0,80 × 1,50 × 0,45 | 126 | voyant (`lamp`) | Socle béton, deux portes à ouïes et poignées, auvent, plaque « 12 », pictogramme électrique, trois voyants qui s’allument, gaine | ✅ |
| Manche à air (`windsock`) | 1,40 × 2,20 × 0,50 | 240 | décor | Platine, mât, potence et manche à bandes orange et blanches qui retombe légèrement | ❌ retiré |

Total du lot : 5 079 triangles pour vingt modèles, 254 en moyenne ; le plus lourd est la station météo (464  sous le budget de 600). Après revue : dix-sept modèles  4 270 triangles.

Placement dans le Studio :

- Au mur : onduleur solaire, gouttière et descente d’eau.

Supports d’indices : afficheurs de la station météo (12) et de l’onduleur (3.2), plaque « 12 » de l’armoire, niveau de la jauge du réservoir, sens de la girouette, voyants de l’armoire et de l’onduleur.

Limites du lot 20 :

- Rien ne tourne ; le capot de l’exutoire est figé ouvert.
- Dôme du lanterneau opaque, sans vitre ; pas de ciel ni de sol de toiture fournis.

## Lot 21 : électromécanique, revu (six gardés, treize retirés, un sans verdict)

Lancé le 2026-12-04 (« tst lot 21 », compris comme le lancement du lot) après la remarque du concepteur : le moteur actuel joue en pièce fermée sans fenêtre, on revient donc à l’intérieur. Les vingt premiers modèles proposés, en décor. Sans doublon de l’engrenage, de la manivelle, du levier, du servomoteur, du générateur, du transformateur, du compresseur, de la pompe, du convoyeur, du tableau de disjoncteurs, du sectionneur rotatif ni du standard à fiches. Aucune mécanique nouvelle et aucun branchement sur les mécaniques existantes (levier, manivelle, sélecteur, compteur) : rien ne tourne ni ne coulisse. Page de revue : [Nouveaux modèles, lot 21](https://claude.ai/artifact/WixcqJX723nxxXzc8BR9Ed) (verdicts dans la collection `verdicts-decor-21`). Verdicts du 2026-12-04 : six « OK » (treuil, palan, vanne motorisée, ventilateur centrifuge, programmateur à cames, compteur mécanique), treize « à retirer » sans commentaire, la transmission par courroie sans verdict, gardée en attendant ([compte rendu](reviews/2026-12-04-lot-21-nouveaux-modeles.json)). Le concepteur demande ensuite des assets plus basiques et nécessaires.

| Asset (id) | Taille (m) | Triangles | Mécanique | Usage en énigme | État |
|---|---|---|---|---|---|
| Moteur électrique sur socle (`electric-motor`) | 0,60 × 0,45 × 0,40 | 384 | décor | Carcasse à ailettes, capot de ventilateur, arbre claveté, boîte à bornes, plaque signalétique « 1450 » | ❌ retiré |
| Réducteur à engrenages ouvert (`gear-reducer`) | 0,60 × 0,50 × 0,45 | 424 | décor | Carter bas, flasque, grande roue en laiton engrenée sur un pignon, arbres et paliers, repère rouge sur la roue, voyant d’huile | ❌ retiré |
| Transmission par courroie (`belt-drive`) | 0,90 × 0,70 × 0,35 | 470 | décor | Moteur, petite et grande poulies à joues, courroie noire, palier, carter grillagé jaune | ⬜ sans verdict |
| Volant d’inertie (`flywheel`) | 0,80 × 0,90 × 0,40 | 318 | décor | Jante à six rayons, moyeu, arbre sur deux paliers, repère rouge sur la jante | ❌ retiré |
| Treuil électrique (`electric-winch`) | 0,70 × 0,50 × 0,50 | 304 | décor | Flasques, tambour et câble enroulé, réducteur et moteur, câble déroulé jusqu’au crochet posé au sol | ✅ |
| Palan à chaîne (`chain-hoist`) | 0,40 × 1,20 × 0,30 | 478 | décor | Pince de poutre, carter étiqueté, chaîne de charge et moufle à crochet, chaîne de manœuvre en boucle | ✅ |
| Groupe hydraulique (`hydraulic-unit`) | 0,80 × 0,90 × 0,50 | 386 | décor | Bâche à niveau visible, moteur vertical sur lanterne, électrovannes, manomètre, filtre, bouchon, flexibles | ❌ retiré |
| Vérin hydraulique (`hydraulic-cylinder`) | 1,20 × 0,35 × 0,30 | 378 | décor | Fût à tirants, fonds, tige chromée sortie, chapes sur pieds, orifices et flexibles | ❌ retiré |
| Vanne motorisée (`motorized-valve`) | 0,40 × 0,70 × 0,35 | 328 | voyant (`lamp`) | Conduite à brides sur supports, corps de vanne, servomoteur bleu à indicateur de position, volant rouge, voyant vert qui s’allume | ✅ |
| Ventilateur centrifuge (`centrifugal-fan`) | 0,80 × 0,80 × 0,50 | 258 | décor | Volute, refoulement à bride, ouïe grillagée, flèche de sens de rotation, moteur sur chaise, plots antivibratiles | ✅ |
| Armoire électrique ouverte (`electrical-cabinet`) | 0,80 × 1,80 × 0,70 | 422 | voyant (`lamp`) | Portes ouvertes, platine orange : disjoncteurs (un déclenché), contacteurs à voyants, borniers, goulottes ; trois voyants en façade ; schéma dans la porte | ❌ retiré |
| Sectionneur à couteaux mural (`knife-switch`) | 0,40 × 0,50 × 0,15 | 274 | décor | Socle en ardoise, trois couteaux en cuivre ouverts sur une barre isolante à poignée, mâchoires, bornes, panneau de danger | ❌ retiré |
| Baie de relais (`relay-rack`) | 0,60 × 1,80 × 0,50 | 472 | voyant (`lamp`) | Bâti ouvert, quatre rangées de cinq relais à voyant (un rouge, un orange), étiquettes, torons de câbles | ❌ retiré |
| Programmateur à cames (`cam-timer`) | 0,70 × 0,50 × 0,40 | 354 | décor | Tambour à ergots rouges sur cinq pistes numérotées, leviers suiveurs et microcontacts, moteur d’entraînement | ✅ |
| Sélecteur pas à pas (`stepper-selector`) | 0,50 × 0,90 × 0,40 | 470 | décor | Banc de contacts en demi-cercle à dix niveaux, balai sur arbre à crémaillère, deux électro-aimants, fiche « 37 » | ❌ retiré |
| Compteur mécanique mural (`mechanical-counter`) | 0,35 × 0,18 × 0,12 | 120 | décor | Boîtier, cinq rouleaux « 04718 », bouton de remise à zéro, arbre d’entraînement | ✅ |
| Fin de course à galet (`limit-switch`) | 0,30 × 0,35 × 0,25 | 178 | décor | Interrupteur étiqueté, levier à galet appuyé sur une came jaune posée sur un rail, câble | ❌ retiré |
| Électro-aimant de levage (`lifting-magnet`) | 0,80 × 1,20 × 0,80 | 402 | décor | Disque à bande jaune et nervures tenant une tôle, trois chaînes, manille, câble d’alimentation | ❌ retiré |
| Groupe convertisseur (`motor-generator-set`) | 1,40 × 0,70 × 0,50 | 282 | voyant (`lamp`) | Moteur et génératrice sur châssis, accouplement sous carter jaune, boîtes à bornes, poste à deux cadrans et deux voyants qui s’allument | ❌ retiré |
| Bobineuse (`coil-winder`) | 0,70 × 0,60 × 0,50 | 402 | voyant (`lamp`) | Poupée à compteur « 250 » qui s’allume et manivelle, bobine de fil de cuivre, contre-poupée, bobine d’alimentation et guide-fil | ❌ retiré |

Total du lot : 7 104 triangles pour vingt modèles, 355 en moyenne ; le plus lourd est le palan à chaîne (478  sous le budget de 600). Après revue : sept modèles dans le kit (dont la transmission sans verdict)  2 312 triangles.

Placement dans le Studio :

- Au plafond : palan à chaîne (centre à 1,80 m).
- Au mur : compteur mécanique.

Supports d’indices : compteur « 04718 », ergots des cinq pistes du programmateur, indicateur de position de la vanne, flèche du ventilateur.

Limites du lot 21 :

- Rien ne tourne ni ne coulisse : courroie, tambour et cames sont figés.
- Le treuil, le programmateur et le compteur restent du décor ; les relier à la manivelle, au sélecteur ou au compteur demandera un lot de mécanique à part.

## Lot 22 : objets d’énigme de base, validé (anse du cadenas retirée)

Lancé le 2026-12-04 après la question du concepteur (« est-ce qu’il ne reste pas des assets plus basiques et nécessaires à mettre en place ? ») : au lieu de vingt décors, treize modèles proposés pour les objets que les énigmes demandent le plus souvent (docs/21, « Ordre conseillé »). Chacun est dessiné pour une mécanique existante et joué dans une scène du Lab. Aucune mécanique nouvelle. Page de revue : [Nouveaux modèles, lot 22](https://claude.ai/artifact/5bxp1du6BgDiz7jvyBibUr) (verdicts dans la collection `verdicts-decor-22`, capture de la scène en tête de page).

| Asset (id) | Taille (m) | Triangles | Mécanique | Ce qu’il montre | État |
|---|---|---|---|---|---|
| Lampe UV murale (`uv-lamp`) | 0,50 × 0,10 × 0,10 | 90 | `light`, `lamp` | Tube violet (partie `light`) sous un capot « UV » : sa lumière révèle un marquage `reveal: 'light'` | ✅ |
| Interrupteur mural bas (`wall-switch`) | 0,10 × 0,14 × 0,035 | 38 | `switch` | Plaque, enjoliveur et bascule allumée quand l’interrupteur est fermé, à hauteur du robot | ✅ |
| Bouton poussoir mural (`wall-button`) | 0,10 × 0,10 × 0,05 | 82 | `counter`, `timed-button`, `step-button`, `switch` | Plaque, bague acier et bouton rond qui s’allume | ✅ |
| Cadenas à molettes (corps) (`padlock-body`) | 0,26 × 0,26 × 0,10 | 40 | décor | Corps en laiton, trous de l’anse, fenêtre noire des molettes, repère blanc | ✅ |
| Molette chiffrée (`padlock-dial`) | 0,065 × 0,07 × 0,07 | 206 | `crank` (axe x, 10 crans) | Dix pans chiffrés de 0 à 9 entre deux bagues : le cran k + 1 montre k devant | ✅ |
| Digicode à écran (`digicode`) | 0,16 × 0,24 × 0,05 | 252 | `terminal`, `keypad` | Boîtier, écran (partie `light`, allumé une fois le code accepté), douze touches chiffrées, annulation rouge et validation verte | ✅ |
| Coffre à code (caisson) (`safe-body`) | 0,60 × 0,60 × 0,50 | 100 | décor, avec collisions | Caisson ouvert devant sur quatre pieds, doublure sombre, plaque en laiton, trous de pênes | ✅ |
| Porte de coffre (`safe-door`) | 0,52 × 0,52 × 0,05 | 140 | `door`, `slider` | Plaque épaisse, panneau en relief, volant à trois branches, paumelles, plaque de nom | ✅ |
| Carte d’accès (`access-card`) | 0,10 × 0,006 × 0,065 | 56 | `item` | Carte blanche à bande bleue, puce dorée, photo et numéro « 038 » | ✅ |
| Chatière pour robot (`robot-flap`) | 0,62 × 0,46 × 0,05 | 52 | `door`, `slider` | Panneau guillotine à la taille de R-01, bande de danger, pictogramme du robot, prise pour les doigts | ✅ |
| Grille d’aération basse (`vent-cover`) | 0,62 × 0,46 × 0,04 | 160 | `door`, `slider` | Cadre, six lames inclinées, quatre vis : se lève une fois dévissée | ✅ |
| Vis de blocage (`screw-socket`) | 0,12 × 0,12 × 0,03 | 62 | `socket` | Plaque jaune, grosse vis cruciforme, voyant allumé quand le tournevis est engagé | ✅ |

Verdicts du 2026-12-04 : douze modèles validés ; l’anse du cadenas (`padlock-shackle`, 160 triangles) est retirée (« À retirer », sans commentaire). Le cadenas n’a plus de pièce mobile : le bon code ouvre la grille de la cage.

Total du lot : 1 278 triangles pour douze modèles, 107 en moyenne ; le plus lourd est le digicode (252, sous le budget de 600).

Branchements :

- Le lecteur de badge existant (`badge-reader`, lot 11) accepte aussi `socket` : il prend la carte d’accès et son voyant s’allume.
- Le tournevis existant (`screwdriver`) sert d’objet à la vis de blocage.
- La grille de la cage reprend la grille de cellule (`cell-bars`), la porte ouest la porte industrielle.

Prefabs ajoutés (`src/content/prefabs.ts`), posés contre un mur dont la face est le plan z = 0 :

- `uv-clue` : interrupteur bas, lampe UV éteinte, marquage « CADENAS 3 7 1 » révélé par la lampe.
- `combination-padlock` : cage à grille, gâche, cadenas, trois molettes (`crank` à dix crans), trois comparateurs et deux `and` ; le bon code ouvre la grille et libère un tournevis.
- `model-safe` : caisson à collisions (un objet tient dedans), porte coulissante, digicode (`terminal`, code « 2604 »), code au sol révélé par la lampe du robot, carte d’accès dans le coffre. L’ancien prefab `code-safe` reste inchangé (vitrine).
- `robot-flap` : cloison de 1,80 m avec ouverture de 62 × 46 cm, chatière levée six secondes par un bouton de chaque côté (`or`).
- `vent-passage` : même cloison, grille vissée, vis de blocage et tournevis.

Aile « Objets d’énigme de base » (`objets-base`, salle `puzzle-basics-lab`, 8 × 6 m, deux plafonniers) : les cinq prefabs, un réduit fermé au nord-est, le lecteur de carte et la porte ouest. Le tournevis de la cage dévisse la grille du réduit, la carte du coffre ouvre la porte ouest. Objectifs dans l’ordre : lampe UV, marquage révélé, cage, grille, coffre, lecteur, porte, chatière. `tests/puzzle-basics.test.ts` joue chaque étape avec le monde réel (portée, occlusion, lampe du robot, passage de R-01 par la chatière jusqu’à la plaque du réduit). Depuis l’ADR 0080, c’est une aile de la galerie fusionnée « Galerie du kit : décor et objets d’énigme » (`galerie-kit`, plan 2D) : la station `objets-base` y place le robot avec ces objectifs.

Placement dans le Studio : au mur pour la lampe UV, l’interrupteur, le bouton, le digicode, la vis et la grille.

Limites du lot 22 :

- La molette est dessinée pour l’axe x ; sur un autre axe, ses chiffres ne sont plus face au joueur.
- La porte du coffre, la chatière et la grille coulissent (mécanique `door`) : rien ne pivote sur ses gonds.
- La carte et le cadenas portent des chiffres de décor ; les codes de la scène sont toujours donnés par un marquage (indice garanti).

## Lot 23 : portes animées, validé

Demandé le 2026-12-04 (« améliorer les portes (et assembler les modèles existants ?) ; ajouter un maximum de portes possible avec animation d’ouverture et de fermeture »). Le moteur dessine maintenant chaque porte en mouvement et sait faire pivoter un vantail sur ses gonds ([docs/engine/28](engine/28-portes-animees.md), ADR 0064, schéma v27). Six modèles nouveaux complètent les portes des lots 10, 11, 14 et 22, et onze prefabs assemblent huisseries, vantaux et commandes. Page de revue : [Nouveaux modèles, lot 23](https://claude.ai/artifact/6qPMTngbiHiDETrm4h94fu) (verdicts dans la collection `verdicts-decor-23`, captures de la galerie en tête de page).

| Asset (id) | Taille (m) | Triangles | Mécanique | Ce qu’il montre | État |
|---|---|---|---|---|---|
| Porte battante de bureau (`swing-door`) | 1,00 × 2,18 × 0,05 | 78 | `door` (battante ou coulissante) | Vantail peint, oculus dépoli, béquilles à 1 m, plaque de poussée basse à hauteur de R-01 avec sa flèche, plinthe en acier, paumelles à −x | ✅ |
| Vantail va-et-vient à hublot (`porthole-door`) | 0,60 × 2,00 × 0,05 | 86 | `door` | Hublot, plaques de poussée, plinthe, butoir en caoutchouc sur le bord libre ; l’autre vantail est le même modèle tourné | ✅ |
| Portillon à barreaux (`low-gate`) | 0,90 × 1,00 × 0,05 | 164 | `door` | Montants, trois traverses, sept barreaux ronds, loquet jaune et sa poignée, deux gonds | ✅ |
| Porte de grange coulissante (`barn-door`) | 1,10 × 2,20 × 0,10 | 196 | `door` | Planches en deux tons, écharpe en Z, deux suspentes et leurs roues qui roulent sur le rail, poignée creuse | ✅ |
| Rail de porte coulissante (`door-rail`) | 2,40 × 0,06 × 0,05 | 74 | décor | Fer plat sur trois pattes murales, butées en caoutchouc ; sert aussi de caisson à la porte vitrée | ✅ |
| Bouton d’ouverture de porte (`door-opener`) | 0,15 × 0,15 × 0,04 | 116 | `switch`, `timed-button`, `lamp` | Plaque acier, gros bouton bleu au pictogramme de vantaux qui s’écartent, anneau allumé quand la porte est commandée | ✅ |

Verdicts du 2026-12-04 : six « OK » ([compte rendu](reviews/2026-12-04-lot-23-nouveaux-modeles.json)).

Total du lot : 714 triangles pour six modèles (après faces cachées), 119 en moyenne ; aucune face superposée visible.

Prefabs ajoutés (`src/content/door-prefabs.ts`), chacun une travée de mur de 2 m (12 cm d’épaisseur, 2,40 m de haut) le long de x, face avant en +z :

| Prefab | Vantail (modèle) | Mouvement | Commande |
|---|---|---|---|
| `door-office` | `swing-door` dans une huisserie (`door-frame`, avec ses collisions) | battant, gonds à gauche, s’ouvre vers l’arrière | bouton d’ouverture de chaque côté, 8 s (`or`) |
| `door-double` | deux `porthole-door` | battants, gonds aux deux bords | détecteur de présence (`zone`) de part et d’autre |
| `door-auto-glass` | `glass-door` sous un caisson (`door-rail`) | coulisse de 90 cm en 0,6 s | détecteur de présence |
| `door-barn` | `barn-door` sur son rail | coulisse de 90 cm, roues sur le rail | interrupteur de chaque côté (`xor`) |
| `door-cell` | `cell-bars` | coulisse | carte d’accès (posée au sol) dans le lecteur de badge |
| `door-vault` | `vault-door` (1,40 m, 35 cm d’épaisseur) | battante, 2,5 s, vers l’avant | digicode, code noté au mur |
| `door-bulkhead` | `bulkhead-door` | battante, vers l’avant | bouton temporisé de chaque côté, 10 s |
| `door-rollup` | `rollup-door` | monte de 2,25 m dans le plafond en 2,5 s | bouton d’ouverture de chaque côté (`xor`) |
| `door-fire` | `fire-door` | coulisse ; ouverte au départ | déclencheur d’alarme : la porte se ferme (`not`) |
| `door-gate` | `low-gate` dans une clôture de 1 m | battant | bouton temporisé de chaque côté, 6 s |
| `door-cold-room` | `cold-room-door` | battante, vers l’avant | bouton d’ouverture de chaque côté (`xor`) |

`turnedPrefab` donne la même travée tournée d’un demi-tour (positions, courses, gonds et marquages) pour un mur dont la face avant regarde −z.

Scène du Lab « Galerie des portes » (`galerie-portes`, salle `door-gallery-lab`, 12 × 12 m, quatre plafonniers) : deux murs de six travées à 2 m du centre ; R-01 part du hall entre eux. Rangée nord : bureau, double porte, porte vitrée, grange, cellule, coffre. Rangée sud (tournée) : porte étanche, rideau, coupe-feu, portillon, chambre froide et la chatière du lot 22. Objectifs dans l’ordre : les douze portes ouvertes, sauf la coupe-feu fermée par l’alarme. `tests/door-gallery.test.ts` joue chaque porte avec le monde réel : fermée, R-01 ne passe pas ; ouverte, il traverse jusqu’au couloir ; un vantail ouvert barre le côté où il s’est rabattu.

Limites du lot 23 :

- La logique ouvre et ferme une porte d’un coup ; seul le dessin prend son temps. Pendant le mouvement, R-01 peut traverser le vantail dessiné, et un vantail qui se ferme ne pousse rien.
- Un vantail pivote d’un quart de tour exactement, autour d’un axe vertical : ni trappe qui bascule, ni porte qui s’ouvre à 180°.
- Les portes, battantes ou non, ne coupent pas les rayons lumineux (règle inchangée de l’optique).
- Le portillon, la porte étanche et la chambre froide n’ont pas de modèle de côté : tourner le modèle d’un demi-tour met la poignée de l’autre côté.

## Lot 24 : portes et commandes, deuxième série ; charnières horizontales, validé (fusible, boîte à fusibles et volant repris)

Demandé le 2026-12-04 (« 2 et 3 » : autres portes et commandes, et pivot à axe horizontal). Le moteur fait maintenant tourner un vantail autour d’une charnière horizontale ([docs/engine/28](engine/28-portes-animees.md), [ADR 0066](adr/0066-charnieres-horizontales.md), schéma v28) : barrière levante, pont-levis, trappe murale basculante, trappe de sol. Neuf modèles nouveaux et douze prefabs. Page de revue : [Nouveaux modèles, lot 24](https://claude.ai/artifact/WCrXM66FU9Q7CEpNnYhVJ5) (verdicts dans la collection `verdicts-decor-24`, captures de la galerie 2 en tête de page).

| Asset (id) | Taille (m) | Triangles | Mécanique | Ce qu’il montre | État |
|---|---|---|---|---|---|
| Herse (`portcullis`) | 1,20 × 2,20 × 0,10 | 314 | `door` (monte) | Grille de fers plats croisés, pointes en bas, traverse haute boulonnée | ✅ |
| Vantail de porte d’ascenseur (`elevator-leaf`) | 0,50 × 2,10 × 0,05 | 60 | `door` (coulisse) | Inox brossé, joint caoutchouc sur le bord de fermeture (+x), bande de danger au pied ; l’autre vantail est le même modèle tourné | ✅ |
| Lisse de barrière levante (`barrier-arm`) | 1,80 × 0,08 × 0,08 | 124 | `door` (charnière horizontale) | Lisse rayée rouge et blanc, moyeu à −x, catadioptre en bout | ✅ |
| Fût de barrière levante (`barrier-post`) | 0,30 × 0,50 × 0,30 | 82 | `lamp` | Fût jaune, moyeu de la lisse à 0,37 m, trappe de service, feu en dôme allumé quand la barrière est levée | ✅ |
| Pont-levis (`drawbridge`) | 1,20 × 1,60 × 0,08 | 250 | `door` (charnière horizontale, en bas) | Planches sur longerons, charnière en bas, anneaux des chaînes en haut | ✅ |
| Trappe murale basculante (`tilt-hatch`) | 0,60 × 0,50 × 0,04 | 124 | `door` (charnière horizontale, en haut) | Charnière en haut, barre de traction en bas, flèche vers le haut | ✅ |
| Fusible (`fuse`) | 0,12 × 0,04 × 0,04 | 72 | `item` | Cartouche en céramique à six pans, culots en laiton, bande de calibre (156 au premier passage) | 🔁 lot 25 |
| Boîte à fusibles (`fuse-box`) | 0,30 × 0,36 × 0,12 | 112 | `socket`, `lamp` | Un seul porte-fusible, vide, porte ouverte, étiquette éclair, voyant vert (322 et trois emplacements au premier passage) | 🔁 lot 25 |
| Volant de manœuvre (`handwheel`) | 0,36 × 0,36 × 0,12 | 258 | `crank` | Jante en tore (douze sections jointives), trois rayons, poignée, moyeu sur platine (jante de douze barres qui se chevauchaient au premier passage) | 🔁 lot 25 |

Total du lot au premier passage : 1 722 triangles pour neuf modèles (après faces cachées, 1 966 construits), 191 en moyenne ; aucune face superposée visible.

Verdicts du 2026-12-04 ([compte rendu](reviews/2026-12-04-lot-24-nouveaux-modeles.json)) : six « OK » ; à reprendre : le fusible (« petit composant, pas besoin d’autant de polygones »), la boîte à fusibles (« réduire le nombre de polygones, un seul emplacement pour le fusible ? »), le volant (« utiliser un tore pour la jante ? la partie ronde a des problèmes de maillage »). Second passage dans la page du lot 25 : fusible à six pans (72 triangles), boîte à un seul emplacement (112), jante du volant en tore, sections jointives sans recouvrement (258), nouvel outil `torus` du kit.

Prefabs ajoutés (`src/content/door-prefabs-2.ts`), mêmes travées de 2 m que le lot 23 :

| Prefab | Porte (modèle) | Mouvement | Commande |
|---|---|---|---|
| `door-airlock` | deux `airlock-door` et une chambre de 1,60 m | montent de 2,10 m en 1,6 s | quatre boutons (appel et chambre, de chaque côté) ; verrouillage : une porte ne s’ouvre que si l’autre est fermée (`or`, `not`, `and`) |
| `door-elevator` | deux `elevator-leaf` | s’écartent de 49 cm chacun | bouton d’appel de chaque côté, lanterne allumée pendant l’ouverture |
| `door-portcullis` | `portcullis` | monte de 2,10 m | `handwheel` (manivelle à 4 crans) : levée au quatrième cran seulement |
| `barrier-gate` | `barrier-arm` sur `barrier-post` | se dresse (charnière horizontale) | bouton sur le fût et de l’autre côté ; feu du fût |
| `door-drawbridge` | `drawbridge` | se couche dans le hall (charnière en bas), R-01 roule dessus | levier à deux crans ; interrupteur de l’autre côté (`xor`) |
| `door-photocell` | `swing-door` | battante | cellule sous capot éclairée par la lampe de R-01 ; reste ouverte (bascule) |
| `hatch-tilt` | `tilt-hatch` | bascule vers le haut (charnière en haut), R-01 passe dessous | bouton temporisé de chaque côté |
| `door-fuse` | `airlock-door` (porte blindée) | monte de 2,10 m | fusible posé au sol, à mettre dans la boîte |
| `door-key` | `swing-door` | battante | clé dans une cache au sol sous une trappe (charnière horizontale) qu’ouvre un interrupteur, puis serrure |
| `door-pattern` | `swing-door` | battante | trois boutons dans l’ordre noté au mur (3 · 1 · 2) |
| `door-crate` | `swing-door` | battante | caisse poussée (E, 25 cm par poussée) sur une plaque de pesée |
| `door-scanner` | `swing-door` | battante | caméra (`cctv-camera`) : R-01 la regarde à moins de 1,40 m ; reste ouverte |

Scène du Lab « Galerie des portes 2 » (`galerie-portes-2`, 12 × 12 m, quatre plafonniers) : rangée nord sas, ascenseur, herse, barrière, pont-levis, cellule photoélectrique ; rangée sud (tournée) trappe basculante, fusible, clé, ordre des boutons, caisse, scanner. `tests/door-gallery-2.test.ts` joue chaque porte de bout en bout avec le monde réel, vérifie le verrouillage du sas, et insère chaque prefab seul et tourné.

Limites du lot 24 :

- Mêmes limites que le lot 23 pour le mouvement : la logique est instantanée, R-01 peut traverser le vantail dessiné pendant qu’il bouge.
- Une charnière horizontale fait aussi un quart de tour exactement ; le pont-levis n’a pas de chaînes animées (les anneaux sont fixes).
- La cellule photoélectrique voit aussi les lampes de la salle : le prefab la met sous un capot.
- Le scanner détecte l’orientation de R-01, pas son image : pas de balayage de la caméra (option 1, à venir).

## Lot 25 : caméra de surveillance et imprimante, validé (imprimante basse retirée)

Demandé le 2026-12-03 (« système de caméra de surveillance + imprimante qui sort un document »), repris le 2026-12-04 (« suite »). Deux mécanismes nouveaux ([docs/engine/29](engine/29-surveillance-impression.md), [ADR 0067](adr/0067-camera-imprimante.md), schéma v29) : la caméra voit R-01 dans son cône, balaie et le suit ; l’imprimante sort une feuille (un marquage de la salle, caché jusque-là). Trois modèles nouveaux et le second passage de trois modèles du lot 24. Page de revue : [Nouveaux modèles, lot 25](https://claude.ai/artifact/PN9DkoWfRe1WAwtyUwnBKc) (verdicts dans la collection `verdicts-decor-25`, captures de la scène en tête de page). Cinq « OK » : caméra, support, et fusible, boîte à fusibles et volant du lot 24 repris ; l’imprimante basse (`laser-printer`) est retirée ([compte rendu](reviews/2026-12-04-lot-25-nouveaux-modeles.json)). Le mécanisme `printer` passe sur l’imprimante de bureau déjà validée (`printer`, lot 1), dont la fente est déclarée dans le kit (`slot`) : la feuille sort au-dessus de son bac. Jamais livrée sur `main` : aucune migration.

| Asset (id) | Taille (m) | Triangles | Mécanique | Ce qu’il montre | État |
|---|---|---|---|---|---|
| Caméra de surveillance orientable (`security-camera`) | 0,14 × 0,12 × 0,30 | 90 | `security-camera`, `facing-sensor` | Tête seule, centrée sur son pivot : boîtier sous casquette, objectif et vitre sur +z, presse-étoupe arrière, bloc de pivot dessous, LED rouge allumée quand elle voit R-01 | ✅ |
| Support mural de caméra (`camera-bracket`) | 0,10 × 0,20 × 0,26 | 72 | décor | Platine murale et ses deux vis, bras et sa jambe de force, montant dont le haut porte le pivot de la tête | ✅ |
| Imprimante de bureau (`laser-printer`) | 0,44 × 0,30 × 0,40 | 88 | `printer`, `lamp` | Basse, à hauteur de R-01 : tiroir à papier, bac de sortie vide sous la fente (à mi-hauteur, d’où sort la feuille), capot, panneau de commande, LED verte une fois la page sortie | ❌ retiré |

Total : 250 triangles pour trois modèles (après faces cachées) ; avec le second passage du lot 24, 692 pour six ; aucune face superposée visible.

Prefabs ajoutés (`src/content/surveillance-prefabs.ts`), mêmes travées de 2 m que les portes :

| Prefab | Caméra ou imprimante | Commande de la porte |
|---|---|---|
| `camera-corridor` | caméra qui balaie (±43°, aller-retour en 10 s), à gauche de l’entrée, et qui suit R-01 | bouton d’ouverture de chaque côté, sauf pendant l’alarme |
| `camera-breaker` | caméra fixe qui regarde l’entrée le long du mur | détecteur de présence, sauf pendant l’alarme ; le disjoncteur, derrière la caméra, la coupe |
| `printer-code` | imprimante de bureau du kit, bouton « Imprimer » au-dessus | digicode dont le code est sur la feuille imprimée (posée au sol, lisible avec E) |

Vue par une caméra, R-01 déclenche l’alarme : la sirène clignote et la porte reste fermée au moins cinq secondes et tant que la caméra le voit.

Aile « Surveillance et impression » (`surveillance`, 10 × 8 m, quatre plafonniers) : les trois travées au nord du hall. `tests/surveillance-lab.test.ts` joue chaque porte : vu en approchant, R-01 reste dehors ; en passant quand la caméra regarde ailleurs, puis sous elle le long du mur, il n’est jamais vu ; le disjoncteur s’atteint hors de vue ; le code imprimé ouvre le digicode. Depuis l’ADR 0080, c’est une aile de la galerie fusionnée « Galerie du kit : surveillance et voix » (`galerie-voix`, plan 2D) : la station `surveillance` y place le robot avec ces objectifs.

Limites du lot 25 :

- La caméra voit deux points de R-01 (centre et œil), pas sa silhouette.
- Le cône dessiné n’est coupé que par la profondeur (murs, sol), pas par les objets non solides.
- Une imprimante imprime une seule feuille, une seule fois.

## Lot 26 : haut-parleurs et interphone, validé

Demandé dans la liste du concepteur (« interphone ou haut-parleur mural, audio à créer »), fait le 2026-12-04 (« suite »). Un mécanisme nouveau ([docs/engine/30](engine/30-haut-parleurs.md), [ADR 0068](adr/0068-haut-parleur.md), schéma v30) : le haut-parleur annonce un message en sous-titre, noté dans le carnet, précédé d’un carillon et suivi d’une mélodie de chiffres écrite. L’interphone de porte du lot 11 (`intercom`, validé) le porte aussi, inchangé. Page de revue : [Nouveaux modèles, lot 26](https://claude.ai/artifact/21J5sxjDh7BVCRMGVYyEto) (verdicts dans la collection `verdicts-decor-26`, captures de la scène en tête de page). Trois « OK » ([compte rendu](reviews/2026-12-04-lot-26-nouveaux-modeles.json)). C’est le dernier lot d’assets : le concepteur arrête là les ajouts pour structurer le catalogue.

| Asset (id) | Taille (m) | Triangles | Mécanique | Ce qu’il montre | État |
|---|---|---|---|---|---|
| Pavillon de sonorisation (`pa-horn`) | 0,24 × 0,26 × 0,34 | 142 | `speaker`, `lamp` | Platine murale, étrier, moteur, pavillon évasé à bouche sombre vers +z, voyant ambre sous lui | ✅ |
| Enceinte murale (`wall-speaker`) | 0,20 × 0,30 × 0,14 | 72 | `speaker`, `lamp` | Caisson sur patte murale, façade, boomer (suspension claire, cône, cache-noyau), tweeter, voyant ambre | ✅ |
| Haut-parleur de plafond (`ceiling-speaker`) | 0,30 × 0,06 × 0,30 | 144 | `speaker`, `lamp` | Collerette ronde, grille vers le bas et son centre, voyant ambre sur la collerette | ✅ |

Total : 358 triangles pour trois modèles, 330 après faces cachées ; aucune face superposée visible.

Prefabs ajoutés (`src/content/speaker-prefabs.ts`), mêmes travées de 2 m que les portes :

| Prefab | Qui parle | Ce qui ouvre la porte |
|---|---|---|
| `intercom-code` | l’interphone, quand R-01 sonne (E) | le code annoncé, au digicode |
| `pa-tune` | le pavillon, quand R-01 approche de la porte | la mélodie annoncée (3 1 4 2), tapée au clavier |
| `speaker-order` | l’enceinte, au bouton d’appel | les trois boutons dans l’ordre annoncé (2, 3, 1) |

Aile « Haut-parleurs et interphone » (`haut-parleurs`, 10 × 8 m) : les trois travées au nord du hall, un haut-parleur de plafond qui accueille R-01 quand il quitte le départ. `tests/speaker-lab.test.ts` joue chaque porte de bout en bout. Depuis l’ADR 0080, c’est une aile de la galerie fusionnée « Galerie du kit : surveillance et voix » (`galerie-voix`, plan 2D) : la station `haut-parleurs` y place le robot avec ces objectifs.

Limites du lot 26 :

- Pas de voix : le message est lu.
- Toute la salle entend ; un seul sous-titre à la fois (le plus récent), les autres dans le carnet.
- L’interphone n’a pas de voyant.

## Après les lots : le catalogue rangé

Le concepteur a arrêté les ajouts après le lot 26 (2026-12-04) : « structurer tous les assets ajoutés avec ceux existants, rendre le catalogue compact et facile d’utilisation ».

Les 507 modèles du kit, les pièces et les prefabs sont rangés dans `src/content/catalog-sections.ts`, décrit dans [docs/engine/31](engine/31-catalogue.md) et l’[ADR 0069](adr/0069-catalogue-compact.md). Le décor est classé par pièce, les portes et commandes par usage, et les variantes sont regroupées. Les portes et commandes de ces lots fonctionnent dès l’ajout.

Un lot d’assets futur range ses modèles dans ce fichier : le test de couverture l’exige.

## Pistes pour les lots suivants

Proposées au concepteur le 2026-12-03, en plus de sa liste ci-dessous. Celles qui ne demandent aucune mécanique nouvelle sont marquées « décor ».

| Groupe | Assets | Mécanique |
|---|---|---|
| Ceux d’avant | Blouse et casque sur une patère (blouse : ✅ lot 7), mug « AGI-R », badge de chercheur sur son cordon | décor, `item` |
| Supports d’indices | Autocollants de danger, tube à plans | décor |
| Labo scientifique | Sorbonne vitrée, centrifugeuse, incubateur, bocaux d’échantillons, boîte à gants, bonbonne d’azote : ✅ lot 7 | décor ; vitres en cadres seuls ou opaques |
| Échelle du robot | Seuil de porte et rampe, cale de porte, gaine de ventilation praticable, rideau à lanières (retiré au lot 11) | rampe et passage à créer |
| Structure | Cloison vitrée à store, garde-corps, passerelle en caillebotis, porte coupe-feu à hublot, fenêtre murée | décor ; transparence à vérifier |
| Abandon | Lierre, toiles d’araignée, éclats de verre, étagère renversée, feuilles mortes, écran fissuré, flaque | décor ; jamais devant un indice |
| Autres pièces | Infirmerie (lit, pied à perfusion, civière, trousse murale : ✅ lot 6), sanitaires (lavabo, banc), serre (semis, lampe horticole, arrosoir, enrouleur : ✅ lot 16 ; hydroponie : ✅ lot 17), dortoir et buanderie (✅ lot 18), salle de contrôle et poste de sécurité (✅ lot 19), toit et extérieur technique (✅ lot 20), électromécanique (✅ lot 21, en partie), objets d’énigme de base (✅ lot 22) | décor, voyant pour la lampe |
| Plus tard | Aquarium | réfraction (docs/27) |

## Lots suivants : à créer

Liste du concepteur (2026-12-03). Les assets déjà dans le kit sont indiqués pour ne pas les refaire.

| Asset | Mécanique | Notes | État |
|---|---|---|---|
| Caméra de surveillance qui suit le joueur | `security-camera` (v29) | Tête orientable, voyant rouge, cône dessiné ; docs/engine/29 | ✅ lot 25 |
| Interphone ou haut-parleur mural | `speaker` (v30) | Annonce sous-titrée, mélodie écrite ; docs/engine/30 | ✅ lot 26 |
| Armoire à bandes magnétiques, lecteur à bobines | décor | Bobines visibles | ✅ lot 5 |
| Antenne relais, parabole | décor | Extérieur ou toit | 🔁 lot 20 |
| Paillasse, tabouret de labo, hotte aspirante, armoire à produits | décor | La table optique et l’établi existent | ⬜ |
| Poste à souder, loupe sur bras articulé, multimètre | décor, `item` pour le multimètre | Poste à souder et multimètre repris, validés au second passage | ✅ lot 5 |
| Rack de cartes électroniques, carte seule (objet) | décor, `item` pour la carte | La carte peut aller dans un socle | ✅ lot 5 |
| Écran de projection, table lumineuse | surface de projection (docs/27) | docs/21 § 4 | ⬜ |
| Poteau et chaîne, barrière de chantier | décor | Le cône de balisage existe | ✅ lot 3 |
| Gyrophare, bloc de secours « sortie », veilleuse au sol | voyant (`lamp`) | Le voyant à dôme existe | ✅ lot 3 |
| Néon décroché qui pend | lumière | La réglette existe : variante suspendue en biais | ✅ lot 12 |
| Photo instantanée, post-it, badge d’accès | `item` | Petits objets lisibles en vue embarquée ; docs/21 § 6 ; badge retiré | ✅ lot 3 |
| Calendrier mural, planning à fiches | décor | Support de date ou d’ordre | ✅ lot 3 |
| Coude, té et bride de conduite | décor | Complètent les conduites droite verticale et horizontale | ✅ lot 3 |
| Armoire électrique ouverte, transformateur | décor | Armoire retirée | ✅ lot 5 |
| Pompe, compresseur, chaudière | décor | Le générateur et la citerne existent | ✅ lot 5 |
| Extincteur | décor, `item` | | ✅ lot 3 |
| Bidon, jerrican, bouteille de gaz | décor, bloc poussable | Le fût existe ; bidon retiré | ✅ lot 3 |
| Lit de camp, sac de couchage | décor | Sac de couchage retiré | ✅ lot 3 |
| Échiquier avec une partie en cours | décor | Position des pièces en géométrie | ✅ lot 3 |
| Cible de fléchettes | décor | | ✅ lot 3 |
| Parapluie, paire de bottes, sac à dos oublié | décor, `item` | Bottes retirées | ✅ lot 3 |
| Seau et serpillière, chariot de ménage | décor, bloc poussable | | ✅ lot 3 |
| Escabeau | décor | Obstacle d’échelle | ✅ lot 3 |

## Procédure de revue d’un lot

1. Construire les modèles et passer `npm test` (géométrie, boîte de l’entité, rotation, pack).
2. Produire la page du lot :
   `node tools/model-audit/run.mjs <dossier> --only id1,id2,… --batch <nom> --title "<titre>"`.
   `--only` ne garde que les modèles listés ; `--batch` range les verdicts dans la collection `verdicts-<nom>`, à part des revues complètes.
3. Publier `review.html` avec `review-data.json` à côté, capacité `db`.
4. Relire les verdicts, reprendre les modèles, consigner le compte rendu dans `docs/reviews/` et mettre à jour l’état ci-dessus.
