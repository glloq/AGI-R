# 00 — Référence initiale (lot L00)

Date : 2026-12-02. Tout ce qui suit a été **relevé**, pas repris de la documentation. Les mesures viennent d'un conteneur Linux (4 cœurs, 16 Gio, Node 22.23.5, Chromium sans tête 158 en rendu logiciel SwiftShader) : elles comparent deux révisions sur une même machine et **ne qualifient aucun matériel** (docs/03). Les colonnes sans donnée portent « NON MESURÉ ».

## 1. Révision et branches

| Élément | Valeur |
|---|---|
| `origin/main` | `0ff6c45` « Fusion de main : modèles importés en schéma v19 » |
| Branche de travail | `claude/eloquent-shannon-py7f6e`, partie de `0ff6c45` |
| Fusionnée dans la branche de travail | `claude/charming-newton-2mugbb` (documentation seule : docs/38, ADR 0045), avance rapide vers `dd2d13f` |
| Non fusionnées, laissées intactes | `asset-catalog-audit` (3 commits, 138 de retard), `lowpoly-mesh-review` (2, 138), `docs/browser-protocol-level-settings` (2, 52), `docs/laser-optical-workbench` (4, 60) |

Le classement de ces branches (à reprendre, obsolète, document seul) est dans [02 § 1](02-etat-des-fonctionnalites.md). Aucune n'a été modifiée ni écrasée.

## 2. Commandes et résultats avant tout changement (`dd2d13f`)

| Commande | Résultat | Durée |
|---|---|---:|
| `npm ci` | réussi (le `package.json` demande Node ≥ 24 ; le conteneur a Node 22, avertissement seulement) | — |
| `npm run typecheck` | réussi | 15,0 s |
| `npm run lint` | réussi | 6,3 s |
| `npm test` | 98 fichiers, 683 tests réussis, 2 ignorés (Blender absent) | 12,7 s |
| `npm run build` | réussi | 16,0 s |

Paquets produits (octets minifiés, gzip entre parenthèses) : `three` 594,6 ko (147,4), `session` 218,6 ko (77,0), `lab-editing` 174,9 ko (59,8), `marking` 69,6 ko, `scene` 51,7 ko, `room` 44,5 ko, `lab` 39,6 ko, `play` 36,9 ko, `index` 11,3 ko (4,7).

## 3. Structure du code (graphe d'imports réel)

`node tools/engine-audit/import-graph.mjs` → `data/import-graph.md` (généré, hors du dépôt depuis docs/80). Le tableau donne la référence à `dd2d13f` ; le fichier de données, régénéré à chaque passage, décrit la révision courante (222 modules, 0 frontière franchie après le lot L02).

| Mesure | Référence |
|---|---:|
| Modules de `src/` | 214 |
| Lignes | 36 743 |
| Imports statiques / dynamiques / de types seuls | 504 / 125 / 162 |
| Cycles d'imports | 0 |
| Frontières de couches franchies | 1 (`content/hierarchy.ts → runtime/collision-bodies.ts`) |
| Modules atteints par le Player (`apps/play.ts`) | 112 (19 436 lignes), avec three |
| Modules atteints par le Lab | 116 (19 901 lignes) |
| Modules atteints par le Studio 2D | 34 (6 213 lignes), sans three |
| Modules atteints au démarrage (`main.ts`) | 4 (383 lignes) |

Le Player n'atteint aucun module d'édition de `apps/` ; il embarque en revanche les outils d'édition de `View` (gizmo, coupe des murs), voir [01 § 8](01-audit-structurel.md).

## 4. Simulation (sans WebGL)

`AGI_R_BENCH_LABEL=avant npm run bench:sim` → [data/sim-bench-avant.json](data/sim-bench-avant.json). 78 salles (scènes du Lab, stations, campagne), 1 800 ticks, minimum de 3 passes, entrées déterministes ; l'état final de chaque passe est réduit à une empreinte, qui sert de référence de déterminisme.

| Salle (les plus chères) | Corps | Repos | Conduite | + lampe | + projecteur | Requêtes par image |
|---|---:|---:|---:|---:|---:|---:|
| `lentilles` | 47 | 4,4 µs | 10,7 µs | 11,0 µs | 44,2 µs | 12,6 µs |
| `photo-miroirs` | 43 | 5,4 µs | 10,8 µs | 10,9 µs | 41,6 µs | 10,3 µs |
| `photo-masques` | 45 | 7,1 µs | 21,5 µs | 21,4 µs | 40,2 µs | 10,8 µs |
| `showcase` (la plus grande) | 87 | 18,2 µs | 31,2 µs | 29,5 µs | 28,3 µs | 40,5–53,8 µs |
| `hauteurs` | 44 | 19,4 µs | 25,5 µs | 24,7 µs | 26,4 µs | 10,0–15,5 µs |

