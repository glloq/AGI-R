# 63 · Nouvelles cartes d'exemple (chantier EX)

Date : 2026-12-09. Demande de greg : supprimer toutes les scènes d'exemple et repartir sur des cartes
qui utilisent l'interconnexion des ateliers du Lab (Construire, Animer, Automatiser, Terminaux,
Meshs) et les outils récents (plan 2D, conduits, téléportation, tracés, panneaux, sols surélevés).
Décision de greg : tout supprimer, tests compris ; les tests navigateur et les bancs de performance
sont réécrits sur les nouvelles cartes.

## Inventaire de départ

55 scènes dans `src/content/lab-catalog.ts` (46 stations dans les salles de présentation),
37 modules de contenu. 76 fichiers e2e sur 95 ouvrent une scène ; les bancs B01 à B06
(`core/benchmark-scenarios.ts`, docs/03) aussi. Le README pointe vers les démos 1 à 4.

## Lots

| Lot | Contenu | État |
|---|---|---|
| EX-1 | Éclairage par pièce du plan (`rooms[].light`), carte « Complexe », helper `openTestRoom` | fait |
| EX-2 | Carte « Noir » (aucune lampe) | fait |
| EX-3 | Transition entre la carte éclairée et la carte noire | à préciser avec greg |
| EX-4 | Tests e2e et bancs réécrits sur les nouvelles cartes, suppression des 55 scènes, README | fait (voir § EX-4) |

## Éclairage par pièce (EX-1, ADR 0145)

Champ `rooms[].light` du plan : `cold` (néons froids), `warm` (lumière chaude), `emergency`
(secours rouge), `dim` (pénombre), `dark` (noir complet). Absent : la lumière du thème.

- Les lampes de la pièce (grille générée ou posées à la main sans aspect propre) prennent l'aspect,
  la couleur et la force du mode. `dark` ne génère aucune lampe ; une lampe posée à la main reste.
- L'ambiance de la pièce (soleils d'ambiance compris) est multipliée par la teinte du mode, au
  sommet comme les pièces sombres de l'ADR 0137 : une seule boucle par sommet, un `vec3` au lieu
  d'un `float`, aucun test par fragment en jeu.
- `emergency`, `dim` et `dark` comptent comme pièces sombres : la lampe du robot y porte son ombre.
- Plan 2D : liste « Éclairage » dans la barre de la pièce choisie.

## Cartes

- **Complexe** (`?scene=complexe`) : accueil chaud, couloir et sas aux néons froids (un néon
  défectueux, ambiance « Animer »), salle serveurs surélevée de 30 cm en pénombre, chaufferie en
  secours rouge (sa lampe en « Urgence »), réserve noire. Dix lampes posées au départ, sept depuis
  EX-4 : la carte tient sous le budget « PC modeste » (98 %, matériaux différents) et s'exporte pour
  le jeu sans confirmation de dépassement. Câbles (dont un câble de signal qui s'allume avec le
  disjoncteur), tuyaux (dont un tuyau solide au sol), lignes au sol, panneaux, conduits jumeaux avec
  téléportation de l'accueil vers la réserve noire, terminal, réactions, mémoire et objectifs.
  Trois fauteuils du même modèle pour l'atelier Meshs (« Cet objet seul » / « Tous »).
- **Noir** (`?scene=noir`) : sous-sol sans aucune lampe. Lampe du robot, lueur des commandes et un
  câble de signal jaune qui guide jusqu'à la salle des pompes ; capteur à éclairer avec la lampe ;
  code au mur visible sous la lampe.

## Questions de retour pour greg

1. Les teintes des modes (rouge de secours, chaud, froid) te conviennent-elles, ou faut-il les régler
   dans l'interface (couleur et force libres) ?
2. La transition « lumière → noir » : passage d'une carte à l'autre (enchaînement de niveaux, avec
   un sas où la lumière baisse), ou passage d'une pièce éclairée à une pièce noire dans la même carte
   (aujourd'hui la limite est nette, à la porte) ?
3. « Noir complet » garde un fond de 3 % d'ambiance pour que les volumes se devinent (docs/engine/24,
   `BLACK_FLOOR`). Faut-il descendre à 0 ?

## EX-4 : les anciennes scènes quittent le Lab (2026-12-09)

- Le catalogue du Lab (`src/content/lab-catalog.ts`) ne garde que **Complexe** et **Noir** ; « Charger » les montre sous « Cartes d’exemple », sans groupe de développement. Un lien vers une ancienne clé ouvre la scène par défaut (Complexe).
- Les 64 modules des anciennes scènes (démos, salles de présentation, galeries, salles de qualification) et leurs objectifs passent sous `tests/fixtures/scenes/`, avec un catalogue de test (`catalog.ts`) à la même API : les tests unitaires et les bancs du moteur (`tools/engine-audit`) gardent leurs salles exactes, hors du jeu.
- Les tests navigateur ouvrent des **salles figées** (`tests/e2e/fixtures/salles/*.json`, 70 fichiers, produites depuis ces scènes) par « Charger → fichier » (`openTestRoom`, `fixtureRoom` dans `tests/e2e/helpers.ts`) ; ce qui teste les liens, le chargement et l’endurance passe par `?scene=complexe` et `?scene=noir`.
- Bancs B01–B06 : sur Complexe (B01, B02, B03, B06), Noir (B04) et l’alternance Complexe ↔ Noir (B05, transition lumière → noir). Les mesures antérieures portaient sur les anciennes scènes : elles ne se comparent pas.
- README : « Jouer aux cartes d’exemple » (Complexe, Noir) remplace les démos et les salles de présentation.

