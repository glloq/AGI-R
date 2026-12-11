# 80 — Un dépôt modulaire où les fils parallèles ne se marchent plus dessus

Étude demandée par greg le 2026-12-11 : quelles méthodes pour que plusieurs fils ajoutent ou modifient
du code en même temps sans conflits, sans alourdir le jeu (≈ 404 ko de JavaScript initial, 20/30 FPS,
AGENTS.md). Aucune ligne de code du jeu n'est changée par cette étude : elle mesure, recommande et
découpe en lots (MD-1 à MD-8), puis pose les questions 350 à 369.

## Décisions de greg (2026-12-11, 21 h 13)

« Ok partout » sur les questions 350 à 361 : MD-1 à MD-4 lancés, numéro de schéma donné à la fusion.
Poids : **limite dure 500 ko** sur main, **cible autour de 450 ko**. En plus : un petit rapport d'état
capacité / optimisation / coûts par partie, tenu à jour, pour que le fil « Optimiser et embellir » ne
repasse pas sur ce qui est déjà fait : `docs/couts/` (un fichier par partie) et `npm run budget:parts`.
Les notes d'écart de poids vont dans `tools/budget-notes/` (pas sous `docs/`, que la CI ignore : une
note seule doit relancer le contrôle).

## 1. Ce qui se bat aujourd'hui (mesuré sur main, 6982256e)

Sur les 7 derniers jours : 878 commits, dont 287 fusions. Les fichiers les plus souvent touchés ne sont
presque pas du code de jeu, ce sont des **points de passage obligés** :

| Fichier | Commits (7 j) | Pourquoi tout le monde y passe |
|---|---|---|
| `docs/STATUS.md` (8 295 lignes) | 424 | chaque lot ajoute sa section **en tête** du même fichier |
| `docs/engine/data/import-graph.{md,json}` | 101 + 101 | fichiers générés, recommités à chaque changement d'import |
| `src/content/room.ts` (schéma) | 85 | `ROOM_SCHEMA_VERSION = 97` et le schéma entier dans un fichier |
| `src/content/room-migrations.ts` | 46 | une fonction `toVnn` et la ligne `UPGRADES = [...]` par lot |
| `public/game/levels/*.json`, `campaign.json`, `src/content/reference.json`, `connection.json` | 43-44 chacun | régénérés à chaque montée de version du schéma |
| `tools/bundle-budget.mjs` | 35 (55 depuis le 1er) | une ligne d'historique et un plafond relevé par PR |
| `src/apps/studio-shell.ts`, `studio-markup.ts` | 39, 21 | gabarit HTML central du Lab |
| `src/content/catalog-sections.ts`, `equipment.ts` | 13, 13 | registres centraux (catalogue, équipements) |

Trois constats chiffrés :

1. **87 des 92 migrations de schéma ne font rien** : `return { ...document, schemaVersion: n }`.
   Seules v16, v24, v43, v62 et v85 convertissent vraiment un document. Toute la bataille pour
   v98, v99… et les renumérotations (PR ouvertes : v94, v97, v98, v101 en même temps) vient d'un
   numéro qui ne sert qu'à dire « un champ optionnel a été ajouté ». Chaque montée régénère en plus
   une dizaine de JSON de niveaux et de fixtures, qui entrent tous en conflit.
2. **Le plafond de poids est une seule ligne** que chaque PR relève de 1 ko, avec un commentaire
   d'historique au même endroit : deux PR ⇒ conflit, ou CI rouge sur main quand les deux +1 ko
   s'additionnent après fusion.
3. **Les numéros partagés collisionnent aussi** : `docs/38-*` et `docs/adr/0061-*` existent déjà en
   double ; deux fils ont visé `docs/74`.

Les tests navigateur cassés par un autre fil (bouton « Tracés » devenu onglet Outils) viennent de ce
que 1 130 sélecteurs `getByRole` et 295 `getByLabel` portent le texte français de l'interface, recopié
dans chaque spec (« Tracés » apparaît dans 10 specs), et que la suite légère des branches choisit
ses tests par mots du chemin modifié : renommer un bouton dans `studio-shell.ts` ne réveille pas les
specs qui le cliquent.

## 2. Recommandations, classées par gain / coût

Coût en ressources du jeu : **nul pour toutes**, sauf mention. Ce sont des règles d'écriture, de l'outillage
de dépôt et de CI ; rien ne s'ajoute à la boucle de rendu.

