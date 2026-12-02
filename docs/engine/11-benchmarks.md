# 11 — Campagne de mesures : protocole et résultats

Trois outils, tous reproductibles depuis le dépôt. Aucun ne qualifie un matériel : un rendu logiciel ou sans tête donne des **rapports entre deux révisions**, jamais une cadence à promettre (docs/03).

## 1. Outils

| Outil | Commande | Mesure | Sortie |
|---|---|---|---|
| Graphe d'imports | `npm run audit:imports` | modules, imports, cycles, frontières de couches, portée par point d'entrée | `data/import-graph.{json,md}` |
| Simulation | `AGI_R_BENCH_LABEL=<nom> npm run bench:sim` | µs par tick dans 78 salles × 4 modes (repos, conduite, + lampe, + projecteur), µs des requêtes d'une image, octets alloués par tick, **empreinte de l'état final** | `data/sim-bench-<nom>.json` |
| Rendu | `npm run build && AGI_R_CHROMIUM=… node tools/engine-audit/render-bench.mjs <nom> [--profiles …] [--scenarios …] [--protocol short\|full] [--adaptive]` | B01–B06 par profil : img/s, intervalles, CPU, appels, triangles, programmes liés, contextes, tâches longues, passes hors écran, textures, tas | `data/render-bench-<nom>.json` |

Le banc de simulation prouve qu'une optimisation de la logique ne change aucun état : les 312 empreintes (78 salles × 4 modes, 1 800 ticks) doivent rester identiques à la référence. Le banc de rendu pilote la page Benchmark existante : mêmes scénarios, mêmes trajectoires à graine fixe, même export JSON que l'utilisateur.

Sur matériel réel, la même page Benchmark s'ouvre dans Chromium **et** Firefox, protocole complet (10 s d'échauffement, 120 s de mesure, 3 passes) ; le JSON exporté porte navigateur, carte, cœurs, mémoire, commit. C'est la seule voie de qualification.

## 2. Ombres à une lecture (lot L06) — avant `dd2d13f`, après `a26df6e`

Profil Normal, 1280 × 720, protocole court, rendu logiciel. **NON QUALIFIÉ.**

| Scénario | Avant | Après | Gain | p95 intervalle avant → après |
|---|---:|---:|---:|---|
| B01 kit | 12,72 img/s | 18,83 img/s | +48 % | 100,0 → 66,7 ms |
| B02 lumières et ombres | 12,18 | 16,37 | +34 % | 100,1 → 83,3 ms |
| B03 robot | 16,74 | 17,21 | +3 % | 83,2 → 66,7 ms |
| B04 optique | 10,48 | 14,48 | +38 % | 116,7 → 83,4 ms |
| B05 transitions | 13,63 | 15,77 | +16 % | 100,0 → 83,3 ms |
| B06 salle mixte | 11,90 | 15,75 | +32 % | 100,0 → 83,4 ms |

Profil Qualité (bord doux conservé) : 7,65 → 7,49, 7,23 → 7,37, 9,25 → 9,23, 6,30 → 6,00, 6,06 → 6,05, 7,87 → 7,69 img/s : **inchangé à ±5 %**, ce qui donne aussi l'ordre de grandeur du bruit de mesure. Profil Éco : déjà à sa cible de 20 img/s et sans ombre non demandée, non remesuré.

Programmes liés, appels, triangles et textures : identiques avant et après. Le changement de filtrage ne lie aucun programme (vérifié par `tests/e2e/engine-settings.spec.ts`).

## 3. Résolution adaptative (lot L14) — `8a0c353`, option activée (`--adaptive`)

Même protocole ; la passe de 10 s **inclut** la descente du régulateur (1,5 s sous la cible, puis 0,75 s de stabilisation par palier). **NON QUALIFIÉ.**

| Scénario | Profil | Résolution fixe | Adaptative | Résolution en fin de passe |
|---|---|---:|---:|---:|
| B02 | Normal | 16,37 img/s | 19,60 img/s | 87,5 % par axe |
| B04 | Normal | 14,48 | 18,14 | 75 % |
| B06 | Normal | 15,75 | 17,04 | 87,5 % |
| B02 | Qualité (cible 30) | 7,37 | 13,70 | 50 % (plancher) |
| B04 | Qualité | 6,00 | 9,63 | 50 % |
| B06 | Qualité | 7,69 | 13,40 | 50 % |

En Qualité, le plancher de 50 % ne suffit pas à atteindre 30 img/s en rendu logiciel : le régulateur s'arrête au plancher plutôt que de dégrader davantage. Un protocole long donnerait le régime établi ; il n'a pas été joué ici (**NON MESURÉ**).

## 4. Index du monde (lot L10) — `2c3cd09`

`AGI_R_BENCH_LABEL=apres npm run bench:sim`, 3 passes.

| Mesure (somme sur 78 salles) | Avant | Après |
|---|---:|---:|
| Tick au repos | 251,8 µs | 257,3 µs |
| Tick en conduite | 563,2 µs | 562,8 µs |
| Requêtes d'une image, au repos | 560,9 µs | 549,3 µs |
| Requêtes d'une image, en conduite | 528,5 µs | 512,8 µs |
| Octets alloués par tick, au repos | 596 800 | 536 857 (−10 %) |
| Octets alloués par tick, en conduite | 701 411 | 631 832 (−10 %) |
| Empreintes d'état final identiques | — | 312 / 312 |

Le temps ne bouge pas au-delà du bruit (±8 % d'une passe à l'autre). Le changement est gardé parce qu'il est plus simple que ce qu'il remplace (un index existant au lieu de neuf parcours) et qu'il réduit les allocations ; il n'est **pas** présenté comme un gain de temps.

## 5. Ce qui reste à mesurer

| Mesure | État |
|---|---|
| Firefox (tous scénarios) | NON MESURÉ |
| Intel HD 4400 / HD 520, 1080p, protocole complet | NON MESURÉ — condition de qualification de L06 et L14 |
| Temps GPU par image | NON MESURÉ (minuteur indisponible en rendu logiciel) |
| Coût de l'ombre de la lampe du robot en Éco dans une salle sombre | NON MESURÉ (B02, scène « Une seule lampe », exigé par l'ADR 0045) |
| 50 allers-retours de salles en navigateur, mémoire graphique | NON MESURÉ |
| Comparaison visuelle systématique par profil | une seule scène comparée automatiquement : indice d'ombre, une lecture contre cinq, 0,01 % des pixels touchés en vue d'ensemble |