## EX-5 : des affiches partout sur Complexe, en un seul dessin (2026-12-09)

Demande de greg : « un maximum de posters répartis sur la map afin de tester la charge et le rendu global ».

- **Complexe** reçoit des affiches (`affiche-<pièce>-<n>`) sur les murs des six pièces, à 1,45 m, en sautant portes, conduits, panneaux, interrupteurs, câbles et tuyaux au mur. Une affiche tous les 0,8 m : **103 affiches** (215 objets). La limite d'objets d'un niveau passe de 150 à 250 (décision de greg, 2026-12-09) ; la carte garde au moins 8 places libres pour l'auteur. Les 12 œuvres fournies alternent.
- **Atlas commun** (`SharedDecals`, `src/rendering/surfaces/decal.ts`) : chaque image distincte (œuvre, cadre, taille) est peinte une fois dans une case d'un atlas de 1024 × 1024 (16 cases, bord répété contre les fuites de mipmaps). Toutes les affiches simples (œuvre toujours visible, sans éclat d'indice ni écran de superposition, `atlasPoster`) partagent **une texture et un matériau**, dans l'éditeur comme en jeu. Une image qui ne tient plus garde la sienne.
- **Un seul dessin en jeu** : une affiche simple, non tournée et nommée nulle part ailleurs dans la salle (liaison, réaction, animation, imprimante, logique : `fixedPosters`, `src/content/static-entity.ts`) est fusionnée avec le décor statique ; le manifeste et l'analyse des ressources comptent avec la même règle.
- **Recensement** : les volumes de déclenchement, téléportations cachées et blocs de logique en coulisse ne sont plus comptés dans les objets dessinés ni les matériaux (le jeu ne les dessine jamais). Complexe perd ainsi 10 objets et 10 matériaux qu'il ne coûtait pas vraiment.

| Complexe, couloir et voisines (PC modeste) | sans affiches | avec 103 affiches |
|---|---|---|
| Objets dessinés | 89 / 100 | 90 / 100 |
| Matériaux différents | 29 / 40 | 30 / 40 |
| Textures différentes | 12 / 40 | 13 / 40 |
| Triangles visibles | 23 171 | 23 308 |
| Mémoire des textures | 5,95 Mio | 11,3 Mio (atlas + mipmaps) |

La salle la plus chargée reste à 100 % sur les **lampes calculées en direct** (6/6), comme avant. Sans atlas, 30 affiches coûtaient déjà 30 objets dessinés, 30 matériaux et 30 textures (130 % du budget).

**Où ça coince** : les murs libres (une affiche tous les 0,8 m) plafonnent le nombre d'affiches, plus la limite d'objets ; le poids du jeu passe de 411,2 à 412,0 ko, au plafond de 412 ; l'atlas tient 16 images distinctes (12 œuvres × une taille aujourd'hui).

## EX-6 : moitié moins d'affiches, images AGI-R réduites à leur taille dans le monde (2026-12-09)

Retour de greg : avec 103 affiches, la Qualité à 30 FPS rame légèrement sur Complexe ; la moitié est la charge à viser pour la Qualité à 20 FPS. Les affiches montrent les images AGI-R de la bibliothèque, au hasard, pour vérifier que les images importées sont réduites à la taille de l'affiche.

- **Complexe** : **51 affiches** (163 objets), réparties régulièrement sur les places libres. Chacune montre une affiche AGI-R différente de la bibliothèque (`img-poster-…`, 51 des 60, ordre mélangé avec une graine fixe), carrée (0,6 × 0,6 m) ou en hauteur (0,6 × 0,8 m) selon l'image.
- **Atlas par pages** (`SharedDecals`) : une image de la bibliothèque ou importée (`tex-…`) entre aussi dans l'atlas. Elle est dessinée une fois chargée dans une case de 244 px au plus (≈ 400 px par mètre sur une affiche de 0,6 m), quelle que soit sa taille d'origine ; l'image d'origine n'est jamais envoyée à la carte graphique. Une page de 1024 × 1024 tient 16 images ; une page de plus s'ouvre au besoin, avec son matériau. En jeu, les affiches fixes d'une page sont un seul dessin.
- Le cadre d'une affiche d'image n'est pas dessiné (seules les œuvres procédurales en ont un).

| Complexe, couloir et voisines (PC modeste) | sans affiches | 103 œuvres (EX-5) | 51 images AGI-R |
|---|---|---|---|
| Objets dessinés | 89 / 100 | 90 / 100 | 93 / 100 |
| Matériaux différents | 29 / 40 | 30 / 40 | 33 / 40 |
| Textures différentes | 12 / 40 | 13 / 40 | 16 / 40 |
| Mémoire des textures | 5,95 Mio | 11,3 Mio | 27,3 Mio |

51 images distinctes demandent 4 pages : 4 matériaux, 4 textures, 4 dessins et ≈ 5,3 Mio par page (avec mipmaps). Sans atlas, chaque image chargée à sa taille d'origine (jusqu'à 512 px) aurait coûté un matériau, une texture et un dessin par affiche. Budget du jeu : 411,0 → 411,1 ko (plafond 411 → 412).