### R1 — Ne plus monter la version du schéma pour un champ optionnel (gain très fort, coût très faible)

- Un champ **optionnel ajouté** (95 % des cas) ne change plus `ROOM_SCHEMA_VERSION`, n'ajoute pas de
  `toVnn`, ne régénère aucun JSON. Un vieux document reste valide tel quel, ce qui est déjà vrai
  aujourd'hui (les migrations identité le prouvent).
- La version ne monte que pour une **vraie conversion** (renommage, déplacement, suppression d'un
  champ, changement d'unité). Rythme observé : une fois tous les 20 lots environ.
- Le seul service rendu par la montée d'identité, c'est qu'un Studio plus ancien refuse proprement
  un fichier plus récent. Avec les objets `strictObject`, il le refuse déjà (champ inconnu) ; il suffit
  que le message d'erreur dise « ce fichier vient d'un Studio plus récent (champ `trap` inconnu) ».
  Le jeu et ses niveaux sont publiés ensemble sur le site, donc le joueur n'est jamais concerné.
- Coût : une règle dans AGENTS.md, un test qui refuse une nouvelle migration identité, un message
  d'erreur. Gain : la moitié des conflits de fusion observés disparaissent.

### R2 — Pour les vraies conversions, un numéro donné à la fusion (gain fort, coût faible)

- Chaque conversion vit dans son fichier `src/content/migrations/<lot>.ts` (`export default (doc) => …`),
  rassemblé par `import.meta.glob` dans `room-migrations.ts` (que le jeu ne charge pas).
- L'ordre est la liste `MIGRATION_ORDER` de `src/content/schema-version.ts`, un id par ligne, déclarée
  `merge=union` dans `.gitattributes` : deux fils qui ajoutent chacun leur ligne à la fin se
  fusionnent sans conflit, dans l'ordre de fusion.
- `ROOM_SCHEMA_VERSION = 98 + MIGRATION_ORDER.length` est calculé : personne n'écrit plus de numéro
  à la main (réalisé par MD-4).
- Les fixtures de test restent dans leur version d'origine (elles passent par les migrations au
  chargement, ce qui teste les migrations au passage) ; seuls les niveaux publiés sont régénérés,
  **sur main**, par `npm run game:package` après la fusion.
- Limite : le bouton « Merge » de GitHub ignore `merge=union` ; la règle reste de fusionner main
  dans la branche en local (ce que font déjà les fils), puis de pousser.

### R3 — `docs/STATUS.md` en un fichier par lot (gain fort, coût très faible)

- Chaque lot écrit `docs/status/2026-12-11-p3-pieges.md` (date + lot). Deux fils n'écrivent jamais
  le même fichier.
- `docs/STATUS.md` devient court : ce qu'il faut savoir aujourd'hui et un lien vers le dossier
  (classé par nom, donc par date). L'historique actuel part tel quel dans `docs/status/archive-2026-12.md`.
- Tout de suite, avant même ce lot : `docs/STATUS.md merge=union` dans `.gitattributes` (une ligne)
  supprime les conflits de tête de fichier lors des fusions locales.

### R4 — Ne plus committer le graphe d'imports généré (gain moyen, coût nul)

