# 11 — Campagne de mesures : protocole et résultats

Dix outils, tous reproductibles depuis le dépôt. Aucun ne qualifie un matériel : un rendu logiciel ou sans tête donne des **rapports entre deux révisions**, jamais une cadence à promettre (docs/03).

## 1. Outils

| Outil | Commande | Mesure | Sortie |
|---|---|---|---|
| Graphe d'imports | `npm run audit:imports` | modules, imports, cycles, frontières de couches, portée par point d'entrée | `data/import-graph.{json,md}` (généré, hors du dépôt) |
| Simulation | `AGI_R_BENCH_LABEL=<nom> npm run bench:sim` (quelques scènes seulement : `AGI_R_BENCH_ONLY=clé,clé`, sortie facultative dans `AGI_R_BENCH_OUT`) | µs par tick dans 79 salles × 4 modes (repos, conduite, + lampe, + projecteur), µs des requêtes d'une image, octets alloués par tick, **empreinte de l'état final** | `data/sim-bench-<nom>.json` |
| Rendu | `npm run build && AGI_R_CHROMIUM=… node tools/engine-audit/render-bench.mjs <nom> [--profiles …] [--scenarios …] [--protocol short\|full] [--adaptive]` | B01–B06 par profil : img/s, intervalles, CPU, appels, triangles, programmes liés, contextes, tâches longues, passes hors écran, textures, tas | `data/render-bench-<nom>.json` |
| Allers-retours de salles | `node tools/engine-audit/room-cycles.mjs <nom> [--trips 50] [--scenes demo,hauteurs] [--profile normal]` | objets WebGL vivants (créations moins destructions), tas après ramasse-miettes, tâches longues de chaque aller-retour | `data/room-cycles-<nom>.json` |
| Animations (processeur) | `AGI_R_BENCH_LABEL=<nom> npm run bench:anim` (une famille : `AGI_R_BENCH_KINDS=mixed` ; fonctions qui allouent : `AGI_R_BENCH_ALLOC=mixed/500`) | 0 à 500 valeurs animées par famille : µs par tick, µs par image (moyenne, p95, p99), écritures, octets alloués par image, ouverture | `data/animation-bench[-<nom>].json` |
| Animations (page) | `npm run build && node tools/engine-audit/animation-browser.mjs <nom> [--profiles eco,normal] [--seconds 10]` | ANIM-06 de 0 à 500 valeurs : images dessinées par seconde, script, ramasse-miettes, appels de dessin, triangles, objets WebGL, tas ; mode « Animer » au repos et en aperçu | `data/animation-browser[-<nom>].json` |
| Recensement du préchauffage | `node tools/engine-audit/warmup-census.mjs <nom> [--scene showcase] [--profiles …]` | programmes liés jusqu'à la fin du préchauffage, par jeu de lumières, sources liées plusieurs fois | `data/warmup-census-<nom>.json` |
| Trace d'un chargement | `node tools/engine-audit/load-trace.mjs [--scene showcase] [--profiles normal,fluid]` | de quoi sont faites les plus longues tâches du fil principal (trace du navigateur) | sortie texte |
| Appels de dessin en jeu | `node tools/engine-audit/draw-calls.mjs <nom> [--scenes …] [--profiles …] [--seconds 6] [--passes 2] [--dist <copie de dist>]` | appels de dessin par image (minimum, maximum, moyenne sur un tour complet du robot), triangles, images par seconde, script par image ; `--dist` sert une autre construction pour comparer deux révisions | `data/draw-calls-<nom>.json` |
| Projecteur à disquette | `node tools/engine-audit/fixed-projector.mjs <nom> [--profiles …] [--seconds 8]` | scène du Lab, disquette dehors puis dedans, deux passes alternées : images dessinées par seconde, script par image, appels de dessin | `data/fixed-projector-<nom>.json` |
| Premier lancement du Player | `node tools/engine-audit/first-launch.mjs <nom> [--seconds 24] [--views 1280x720,1920x1080]` | profil de départ et de fin d'une visite sans choix gardé, images par seconde dans chacun, délai de la bascule mesurée ; trois visites par taille de vue (« Normal » imposé, rendu logiciel annoncé, carte annoncée) | `data/first-launch-<nom>.json` |
| Boucle au repos | `node tools/engine-audit/idle-loop.mjs <nom> [--scenes …] [--profiles …] [--seconds 10] [--dev]` | ms de script, de ramasse-miettes et de travail natif par seconde de repos, écritures d'attribut, réveils d'image ; `--dev` donne les fonctions | `data/idle-loop-<nom>.json` |

Le banc de simulation prouve qu'une optimisation de la logique ne change aucun état : les empreintes (une par salle et par mode, 1 800 ticks) doivent rester identiques à la référence. **Depuis le 2026-12-03, la graine d'une scène vient de sa clé** et non de son rang : ajouter une scène au catalogue ne change plus les entrées des autres. La référence à comparer est `data/sim-bench-reference-cle.json` (commit `f2683d8`, 78 salles, 312 empreintes) ; les fichiers antérieurs (`sim-bench-apres.json` et suivants, graine par rang) ne se comparent qu'entre eux. Le banc de rendu pilote la page Benchmark existante : mêmes scénarios, mêmes trajectoires à graine fixe, même export JSON que l'utilisateur.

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

## 5. Saut des lumières sans effet (B3) — mesuré, écarté (ADR 0049)

Deux paquets du même arbre, l'un sans le saut, l'autre avec ; quatre passes alternées **sans · avec · sans · avec**, machine au repos, protocole court, 1280 × 720. **NON QUALIFIÉ.** Données : `data/render-bench-saut-lumieres-ab.json`.

