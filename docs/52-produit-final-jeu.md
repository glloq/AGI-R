# Produit final : le jeu autonome — décisions structurantes et travail à faire

Date : 2026-12-06. Statut : **décisions acceptées le 2026-12-06** ([ADR 0101](adr/0101-produit-final-jeu-autonome.md)) ; les trois choix ouverts ont été tranchés par l'auteur du projet (DP2, DP7, DP10). Budgets DP8 à confirmer par mesure.

## Objectif

Le produit fini du projet est **un jeu pour navigateur, léger, qui tourne facilement sur un ancien PC, et qui garde des mécaniques complexes là où un niveau en a besoin, sans que leur existence coûte quoi que ce soit aux niveaux qui ne les utilisent pas.**

Le Lab (Studio) est l'**outil du créateur**. Le créateur construit, teste puis **exporte** ses niveaux et sa campagne pour le jeu (ADR 0096 à 0100). Le joueur ne voit jamais le Lab : ni en-tête d'atelier, ni lien, ni réglage d'édition, ni code d'édition téléchargé.

## Où on en est (mesuré le 2026-12-06)

Build de production, `#/play`, Chromium en rendu logiciel dans le conteneur de développement. Ces chiffres ne qualifient aucun matériel.

| Mesure | Valeur |
|---|---|
| Téléchargé avant la première image jouable | **538 Ko** compressés, dont **520 Ko de JavaScript**, en 27 requêtes |
| Plus gros morceaux | tronc commun `build-*.js` 185 Ko ; Three.js 147 Ko ; `session` 108 Ko ; plan d'étage 10 Ko ; schémas 10 Ko |
| Délai jusqu'à la vue prête | 6,1 s (rendu logiciel) |
| Tas JavaScript | 20,7 Mo |
| Site complet (`dist/`) | 4,9 Mo, 151 fichiers |

Constats structurants :

1. **Un seul site, une seule application à routes.** Sans paramètre, l'adresse ouvre le **Lab** (`src/main.ts`). Le jeu est une route parmi d'autres (`#/play`). `?page=jouer` est une démo d'une salle du Lab.
2. **Le jeu ne lit pas ce que le créateur exporte.** La campagne est écrite en TypeScript (`content/campaign.ts`). Ses salles sont générées depuis leur plan d'étage quand le module se charge (`campaign/rooms.ts`). « Exporter pour le jeu » produit des fichiers que le jeu n'a aucun moyen d'ouvrir.
3. **Le jeu dépend de l'état du navigateur du créateur.** Le Player applique le pack de kit actif du Studio, lu dans IndexedDB (`play.ts:206`, `followActiveKit`). Les modèles importés et les textures sont aussi lus dans IndexedDB.
4. **Tout le moteur part au joueur, même ce que le niveau n'utilise pas.**
   - Toutes les mécaniques du monde sont dans `world.ts` (2 541 lignes, 63 types).
   - Les 25 générateurs de décor partent tous (89 Ko compressés), alors que la campagne utilise 47 objets sur 515.
   - Les migrations de schéma v1 → v43 partent aussi, par le comparateur des signaux.
   - Le générateur de plan d'étage part également.
   - Exceptions déjà chargées à la demande : l'interface des terminaux, les images, le protocole de test, les sons.
5. **Du code de test et d'atelier vit dans la session du jeu** : 40 points `expose()` pour les tests navigateur, les branches « éditable », le banc de mesure.
6. **Les fichiers et le schéma portent l'histoire du projet.** 19 salles livrées sont en `schemaVersion: 1`. Il y a 7 chemins pour ouvrir une salle, et chaque salle de campagne est validée 4 fois (docs/engine/32, axe 4).

## Décisions structurantes proposées

Chaque décision deviendra un ADR quand elle sera validée (ADR 0101).

**DP1 — Deux produits, deux constructions.**
- Le **jeu** a son propre point d'entrée (`game.html` ou la racine du site) et son propre graphe d'imports, qui ne contient que le runtime, le rendu, l'interface du joueur et la sauvegarde.
- Le **Studio** a un autre point d'entrée.
- Ils partagent les mêmes modules de runtime et de rendu : même moteur, mêmes registres, comme le veut AGENTS.md. En revanche, aucun module de `apps/` du Studio, aucune scène du Lab et aucun code d'édition ne sont atteignables depuis l'entrée du jeu.
- Le contrôle se fait en CI, avec `import-graph.mjs --check` étendu et un test de budget du paquet du jeu.

