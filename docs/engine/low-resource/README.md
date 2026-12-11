# Étude Low Resource — audit approfondi et mécanismes d'un moteur 3D économe

Étude du 2026-12-07. Branche `claude/nifty-bohr-52w75i`, partie de `main` = `50e46fd`. **Documentation et bancs isolés seulement : aucun fichier de `src/` n'est modifié, aucun chemin de rendu n'est activé, rien n'est fusionné.**

Ajout postérieur à l'étude, sur demande : le mode BD, contour noir et aplats ([08](08-mode-bd.md)), modifie `src/` et est en service par défaut. La fiche [09](09-memoire-et-style-bd.md) mesure ensuite la mémoire et ce que ce style permet d'alléger, sans modifier `src/`.

Question posée : quelles techniques donnent à AGI-R le meilleur rapport entre qualité visuelle, richesse du jeu, fluidité, ressources (CPU, GPU, mémoire, chargement, taille d'export), maintenabilité et confort d'auteur, sur un ancien PC à puce graphique intégrée, à 20 images par seconde ?

Réponse courte : [06-rapport-de-synthese.md](06-rapport-de-synthese.md).

## Documents

| Fichier | Livrable | Contenu |
|---|---|---|
| [01-audit-existant.md](01-audit-existant.md) | 12.1 | architecture, boucle, « qui calcule quand », caches, allocations, meshs, export, branches |
| [01b-audit-audio-interfaces-animations.md](01b-audit-audio-interfaces-animations.md) | 12.1 | audio, interfaces du jeu, animations, calculs permanents |
| [02-bibliotheque-techniques.md](02-bibliotheque-techniques.md) | 12.2 | techniques de rendu (T-01 à T-19) : sources, formules, code, coûts, statut |
| [02b-bibliotheque-techniques-moteur.md](02b-bibliotheque-techniques-moteur.md) | 12.2 | techniques du moteur interne, de la fluidité et de la compilation (T-20 à T-59) ; 54 fiches en tout |
| [03-matrice-comparative.md](03-matrice-comparative.md) | 12.3 | une ligne par technique : gains, risques, preuve, priorité ; estimé ou mesuré |
| [04-architecture-cible.md](04-architecture-cible.md) | 12.4 | schémas : répartition auteur / compilation / jeu, chemins de rendu, invalidations |
| [05-backlog-experimentation.md](05-backlog-experimentation.md) | 12.5 | lots d'expérimentation, faits (X-…) et à faire (LX-…) |
| [06-rapport-de-synthese.md](06-rapport-de-synthese.md) | 12.6 | ce qui est exploitable, à mesurer, à écarter ; dix prochains chantiers |
| [07-mesures.md](07-mesures.md) | protocole | protocole, résultats de cette étude, limites |
| [08-mode-bd.md](08-mode-bd.md) | ajout | mode BD (contour noir et aplats) : techniques en service, coût mesuré, limites |
| [09-memoire-et-style-bd.md](09-memoire-et-style-bd.md) | ajout | mémoire graphique et vive mesurées, ce que le style BD permet d'alléger, lots LX-13 à LX-19 |
| [10-audit-atelier-sons.md](10-audit-atelier-sons.md) | ajout | atelier Sons : points d'intégration et banc du lecteur audio (branche Codex) |
| [11-audit-cout-sons.md](11-audit-cout-sons.md) | ajout | coût de l'atelier Sons dans le Lab et de la lecture en jeu |
| `data/*.json` | — | résultats bruts des bancs |

## Références et bases de travail

- **Cahier de conception** `docs/engine/low-resource-rendering-design.md` de la branche `docs/low-resource-rendering-design` (lots LR0 à LR9, formules F01 à F33, cas M01 à M12, alternatives A01 à A12, campagne ALT0 à ALT6). Il est **préservé tel quel sur sa branche** et n'est pas recopié ici ; cette étude le prend pour hypothèse de travail et rend un verdict sur chacun de ses lots ([05 § 6](05-backlog-experimentation.md)).
- **Meshs** : la branche `claude/friendly-turing-fypf7f` (lue à `f827840` ; passée à `f4a49b6` pendant l'étude, voir [01 § 11](01-audit-existant.md)) fait référence pour la géométrie d'auteur ; elle a été lue dans un arbre de travail séparé, sans être fusionnée ([01 § 7](01-audit-existant.md)).
- **Audits précédents** `docs/engine/00` à `32` : cette étude les complète et les corrige quand le code a changé ; elle ne rouvre aucune technique déjà rejetée sur mesure sans fait nouveau ([01 § 10](01-audit-existant.md)).

Pourquoi partir de `main` et non de la branche Meshs : `main` porte les lots G1 à G10 (le jeu lit son paquet exporté) absents de la branche Meshs, et les deux lignes ont des numéros d'ADR (0092 à 0106) et des versions de schéma (v44 à v47) en collision. Depuis, la branche Meshs a fusionné `main` et renuméroté ses décisions. Une étude documentaire posée sur `main` se fusionne dans l'une ou l'autre ; seuls `docs/STATUS.md` et `docs/engine/README.md`, modifiés en tête des deux côtés, demanderont une résolution à la main. **Elle n'ajoute ni ADR ni version de schéma**.

## Statuts employés

| Statut | Sens |
|---|---|
| EXISTANT | dans le code de `main`, en service |
| PARTIEL | en service pour une partie des cas seulement |
| ABSENT | ni code ni décision |
| PROPOSÉ | décrit ici, sans prototype |
| PROTOTYPE | banc isolé écrit dans cette étude, hors du moteur |
| TESTÉ CI | mesuré en Node ou en Chromium sans tête (rendu logiciel) : rapports entre variantes, **jamais** une qualification |
| QUALIFIÉ MATÉRIEL | mesuré sur un ancien PC réel : **aucune ligne de cette étude** |
| KEEP / REJECT / DEFER | à poursuivre / à ne pas faire / à rouvrir sur un fait précis, nommé dans la fiche |

Une estimation est toujours signalée par « estimé » ou par **E** ; un chiffre mesuré dans cette étude par **M**.

## Refaire les mesures

```bash
npm ci
```

```bash
npx vitest run --config tools/engine-audit/vitest.bench.config.ts lowres-spatial
```

```bash
npx vitest run --config tools/engine-audit/vitest.bench.config.ts lowres-work-census
```

```bash
npx vitest run --config tools/engine-audit/vitest.bench.config.ts lowres-js-micro
```

```bash
AGI_R_CHROMIUM=/chemin/vers/chromium node tools/engine-audit/lowres-shading-bench.mjs --seconds 8 --passes 3
```

Les trois premiers écrivent `data/spatial-bench.json`, `data/work-census.json`, `data/js-micro.json` ; le dernier `data/shading-bench.json`. Sur un vrai PC, `node tools/engine-audit/lowres-shading-bench.mjs --serve` laisse la page ouverte : `http://127.0.0.1:4188/?manual=1` dans le navigateur à qualifier. `AGI_R_CHROMIUM` n'est utile que si le Chromium de Playwright n'est pas celui que le projet attend.

Ces bancs ne chargent rien du moteur en écriture : ils lisent `src/` (salles, `World`, `intersectBox`) ou rien du tout (banc d'éclairage). Les supprimer ne change aucun comportement.