| Scénario | Profil | Sans (2 passes) | Avec (2 passes) | Écart des moyennes | Écart entre deux passes identiques |
|---|---|---:|---:|---:|---:|
| B01 | Normal | 16,00 · 18,20 | 17,56 · 17,77 | +3 % | 13 % (sans) |
| B02 | Normal | 14,60 · 15,13 | 16,90 · 16,70 | +13 % | 4 % |
| B04 | Normal | 12,86 · 12,72 | 13,27 · 12,36 | 0 % | 7 % (avec) |
| B06 | Normal | 14,00 · 14,80 | 13,47 · 13,78 | −5 % | 6 % |
| B01 | Qualité | 7,15 · 7,60 | 7,40 · 7,27 | −1 % | 6 % |
| B02 | Qualité | 7,48 · 7,14 | 7,27 · 7,36 | 0 % | 5 % |
| B04 | Qualité | 6,10 · 6,24 | 5,91 · 6,11 | −3 % | 3 % |
| B06 | Qualité | 7,70 · 7,71 | 7,05 · 6,82 | −10 % | 3 % |

Un seul scénario gagne au-delà du bruit (B02 Normal), un autre perd autant (B06 Qualité), six ne bougent pas. Le changement réécrit un morceau de shader de Three.js, à reporter à chaque montée de version : **retiré du code**. Il reste une hypothèse pour le matériel réel, où une branche dynamique ne coûte pas la même chose qu'en rendu logiciel (NON MESURÉ).

**Leçon de protocole.** Deux passes du même paquet s'écartent jusqu'à 13 % dans ce conteneur. Une comparaison avant/après à une passe de chaque côté ne prouve donc rien sous 15 % : il faut des passes alternées, machine au repos (une première comparaison, faite pendant que la vérification de types et les tests tournaient, a été jetée). Conséquence sur le § 3 : le gain de la résolution adaptative en B06 Normal (+8 %) est **dans le bruit** ; ceux de B02 et B04 Normal (+20 %, +25 %) et de Qualité (+60 à +86 %) restent au-delà.

## 6. Cinquante allers-retours de salles — fuite trouvée et corrigée

`node tools/engine-audit/room-cycles.mjs 50` : Lab, profil Normal, Démo ↔ Hauteurs, 50 allers-retours ; chaque création et destruction d'objet WebGL de la page est comptée, le tas est lu après ramasse-miettes forcé. **NON QUALIFIÉ** pour les octets, les comptes sont exacts. Données : `data/room-cycles-50.json` (passe d'après correction). La passe d'avant n'a pas été gardée en fichier — la suivante l'a écrasée ; sa colonne vient de la sortie de l'outil. Pour la rejouer : retirer la libération des patins dans `LowPolyRobot.dispose()`.

| Objets vivants | Départ | 5ᵉ retour | 50ᵉ retour, **avant** correction | 50ᵉ retour, **après** |
|---|---:|---:|---:|---:|
| Tampons | 117 | 117 | 317 (+4 par aller-retour) | **117** |
| Textures | 12 | 12 | 12 | 12 |
| Programmes | 21 | 22 | 22 | 22 |
| Cibles de rendu | 3 | 3 | 3 | 3 |
| Tableaux de sommets | 40 | 36 | 36 | 36 |
| Contextes WebGL | 1 | 1 | 1 | 1 |
| Octets de textures estimés | 16 090 451 | 16 090 451 | 16 090 451 | 16 090 451 |
| Tas JavaScript | 8,8 Mio | 10,7 Mio | — | 12,0 Mio (stable depuis le 25ᵉ) |

**Cause.** Les patins des chenilles du robot bas-polygone sont deux `InstancedMesh` ; Three.js ne libère le tampon des matrices d'instances qu'à l'appel de `dispose()` **sur le maillage lui-même**, que `LowPolyRobot.dispose()` ne faisait pas : deux tampons de 1 024 octets par session, soit quatre par aller-retour. Corrigé (`rendering/robot-lowpoly.ts`), vérifié par `tests/robot-lowpoly.test.ts`. La fuite était petite (4 Kio par aller-retour) : elle n'aurait gêné personne avant des milliers de salles, mais elle montre que l'outil voit une fuite de deux tampons.

Même défaut de forme en édition : `View.setLinks` remplaçait les attributs de la géométrie des fils sans la libérer. Corrigé (`geometry.dispose()` avant remplacement) ; **non mesuré**, l'outil ne joue que le mode essai.

**Compteur non concluant** (levé depuis : § 18). Les objets « shader » croissent de 54 par aller-retour. Three.js ne supprime un shader qu'à la première utilisation de son programme ; un programme lié par le préchauffage et jamais dessiné garde ses deux shaders jusqu'à ce que le ramasse-miettes du navigateur détruise le programme, ce qu'une page ne peut pas observer. Les programmes vivants, eux, sont plats (22).

## 7. Préchauffage des shaders — recensement, 28 liaisons inutiles retirées

`node tools/engine-audit/warmup-census.mjs showcase` : programmes liés par la scène « Vitrine » jusqu'à la fin du préchauffage progressif (ADR 0035), par profil, groupés par nombre de lumières. Les comptes ne dépendent pas du matériel ; les temps sont **NON QUALIFIÉS**. Données : `data/warmup-census-showcase-avant.json` et `data/warmup-census-showcase.json`.

| Profil | Programmes liés avant → après | Sources distinctes avant → après | Dernière liaison avant → après |
|---|---:|---:|---:|
| Éco | 83 → **55** | 67 → 55 | 7 646 → 6 092 ms |
| Normal | 84 → **56** | 72 → 56 | 7 930 → 6 207 ms |
| Qualité | 90 → **62** | 78 → 62 | 9 740 → 8 050 ms |