**DP2 — Le jeu ne lit qu'un format : le paquet de jeu exporté par le Studio.**
- « Exporter le jeu » (campagne) produit un **paquet** : un manifeste de campagne et les niveaux compilés.
  - Le manifeste donne l'identifiant et la version de la campagne, l'ordre des salles, la salle de départ, les passages entre salles et la version du moteur visée.
  - Les niveaux sont compilés en `.agir`, ou en `.json` quand ils n'ont pas de ressource.
- La campagne actuelle, écrite en TypeScript, est convertie une fois en données de campagne éditables dans le Studio. Plus aucune campagne n'est écrite en code.
- **Décidé : un manifeste plus un fichier par niveau**, chargé à l'entrée de chaque salle (la suivante peut être préchargée). On ne télécharge que ce qui sert, le cache HTTP fait le reste, et l'entrée dans une salle reste mesurable.

**DP3 — Compiler, c'est le travail du créateur, pas du joueur.**
- Tout ce qui se déduit des données est fait à l'export : retrait du non-utilisé (ADR 0097 et 0098), images ≤ 1024 px en WebP (ADR 0099), salles déjà générées depuis leur plan, masques de faces cachées du kit, liste des besoins du niveau (`levelNeeds` / `compileLevel`), version de schéma courante.
- Le jeu **refuse** un niveau d'une autre version de schéma ou de moteur, avec un message clair. Il ne contient donc **aucune migration**.
- Le Studio garde toutes les migrations pour ouvrir les anciens fichiers et les réexporter.
- La validation zod reste à la frontière du jeu, une seule fois par niveau (0,3 à 1,1 ms mesurés). AGENTS.md exige une validation aux frontières.

**DP4 — Les mécaniques complexes sont des modules chargés selon le niveau.**
- Un **registre des mécaniques** : une définition par type ou par famille, qui regroupe logique, rendu, interface et sons.
- Le manifeste du niveau (DP3) liste les familles utilisées, et le jeu charge seulement celles-là, avant la première image de la salle.
- Familles proposées :
  - **noyau** : portes, interrupteurs, signaux, plaques, objets saisis ;
  - **optique** : lasers, miroirs, capteurs ;
  - **photo** : projecteur, disquettes ;
  - **terminaux programmables** ;
  - **animation et réactions** ;
  - **physique de poussée** ;
  - **audio de salle**.
- Un niveau qui n'utilise pas une famille n'en télécharge, n'en initialise et n'en exécute rien. Son tick ne passe pas par elle.
- Même registre pour le Studio : il précharge tout.

**DP5 — Le décor et les ressources se chargent aussi selon le niveau.**
- Les générateurs du kit sont rangés par famille et chargés selon le manifeste (−89 Ko compressés mesurés pour la campagne).
- Les textures procédurales sont peintes une fois par visite.
- Les textures et modèles importés viennent du paquet, jamais d'IndexedDB.

**DP6 — Le jeu ne dépend que de son paquet.**
- Pas de pack de kit actif, pas de brouillon, pas de texture locale. Deux joueurs voient le même jeu.
- IndexedDB ne sert plus qu'à la **sauvegarde** du joueur (progression, photos de disquettes) et à ses **préférences**.

**DP7 — L'interface du joueur est celle d'un jeu.**
- Écran de démarrage, menu (Continuer, Nouvelle partie, Réglages, Aide), HUD minimal, carnet, pause.
- Rien qui vienne du Lab : pas d'en-tête d'atelier, pas de « Charger » ni d'« Exporter », pas de lien vers le Studio.
- Les points de test (`expose`) passent derrière un drapeau de build absent du paquet publié, ou bien vers un module de test chargé seulement par les tests navigateur.
- **Décidé : aucun accès au Studio depuis le jeu.** Le Studio a sa propre adresse (DP10).