Un tick dure 33 333 µs : le pire tick mesuré en occupe **0,13 %**. Allocations : 0,2 à 17 Kio par tick selon la salle. **La simulation n'est pas le goulet d'étranglement** ; une phase large, un ECS ou un partitionnement de la logique n'auraient aucun effet mesurable aux tailles actuelles (87 corps au plus).

## 5. Rendu (Chromium sans tête, rendu logiciel, 1280 × 720, protocole court 2 s + 10 s)

`npm run build && node tools/engine-audit/render-bench.mjs avant` → [data/render-bench-avant.json](data/render-bench-avant.json). **NON QUALIFIÉ.**

| Scénario | Profil | img/s | p95 intervalle | CPU p50 | Appels | Triangles | Programmes liés | Textures | Passes hors écran/s |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| B01 kit | Éco | 20,0 | 50,1 ms | 1,0 ms | 40 | 5 236 | 17 | 3,1 Mio | 0 |
| B02 lumières | Éco | 20,0 | 50,1 ms | 1,0 ms | 32 | 2 768 | 19 | 6,1 Mio | 0 |
| B04 optique | Éco | 20,0 | 50,1 ms | 1,1 ms | 43 | 2 216 | 19 | 8,3 Mio | 0 |
| B06 salle mixte | Éco | 20,0 | 50,1 ms | 1,5 ms | 71 | 5 012 | 59 | 17,2 Mio | 0 |
| B01 kit | Normal | 12,7 | 100,0 ms | 1,1 ms | 40 | 5 236 | 17 | 17,1 Mio | 0,2 |
| B02 lumières | Normal | 12,2 | 100,1 ms | 1,1 ms | 38 | 3 728 | 19 | 20,1 Mio | 6,3 |
| B03 robot | Normal | 16,7 | 83,2 ms | 1,1 ms | 37 | 2 950 | 21 | 15,3 Mio | 0 |
| B04 optique | Normal | 10,5 | 116,7 ms | 1,2 ms | 43 | 2 216 | 19 | 22,3 Mio | 0,2 |
| B05 transitions | Normal | 13,6 | 100,0 ms | 1,1 ms | 49 | 2 186 | 38 | 21,6 Mio | 0,4 |
| B06 salle mixte | Normal | 11,9 | 100,0 ms | 1,3 ms | 71 | 5 012 | 23 | 31,2 Mio | 0,2 |
| B01 kit | Qualité | 7,7 | 166,6 ms | 1,4 ms | 50 | 5 874 | 20 | 17,1 Mio | 4,1 |
| B02 lumières | Qualité | 7,2 | 166,7 ms | 1,4 ms | 38 | 3 728 | 22 | 20,1 Mio | 7,5 |
| B04 optique | Qualité | 6,3 | 200,1 ms | 1,3 ms | 53 | 2 474 | 21 | 22,3 Mio | 4,1 |
| B06 salle mixte | Qualité | 7,9 | 166,6 ms | 1,7 ms | 80 | 5 248 | 23 | 31,2 Mio | 4,2 |

Lecture :

- le travail JavaScript d'une image vaut **1 à 1,7 ms** dans tous les cas, soit 2 à 3 % d'une image à 20 img/s : le temps d'une image est du **remplissage de pixels** (lumières par pixel, lectures d'ombre, résolution), pas des triangles (≤ 5 900) ni des appels (≤ 80) ;
- Éco tient sa cible parce qu'il dessine 42 % des pixels, deux lumières et aucune ombre non demandée ;
- le profil Qualité a une tâche longue de 1,8 s au chargement, absente des deux autres profils (hypothèse non vérifiée : génération de l'environnement de reflets, qu'il est seul à construire) ;
- le tas JavaScript reste entre 14 et 20 Mio en fin de passe ; la mémoire graphique réelle est **NON MESURÉE** (WebGL ne l'expose pas ; seule l'estimation des textures existe).

## 6. Ce qui n'est pas mesuré dans cette référence

Firefox ; tout matériel réel (Intel HD 4400/520 de docs/03) ; temps GPU (le minuteur n'existe pas en rendu logiciel) ; mémoire graphique ; protocole long (10 s + 120 s × 3) ; 50 allers-retours en navigateur (B05 n'en fait que cinq en protocole court). Ces points restent les conditions de qualification de chaque lot ([11](11-benchmarks.md), [16](16-plan-de-tests.md)).