**Ce que le recensement a montré.** Le préchauffage rejouait *tous* les matériaux pour chaque jeu de lumières à venir (lampe allumée ou non × 0 à n projecteurs photo). Or seuls les matériaux éclairés changent de programme quand les lumières changent ; pour un matériau sans éclairage (`MeshBasicMaterial`, lignes, sprites), Three.js fabriquait une nouvelle clé de cache — elle contient les comptes de lumières — et liait un programme **au code identique**, qui ne servirait jamais : 28 par salle, dont 12 à 16 de source strictement identique à un programme déjà lié. `View.warmSteps` ne passe plus que les matériaux éclairés (`rendering/lit-material.ts`, la même règle que `materialNeedsLights` de Three.js). Un matériau non éclairé masqué au départ garde son programme : `precompile` compile toute la scène, maillages masqués compris, sous le jeu de lumières courant.

Vérifié par `tests/lit-material.test.ts` et `tests/e2e/warmup.spec.ts` (aucune source liée deux fois dans la Vitrine). Gain : un tiers de liaisons en moins et un préchauffage terminé 1,5 s plus tôt en rendu logiciel ; l'effet sur une vraie carte, où la liaison coûte davantage qu'ici, est **NON MESURÉ**.

**Anomalie de l'audit levée.** [04 § 5](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/engine/04-audit-cpu-gpu-memoire.md) relevait « 59 programmes liés en Éco contre 23 dans les deux autres profils sur B06 ». Ce n'était pas un écart entre profils : le préchauffage compile un matériau par image peinte, et le protocole court lisait le compteur avant sa fin. L'Éco, qui peint le plus d'images par seconde, était simplement le plus avancé. À la fin du préchauffage, les totaux sont ceux du tableau.

## 8. Environnement de reflets (Qualité) — tâche longue expliquée, fuite corrigée (ADR 0051)

**Une conclusion corrigée.** Chronométrée en JavaScript, la construction de l'environnement (PMREM) vaut 33 à 110 ms ; une première version de ce document en concluait qu'elle n'expliquait pas la tâche de 1,8 s du chargement en Qualité. C'était faux : ce temps est celui d'*émettre* les commandes. Trois mesures l'établissent, scène « Vitrine », rendu logiciel, **NON QUALIFIÉ** :

| Mesure | Résultat |
|---|---|
| Appels WebGL pendant la tâche de 1 465 ms (chaque appel chronométré) | 0 ms : la page ne fait rien |
| Profil du processeur, Normal → Qualité | temps hors JavaScript 920 → 2 445 ms ; aucune fonction JavaScript ne grossit |
| Trace du navigateur (`load-trace.mjs`), fil principal | `ProxyMain::BeginMainFrame` → `GLES2::ReadPixels` → `CommandBufferHelper::Finish` : 1 475 ms d'attente du processus graphique |
| Même trace, environnement désactivé | la tâche disparaît ; tâches du fil principal 2 603 → 1 239 ms, du processus graphique 2 321 → 979 ms |

La page attend, à la présentation suivante, que le processus graphique ait filtré l'environnement. La lecture `ReadPixels` vient de la composition logicielle du mode sans tête ; sur une vraie carte l'attente prendra une autre forme et une autre durée (**NON MESURÉ**), mais le travail de filtrage, lui, existe partout.

**Ce qui a été trouvé en le mesurant.** L'environnement est le même pour toutes les salles ; chaque vue le reconstruisait, et ne libérait que sa texture — ce qui, pour une cible de rendu, ne libère rien. `node tools/engine-audit/room-cycles.mjs <nom> --trips 6 --profile fluid`, Démo ↔ Hauteurs (l'outil relève maintenant les tâches longues de chaque aller-retour). Données : `data/room-cycles-qualite-avant.json`, `-qualite-apres.json`, `-normal-taches.json`, `-eco-taches.json`.

| Par aller-retour (deux changements de salle) | Qualité avant | Qualité après | Normal | Éco |
|---|---:|---:|---:|---:|
| Tâches longues, somme | 3 329 à 3 512 ms | **1 205 à 1 259 ms** | 952 à 1 057 ms | 775 à 896 ms |
| Plus longue tâche | 1 649 à 1 811 ms | **681 à 763 ms** | 508 à 600 ms | 409 à 503 ms |
| Cibles de rendu vivantes | +72 (39 → 471 en six) | **39, plat** | 3, plat | 3, plat |
| Textures vivantes | +2 | **13, plat** | 12, plat | 12, plat |
| Tampons vivants | +8 | **118, plat** | 117, plat | 117, plat |
| Tableaux de sommets vivants | +6 | **36, plat** | 36, plat | 36, plat |

Chaque salle visitée en Qualité laissait sur la carte une texture cube de 256 px en demi-flottants avec ses six niveaux — 4,0 Mio, **calculé** (6 faces × 8 octets × 87 360 pixels), la mémoire graphique n'étant pas mesurable — soit environ 310 Mio pour qui enchaînerait les 78 salles livrées (extrapolation : le Player emploie la même vue, mais la fuite n'a été mesurée que dans le Lab). L'estimation des textures affichée par le moteur ne la comptait pas.

**Correction.** L'environnement appartient au moteur de rendu de la visite (`rendering/reflection-environment.ts`) : construit une fois, partagé par les vues, libéré — la cible, pas la texture — avec le moteur. **Image inchangée** : la Vitrine au premier chargement et après un aller-retour diffère sur 0,001 % des pixels, d'un niveau au plus ; sans environnement, 97,8 % des pixels diffèrent (80,8 % de plus de 8 niveaux), ce qui montre que la comparaison sait voir un environnement perdu. Verrouillé par `tests/e2e/room-cycles.spec.ts`, qui échoue sur le code d'avant.