**DP8 — Un contrat de poids et de temps pour le jeu, vérifié en CI.** Valeurs proposées, à ajuster par ADR après mesure sur matériel :
- JavaScript initial ≤ 350 Ko compressés, Three.js compris, contre 520 aujourd'hui ;
- chaque famille de mécaniques ≤ 40 Ko compressés ;
- niveau typique ≤ 300 Ko ;
- entrée dans une salle ≤ 1 s sur la machine de référence (non mesuré à ce jour) ;
- tas JavaScript ≤ 64 Mo ;
- textures dans le budget de docs/03 (< 128 Mio résidents).
- Le contrat de 20 FPS (30 au plus) reste inchangé.

**DP9 — La sauvegarde est liée à la campagne.**
- Un point de reprise porte l'identifiant et la version de la campagne.
- Une campagne mise à jour déclare ce qu'elle reprend des anciennes sauvegardes (`migratesFrom` existe déjà). Le reste repart proprement, avec un message.
- La lecture des sauvegardes v1 à v3 est sortie du chemin critique.

**DP10 — Publication.**
- Site statique.
- **Décidé : le jeu à la racine du site, le Studio sous `/studio/`**, même dépôt, même build.
- **Décidé : pas de mode hors ligne dans la première version.** Le format (un fichier par niveau, versionné) permettra de l'ajouter ensuite avec un service worker.

**DP11 — Ce qui reste au Studio seulement.**
- Les migrations, l'éditeur, les ateliers (animation, automatisation, terminaux), « Pourquoi ? », les bancs de mesure, le plan 2D, l'import et l'export Blender, l'encodeur WebP, les scènes de démonstration et techniques.
- Le Studio 2D séparé (`page=atelier`) est fondu dans le Studio (docs/engine/32, C9).

**DP12 — Aucune perte d'indice dans le jeu.** Les règles d'AGENTS.md s'appliquent au paquet :
- l'export vérifie la lisibilité des indices réduits (ADR 0099) ;
- les familles chargées à la demande ne peuvent jamais manquer, sinon le niveau refuse de démarrer, avec un message, plutôt que de démarrer sans un mécanisme ;
- le profil Éco garde tous les indices.

## Travail à faire

Ordre proposé. Chaque lot doit fournir des tests, une mesure avant/après et une entrée dans STATUS. Les références C*, P*, A*, L*, R* renvoient aux pistes de docs/engine/32.

