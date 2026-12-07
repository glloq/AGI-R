# ADR 0105 — Sauvegarde liée à la campagne

Date : 2026-12-07. Statut : accepté, implémenté et testé (unitaire, navigateur en rendu logiciel). Non qualifié sur matériel. Lot G8 de docs/52, DP9 de l'ADR 0101.

## Contexte

Le jeu garde un seul point de reprise par site (IndexedDB `agi-r`, emplacement `player`). Depuis l'ADR 0104, un créateur peut publier une nouvelle version de son jeu, ou renommer son jeu (nouvel identifiant). Avant ce lot :
- une sauvegarde v3 d'une version précédente était refusée, même si la campagne la déclarait dans `migratesFrom` : seul le format v1 de 2025 en profitait ;
- au moindre écart, le joueur lisait « Sauvegarde incompatible. Nouvelle visite. », sans savoir pourquoi ;
- l'accueil proposait « Continuer » pour une sauvegarde que le jeu allait refuser ;
- les lecteurs des formats v1 et v2 faisaient partie du premier téléchargement du jeu.

## Décision

### L'identifiant de campagne porte sa version

Le point de reprise v3 garde son champ `campaign`. L'identifiant nomme la version du jeu (`complexe-r01-v1`), comme le Studio le propose depuis le titre. Une version qui change le jeu au point de ne plus reprendre les anciennes sauvegardes telles quelles prend un nouvel identifiant et liste l'ancien dans `migratesFrom`. Le format du point de reprise ne change pas : aucune migration des sauvegardes existantes.

### Ce que devient une sauvegarde (`Journey.resume`)

`resume(sauvegarde, appliquer = true)` rend l'un de ces résultats :
- **`restored`** : la même campagne, reprise telle quelle. Elle doit tenir exactement : une salle inconnue ou un état qui ne s'applique plus la refuse, comme avant.
- **`migrated`** : une version déclarée dans `migratesFrom`. Ce qui tient est repris. Une salle dont l'état ne s'applique plus repart de son état d'origine, et elle est nommée au joueur (`reset`). Une salle retirée depuis est ignorée.
- **`other-game`** : une campagne que celle-ci ne déclare pas.
- **`changed`** : les salles ne tiennent plus. Par exemple, la salle active a disparu, ou un objet transporté se trouverait à deux endroits.
- **`unreadable`** : pas une sauvegarde d'un format connu.

Seuls les deux premiers résultats modifient la visite. La visite est toujours construite à part, puis appliquée d'un bloc. Avec `appliquer = false`, `resume` dit seulement ce qui arriverait. `restore` (synchrone) garde son contrat pour le format courant : le joueur s'en sert pour annuler.

### Le Studio

La fenêtre « Assembler le jeu » (ADR 0104) a un champ « Reprend les sauvegardes de ». Le schéma du manifeste n'y accepte plus que des identifiants de campagne : `migratesFrom` était une liste de textes libres.

### Des écritures seulement quand la progression change

Le joueur appelait `save()` à chaque événement `diagnostic`, environ deux fois par seconde. Une écriture n'avait lieu que si le point de reprise avait changé. Mais depuis que l'instantané de chaque salle porte son horloge (`time`, ateliers « Automatiser »), il change à chaque pas. Le joueur écrivait donc toute la sauvegarde dans IndexedDB deux fois par seconde, et « Progression restaurée » disparaissait aussitôt (le test navigateur `game-entry.spec.ts:49` échouait déjà dans la suite complète d’avant ce lot).

Désormais :
- la signature qui décide d'écrire ignore l'horloge (`progressSignature`) ;
- les sauvegardes de routine n'écrivent que si la progression change ;
- quitter la page, revenir à l'accueil, entrer dans une salle ou la recommencer écrivent toujours, horloge comprise.

### L'accueil et les messages

- L'accueil ne propose « Continuer » que pour une sauvegarde qui reprend.
- Avec une autre sauvegarde, il dit qu'elle vient d'un autre jeu ou d'une version qui ne correspond plus, et qu'une nouvelle partie la remplacera. Cette nouvelle partie demande toujours une confirmation.
- La ligne d'état nomme le cas :
  - « Progression restaurée. » ;
  - « Progression reprise d'une version précédente du jeu ; recommencée(s) depuis le début : … » ;
  - « Sauvegarde d'un autre jeu : nouvelle visite. » ;
  - et ainsi de suite.

### Les anciens formats hors du premier téléchargement

`runtime/checkpoint.ts` ne décrit plus que le format v3. Les formats v1 et v2, et leur conversion en v3, vivent dans `runtime/checkpoint-legacy.ts`. Ce module n'est chargé que si une sauvegarde v1 ou v2 est trouvée. Il n'importe que zod et reçoit le schéma v3 en paramètre. Sans cela, Rolldown découpait autour de lui les modules qu'il partageait avec le jeu (instantané de salle, carnet, terminaux) : 31 fichiers au lieu de 27, et +1,6 ko gz mesurés. Une sauvegarde v1 ne connaît que des interrupteurs : ils sont posés sur la salle d'origine, qui est ensuite photographiée en v3. Un test d'architecture vérifie que le premier téléchargement du jeu n'atteint pas ce module.

## Mesures

- Page du jeu : JavaScript initial de 482,4 à **482,8 ko gz**, 27 fichiers, sous le plafond de 483 ko. Les +0,4 ko sont `resume`, le plan de reprise, les messages et la signature de progression. Les formats v1 et v2 forment un fichier à part de **0,8 ko gz**, téléchargé seulement si l'on en trouve un.
- Écritures dans IndexedDB pendant une partie immobile : environ deux par seconde avant (trace de la console du joueur, 4 s), aucune après, hors changement de la progression.

## Tests

- `tests/journey.test.ts` :
  - la sauvegarde v1 passe par `resume` ;
  - DP9 : interroger sans appliquer, reprise d'une version déclarée, salle recommencée, salle retirée ignorée, même campagne stricte, autre jeu, version non déclarée, illisible ;
  - la visite n'est jamais touchée par un refus.
- `tests/photo-floppy.test.ts` : la sauvegarde v2, avec sa mémoire photo, passe par `resume`.
- `tests/architecture.test.ts` : `checkpoint-legacy` est absent du premier téléchargement et présent à la demande.
- `tests/e2e/game-entry.spec.ts` : une sauvegarde d'un autre jeu n'offre pas « Continuer » ; l'accueil l'explique, et la nouvelle partie confirmée la remplace.

## Limites

- Un seul emplacement par site. Deux jeux publiés à la même adresse partagent leur sauvegarde, et l'un remplace celle de l'autre, après confirmation. Des emplacements par campagne restent possibles plus tard.
- Rien ne vérifie qu'une salle reprise d'une version précédente est encore soluble avec son ancien état. Le créateur qui change une salle en profondeur change d'identifiant, sans le déclarer dans `migratesFrom`.
- L'horloge des salles n'est écrite qu'aux moments forcés. Si le navigateur s'arrête brutalement, sans `pagehide`, une salle à cycle reprend à l'horloge de la dernière écriture.