**Ce qui reste.** La première salle en Qualité d'une visite paie toujours la construction. Le Player alterne deux moteurs de rendu : deux constructions par visite. Les allers-retours restent 20 à 25 % plus coûteux en Qualité qu'en Normal (programmes à carte d'environnement, bord doux des ombres).

## 9. Boucle au repos — moins de script, trois fois moins de réveils

`node tools/engine-audit/idle-loop.mjs <nom>` : profil du processeur pendant 10 s d'une scène du Lab au repos (aucune entrée, aucune image dessinée), paquet de production. Une passe par mesure, **NON QUALIFIÉ** ; d'après le § 5, seuls les écarts de plus de 15 % comptent. Données : `data/idle-loop-avant.json`, `-sans-sommeil.json`, `-apres.json`.

**Référence.** Au repos, la page dépensait 10,1 à 12,0 ms de script par seconde, soit 0,5 ms par passe, pour constater que rien n'avait changé. Le profil (serveur de développement, noms lisibles) en donnait la répartition : relire sur le canevas chaque attribut avant de l'écrire (1,9 ms/s), construire les chaînes des diagnostics (1,9), `requestAnimationFrame` soixante fois par seconde (1,8), chercher les cibles d'interaction avec leurs tests d'obstruction (1,2), sérialiser l'état du HUD du robot en JSON (0,5), parcourir la scène pour estimer les textures (0,6), et le tick de simulation lui-même (≈ 2,5).

| Scène · profil | Script avant | Après les caches | Après le sommeil | Travail natif avant → après | Réveils d'image par seconde |
|---|---:|---:|---:|---:|---:|
| Vitrine · Éco | 11,95 ms/s | 8,58 | **7,67** | 16,9 → 10,3 ms/s | 60 → 23,1 |
| Vitrine · Normal | 11,25 | 8,32 | **7,43** | 14,2 → 10,0 | 60 → 23,6 |
| Démo · Éco | 10,06 | 7,11 | **6,49** | 14,0 → 9,7 | 60 → 28,9 |
| Démo · Normal | 10,37 | 7,97 | **7,06** | 15,9 → 10,7 | 60 → 36,1 |

Script : −32 à −36 %. Travail natif du navigateur : −33 à −39 %. Les « 60 » d'avant ne sont pas mesurés par l'outil (le compteur a été ajouté ensuite) : c'est la fréquence de l'écran, la boucle se réarmant à chaque rafraîchissement. Au-delà de 20, les réveils d'après sont les animations d'humeur de R-01, qui dessinent ; en édition, sans humeur, le test navigateur en compte moins de 35.

**Ce qui a changé, en deux temps.**

1. *Ne plus recalculer ni relire ce qui n'a pas changé* (colonne « après les caches », −23 à −29 %) : la dernière valeur de chaque attribut est gardée en mémoire au lieu d'être relue sur le canevas ; les textes faits de nombres ne sont reconstruits que si un nombre a changé ; l'état du HUD est comparé champ par champ ; l'estimation des textures n'est refaite que si le monde, la vue ou le nombre de textures a changé ; les cibles d'interaction sont gardées par le monde.
2. *Dormir entre deux passes* : quand la dernière passe n'a rien dessiné, la boucle arme un minuteur jusqu'à l'échéance de la suivante au lieu de se réveiller à chaque rafraîchissement. Une touche, un clic, la molette ou un mouvement de souris la réveillent aussitôt, et tant que des images sont dessinées elle suit chaque rafraîchissement comme avant : la cadence de l'image ne change pas. L'effet sur le script seul (−7 à −11 %) est dans le bruit ; ce qui est établi, c'est le nombre de réveils (compté) et le travail natif (−19 à −31 % entre les deux dernières colonnes de mesure).

**Recoupement par le banc de simulation** (`npm run bench:sim`, `data/sim-bench-repos.json`, 78 salles) : les requêtes faites par image, sommées sur les salles, passent au repos de 549 à 210 µs ; les 312 empreintes finales sont identiques à la référence. En conduite (513 → 390 µs) l'écart n'est pas établi : dans la même passe le tick, dont le code n'a pas changé, mesure 14 à 16 % de moins que la référence (5 passes contre 3, autre moment).

**Une clé de cache fausse, trouvée par le test.** Les cibles d'interaction ne dépendent que du monde ; la première clé était sa révision. Une comparaison systématique avec une recherche fraîche, branchée le temps d'une passe sur les 722 tests unitaires, a levé sept écarts : poser le robot ailleurs sans tick (voyage entre salles) ne change pas la révision. La clé comprend donc la position du robot ; la même comparaison, rejouée sur les tests et sur les 78 salles du banc, ne lève plus rien, et `tests/interactables-cache.test.ts` la garde (toutes les salles, en roulant et en actionnant ce qui se présente).

**Effet de bord voulu.** La ligne d'état n'est plus relue à chaque passe. Un message écrit par le Player quand une salle refuse de s'ouvrir restait 50 ms à l'écran avant d'être écrasé ; il reste maintenant jusqu'au prochain changement de la ligne.

**Non fait.** L'attribut `data-simulation-ticks` est toujours écrit à chaque passe (22 écritures par seconde) : les tests et les outils l'attendent. Le tick au repos (≈ 2,5 ms/s dans la Vitrine) n'est pas touché ici.

## 10. Corps des mécanismes immobiles fusionnés au décor — mesuré, écarté (D26)

Recommandation 1 de [06 § 7](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/engine/06-audit-geometrie.md). Essai complet au commit `c531d7b`, retiré au commit suivant : en jeu, le corps d'un mécanisme qui ne bouge, ne tourne, ne disparaît ni ne se déforme jamais (interrupteur, porte logique, capteur, socle, terminal, lampe…) rejoignait les lots statiques ; seul son voyant restait un objet. Trait `still` par type de mécanisme, règle partagée avec le manifeste, trois tests (aucun mécanisme « immobile » ne bouge dans les 79 salles pendant une conduite ; corps fusionné + voyant = objet entier, même matériau, même rôle d'ombre, même place).