| Lot | Contenu | Dépend de | Fini quand |
|---|---|---|---|
| **G0** | Valider DP1 à DP12 (ADR 0101). Arrêter les budgets DP8. | — | ✅ décisions acceptées (ADR 0101) ; budgets DP8 à confirmer par la mesure de G9 |
| **G1** | Assainir le socle : une seule table des profils (C8) ; le comparateur des signaux sorti des migrations (C1) ; les salles livrées en version courante (C2) ; un chargeur de niveau unique et `ValidRoom` (C3, C4) | G0 | ✅ implémenté et testé ([ADR 0102](adr/0102-chargeur-de-niveau-et-lecteurs-de-salle.md)) : `play` et le chargeur n'atteignent aucune migration (test d'architecture) ; salles livrées en v47 à document identique ; `GRAPHICS_PROFILES` unique ; `openLevel` unique. « Une seule validation par niveau » (C3, `ValidRoom`) reportée à G3, mesure à l'appui |
| **G2** | Point d'entrée du jeu séparé (DP1) : `game.html`, `apps/game/`, graphe vérifié en CI, test de budget du paquet | G1 | ✅ implémenté et testé ([ADR 0103](adr/0103-entree-du-jeu-et-paquet-de-jeu.md)) : `game.html` et `index.html` ; le jeu n'atteint aucun module du Studio, imports dynamiques compris (test d'architecture) ; `npm run budget:game` en CI. Mesure : 481,3 ko gz de JavaScript initial (build, gzip 9), pas encore la mesure réseau sur matériel |
| **G3** | Paquet de jeu (DP2, DP3) : format du manifeste de campagne (schéma versionné), « Exporter le jeu » dans le Studio, compilation des niveaux (P1, P3 : faces cachées, plans générés, besoins), refus des versions étrangères | G1 | 🟡 première tranche ([ADR 0103](adr/0103-entree-du-jeu-et-paquet-de-jeu.md)) : format `agi-r-game` v1, `public/game/` exporté par `gamePackageOf` et joué par `game.html` avec le même monde à chaque tick ; refus des autres versions. « Assembler le jeu » dans le Studio ([ADR 0104](adr/0104-assembler-le-jeu-dans-le-studio.md)) : niveaux, départ, sorties et fin réglés sans code, vérifiés par `Journey`, exportés en un `.zip` identique octet pour octet au paquet publié. Restent : salles chargées à l'entrée, P1/P3 |
| **G4** | Le jeu ne lit que son paquet (DP6) : retrait de `followActiveKit`, des textures et modèles IndexedDB et des niveaux en TypeScript côté jeu ; la campagne devient des données | G2, G3 | Un navigateur vierge et le navigateur du créateur montrent la même image |
| **G5** | Registre des mécaniques et chargement par famille (DP4, C5) : d'abord l'interface, puis les familles optique, photo, terminaux, animation, poussée, une par une | G1 | Un niveau « noyau » ne télécharge ni n'exécute aucune famille absente ; 312 empreintes de simulation identiques ; le coût du tick par famille est mesuré |
| **G6** | Décor et ressources par niveau (DP5, P2, P4) : kit rangé par famille, peinture des surfaces une fois par visite | G3 | 🟡 première tranche ([ADR 0106](adr/0106-kit-a-la-demande-dans-le-jeu.md)) : les 25 lots de décor sont chargés à la demande (seuls ceux de la visite, boîte de secours sinon), le catalogue du Studio est sorti du jeu : **−89,6 ko gz mesurés** (482,8 → 393,2 ko). Restent : les objets de base du kit par famille (après `lowpoly-mesh-review`), peinture des surfaces |
| **G7** | Interface du jeu (DP7) : écran d'accueil, menu, pause, réglages du joueur ; points de test hors du paquet publié | G2 | 🟡 accueil (Continuer, Nouvelle partie, Aide, Réglages) et pause dans le jeu, testés. Restent : points de test `expose` et modules d'édition de `session.ts` hors du paquet |
| **G8** | Sauvegarde liée à la campagne (DP9) | G3 | ✅ implémenté et testé ([ADR 0105](adr/0105-sauvegarde-liee-a-la-campagne.md)) : une version déclarée dans `migratesFrom` est reprise (salles qui ne tiennent plus recommencées et nommées) ; autre jeu, version qui ne correspond plus et sauvegarde illisible refusés avec un message ; « Continuer » seulement pour une sauvegarde qui reprend ; formats v1 et v2 hors du premier téléchargement |
| **G9** | Contrat mesuré (DP8) : banc du jeu (téléchargement, entrée dans une salle, tas, images par seconde) en CI ; qualification sur matériel de référence (HD 4400 / HD 520) | G2 à G7 | Les budgets tiennent sur la machine de référence. Sinon, ajustement par ADR, jamais le contrat FPS |
| **G10** | Publication (DP10) : jeu à la racine, Studio sous `/studio/`, ancien lien `?page=…` redirigé | G2, G7 | ✅ implémenté et testé : le jeu à la racine (`index.html`), le Studio sous `studio/` ; `?page=…`, `?scene=…` et `#/…` redirigés vers `studio/`. Le site publié servira le jeu à la prochaine publication de `main` |

Les **gains de rendu** de docs/engine/32 peuvent avancer en parallèle, sans bloquer le produit :
- arêtes et cavités cuites, chanfreins (R1 à R3, L3) ;
- invalidation des ombres par zone, puis occlusion des lampes au sommet par la logique (L2, L1) ;
- assemblages par référence et angle libre dans la fusion (A1, A2) ;
- normal map (R4).

Chacun passe par le registre et par la compilation à l'export, et ne coûte rien à un niveau qui ne l'utilise pas.

## Ce qui ne change pas

- Le moteur reste unique (runtime, rendu, registres) entre le jeu et le Studio.
- Le contrat FPS : 20 images par seconde, 30 au plus.
- WebGL 2, TypeScript strict, Three.js direct, sans framework 3D.
- Données JSON versionnées, validées aux frontières, sans code dans les contenus.
- Les anciens fichiers restent lisibles par le **Studio**, qui les réexporte. Le jeu n'en a plus besoin.
