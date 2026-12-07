# ADR 0103 — Entrée du jeu séparée et paquet de jeu

Date : 2026-12-06. Statut : accepté, implémenté et testé (unitaire, navigateur en rendu logiciel). Non qualifié sur matériel. Lots G2 et G3 (première tranche) de docs/52. Met en œuvre l'ADR 0101 :
- DP1 : deux points d'entrée ;
- DP2 : le jeu ne lit que son paquet ;
- DP3 : le jeu ne fait aucune migration ;
- DP6 : le jeu ne dépend d'aucune ressource du navigateur de l'auteur ;
- DP8 : contrat de poids vérifié.

## Contexte

Le jeu était une route du Lab (`#/play`). Il chargeait :
- le routeur du Lab ;
- la campagne écrite en TypeScript, avec ses constructeurs (plan au sol, salles) ;
- les ressources de l'auteur rangées dans le navigateur : pack de kit actif, textures et modèles importés.

Deux joueurs pouvaient donc voir deux jeux différents. Rien ne mesurait le poids du jeu seul.

## Décision

### Deux entrées de build

Vite construit `index.html` (Studio et Lab, `src/main.ts`) et `game.html` (le jeu, `src/game.ts`). L'écran de démarrage est identique et vit dans `loading/boot-page.ts`. Un test vérifie que les deux HTML ne diffèrent que par le titre et le script.

### Un seul lecteur de campagne

`apps/player.ts` (`mountPlayer`) joue une campagne qu'on lui donne :
- le jeu lui passe le paquet ;
- la route `#/play` du Lab lui passe la campagne source, plus les **sources de l'auteur** (`apps/author-sources.ts` : pack de kit actif, modèles importés).

Les textures importées ne sont lues que si l'entrée du Studio l'a demandé (`loading/author-textures.ts`, appelé par `main.ts`). Le jeu ne le fait jamais.

### Paquet de jeu

Il est publié à côté de la page, dans `public/game/`, et décrit par `content/game-package.ts`.

- **`campaign.json`** contient :
  - `format: "agi-r-game"`, `version: 1` ;
  - `schemaVersion` : la version des salles, 47 aujourd'hui ;
  - `campaign` : le manifeste de campagne, dont le schéma est passé de `runtime/journey.ts` à `content/campaign-manifest.ts` ;
  - `levels` : `[{ id, file, bytes }]`, 64 niveaux au plus.
- **`levels/<id>.json`**, ou `.agir` si le niveau emporte des ressources : chaque niveau compilé par « Exporter pour le jeu » (`gameLevel`, ADR 0097 à 0099).

Le Studio écrit le paquet avec `gamePackageOf(rooms, campaign)` (`content/game-export.ts`). Pour le même contenu, il produit les mêmes octets.

Le jeu lit le paquet avec `fetchGamePackage` (`loading/game-package-fetch.ts`) :
1. Le manifeste : format, version et version de schéma. Toute autre valeur est refusée avec « réexportez le paquet depuis le Studio ». La campagne ne peut nommer que des salles présentes dans le paquet.
2. Chaque niveau, en parallèle : la taille annoncée, puis `openLevel` avec `readCurrentRoom` (aucune migration), puis l'identifiant annoncé.

### Contrat de poids

`tools/bundle-budget.mjs` mesure la page du jeu après `npm run build`. Il additionne, en gzip, le script de la page, les modules qu'il importe statiquement et la CSS. Les modules à la demande sont comptés à part.

- `npm run budget:game` échoue au-dessus du plafond enregistré (`GAME_BUDGET.ceiling`). On ne le remonte jamais sans ADR ; on le baisse quand un lot allège le jeu.
- La CI l'exécute après le build.

### Garde-fous

`tests/architecture.test.ts` suit les imports statiques **et dynamiques** de `src/game.ts`. Le jeu ne doit atteindre :
- aucun module du Studio ou du Lab ;
- aucune migration ;
- aucune scène de démonstration ;
- aucun magasin de l'auteur (kit, textures, modèles) ;
- ni la campagne source ou ses constructeurs.

`tests/game-package.test.ts` exige que `public/game/` soit exactement ce que le Studio exporte aujourd'hui. Pour le régénérer : `npm run game:package`. Ce test exige aussi que :
- le paquet se relise sans migration ;
- chaque salle jouée côte à côte avec la salle source, mêmes entrées et mêmes E, donne le même monde ;
- les liaisons de la campagne tiennent ;
- un second export ne change rien.

## Mesures (build de production, gzip niveau 9)

| | JavaScript initial | Remarque |
| --- | --- | --- |
| `#/play` avant (docs/52) | 520 ko (réseau) | routeur du Lab compris |
| `game.html`, entrée seule (G2) | 489,8 ko | |
| `game.html` avec le paquet (G3) | **481,3 ko** | campagne source et constructeurs retirés |
| `index.html` (jeu à la racine), avec accueil et pause (G7, G10) | **482,1 ko** | +0,8 ko pour l'interface du jeu |
| Objectif DP8 | 350 ko | |
| `index.html` (Studio) | 5,0 ko | les applications se chargent à la demande |

Les sept niveaux du paquet pèsent 3,5 à 10,3 ko chacun (JSON non compressé), 54,9 ko en tout, plus 3,1 ko de manifeste.

## Limites et suite

- **Toutes les salles sont lues au démarrage**, parce que `Journey` vérifie les liaisons entre salles au départ. Le chargement salle par salle, au moment d'y entrer, reste à faire.
- **« Exporter le jeu » n'est pas encore un bouton du Studio.** Le paquet de la campagne est écrit par `npm run game:package`, qui appelle la même fonction (`gamePackageOf`). Fait depuis : « Assembler le jeu », [ADR 0104](0104-assembler-le-jeu-dans-le-studio.md).
- `session.ts`, partagé avec le Lab, tire encore trois modules d'édition (`content/room-edit`, `rendering/editor-pivot`, `runtime/editor-pick`), et ses points de test (`expose`, attributs `data-*` lus par les tests navigateur). Ils seront sortis avec le découpage de la session (G7). (`browser-protocol`, chargé à la demande, est une mécanique du jeu : journaux et cookies fictifs.)
- Plus de 300 ko restent au-dessus de l'objectif :
  - kit de décor : 150 à 180 ko, rangé par famille au lot P2, qui attend la branche `lowpoly-mesh-review` ;
  - Three.js : 142 ko ;
  - session : 115 ko.

## Révision du plafond (2026-12-06, lots G7 et G10)

L'accueil et le menu de pause (`apps/game-menu.ts`) ajoutent 0,8 ko gz : le JavaScript initial passe de 481,3 à 482,1 ko, et le plafond enregistré passe de 482 à **483 ko**. C'est l'interface que DP7 demande au jeu, pas une dépendance du Studio : le test d'architecture le vérifie toujours.

Le jeu est désormais à la racine du site (`index.html`) et le Studio sous `studio/` (DP10, lot G10). `tools/bundle-budget.mjs` mesure ces deux pages.