Outil : `tools/engine-audit/draw-calls.mjs`. Le robot tourne sur place, chaque appel de dessin WebGL de la page est compté par image dessinée (la caméra suit le robot : le compte change avec ce qui est en vue). 1280×720, 6 s par passe. Fichiers `data/draw-calls-*.json`.

**Appels de dessin par image, profil Éco (exact, sans bruit)** — de … à …, moyenne :

| Scène | Avant | Après | Moyenne | Pic |
|---|---|---|---|---|
| `showcase` | 23 à 80, 43,6 | 24 à 69, 40,0 | −8 % | −14 % |
| `logique` | 15 à 63, 33,5 | 16 à 47, 28,3 | −16 % | −25 % |
| `optique` | 16 à 60, 33,3 | 18 à 50, 30,7 | −8 % | −17 % |
| `portes` | 17 à 49, 31,0 | 17 à 39, 26,9 | −13 % | −20 % |
| `kit` | 21 à 53, 33,9 | 22 à 41, 29,7 | −12 % | −23 % |
| `hauteurs` | 19 à 36, 25,3 | 19 à 31, 23,3 | −8 % | −14 % |

**Temps, profil Normal (rendu logiciel, deux passes alternées)** — images par seconde ; script par image dessinée :

| Scène | Avant | Après | Écart |
|---|---|---|---|
| `showcase` | 13,60 / 14,71 ; 2,40 / 2,01 ms | 13,66 / 12,61 ; 2,16 / 2,34 ms | dans le bruit |
| `logique` | 16,98 / 16,23 ; 1,67 / 1,57 ms | 15,84 / 15,32 ; 1,71 / 1,71 ms | −6 % d'images, les deux passes dans le même sens |
| `optique` | 15,41 / 14,91 ; 1,63 / 1,81 ms | 15,47 / 14,69 ; 1,65 / 1,76 ms | nul |
| `kit` | 17,67 / 18,72 ; 1,73 / 1,62 ms | 17,81 / 17,43 ; 1,73 / 1,66 ms | dans le bruit |

- **Image** : identique (captures de `showcase`, `logique`, `kit` au départ : 0,0000 à 0,0001 % des pixels au-delà de 8/255).
- **Triangles par image** : en hausse (`logique` 950 → 2 734 en fin de passe) : un lot fusionné est dessiné en entier dès qu'un de ses morceaux est en vue, alors que chaque petit corps était écarté seul hors du champ.
- **Poids** : `session` +0,6 kB.

**Conclusion.** La baisse des appels est réelle, mais aucun temps ne baisse : ni les images par seconde, ni le script par image (4 à 16 appels de moins sur 30 à 45, quand une image coûte 50 à 80 ms de remplissage de pixels). Sur carte graphique, le gain attendu reste inférieur à 1 % du budget d'une image à 20 FPS (quelques dizaines de microsecondes par appel évité). En échange : un chemin de plus dans le remplacement des visuels (packs de kit, modèles importés) et un trait de plus à tenir juste pour chaque nouveau mécanisme. **Non gardé**, selon la règle de la mission (pas d'optimisation complexe sans gain mesurable).

**Ce que la mesure apporte quand même.** Le « 78 appels » de l'audit pour `showcase` était un comptage statique, toutes entités en vue. En jeu, la passe principale va de 23 à 80 appels selon la visée, 41 à 44 en moyenne : la moyenne est sous le budget indicatif de 50 du profil Éco (docs/03), le pic au-dessus. À rouvrir si une salle réelle dépasse durablement 100 appels, ou si une mesure sur HD 4400 / HD 520 montre un coût par appel plus élevé que prévu : l'essai se rejoue depuis `c531d7b`.

## 11. Outils d'édition de `View` dans le Player — mesuré, laissé en l'état (D27)

Question de l'audit structurel ([01 § 10](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/engine/01-audit-structurel.md)) : `View` porte les outils de l'éditeur (sélection, gizmo, coupe des murs, fils de signaux, fantôme, aperçu, masquage, lumière d'édition), et le Player charge `View`. Combien pèsent-ils dans son téléchargement ?

**Protocole.** Dans une copie jetable, le corps des onze méthodes d'édition de `src/rendering/view.ts` (`setSelection`, `buildGizmo`, `setGizmo`, `cutAway`, `setLinks`, `setGhost`, `upsertEntity`, `removeEntity`, `setPreview`, `setHidden`, `setEditLight` : 7 294 octets de source) est vidé, puis `npm run build`. C'est une **borne haute** : un vrai découpage garde les champs, les appels et une interface.

| Paquet | Avant | Outils vidés | Écart |
|---|---|---|---|
| `session` | 232,66 kB (gzip 81,48 kB) | 228,83 kB (gzip 80,27 kB) | −3,83 kB (−1,6 %) ; gzip −1,21 kB |
| `play` | 36,89 kB | 36,89 kB | 0 |

**Conclusion.** 1,2 kB compressé au mieux, sur un téléchargement dont Three.js fait l'essentiel : sous tout seuil utile. Aucun temps d'image n'est en jeu (ces méthodes ne s'exécutent pas dans le Player). **Non fait.** `view.ts` a été restauré, `dist/` reconstruit à l'état réel.

## 12. Profil graphique d'un premier lancement (D28)

Détail et tableau : [21 § 5](21-profil-graphique-initial.md). Player, première salle, robot tournant sur place, rendu logiciel (**NON QUALIFIÉ**) : en 1920×1080, « Normal » tient 12,8 à 13,5 images par seconde, « Économique » 20,0 ; une visite sans choix gardé commence en « Économique » si le rendu logiciel est annoncé, y passe après environ 7 s de dessin sinon. En 1280×720 la cadence est tenue en « Normal » : aucune bascule.

## 13. Lampes sans ombre éclairées au sommet (LO-8, D29)

