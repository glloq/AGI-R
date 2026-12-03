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

## Lot 2 : revu, second passage en revue

Choisis par le concepteur le 2026-12-03 dans une liste complémentaire. Premier passage : [Nouveaux modèles, lot 2](https://claude.ai/artifact/2icEpu8raTTc8PPrAUgoJA) (collection `verdicts-decor-2`) ; 18 « OK », 6 à retravailler, 1 à refaire, 1 à retirer ; verdicts, notes et réponses dans [docs/reviews/2026-12-03-lot-2-nouveaux-modeles.json](reviews/2026-12-03-lot-2-nouveaux-modeles.json). Second passage sur les sept modèles repris : [Lot 2 — second passage](https://claude.ai/artifact/2e5AUw7W3ppCw9yC8VfQMb) (collection `verdicts-decor-2b`), qui montre l’ancienne forme à côté de la nouvelle.

La boîte à lunch (`lunch-box`) est retirée du kit à la demande du concepteur. Elle n’a jamais été livrée sur `main` ni posée dans une salle : aucune migration de schéma.

| Asset (id) | Taille (m) | Triangles | Mécanique | Usage en énigme | État |
|---|---|---|---|---|---|
| Téléphone à cadran (`rotary-phone`) | 0,22 × 0,12 × 0,24 | 208 | décor | Dix trous de cadran, carte du numéro ; combiné à écouteurs ronds, cordon spiralé | 🟡 repris |
| Corbeille à courrier (`letter-tray`) | 0,34 × 0,24 × 0,26 | 100 | décor | Trois étages, celui du milieu vide | ✅ |
| Lampe d’architecte à pince (`architect-lamp`) | 0,35 × 0,75 × 0,25 | 146 | décor | Pince en C, deux bras, abat-jour conique | ✅ |
| Tableau de disjoncteurs (`breaker-panel`) | 0,40 × 0,50 × 0,10 | 180 | décor | Douze disjoncteurs, un déclenché (manette basse) | ✅ |
| Compteur électrique (`electric-meter`) | 0,20 × 0,32 × 0,12 | 120 | décor | Index 04172 en chiffres à sept segments, repère du disque | ✅ |
| Boîte de dérivation (`junction-box`) | 0,20 × 0,30 × 0,08 | 136 | décor | Trois câbles de couleur qui descendent | ✅ |
| Ventilateur sur pied (`pedestal-fan`) | 0,45 × 1,30 × 0,35 | 186 | décor | Sans grille ; grande hélice à trois pales inclinées | 🟡 repris |
| Extracteur d’air (`extractor-fan`) | 0,30 × 0,30 × 0,10 | 128 | décor | Platine murale, cinq lames | ✅ |
| Plaque d’égout (`manhole-cover`) | 0,70 × 0,03 × 0,70 | 66 | décor | À plat, non solide ; deux trous de levage | ✅ |
| Grille de caniveau (`drain-grate`) | 0,60 × 0,02 × 0,25 | 34 | décor | À plat, non solide ; barreaux selon la longueur | ✅ |
| Étau (`bench-vise`) | 0,22 × 0,18 × 0,30 | 144 | décor | Mâchoires ouvertes, vis et levier | ✅ |
| Panneau à outils (`tool-pegboard`) | 1,00 × 0,60 × 0,05 | 366 | décor | Marteau, trois pinces, quatre clés mixtes, trois tournevis, clé à molette | 🟡 refait |
| Marteau (`hammer`) | 0,30 × 0,035 × 0,11 | 62 | objet (`item`) | | ✅ |
| Clé à molette (`adjustable-wrench`) | 0,25 × 0,02 × 0,07 | 52 | objet (`item`) | | ✅ |
| Tournevis (`screwdriver`) | 0,20 × 0,025 × 0,025 | 64 | objet (`item`) | | ✅ |
| Diable (`hand-truck`) | 0,50 × 1,20 × 0,45 | 176 | décor | | ✅ |
| Chariot de soudure (`welding-cart`) | 0,50 × 1,10 × 0,60 | 476 | décor | Tuyaux des bouteilles regroupés, tuyau enroulé au sol jusqu’au chalumeau posé | 🟡 repris |
| Câbles pendants (`hanging-cables`) | 0,60 × 0,80 × 0,30 | 116 | décor | Placés au plafond (centre à 2 m), non solides ; cuivre à nu au bout de trois câbles | ✅ |
| Dalle de plafond tombée (`fallen-ceiling-tile`) | 0,60 × 0,03 × 0,60 | 54 | décor | Cassée en deux, à plat, non solide | ✅ |
| Tas de gravats (`rubble-pile`) | 0,60 × 0,30 × 0,50 | 140 | décor | Deux monticules, blocs basculés, dalle appuyée, fers à béton | 🟡 repris |
| Réveil mécanique (`alarm-clock`) | 0,12 × 0,14 × 0,06 | 136 | objet (`item`) | Aiguilles arrêtées à 4 h 50 | 🟡 repris |
| Thermos (`thermos`) | 0,09 × 0,30 × 0,09 | 148 | objet (`item`) | | ✅ |
| Radio-cassette portable (`boombox`) | 0,50 × 0,25 × 0,14 | 202 | décor | Deux haut-parleurs, platine cassette | ✅ |
| Jeu de cartes étalé (`playing-cards`) | 0,40 × 0,012 × 0,18 | 38 | décor | Quatre cartes face visible (couleurs rouge et noire), paquet retourné ; non solide | ✅ |
| Globe terrestre (`desk-globe`) | 0,30 × 0,45 × 0,30 | 208 | décor | Sphère à facettes inclinée à 23,5°, continents peints, demi-méridien | 🟡 repris |

Total du lot : 3 686 triangles pour vingt-cinq modèles, 147 en moyenne ; le plus lourd est le chariot de soudure (476, sous le budget de 600), qui porte maintenant son tuyau enroulé et le chalumeau.

Placement dans le Studio : disjoncteurs, compteur, boîte de dérivation, extracteur et panneau à outils se posent au mur ; les câbles pendants au plafond ; la plaque d’égout, la grille, la dalle tombée et les cartes ne bloquent pas le robot.

Limites du lot 2 :

- Comme au lot 1, les indices sont figés dans la géométrie : index du compteur, disjoncteur déclenché, heure du réveil, cartes visibles.
- Le tableau de disjoncteurs n’est pas un mécanisme : ses manettes ne commandent rien.
- Le panneau à outils est complet et ses outils font partie du décor : ils ne se décrochent pas (le marteau, la clé à molette et le tournevis saisissables sont des modèles à part).
- L’hélice du ventilateur ne tourne pas.
- Le globe ne tourne pas ; ses continents sont schématiques (une facette par lettre d’une carte 10 × 6) et ne servent pas de carte.

## Lots suivants : à créer

Liste du concepteur (2026-12-03). Les assets déjà dans le kit sont indiqués pour ne pas les refaire.

| Asset | Mécanique | Notes | État |
|---|---|---|---|
| Caméra de surveillance qui suit le joueur | capteur d’orientation (à créer), animation de suivi | Tête orientable, voyant rouge ; docs/21 § 5 | ⬜ |
| Interphone ou haut-parleur mural | audio à créer | | ⬜ |
| Armoire à bandes magnétiques, lecteur à bobines | décor | Bobines visibles | ⬜ |
| Antenne relais, parabole | décor | Extérieur ou toit | ⬜ |
| Paillasse, tabouret de labo, hotte aspirante, armoire à produits | décor | La table optique et l’établi existent | ⬜ |
| Poste à souder, loupe sur bras articulé, multimètre | décor, `item` pour le multimètre | | ⬜ |
| Rack de cartes électroniques, carte seule (objet) | décor, `item` pour la carte | La carte peut aller dans un socle | ⬜ |
| Écran de projection, table lumineuse | surface de projection (docs/27) | docs/21 § 4 | ⬜ |
| Poteau et chaîne, barrière de chantier | décor | Le cône de balisage existe | ⬜ |
| Gyrophare, bloc de secours « sortie », veilleuse au sol | voyant (`lamp`) | Le voyant à dôme existe | ⬜ |
| Néon décroché qui pend | lumière | La réglette existe : variante suspendue en biais | ⬜ |
| Photo instantanée, post-it, badge d’accès | `item` | Petits objets lisibles en vue embarquée ; docs/21 § 6 | ⬜ |
| Calendrier mural, planning à fiches | décor | Support de date ou d’ordre | ⬜ |
| Coude, té et bride de conduite | décor | Complètent les conduites droite verticale et horizontale | ⬜ |
| Armoire électrique ouverte, transformateur | décor | | ⬜ |
| Pompe, compresseur, chaudière | décor | Le générateur et la citerne existent | ⬜ |
| Extincteur | décor, `item` | | ⬜ |
| Bidon, jerrican, bouteille de gaz | décor, bloc poussable | Le fût existe | ⬜ |
| Lit de camp, sac de couchage | décor | | ⬜ |
| Échiquier avec une partie en cours | décor | Position des pièces en géométrie | ⬜ |
| Cible de fléchettes | décor | | ⬜ |
| Parapluie, paire de bottes, sac à dos oublié | décor, `item` | | ⬜ |
| Seau et serpillière, chariot de ménage | décor, bloc poussable | | ⬜ |
| Escabeau | décor | Obstacle d’échelle | ⬜ |

## Procédure de revue d’un lot

1. Construire les modèles et passer `npm test` (géométrie, boîte de l’entité, rotation, pack).
2. Produire la page du lot :
   `node tools/model-audit/run.mjs <dossier> --only id1,id2,… --batch <nom> --title "<titre>"`.
   `--only` ne garde que les modèles listés ; `--batch` range les verdicts dans la collection `verdicts-<nom>`, à part des revues complètes.
3. Publier `review.html` avec `review-data.json` à côté, capacité `db`.
4. Relire les verdicts, reprendre les modèles, consigner le compte rendu dans `docs/reviews/` et mettre à jour l’état ci-dessus.
