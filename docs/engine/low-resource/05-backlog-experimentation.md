# 05 — Backlog d'expérimentation (étude Low Resource)

Livrable 12.5. Deux familles : les lots **X-…** sont faits dans cette étude (bancs isolés, résultats dans [07](07-mesures.md)) ; les lots **LX-…** sont à faire, dans l'ordre du § 4. Aucun lot LX n'est commencé. Fiches : [02](02-bibliotheque-techniques.md), [02b](02b-bibliotheque-techniques-moteur.md).

## 1. Règles communes à tout lot

1. **Référence d'abord** : même révision, même machine, même scénario, mesuré avant de toucher au code.
2. **Prototype borné et réversible** : derrière un paramètre d'URL ou une option du Lab, désactivé par défaut ; le retirer rend le dépôt à son état d'avant.
3. **Parité avant vitesse** : empreintes de `npm run bench:sim` identiques ; `tests/optics-parity.test.ts` vert ; pour un changement d'image, comparaison par profil (`profile-images.mjs`) et **test de lisibilité des indices**.
4. **Protocole de cadence** : scénarios B01 à B06 du banc, 3 passes, 10 s de chauffe, 120 s de mesure, passes alternées ; rendu logiciel = rapports seulement.
5. **Coûts annexes notés** : durée de construction ou de cuisson, octets livrés, mémoire tenue, lignes ajoutées, dépendance au texte des shaders de Three.js.
6. **Verdict écrit** : KEEP, REJECT ou DEFER avec le fait qui rouvrirait le sujet. Un lot dont un test échoue ou dont une mesure manque n'est pas terminé.
7. **Numéros** : un lot qui ajoute un ADR ou une version de schéma part de `claude/friendly-turing-fypf7f` (qui contient `main` depuis `f4a49b6` : ADR jusqu'à 0127, salle v54) ou attend sa fusion ([01 § 11](01-audit-existant.md)).

## 2. Lots faits dans cette étude

| Lot | Question | Fichier | Résultat | Verdict |
|---|---|---|---|---|
| X-BASE | Que coûte un tick aujourd'hui, sur les 104 salles ? | `tools/engine-audit/sim-bench.test.ts` (existant) → `data/sim-bench-main-50e46fd.json` | médiane 1,4 µs au repos, maximum 32 µs ; 4,9 à 40 ko alloués par tick | la logique n'est pas un goulet |
| X-SPATIAL | Une grille ou une hiérarchie de boîtes bat-elle le parcours linéaire, à résultat identique ? | `lowres-spatial-bench.test.ts` → `data/spatial-bench.json` | grille ×7 à ×8 à 111 boîtes, encore ×1,6 à 10 ; hiérarchie trois fois plus lente que la grille ; 0 écart de résultat | T-21 : REJECT au tick, KEEP pour la cuisson ; T-22 : REJECT |
| X-CENSUS | Combien de fois par tick les fonctions coûteuses sont-elles appelées, salle par salle ? | `lowres-work-census.test.ts` → `data/work-census.json` | graphe jamais réévalué au repos dans 100 salles sur 104 ; ≤ 162 tests de boîte par tick ; révision qui monte au repos dans 7 salles, à chaque tick dans 3 | T-30, T-33 : REJECT ; T-44 : KEEP |
| X-MICRO | Que valent les micro-optimisations classiques dans V8 ? | `lowres-js-micro.test.ts` → `data/js-micro.json` | `hypot` 11 à 22 fois plus lent qu'une racine ; table de sinus ×7 ; bitset ×7 ; SoA ×1,1 | réels mais sans objet à ces volumes (T-28, T-33, T-34) |
| X-SHADING | Que coûte un pixel sous chaque chemin de lumière, tout le reste égal ? | `lowres-shading-bench.mjs` → `data/shading-bench.json` | [07 § 5](07-mesures.md) | T-11 : KEEP ; T-17 : à qualifier sur matériel |

Ces cinq lots sont au statut **TESTÉ CI**. Aucun n'est une qualification matérielle.

## 3. Lots à faire

Lots LX-13 à LX-19 (mémoire des ombres, échelle de rendu en mode BD, hygiène par image) : décrits et chiffrés dans [09 § 7](09-memoire-et-style-bd.md).

### LX-01 — Lumière fixe cuite par sommet, à styles commutables (T-11, T-12, T-21, T-59)

- **Objectif.** Sortir les lampes de salle du calcul par image et par pixel ; donner à l'image l'occlusion que la logique calcule déjà.
- **Prérequis.** Aucun côté code. Décision d'auteur sur le plafond de 4 groupes commutables par lot.
- **Fichiers.** Nouveau `rendering/baked-lights.ts` (cuisson + correctif de shader) ; `rendering/fixed-lights.ts` (chemin actuel, gardé) ; `rendering/kit/scene.ts` (attributs des lots statiques) ; `content/light-budget.ts` (groupes) ; grille de T-21 dans `rendering/` ; option du Lab.
- **Hypothèse.** Le coût par pixel du décor tombe au niveau « sans lampe dynamique » mesuré par X-SHADING ; la cuisson d'une salle tient en moins de 150 ms dans la plus grande salle ; l'écart de parité lumière logique / image disparaît pour les lampes fixes.
- **Alternatives à comparer.** (a) visibilité binaire ou fraction par sommet ; (b) cuisson à l'entrée de salle ou à l'export ; (c) recuisson des portes : par état, étalée, ou portes exclues de l'occlusion cuite ; (d) objets mobiles : lampes au sommet actuelles ou grille de lumière (T-13).
- **Tests.** Parité : pour un échantillon de sommets, `visibilité cuite == (World.obstruction == 1)` ; image : comparaison par profil sur les salles de qualification de l'éclairage (docs/engine/22) ; lisibilité des indices ; cadence : B01 à B06 ; durée de cuisson et d'entrée de salle (`scene-switch.mjs`).
- **Succès.** Cadence au moins égale partout et meilleure d'au moins 15 % en Normal sur une salle à 3 lampes au budget ; entrée de salle allongée de moins de 100 ms ; aucun indice perdu ; aucune empreinte de simulation modifiée.
- **Risques.** Fuite de lumière à travers une cloison plus fine que le pas de découpe (0,5 m) : la visibilité est par sommet, pas par pixel ; plus de 4 groupes sur un lot ; dépendance de plus au texte des shaders.
- **Retour arrière.** Option désactivée = chemin actuel ; le module ne modifie aucune donnée de salle.
- **Dépendances.** Aucune ; précède LX-05 (partage du test « lampe touchée ») et LX-12.

### LX-02 — Pose interpolée et mesure de latence (T-41, T-42)

- **Objectif.** Supprimer la saccade 2-1-2-1 du robot et de la caméra à 20 img/s.
- **Fichiers.** `core/clock.ts` (alpha), `rendering/view.ts` (pose du robot, caméra, blocs, ascenseurs), `apps/session.ts` (signature : une image de plus après l'arrêt).
- **Hypothèse.** Pas à l'écran constant (65 mm à 1,3 m/s au lieu de 87 / 43) ; coût GPU nul ; +17 ms de latence moyenne en interpolation, 0 en extrapolation.
- **Alternatives.** Interpolation (état d'il y a un tick) ; extrapolation (dépassement ≤ 43 mm quand le robot bute) ; rien en Qualité à 30 img/s (une image par tick, déjà régulier).
- **Tests.** Écart-type du déplacement à l'écran sur une ligne droite, calculé depuis les matrices (sans GPU) ; latence touche → image horodatée ; empreintes de simulation inchangées ; test navigateur de non-régression sur les prises et les portes.
- **Succès.** Écart-type du pas divisé par 5 au moins ; latence moyenne accrue de moins de 20 ms ou inchangée ; jugement à l'œil sur matériel réel (LX-08).
- **Risques.** Robot affiché légèrement en retard sur sa boîte de collision (interpolation) ou dans un mur une image (extrapolation) ; caméra et ombres de contact à interpoler ensemble.
- **Retour arrière.** `alpha = 1`.

### LX-03 — Révisions par domaine et redessin sensible à la visibilité (T-44, T-05, T-36)

- **Objectif.** Qu'une salle à tapis, caméra ou clip en boucle retrouve le repos quand rien de visible ne bouge.
- **Fichiers.** `runtime/world.ts` (les `changes++`, classés), `apps/session.ts` (signature), `rendering/view.ts` (test de visibilité des éléments animés).
- **Hypothèse.** Les salles dont la révision monte au repos sans que rien de logique ne change (3 à chaque tick dans X-CENSUS) cessent de dessiner 20 images par seconde quand l'élément animé est hors champ.
- **Alternatives.** (a) hors champ seulement ; (b) cadence réduite (10 img/s) pour l'ambiance seule ; (c) rectangle de ciseaux sur l'élément animé — écarté d'emblée si l'élément projette une ombre ou un reflet.
- **Tests.** Images dessinées par minute au repos, par salle, avant et après (`idle-loop.mjs` étendu) ; capture comparée image par image sur 10 s ; chaque `changes++` couvert par un test qui échoue s'il est mal classé.
- **Succès.** Zéro image au repos dans les salles concernées, élément hors champ ; aucune image manquante élément en champ.
- **Risques.** Image figée par un changement mal classé : c'est le risque principal, d'où le test par site d'appel.
- **Retour arrière.** La signature relit `revision` seule.

### LX-04 (X-IDLE) — Travail au repos de la page du jeu (T-45, T-31, T-46)

- **Objectif.** Chiffrer puis retirer les calculs permanents de [01b § 4](01b-audit-audio-interfaces-animations.md).
- **Prérequis.** Étendre `tools/engine-audit/idle-loop.mjs`, qui ne sait ouvrir que le Studio, à la page du jeu.
- **Fichiers.** `apps/player.ts`, `apps/session.ts`, `apps/terminal-ui.ts`, `runtime/announcements.ts`, `runtime/world.ts` (`commitOutput`).
- **Hypothèse.** Script au repos divisé par deux dans le jeu ; fuite de l'écouteur du terminal supprimée (une session retenue par salle à terminal visitée).
- **Tests.** Script et réveils par seconde au repos ; tas après 20 allers-retours de salles à terminal (`room-roundtrip.mjs`) ; empreintes de simulation.
- **Succès.** Aucune session retenue ; script au repos en baisse mesurée ; aucune régression de sauvegarde (reprise après fermeture brutale testée).
- **Risques.** Sauvegarde écrite trop tard : garder une écriture à la sortie de page et à chaque événement de progression.
- **Retour arrière.** Lot en petits commits indépendants.
- **Mesure de départ (2026-12-08).** Voir § 7.1 : 9 ms de script et 11 ms de natif par seconde au repos dans le jeu, 28 réveils et 22 écritures d'attribut par seconde.

### LX-05 — Ombres : invalidation par lampe touchée (T-16)

- **Objectif.** Qu'une porte qui s'ouvre ne redessine que les cartes des lampes dont la portée la touche.
- **Fichiers.** `rendering/view.ts` (`shadowsDirty` → ensemble de lampes), `rendering/room-lights.ts`, `rendering/pushed-shadows.ts` (le test existe déjà pour les blocs).
- **Hypothèse.** Pic d'image au mouvement d'une porte réduit en proportion du nombre de lampes à ombre non touchées ; six faces évitées par lampe ponctuelle épargnée.
- **Tests.** Appels hors écran par image (`render-bench.mjs` les compte déjà) sur une salle à 3 ombres et une porte ; image identique pixel à pixel.
- **Succès.** Appels hors écran en baisse, image identique.
- **Risques.** Ombre périmée si la boîte d'invalidation est trop petite (porte battante : boîte balayée, pas boîte finale).
- **Dépendances.** Partage le test de portée avec LX-01.

### LX-06 — Caches partagés par visite, profil connu à la construction (T-51)

- **Objectif.** Ne plus repeindre les textures ni recalculer les faces cachées à chaque salle ; ne plus construire le décor deux fois en Qualité.
- **Fichiers.** `rendering/view.ts`, `rendering/renderer-pool.ts`, `rendering/kit/scene.ts`, `rendering/surfaces/library.ts`, `apps/player.ts`.
- **Hypothèse.** Entrée dans une deuxième salle du même style raccourcie de 10 à 40 ms (faces cachées 7 à 29 ms + peinture) ; en Qualité, une construction de décor en moins.
- **Tests.** `scene-switch.mjs` et `room-roundtrip.mjs` : durée, textures et tampons tenus après 50 allers-retours (pas de fuite).
- **Succès.** Durée en baisse mesurée ; mémoire plafonnée ; zéro fuite.
- **Risques.** Ressources GPU libérées trop tôt ou jamais : propriété explicite par la visite.

### LX-07 — Le jeu lit les ressources de son paquet (T-53, puis T-55)

- **Objectif.** Lot G4 du plan d'export : images et modèles du `.agir` lus en jeu ; ensuite, modèles publiés sans source éditable.
- **Prérequis.** Fusion de `claude/friendly-turing-fypf7f` pour la partie modèles.
- **Tests.** Niveau à texture et modèle importés joué depuis un paquet exporté ; taille du paquet avant et après le retrait de la source.
- **Succès.** Rendu identique au Lab ; GLB réduits de 25 % au moins.

### LX-08 — Qualification matérielle (LR9)

- **Objectif.** Remplacer les rapports en rendu logiciel par des cadences sur deux anciens PC au moins (puce intégrée, 4 à 8 Go), Chrome et Firefox.
- **Moyens prêts.** `lowres-shading-bench.mjs --serve` (page manuelle, résultats affichés dans la page) ; page Benchmark B01 à B06 ; rapport de qualification (T-57).
- **Succès.** Tableau médiane / 95ᵉ centile par chemin de lumière et par navigateur ; décision KEEP ou REJECT sur T-11 et T-17 fondée sur ces chiffres.
- **Sans ce lot, aucun chemin n'est activé par défaut.**

### LX-09 — Garde-fous de version et lectures bloquantes (T-43, T-47)

- **Objectif.** Un test qui échoue si un texte de shader attendu par un correctif disparaît de Three.js ; `checkShaderErrors` coupé hors diagnostic.
- **Fichiers.** `tests/` ; `rendering/renderer-pool.ts`.
- **Tests.** Durée du premier usage des programmes avec et sans la vérification (`first-load-trace.mjs`).
- **Succès.** Test en place ; gain d'entrée de salle chiffré, quel qu'il soit.

### LX-10 — Salles chargées à l'approche, transition sans double occupation (T-50, T-58)

- **Objectif.** Démarrage du jeu indépendant du nombre de salles ; pic mémoire de transition mesuré puis réduit.
- **Prérequis.** Isoler ce que la progression lit dans les salles non visitées.
- **Tests.** Temps jusqu'à la première image avec un lien bridé ; mémoire au pic d'une transition.
- **Risques.** Sauvegardes : une reprise doit pouvoir ouvrir une salle non encore chargée.

### LX-11 — Ordre de dessin et surdessin (T-02)

- **Objectif.** Mesurer, sans changer la géométrie, si dessiner la coque de la salle après le mobilier réduit le remplissage.
- **Moyen.** `renderOrder` sur les lots statiques ; compteur de fragments par requête d'occlusion en diagnostic, ou comparaison de cadence.
- **Succès.** Gain supérieur au bruit sur matériel réel ; sinon REJECT et retrait.

### LX-12 — Matériau mat simplifié (T-17)

- **Objectif.** Décider, sur matériel réel, si les surfaces sans reflet peuvent quitter `MeshStandardMaterial`.
- **Prérequis.** LX-08 et LX-01 (le nombre de lampes au pixel change la réponse).
- **Tests.** Images comparées, lisibilité, cadence.
- **Note.** L'essai E4 (docs/engine/26) a mesuré +1 % dans le moteur ; X-SHADING mesure davantage sur une scène synthétique. L'écart est expliqué en [07 § 5](07-mesures.md) ; il ne se tranche pas en rendu logiciel.

## 4. Ordre et dépendances

```mermaid
flowchart LR
  LX08[LX-08 qualification matérielle] --> D{activer par défaut ?}
  LX01[LX-01 lumière cuite] --> LX05[LX-05 ombres par lampe]
  LX01 --> LX12[LX-12 matériau mat]
  LX01 --> LX08
  LX02[LX-02 pose interpolée] --> LX08
  LX03[LX-03 révisions par domaine] --> LX04[LX-04 repos du jeu]
  LX06[LX-06 caches par visite]
  LX09[LX-09 garde-fous]
  FT[fusion de la branche Meshs] --> LX07[LX-07 ressources du paquet]
  LX07 --> LX10[LX-10 salles à l'approche]
  LX11[LX-11 surdessin] --> LX08
```

Ordre conseillé : **LX-02, LX-03, LX-09** (petits, sans risque d'image, indépendants) ; **LX-01** (le plus rentable, le plus long) ; **LX-06, LX-04, LX-05** ; **LX-08** dès que LX-01 et LX-02 ont un prototype ; le reste après la fusion de la branche Meshs.

## 5. Ce qui n'entre pas au backlog

Index spatial au tick, hiérarchie de boîtes, SoA, bitsets, tables trigonométriques, graphe compilé, portails, PVS, LOD, imposteurs, lightmaps en texture, KTX2, `BatchedMesh`, ECS, ordonnanceur global : verdicts REJECT motivés dans les fiches et en [04 § 9](04-architecture-cible.md).

## 6. Verdict sur les lots du cahier de conception

Le cahier `docs/engine/low-resource-rendering-design.md` (branche `docs/low-resource-rendering-design`) reste la référence de conception ; ce tableau dit ce que cette étude en a fait.

| Lot du cahier | Ici | État |
|---|---|---|
| LR0 inventaire, référence | [01](01-audit-existant.md), X-BASE | fait pour le code et la simulation ; référence de cadence B01 à B06 : voir [07 § 6](07-mesures.md) |
| LR1 banc A/B d'éclairage | X-SHADING | fait hors moteur (scène synthétique) ; le banc dans le Lab reste à faire avec LX-01 |
| LR2 parité lumière logique / image | LX-01 | proposé, non commencé |
| LR3 cuisson à l'export | LX-01, T-54 | réorienté : cuisson à l'entrée de salle, export limité aux groupes |
| LR4 ombres mobiles, invalidation | LX-05 | proposé |
| LR5 textures procédurales, chanfreins | hors étude | laissé à la branche Meshs et au kit ; formules F08 à F11, F24, F33 non évaluées ici |
| LR6 Basic / Lambert / Phong / Standard | X-SHADING, LX-12 | mesuré en rendu logiciel ; décision renvoyée au matériel |
| LR7 métal, verre, CRT | hors étude | non évalué |
| LR8 plan, manifeste, monitor | T-54, T-56 | proposé, différé |
| LR9 qualification matérielle | LX-08 | **non faite** |
| M01 recalculs, révisions | X-CENSUS, LX-03 | mesuré ; KEEP |
| M02 graphe de signaux | X-CENSUS | mesuré ; REJECT pour la vitesse |
| M03 index spatial | X-SPATIAL | mesuré ; REJECT au tick, KEEP à la cuisson |
| M04 physique, sommeil | T-27 | DEFER |
| M05 transformations | T-32 | DEFER |
| M06 mémoire, régularité | X-BASE, X-MICRO, T-31 | mesuré ; hygiène seulement |
| M07 compilation, chargement | T-50 à T-55, LX-06, LX-07, LX-10 | proposé |
| M08 cycle de vie, transitions | T-58, LX-10 | proposé, non mesuré |
| M09 fluidité, réactivité | LX-02 | proposé ; premier défaut ressenti |
| M10 audio | T-46 | proposé |
| M11 interfaces | LX-04 | proposé |
| M12 diagnostic | T-57, LX-08 | proposé |
| ALT0 à ALT6 | X-SPATIAL (ALT1), X-MICRO et X-CENSUS (ALT2), T-27 (ALT3), T-06 (ALT4), T-43 (ALT5), T-20 (ALT6) | ALT1 et ALT2 mesurés ; ALT3, ALT4 écartés ; ALT5 partiel ; ALT6 : un seul seuil retenu (T-20) |

## 7. Constats de l'audit des tracés (2026-12-08), hors de son cadre

L'audit des câbles, tuyaux et marquages ([docs/55 § 11](../../55-cables-et-tuyaux.md)) a mesuré au passage le reste de la page du jeu. Rien n'est changé ici : ces points attendent l'optimisation globale. Conteneur, rendu logiciel, branche `claude/gallant-mayer-9zjd4g` après la fusion de `main` (`ca9caa7`) : **non qualifié**.

### 7.1 Travail au repos du jeu (à verser dans LX-04)

Mesure de `idle-loop.mjs`, adapté le temps de la mesure pour ouvrir le jeu lui-même : racine du site, « Nouvelle partie », première salle, 10 s sans entrée, rien de dessiné.

| Page | Profil | Script | Natif | Réveils d'image | Écritures d'attribut |
|---|---|---|---|---|---|
| jeu | Éco | 9,1 ms/s | 12,0 ms/s | 28,1 /s | 22,0 /s |
| jeu | Normal | 9,0 ms/s | 10,9 ms/s | 27,6 /s | 21,9 /s |
| Lab, showcase | Éco | 10,7 ms/s | 15,8 ms/s | 39,4 /s | 22,2 /s |
| Lab, showcase | Normal | 9,9 ms/s | 20,6 ms/s | 38,2 /s | 22,2 /s |

- **Profil plat** (build de développement, 15 s) : passe de la boucle (`session.ts`, `loop`) 1,0 ms/s, `expose` 0,9 ms/s, `requestAnimationFrame` 0,6 ms/s, puis le tick de la simulation (`driveStep`, `step`, réactions, humeur) à 0,1–0,3 ms/s chacun. Aucun point chaud : le coût vient du nombre de réveils (28 par seconde pour 20 ticks) et des **22 écritures d'attribut de diagnostic par seconde** sur le canvas, que seuls les tests lisent.
- **Sauvegarde** : toutes les 500 ms (événement `diagnostic`), `player.ts` prend l'instantané de toute la campagne et le sérialise en JSON (`progressSignature`) pour savoir s'il y a lieu d'écrire (point 1 de 01b § 4, confirmé sur le code actuel).
- **Outil** : `idle-loop.mjs` n'ouvre que le Studio. Pour mesurer le jeu, il suffit d'une scène `jeu` qui ouvre `${base}`, clique `[data-game-home] [data-home-new]`, attend le canvas, puis règle `[data-profile]` (essai fait, non gardé). À ajouter avec LX-04.

### 7.2 JavaScript initial du jeu (nouveau lot proposé : LX-13)

Le jeu est à **410,7 ko gz pour un plafond de 411** (ADR 0133). Répartition par module, depuis les cartes de source d'un build (gz de chaque module isolé, donc un peu au-dessus du réel ; à refaire avec un outil de cartes de source) :

| Poste | ko gz |
|---|---|
| Three.js (`three.core.js` 61,5 + `three.module.js` 53,7) | 115,2 |
| `rendering/kit/assets.ts` + `content/asset-kit.ts` (catalogue du kit) | 30,4 |
| `runtime/world.ts` | 18,5 |
| `rendering/view.ts` | 11,7 |
| `apps/session.ts` | 11,4 |
| **Moteur des terminaux** (`runtime/terminal-engine.ts` 9,8, `runtime/terminals.ts` 0,8) | 10,6 |
| `content/room.ts` | 9,1 |
| **Pièces d'éditeur** (`content/room-edit.ts` 2,7, `runtime/editor-pick.ts` 1,1, `rendering/editor-pivot.ts` 0,8 ; `runtime/orbit-camera.ts` 1,1 à vérifier) | 4,6 à 5,7 |

- **Terminaux à la demande** (≈ 10,6 ko gz, 2,6 % du jeu) : la campagne livrée n'a **aucun** terminal, mais `World` crée `Terminals` de façon synchrone, et `Journey` construit toutes les salles au démarrage. Piste : précharger le module avant `new Journey` quand une salle en a, comme `loadFloorLines` (`player.ts`), et rendre `World` dépendant d'un registre rempli à ce moment. Risque : le rejeu et les tests Node, qui construisent des mondes sans préchargement.
- **Pièces d'éditeur** dans le jeu : à sortir du graphe statique du jeu (≈ 5 ko gz), après avoir vérifié qui les importe.
- Le bloc nommé `terminal-engine-*.js` (48,9 ko gz dans `budget:game`) mélange plusieurs modules par décision du découpeur : son nom ne dit pas son contenu.