Détail, variantes et tableaux : [22 § 6](22-lampes-fixes-au-sommet.md). `tools/engine-audit/draw-calls.mjs`, 1280×720, robot tournant sur place 6 s, deux passes alternées entre `05d5e62` et la variante, rendu logiciel (**NON QUALIFIÉ**). Données : `data/draw-calls-lo8*.json` (`lo8` : borne haute ; `lo8b` : par pixel et sommet sans découpe ; `lo8c` : découpe de tout le décor ; `lo8e` : état final).

| Mesure | Résultat |
|---|---|
| Borne haute (lampes sans ombre retirées) | Normal +8 à +25 %, Qualité +9 à +28 % : c'est ce que ces lampes coûtent par pixel |
| Diffus par pixel sans reflet | Normal −31 à −38 % : écarté |
| Au sommet sans découpe | Normal +1 à +18 %, mais taches de lumière perdues sur les sols et les murs : écarté |
| Au sommet, tout le décor découpé | Normal −3 à +9 %, Qualité −3 à −13 %, jusqu'à huit fois plus de triangles : écarté |
| **État final** (faces atteintes seulement, profils concernés seulement) | Économique 0 à +2 % (plafonné à 20) ; Normal −6 à +11 % ; Qualité −9 à −3 %, dont −3 à −4 % sur trois scènes au plan inchangé (bruit de la passe) |
| Triangles par image, état final | × 2 à × 5 dans les scènes à lampes (au plus 9 308, pour un budget de 30 000 en Économique) |
| Lampes éteintes par le budget | 6 sur 7 (`lumieres`, Économique), 3 sur 4 (`hauteurs`, Économique), 2 sur 4 (`hauteurs`, Normal) → **0** partout |
| Programmes liés quand une lampe au sommet s'allume | 0 (test navigateur) |
| Fuite à travers un mur mitoyen | 0,000 de luminance d'écart avec la lampe par pixel (0,030 avant la lecture de la pièce au centre de la cellule) |

Lecture : aucun gain de cadence établi en rendu logiciel, qui paie les sommets au prix des pixels ; le gain mesuré est que toutes les lampes éclairent, à coût égal. L'économie par pixel sur carte graphique reste à mesurer.

## 14. Forme visuelle des lampes dérivée de leur forme logique (LO-2, D30)

Détail : [23 § 5](23-parite-lumiere-logique-image.md). Parité, sans rendu (`tests/light-parity.test.ts`) : part des points éclairés pour la logique qui gardaient moins de 15 % de la lumière à l'image, 13 à 20 % avant, 0 % après. Cadence (`draw-calls.mjs`, deux passes alternées entre `fc1c8d8` et ce lot, rendu logiciel, **NON QUALIFIÉ**, `data/draw-calls-lo2-*.json`) : −7 à +8 % selon la scène et le profil, sans signe constant : aucun changement établi. Contraste des indices : 7,5 à 14,8 pour un seuil de 3 (code au plafond −15 %).

## 15. Veilleuses et salle noire (LO-3, D32)

Détail : [24 § 6](24-langage-lumineux.md). `tools/engine-audit/night-glow.mjs`, 1280×720, salle noire d'essai (`tests/e2e/fixtures/veilleuse.json`), rendu logiciel, **NON QUALIFIÉ**, `data/night-glow-lo3.json`. Luminance du témoin éteint d'un interrupteur, sans veilleuse puis avec la veilleuse par défaut : « Économique » 0,008 → 0,222, « Normal » et « Qualité » 0,011 → 0,277, pour un reste de l'image à 0,013 (0,015 en « Qualité »). Interrupteur allumé : 0,522, 0,651, 0,651. Salle éclairée : image identique avec et sans le réglage. Salle noire en « Qualité » : 0,135 à l'origine (reflets à 0,3), 0,037 avec les reflets selon l'ambiance, 0,019 avec les reflets ciblés (§ 16), 0,015 sans lumière diffuse de l'environnement (§ 17). Appels de dessin inchangés dans la salle d'essai.

## 16. Reflets sur les seuls matériaux lisses ou métalliques (E2, D33)

Détail : [25 § 4](25-reflets-cibles.md). `draw-calls.mjs`, 1280×720, « Qualité », robot tournant sur place 6 s, deux passes alternées entre la construction d'avant et celle du lot, rendu logiciel, **NON QUALIFIÉ**, `data/draw-calls-e2-*.json`. Images par seconde : `lumieres` 9,2 · 8,5 → 12,0 · 13,3 (+43 %) ; `hauteurs` 9,6 · 8,3 → 12,1 · 12,0 (+34 %) ; `showcase` 9,7 · 9,5 → 13,3 · 12,8 (+36 %) ; `demo` 9,8 · 11,9 → 17,8 · 19,4 (+72 %) ; `lighting` 8,6 · 8,4 → 13,1 · 13,7 (+58 %). Luminance moyenne de l'image : −7 % dans les salles éclairées, −32 à −49 % dans les salles peu éclairées ; « Qualité » se rapproche de « Normal ». 4 à 6 matériaux par scène lisent l'environnement. « Économique » et « Normal » : chemin inchangé, non remesurés.

## 17. Bornes hautes des propositions d'éclairage restantes (D34 à D36)

Détail : [26](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/engine/26-tri-des-propositions-d-eclairage.md). Constructions jetables où le travail visé est supprimé, comparées à la construction courante, deux passes alternées, `draw-calls.mjs`, 1280×720, rendu logiciel, **NON QUALIFIÉ**.

