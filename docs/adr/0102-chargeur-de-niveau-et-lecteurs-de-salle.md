# ADR 0102 — Un chargeur de niveau, deux lecteurs de salle, migrations hors du jeu

Date : 2026-12-06. Statut : accepté, implémenté et testé (unitaire, navigateur en rendu logiciel). Non qualifié sur matériel. Lot G1 de docs/52 ; met en œuvre l'ADR 0101 DP3 (« le jeu ne migre pas »).

## Contexte

L'étude docs/engine/32 a relevé plusieurs défauts du socle :

- **C1** : le comparateur des signaux numériques, dont le runtime a besoin, vivait dans le module des migrations.
- **Migrations dans le schéma** : `roomSchema` portait la chaîne de migrations v1 → v47. Tout module qui validait une salle, y compris `World`, tirait donc les migrations dans le chemin du Player.
- **C2** : 18 salles livrées dans `src/content/` étaient encore en v1. Elles étaient migrées à chaque ouverture.
- **C8** : les paramètres des profils graphiques (cadence, échelle, ombres) étaient écrits deux fois.
- **C4** : l'ouverture d'un fichier de niveau était codée dans `apps/lab.ts` : détection du format, limites de taille vérifiées deux fois, 1 Mio en dur.
- **C3** : une salle est validée plusieurs fois avant d'être jouée.

## Décision

### Deux lecteurs de salle

- **`readCurrentRoom`** (dans `content/room.ts`, alias du schéma `currentRoomSchema`) :
  - c'est le lecteur du jeu ;
  - il accepte la version courante seulement, avec tous les contrôles croisés du document ;
  - `World`, le plan au sol, les gabarits, les styles, les prefabs, le constructeur de salles et la campagne l'utilisent.
- **`readRoom`** (dans `content/room-migrations.ts`, alias du schéma `roomSchema`) :
  - c'est le lecteur du Studio ;
  - il accepte toute version prise en charge et la met d'abord à niveau ;
  - le Lab, l'import et les contenus de démonstration l'utilisent.

Les migrations des salles vivent dans `room-migrations.ts`. Le comparateur vit dans `content/signal-compare.ts`. `signal-migration.ts` le réexporte pour l'existant.

### Un seul chargeur

`openLevel(bytes, read)`, dans `content/level-loader.ts` :

- Le format est reconnu par les premiers octets : `.agir`, paquet JSON (ancien) ou salle seule.
- Les limites viennent d'un seul endroit :
  - 48 Mio par fichier, vérifiés sur la taille avant la lecture ;
  - 1 Mio pour une salle seule.
- Tout est vérifié avant le retour : la salle, chaque image, chaque modèle.
- Rien n'est stocké : le Studio range ensuite images et modèles dans le navigateur.
- Le lecteur de salle est un paramètre obligatoire, et il l'est aussi dans `unpackLevelContainer`, `unpackRoomBundle` et `checkLevelParts`. Le décodage n'importe donc aucune migration, et le jeu pourra le reprendre tel quel.

### Contenus et profils

- **Salles livrées en version courante** : les 18 fichiers v1 ont été réécrits hors ligne par la migration. Le contrôle exige que `currentRoomSchema`, appliqué au nouveau fichier, donne le même document que `roomSchema` appliqué à l'ancien. Les tests qui composent d'anciens opérateurs lisent des copies v1 figées (`tests/fixtures/legacy-v1/`).
- **Une table des profils graphiques** : `GRAPHICS_PROFILES`, dans `core/graphics-profiles.ts`, fixe pour chaque profil la cadence, l'échelle, les lumières dynamiques, les ombres et la taille des cartes. `LIGHT_BUDGET` est cette table. La session ne répète plus aucun chiffre.

### Garde-fous (`tests/architecture.test.ts`)

- La fermeture statique de `apps/play.ts` n'atteint aucun module `*migration*`.
- La fermeture statique de `level-loader.ts` n'en atteint aucun non plus.
- Aucune salle versionnée de `src/` n'est sous la version courante.

## C3 (`ValidRoom`) reporté au lot G3

Mesure (Node, à chaud, salles de la campagne) :

| Opération | Coût |
| --- | --- |
| Valider une salle de 13 à 42 objets | 0,22 à 0,54 ms |
| Créer son `World` | 0,39 à 1,13 ms |

Un type de marque `ValidRoom` laisserait `World` sauter la validation d'un objet déjà validé. Mais deux `World`, par exemple l'éditeur et l'essai, partageraient alors le même objet sans copie. Le gain se compte en millisecondes ; le risque est un état partagé. Dans le jeu, les niveaux viendront du paquet (G3) : `openLevel` les validera une fois, et aucun constructeur de salle (plan au sol, campagne) ne tournera. La question est donc reprise avec le paquet de jeu.

## Conséquences

- Le jeu ne charge et n'exécute aucune migration. Un ancien fichier lu avec `readCurrentRoom` est refusé ; le Studio le met à niveau.
- Une nouvelle version du schéma ajoute sa migration dans `room-migrations.ts` et réécrit les salles livrées. Le test d'architecture le rappelle.
- Le gain en octets du jeu ne sera mesurable qu'avec son point d'entrée séparé (G2).