- `import-graph.mjs --check` (test d'architecture) vérifie les couches et les cycles sans lire les
  fichiers commités. Les fichiers `docs/engine/data/import-graph.*` ne sont qu'une photo, recommitée
  202 fois en 7 jours. Les sortir du dépôt (`.gitignore`, `npm run audit:imports` les écrit à la demande)
  ou ne les régénérer que sur main.

### R5 — Budget de poids : palier fixé par greg + écart par PR (gain fort, coût faible)

- Le plafond devient un **palier** choisi par greg (exemple : 420 ko, puis 440…), qui ne bouge plus à
  chaque PR. Le jeu peut grandir vers 1 Mo (accord du 2026-12-10) : le palier garde la vigilance sans
  ligne disputée.
- La CI mesure aussi l'**écart de la PR** contre la dernière mesure de main (gardée dans le cache
  d'Actions par le job de main, aucun second build) : au-delà de +1,5 ko, la PR doit contenir sa note
  `tools/budget-notes/<lot>.md` (une phrase : quoi, combien, pourquoi pas à la demande). L'historique du
  commentaire de `bundle-budget.mjs` part dans ce dossier.
- Les deux checks sont lisibles dans le résumé du job : « jeu 404,2 ko (+0,6 ko), palier 420 ko ».

### R6 — Sélecteurs de test stables et helpers d'interface (gain fort, coût moyen)

- Une seule source par geste de navigation : `tests/e2e/ui.ts` (`openWorkshop('construire')`,
  `openTool('traces')`, `openCatalog('plateformes')`, `openModal('plan')`…). Quand un fil déplace un
  bouton, il change une fonction, pas 10 specs.
- Ces helpers ciblent un attribut stable `data-ui="tool:traces"` posé sur les éléments de **structure**
  (ateliers, onglets, outils, modales, fiches de l'inspecteur), pas sur chaque bouton. Les specs
  gardent `getByRole` pour ce qu'elles vérifient (accessibilité, textes affichés). Coût : quelques
  dizaines d'attributs dans le Studio (zéro dans le jeu, le Studio n'est pas budgété au même plafond).
- La suite légère des branches (`tools/e2e-plan.mjs`) ajoute les specs qui contiennent un texte
  **retiré** par le diff (`git diff -U0 | grep '^-'` sur les chaînes de `src/apps`) : renommer
  « Tracés » réveille les 10 specs qui le cliquent, avant la fusion et pas après.
- Migration progressive : la navigation d'abord (les sélecteurs les plus partagés), le reste quand
  une spec est touchée.

### R7 — Registres par auto-découverte, une fonctionnalité = un dossier (gain moyen, coût moyen)

- Aujourd'hui, ajouter une famille de catalogue, un outil ou un équipement oblige à éditer le même
  tableau central. À la place : chaque fonctionnalité déclare ses entrées dans son propre fichier
  (`src/features/plateformes/catalog.ts` exporte `{ family, section, order: 40, items }`), et le
  registre central les rassemble avec `import.meta.glob('../features/*/catalog.ts', { eager: true })`,
  triées par `order` (des pas de 10 laissent de la place).
- Pas de coût en poids : `eager` n'importe que de petits fichiers déclaratifs, les mêmes modules
  qu'aujourd'hui ; pour le jeu, les parties lourdes restent en `import()` à la demande (familles à
  la demande d'OP-1/OP-6). Le budget R5 le vérifie à chaque PR.
- À faire **au fil de l'eau** : un registre passe à l'auto-découverte quand un lot y touche, pas de
  grand chantier. Ordre conseillé : catalogue, outils (onglet Outils), équipements, puis le schéma
  `room.ts` découpé en `src/content/schema/<fonctionnalité>.ts` composés (le plus touché mais le plus
  délicat, en dernier).
- `studio-shell.ts` / `studio-markup.ts` : chaque panneau (Outils, Catalogue, inspecteur…) fournit son
  gabarit et ses écouteurs depuis son module ; le shell ne garde que les emplacements.

### R8 — Numéros partagés réservés par plage (gain moyen, coût nul)

- Comme pour les questions, le coordinateur attribue à chaque fil sa plage de numéros de **docs**, d'**ADR**
  et son **préfixe de lot** au démarrage (exemple : fil Plateformes → docs 81, ADR 0160-0164).
- Un test vérifie qu'aucun numéro de `docs/` ni de `docs/adr/` n'existe en double (les doublons 38 et
  0061 actuels sont tolérés par une liste explicite).

### R9 — Branches courtes et fusion à la file (gain fort, coût d'organisation)

- Un lot = une branche = une PR, fusionnée **dans la journée**. Un fil qui dure plusieurs jours fusionne
  main dans sa branche **chaque matin** (pas seulement avant la fin).
- File de fusion : la vraie « merge queue » de GitHub n'est offerte qu'aux dépôts d'une **organisation**
  ([doc GitHub](https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/merging-a-pull-request-with-a-merge-queue)) ;
  AGI-R appartient au compte de greg. Deux options : déplacer le dépôt dans une organisation gratuite
  (le dépôt public garde ses Actions gratuites ; liens et Pages changent d'adresse, GitHub redirige),
  ou une file tenue par le coordinateur : une seule fusion à la fois, chaque PR rafraîchie de main
  et verte en suite légère juste avant son tour.
- Avec R1 à R5, la plupart des fusions de main deviennent automatiques : la file avance vite.

### Écartées

- **Monorepo en paquets npm** (un paquet par moteur/Studio/jeu) : beaucoup de configuration, aucun
  conflit réel en moins (les conflits sont dans des fichiers partagés, pas entre paquets).
- **Drapeaux de fonctionnalité à l'exécution** (code livré éteint) : utile pour livrer tôt, mais ajoute
  du code mort au jeu et des branches dans la boucle ; contraire au budget.
- **Résolution automatique par l'IA à la fusion** : ne retire pas la cause, et cache des erreurs.

## 3. Lots proposés

| Lot | Contenu | Recos | Taille | Touche le jeu ? |
|---|---|---|---|---|
| MD-1 | `.gitattributes` (`merge=union` sur STATUS), graphe d'imports hors du dépôt, test « pas de numéro de doc/ADR en double », règles R1/R8/R9 dans AGENTS.md | R1 (règle), R3 (immédiat), R4, R8 | ½ j | non |
| MD-2 | STATUS en un fichier par lot, archive, STATUS.md court | R3 | ½ j | non |
| MD-3 | Budget : palier, écart par PR via le cache de main, notes `tools/budget-notes/` | R5 | ½ j | non (CI) |
| MD-4 | Migrations : dossier `migrations/`, `MIGRATION_ORDER` en union, version calculée, test anti-identité, message « fichier plus récent » | R1, R2 | 1 j | non (même résultat) |
| MD-5 | `tests/e2e/ui.ts`, `data-ui` sur la structure du Lab, specs de navigation migrées ; e2e-plan réveille les specs des textes retirés | R6 | 1-2 j | non (Studio) |
| MD-6 | Catalogue et onglet Outils en auto-découverte (exemple : Plateformes) | R7 | 1 j | non (poids mesuré) |
| MD-7 | Équipements et panneaux du shell en auto-découverte | R7 | 1-2 j | non (poids mesuré) |
| MD-8 | Schéma `room.ts` découpé par fonctionnalité | R7 | 2 j | non (poids mesuré) |

Ordre conseillé : MD-1 → MD-2 → MD-3 → MD-4 (ce sont les quatre qui suppriment l'essentiel des
conflits pour 2 jours de travail), puis MD-5, et MD-6 à MD-8 au fil des lots qui touchent ces registres.
MD-1 à MD-4 touchent des fichiers que tous les fils modifient : ils se fusionnent **seuls**, à un moment
où peu de PR sont ouvertes, et chaque fil ouvert reçoit une note (fusionner main, retirer sa montée de
version identité).

## 4. Questions (350-369)

- **350.** D'accord pour ne plus monter la version du schéma pour un champ optionnel (R1) ? Les PR ouvertes
  (v94, v97, v98, v101) retireraient leur montée en fusionnant main.
- **351.** Pour les vraies conversions : numéro donné à la fusion par la liste `ORDER` (R2), ou on garde le
  numéro à la main puisqu'elles deviennent rares ?
- **352.** STATUS en un fichier par lot (R3) : ok ? Garder le journal complet dans une archive, ou repartir d'un STATUS court ?
- **353.** Graphe d'imports : le sortir du dépôt (généré à la demande), ou le régénérer seulement sur main ?
- **354.** Budget : quel palier maintenant (420 ko ? 450 ko ?) et quel écart par PR sans note (+1,5 ko ?) ?
- **355.** Le palier se relève seulement sur ta décision (une question posée par le fil), ou un fil peut le relever avec une ADR ?
- **356.** Tests navigateur : ok pour l'attribut `data-ui` sur les éléments de structure du Lab (pas dans le jeu) ?
- **357.** Merge queue : déplacer AGI-R dans une organisation GitHub gratuite (adresse du site et du dépôt changent, avec redirection), ou file de fusion tenue par le coordinateur ?
- **358.** Fusion quotidienne de main dans les branches longues, le matin : ok comme règle pour tous les fils ?
- **359.** Le coordinateur réserve aussi les numéros de docs et d'ADR par fil (R8) : ok ?
- **360.** Auto-découverte (R7) au fil de l'eau seulement, ou un chantier dédié après MD-4 ?
- **361.** Je lance MD-1 à MD-4 dans ce fil (fusion seule de chacun, à un moment calme), ou tu préfères attendre que les PR ouvertes soient fusionnées ?