| Borne | Données | Écart en images par seconde |
|---|---|---|
| Aucune carte d'ombre redessinée, lampe du robot éteinte (5 scènes, « Normal » et « Qualité ») | `data/draw-calls-tri-*.json` | −7 à +7 %, sans signe constant |
| Idem, lampe du robot allumée (`--lamp`, 3 scènes sombres, « Normal ») | `data/draw-calls-lampe-*.json` | −3 à +1 % |
| Aucune ombre de lampe de salle (2 scènes, « Normal » et « Qualité ») | `data/draw-calls-ombre-*.json` | 0 à +3 % |
| Reflets ciblés aussi en « Normal » (5 scènes) | `data/draw-calls-env-*.json` | −3 à −18 % (trois scènes à −17 ou −18 %) |
| Reflet sans lumière diffuse de l'environnement (6 scènes, « Qualité ») | `data/draw-calls-spec-*.json` | +1 à +6 %, non établi |

Lampe du robot allumée dans une salle sombre, « Normal » : 17,6–18,8 → 15,5–17,4 images par seconde (≈ −10 %) ; la passe d'ombre n'y pèse rien de mesurable.

## 18. Allers-retours dans le Player ; shaders des programmes préchauffés (D38)

`node tools/engine-audit/player-cycles.mjs [label] [--trips 15] [--profiles eco,normal,fluid] [--dist dist]`. Le Player, par la porte que la campagne utilise : atelier ↔ annexe, 15 allers-retours par profil, 1280×720. L'horloge de la page est conduite par le script (le robot avance d'autant par seconde simulée sur toute machine). Objets WebGL comptés à leur création et à leur suppression, et à leur ramassage par le navigateur (`FinalizationRegistry`). Chaque relevé est lu deux fois : tel que la page le laisse, puis après un ramasse-miettes forcé. Les comptes sont exacts ; rendu logiciel, **NON QUALIFIÉ** pour tout le reste. Données : `data/player-cycles.json`, `data/player-cycles-avant.json` (construction jetable sans la correction, 6 allers-retours).

**Résultat : aucune fuite.** Du premier au quinzième retour dans l'annexe, rien ne croît dans aucun profil.

| Profil | Textures | Tampons | Programmes | Cibles de rendu | Tableaux de sommets | Textures (estimation) |
|---|---|---|---|---|---|---|
| Économique | 13 | 54 | 21 | 6 | 17 | 3,10 Mio |
| Normal | 15 | 54 | 23 | 7 | 20 | 17,10 Mio |
| Qualité | 17 | 54 | 27 | 79 | 20 | 18,60 Mio |

**Ce que la mesure a trouvé : des shaders gardés sans raison.** Three.js ne supprime les deux shaders d'un programme qu'à sa première utilisation. Un programme lié par le préchauffage pour un jeu de lumières qui ne vient pas (lampe du robot, projections) gardait les siens tant que la salle vivait, puis jusqu'à un ramasse-miettes que la page ne commande pas.

| Profil | Shaders gardés dans la salle, avant → après | Texte source gardé, avant → après | En attente du ramasse-miettes, au plus, avant → après |
|---|---|---|---|
| Économique | 32 → 0 | 1,33 Mio → 0 | 96 shaders, 3,98 Mio → 0 |
| Normal | 32 → 0 | 1,33 Mio → 0 | 96 shaders, 4,00 Mio → 0 |
| Qualité | 38 → 0 | 1,63 Mio → 0 | 82 shaders, 3,57 Mio → 0 |

Correction : à la fin du préchauffage, les shaders de tous les programmes sont marqués pour suppression (`src/rendering/shader-release.ts`). Un shader attaché à un programme lié ne disparaît qu'avec lui : le programme continue de fonctionner. Le texte source compté est celui que la page a donné au pilote ; ce que le pilote garde en plus (code traduit, arbre de compilation) n'est pas mesurable depuis une page : la mémoire réellement rendue est **NON MESURÉE**, et supérieure ou égale à ces chiffres.

Ce n'était pas une fuite : après un ramasse-miettes forcé, le compte d'avant la correction ne croissait pas non plus (32, 32 et 38 à chaque relevé). Le défaut était une mémoire tenue pour rien, et libérée à un moment que le moteur ne choisissait pas.

Le compteur du § 6, « non concluant », est levé : il comptait des suppressions, pas des ramassages.

### 18.1 Mode édition du Lab

`node tools/engine-audit/room-cycles.mjs edition-normal --trips 40 --edit` : Lab, « Normal », Démo ↔ Hauteurs, chaque scène passée en mode édition avant d'être quittée (gizmo, lumière de travail, panneaux). Données : `data/room-cycles-edition-normal.json`.

| Compteur | 1ᵉʳ retour | 5ᵉ | 40ᵉ |
|---|---|---|---|
| Textures | 18 | 18 | 18 |
| Tampons | 194 | 194 | 194 |
| Programmes | 13 | 13 | 13 |
| Cibles de rendu | 6 | 6 | 6 |
| Tableaux de sommets | 59 | 59 | 59 |
| Tas JavaScript (lu par la page) | 13,4 Mio | 14,5 Mio | 15,7 Mio |

**Aucune fuite d'objet graphique.** Le tas lu par la page monte encore de 30 Ko par aller-retour entre le 20ᵉ et le 40ᵉ. Une sonde jetable a tranché : après un ramasse-miettes complet demandé par le débogueur, entre le 8ᵉ et le 18ᵉ aller-retour, le nombre d'objets vivants est le même (fonctions 11 570 et 11 572, tableaux 5 759, ensembles 1 839, tables 132, canevas 23, observateurs 3) et le tas baisse (14,81 → 14,52 Mio). La montée lue par l'outil est celle d'un ramasse-miettes partiel, pas d'objets retenus.

La vue d'édition ne préchauffe aucun shader : ceux des programmes compilés pour la première image y restaient (12 par aller-retour). Ils sont libérés au même endroit que les autres, à la fin de cette compilation (12 → 0).

## 19. La même vue dans les trois profils

