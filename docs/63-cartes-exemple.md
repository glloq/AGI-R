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
