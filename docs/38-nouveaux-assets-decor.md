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