`node tools/engine-audit/profile-shots.mjs [label] [--scenes …] [--shots <dossier>] [--dist dist]`. Sept scènes du Lab, la vue du robot à son départ, au repos, 1280×720, dans les trois profils. Contre « Normal » : corrélation des luminances (1 = même image, quelle que soit sa clarté) et part des pixels qui s'en écartent de plus de 0,1. Rendu logiciel, **NON QUALIFIÉ** ; données : `data/profile-shots.json`. Un profil peut coûter moins ; il ne doit pas montrer une autre salle (AGENTS.md : aucun indice retiré par un profil).

| Scène | Luminance Normal | Économique : luminance · corrélation · pixels à plus de 0,1 | Qualité : luminance · corrélation · pixels à plus de 0,1 |
|---|---|---|---|
| `lumieres` | 0,093 | 0,092 · 0,990 · 0,4 % | 0,102 · 0,944 · 3,1 % |
| `lampe` | 0,026 | 0,026 · 1,000 · 0,0 % | 0,027 · 0,998 · 0,0 % |
| `photo-masques` | 0,176 | 0,233 · 0,810 · 33,3 % | 0,188 · 0,922 · 4,9 % |
| `miroirs-courbes` | 0,052 | 0,064 · 0,962 · 3,2 % | 0,062 · 0,950 · 3,9 % |
| `separateur-prisme` | 0,047 | 0,060 · 0,932 · 3,3 % | 0,056 · 0,946 · 3,3 % |
| `demo` | 0,485 | 0,484 · 0,990 · 1,8 % | 0,506 · 0,983 · 5,8 % |
| `hauteurs` | 0,414 | 0,434 · 0,985 · 3,9 % | 0,436 · 0,993 · 1,7 % |

- **Six scènes sur sept** : corrélation de 0,93 à 1,00, moins de 6 % des pixels à plus de 0,1. Les écarts sont ceux que les profils annoncent : reflets et filtrage en « Qualité », bords d'ombre.
- **`photo-masques` en « Économique »** : un tiers des pixels diffère. Vu sur les captures : l'ombre du soleil sur le sol, que « Économique » ne dessine pas par règle ([docs/03](../03-performance.md) : ni le soleil ni la lampe du robot n'y projettent d'ombre ; seules restent les ombres demandées par l'auteur). Les cadres, le filtre, la matrice et les panneaux sont identiques. Aucun indice n'est en cause.
- **Limite** : une vue par scène, au départ. Les états révélés (marquage sous projection, photo projetée, capteur éclairé) ne sont pas comparés ici ; ils le sont un par un dans la suite du navigateur (filtrage de l'ombre-indice, projection gardée en « Économique », veilleuses dans les trois profils). Les nombres signalent un écart, seul un œil dit si un indice reste lisible : `--shots` écrit les images.

## 20. Atelier d'animation

Mesures et lecture dans [docs/39 § 12](../39-atelier-animation.md) : coût du moteur d'animation de 0 à 500 valeurs (processeur seul), optimisation faite pendant le lot (image 408 → 201 µs et 362 → 91 ko alloués pour 500 valeurs ; tick 1 852 → 112 µs pour 125 solides simulés), page en rendu logiciel (20 images par seconde tenues, 0 au repos), scènes existantes avant et après (316 états finaux identiques, B01 à B06 inchangés), allers-retours sans fuite d'objet graphique.

## Ce qui reste à mesurer

| Mesure | État |
|---|---|
| Firefox (tous scénarios) | NON MESURÉ |
| Intel HD 4400 / HD 520, 1080p, protocole complet | NON MESURÉ — condition de qualification de L06 et L14 |
| Temps GPU par image | NON MESURÉ (minuteur indisponible en rendu logiciel) |
| Animations : coût d'un objet animé sorti des lots statiques, mises à jour des cartes d'ombre par objet qui bouge, session longue, onglet masqué pendant une cinématique | NON MESURÉ ([39 § 12.7](../39-atelier-animation.md)) |
| Coût de l'ombre de la lampe du robot en Éco dans une salle sombre | NON MESURÉ sur B02 (scène « Une seule lampe », exigé par l'ADR 0045). Mesuré en « Normal » sur trois scènes sombres du Lab : passe d'ombre sans effet mesurable (§ 17) ; en « Économique », la lampe n'y a pas de créneau d'ombre |
| Saut des lumières sans effet sur matériel réel | NON MESURÉ (§ 5 : sans gain en rendu logiciel) |
| Allers-retours de salles : autres paires de salles | NON MESURÉ (§ 6 et § 8 : Lab en essai ; § 18.1 : Lab en édition ; Démo ↔ Hauteurs ; § 18 : Player, atelier ↔ annexe) |
| Mémoire graphique réelle | non mesurable depuis une page (limite de plateforme) |
| Durée du préchauffage et de la liaison sur une vraie carte | NON MESURÉ (§ 7) |
| Construction de l'environnement de reflets sur une vraie carte | NON MESURÉ (§ 8 : 1,4 s en rendu logiciel, une fois par visite) |
| Boucle au repos sur un ancien PC et dans Firefox | NON MESURÉ (§ 9) |
| Lampes au sommet sur une vraie carte : économie par pixel, coût des sommets, durée de la reconstruction du décor au changement de profil | NON MESURÉ (§ 13) |
| Coût d'un appel de dessin sur une vraie carte | NON MESURÉ (§ 10 : fusion des corps immobiles sans gain de temps en rendu logiciel) |
| Coût d'un projecteur à disquette allumé sur une vraie carte | NON MESURÉ ([20 § 7](20-projecteur-a-disquette.md) : ≈ −30 % d'images/s en Normal en rendu logiciel) |
| Seuils du profil initial sur HD 4400 / HD 520 | NON MESURÉ (§ 12 : réglés en rendu logiciel ; à vérifier : ni bascule à tort, ni machine lente laissée en « Normal ») |
| Comparaison visuelle systématique par profil | une seule scène comparée automatiquement : indice d'ombre, une lecture contre cinq, 0,01 % des pixels touchés en vue d'ensemble |
