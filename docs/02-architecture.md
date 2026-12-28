# Architecture du moteur

Page à lire avant de toucher au code. Elle décrit ce qui existe. Les raisons sont dans les [ADR](adr/README.md).

## Pile

TypeScript strict, Three.js en direct (WebGL 2), Zod (version mini) pour valider les données, Vite, Vitest, Playwright, Node 24. Un site statique, sans serveur. Pas de React, pas d'ECS, pas de moteur physique externe, pas de monorepo.

## Couches

| Dossier de `src/` | Rôle | Peut importer |
|---|---|---|
| `core` | horloge, bus, profils graphiques, historique | rien |
| `geometry` | géométrie éditable de Meshs | rien |
| `content` | schéma des niveaux, catalogues, réactions, dialogues, cartes | `core`, `geometry`, zod |
| `runtime` | la simulation : `World`, robot, signaux, optique | `core`, `content`, zod |
| `audio` | synthèse et lecture des sons | `content`, `runtime` |
| `loading` | Neural Boot, chargement, ressources | `core`, `content`, zod |
| `rendering` | la vue Three.js, lue depuis l'état du monde | tout ce qui précède sauf `audio`, three |
| `apps` | jeu, Lab, HUD, ateliers | tout |

`tests/architecture.test.ts` refuse un import qui remonte. La règle est la table `ALLOWED` de `tools/engine-audit/import-graph.mjs` ; `npm run audit:imports` écrit le graphe. `World` ne connaît ni le DOM ni Three.js : on teste une énigme sans navigateur.

## Entrées

| Fichier | Ce qu'il ouvre |
|---|---|
| `src/game.ts` | le jeu publié (racine du site, `/niveau-2/`, `/niveau-3/`) |
| `src/main.ts` | le site du Lab (`studio/`), qui mène à `apps/lab.ts`, `apps/play.ts`, `apps/benchmark.ts` |
| `src/apps/session.ts` | une partie : monde, vue, sons, entrées. La même pour le jeu et pour « Tester » |

Le jeu ne télécharge jamais le code des ateliers. Les deux sont construits à part (`vite build --mode game`, puis `--mode studio`).

## Une image

1. Les entrées deviennent des **actions** du monde, rejouables.
2. La simulation avance par pas fixes, 30 par seconde. L'état est déterministe.
3. À chaque pas : R-01 et la physique, les mécanismes, le graphe de signaux, puis les réactions.
4. La vue lit l'état et dessine à 20 ou 30 images par seconde ([contrat de performance](03-performance.md)).

Rien de logique ne se lit dans l'image : un capteur de lumière calcule, il ne regarde pas les pixels. Un niveau se résout pareil dans tous les profils graphiques.

## Un niveau est une donnée

- Un niveau est un document JSON (`Room`), validé par `roomDocumentSchema` (`src/content/room.ts`). Aucun code ni expression à évaluer dedans.
- Il contient le plan d'étage, les objets, leurs liens, les réactions, les mémoires, les animations, les dialogues, les tracés, les sons et les réglages.
- **Champ optionnel ajouté** : pas de montée de version. **Vraie conversion** (renommer, déplacer, retirer) : un fichier dans `src/content/migrations/` et son nom en dernière ligne de `MIGRATION_ORDER`.
- Le jeu ne lit que la version courante. Le Lab ouvre et convertit les anciens fichiers.
- Un niveau exporté du Lab remplace celui du dépôt par `npm run level:import -- <fichier>`, puis `npm run game:package`. Il est rangé dans `src/content/levels/`.
- `AI_README.md` part avec chaque export. C'est un texte de l'auteur, à ne pas modifier.

## Ce qu'un niveau n'utilise pas n'est pas chargé

Un système propre à certains niveaux (mécanisme, dessin, IA, slime, machines) est **une rangée** de `src/runtime/families.ts` ou de `src/rendering/visuals.ts`. Le jeu lit le niveau, charge les rangées utiles, puis ouvre la première salle. Pas d'`import()` ailleurs. Règle complète : [docs/153](153-demarrage-en-peu-de-fichiers.md). Une nouvelle rangée entre aussi dans le fichier des familles réunies pour les tests.

## Ajouter un mécanisme

1. Schéma, ports et type dans `src/content/room.ts`, traits dans `src/content/mechanism-traits.ts`. TypeScript signale les tables à compléter.
2. Comportement dans `src/runtime/`, branché par une rangée de `families.ts` s'il n'est pas utile à tous les niveaux.
3. Dessin dans `src/rendering/`, par une rangée de `visuals.ts`.
4. Place dans le Lab : un outil (`src/apps/route-tool.ts`) ou le catalogue (`src/content/catalog-sections.ts`), et l'inspecteur dans l'[ordre commun](103-norme-du-lab.md).
5. Présence dans Orchestrer : tout ce que l'objet sait faire ou dire doit s'y choisir.
6. Tests, une partie de la carte Complexe, et sa ligne dans [docs/10](10-mecanismes.md). `tests/doc-reference.test.ts` échoue si elle manque.

## Export et publication

- « Exporter » écrit un niveau, ou un jeu complet en `.zip` prêt à poser sur un site ([docs/184](184-jeu-pret-a-heberger.md)). L'export pour le jeu ne garde que ce que le joueur peut atteindre ([docs/157](157-export-selon-la-portee.md)).
- `main` est publié dès que son build passe ; chaque branche a son aperçu ([docs/90](90-conflits-et-temps-de-test.md), [docs/159](159-publication-rapide.md)).
