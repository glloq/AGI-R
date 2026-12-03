# 08 — Audit mécanismes, physique et validation des énigmes (§ 14 et § 15)

État au 2026-12-02, branche `claude/eloquent-shannon-py7f6e`. Audit en lecture seule : aucun code modifié.
Les numéros de ligne sont ceux du commit `1a1eee9`.

Sources lues : `src/runtime/{world,signals,sequence,push-blocks,elevators,gripper,terrain,suspension,tracked-drive,robot-body,collision-bodies,consoles,affordance,placement,replay,world-snapshot,checkpoint,journey}.ts`,
`src/content/{room,mechanism-traits,positions,sandbox-objectives,level-checks}.ts`, `src/core/{sandbox-check,clock,bus}.ts`.

## 0. Méthode et limites des chiffres

| Chiffre | Origine | Statut |
|---|---|---|
| Tailles des salles (entités, corps, liens) | Script jetable : `new World(room)` sur les 71 scènes du Lab et les 7 salles de campagne | **Compté** |
| Coût d'un tick (µs) | Même script, Node 22, conteneur ; 600 ticks d'échauffement, 3 000 mesurés ; trajectoire `trajectory(303)` puis repos | **Mesuré, logiciel.** Pas une qualification matérielle. |
| Facteur entre ce conteneur et un ancien PC | — | **NON MESURÉ** |
| Budget de référence | 30 Hz → 33 333 µs par tick ; 3 ticks de rattrapage au plus (`src/core/clock.ts:32`) | Contrat `docs/03` |

## 1. Modèle de simulation

| Sujet | Réalité | Preuve |
|---|---|---|
| Pas fixe | 30 Hz, indépendant du rendu | `src/core/clock.ts:32` |
| Un tick | Actions, puis `world.drive()` | `src/runtime/replay.ts:16` |
| Solveur | Aucun. Cinématique pure, pas de forces ni d'impulsions | `src/runtime/world.ts:957-1004` |
| Formes | Boîtes alignées sur les axes uniquement | `src/runtime/collision-bodies.ts:16` |
| Objets tournés | Jusqu'à 16 tranches de 10 cm | `collision-bodies.ts:7-8` |
| Phase large | **Absente** : boucles linéaires sur `world.bodies` | `world.ts:731`, `world.ts:1055` |
| Signaux | Graphe ordonné topologiquement, réévalué en entier sur changement | `src/content/room.ts:388`, `src/runtime/signals.ts:79` |
| Événements | Bus vidé en fin de tick, 256 au plus | `src/core/bus.ts:14`, `world.ts:1052` |
| Plafonds de contenu | 150 entités, 150 liens par salle | `room.ts:823`, `room.ts:827` |

## 2. § 14 — Système par système

`N` = corps de collision. `L` = ascenseurs. `S` = capteurs du type. « Sondé » = recalculé à chaque tick même sans changement.

| Système | Simulation | Où | Coût par tick | Sondé ou événement |
|---|---|---|---|---|
| Déplacement du robot | Vitesse et rotation lissées, puis pas par axe (X, puis Z) | `tracked-drive.ts:10`, `world.ts:995-1021` | 2 × `canStand` → O(N) chacun | Par tick, nécessaire |
| Chenilles | Modèle cinématique différentiel ; marche arrière à 65 % | `tracked-drive.ts:28-34` | O(1) | Par tick |
| Suspension | **Visuelle** : 4 sondes de sol + rampe par image dessinée | `suspension.ts:48`, `suspension.ts:85` | 5 × O(N) par **image**, hors tick | N'entre pas dans la logique |
| Sol, gravité, marches | Hauteur du sol sous le disque du robot ; marche franchie ≤ 7 cm ; chute analytique | `terrain.ts:70`, `terrain.ts:7-8`, `world.ts:846` | O(N) | Par tick, nécessaire |
| Sauts | Impulsion verticale si au sol et capacité acquise ; plafond testé | `world.ts:827`, `terrain.ts:10` | O(N) à l'action | Événement (action) |
| Collisions | Disque du robot contre boîtes, test linéaire | `world.ts:731`, `world.ts:817` | O(N) par appel, 2 à 4 appels | Par tick |
| Obstruction (rayons) | Segment contre toutes les boîtes | `world.ts:1055` | O(N) par rayon | À la demande |
| Pince | Objet tenu devant le robot à 40 cm ; poses et angles mémorisés | `gripper.ts:8`, `gripper.ts:4-5`, `world.ts:457` | O(1) ; dépôt : O(N) | Événement (action) |
| Objets portés | Inventaire de 4 au plus ; visibilité recalculée | `world.ts:44`, `world.ts:115`, `world.ts:655` | `visible()` parcourt les entités | À la demande |
| Objets poussés | Blocs par pas de 0,25 m ; boîte balayée ; marche de bloc 7 cm | `push-blocks.ts:5`, `push-blocks.ts:8`, `push-blocks.ts:138` | O(N) à la poussée ; `signals()` alloue | Événement |
| Ascenseurs | Cinématiques ; ne poussent jamais le robot ; portent blocs et robot | `elevators.ts:29`, `world.ts:748-814` | **O(L × N) à chaque tick**, même à l'arrêt | **Sondé** |
| Position d'un ascenseur | `lifts.find` à chaque `position()` | `elevators.ts:42-43` | O(L) par appel | — |
| Portes, coulisses | Position = fonction du signal (`travel`, `positions`) | `room.ts:46`, `room.ts:48`, `world.ts:708` | O(1) par lecture ; `entities.find` pour les montures (`world.ts:708-729`) | Dérivé du signal |
| Leviers, manivelles, sélecteurs | Cran entier, sortie numérique | `room.ts:163`, `mechanism-traits.ts:53`, `:60-61` | O(1) | Événement (action) |
| Boutons, interrupteurs, compteurs | Sortie propre, changée par `interact` | `world.ts:452`, `mechanism-traits.ts:22` | O(1) + réévaluation du graphe | Événement |
| Boutons temporisés | Échéance dans `timers`, comparée chaque tick | `world.ts:1037-1040` | O(minuteries actives) | Sondé, léger |
| Plaques, zones | Test point-dans-boîte du robot | `world.ts:929`, `world.ts:933`, `world.ts:1022-1023` | O(plaques + zones) | **Sondé** |
| Plaques de poids | Somme des blocs posés | `push-blocks.ts:26`, `push-blocks.ts:73` | O(plaques × blocs) à la poussée | Événement |
| Capteur de visée | Angle et portée du regard du robot | `world.ts:939`, `world.ts:1029-1031` | O(S) | **Sondé** |
| Capteur de lumière | Chaque lumière × obstruction | `world.ts:888`, `world.ts:1026-1028` | **O(S × lumières × N)** | **Sondé** |
| Décals révélés | Filtre **alloué** à chaque tick, puis test de lumière | `world.ts:1024-1025`, `world.ts:875` | O(décals) + O(cachés × lumières × N) | **Sondé** |
| Séquences | Automate à préfixes (KMP), ports a/b/c/reset | `sequence.ts:6-18`, `world.ts:1042-1047` | O(séquences) | Échantillonné par tick (voulu : fronts) |
| Minuteries, bascules, retards | Nœuds « retardés », échantillonnés sur les signaux du tick précédent | `room.ts:373-375`, `world.ts:1048-1051` | O(nœuds retardés), tableau alloué | Par tick (voulu) |
| Graphe de signaux | Réévaluation complète sur changement | `world.ts:688`, `world.ts:1413-1437` | O(nœuds × liens du nœud) ; `links.find` par port (`signals.ts:83`) ; `Map` neuve (`signals.ts:80`) | Événement, mais **global** |
| Cibles d'interaction | Tri de toutes les entités + obstruction par candidate | `world.ts:1127-1143` | O(entités × N) | Appelé par **image** (`src/apps/session.ts:335-336`) |
| Inventaire, consoles | Ensemble d'ids ; disquette dans une console | `world.ts:115`, `consoles.ts:17`, `world.ts:455` | O(1) | Événement |
| Terminaux, claviers | Réponse comparée à la liste d'auteur | `room.ts:50`, `world.ts:456` | O(réponses) | Événement |

### 2.1 Ce qui est sondé là où un événement suffirait

| Sondage | Entrées réelles | Événement suffisant |
|---|---|---|
| `moveElevators` à l'arrêt | État de l'ascenseur, signal de commande | Ne rien faire si aucun ascenseur n'est en mouvement ni commandé |
| Plaques et zones | Position du robot | Ne tester que si le robot a bougé (`this.moving`) ou si une plaque a bougé |
| Capteur de lumière | Lumières allumées, corps mobiles, lampe du robot, projections | Version de géométrie + version d'éclairage |
| Décals révélés | Idem | Idem ; liste des décals cachés calculée une fois au chargement |
| Capteur de visée | Pose et tête du robot | Pose du robot inchangée → résultat inchangé |
| Matrices, lecteur photo | Projections | Voir `docs/engine/07-audit-optique.md` § 5 |
| Cibles d'interaction (par image) | Pose du robot, visibilité, corps mobiles | Cache par (pose, compteur `changes`) |

La sortie anticipée de `commitOutputs` existe (`world.ts:1420`) : un sondage sans changement **ne réévalue pas le graphe**. Il coûte seulement son propre calcul.

## 3. Tailles réelles et coût mesuré

### 3.1 Les plus grandes salles

µs par tick, Node 22, conteneur. « En route » : trajectoire de référence. « Repos » : aucune entrée.

| Salle | Entités | Corps | Solides | Liens | Particularités | En route | Repos |
|---|---|---|---|---|---|---|---|
| `showcase` | 87 | 87 | 41 | 14 | 2 lumières, 1 capteur de lumière, 2 décals cachés, 1 laser | 37,6 | 15,9 |
| `hauteurs` | 44 | — | 29 | — | 2 ascenseurs, 2 blocs, 4 lumières | 34,4 | 26,7 |
| `accidente` | 23 | — | — | — | Terrain | 23,0 | 8,5 |
| `photo-masques` | 45 | — | — | — | 4 capteurs de lumière, 1 matrice | 22,2 | 8,8 |
| `objets` | 52 | — | — | — | Pince, socles | 22,1 | 7,3 |
| `demo` | 44 | 62 | 45 | — | Collisionneurs de mobilier | 21,3 | 7,8 |
| `plateformes` | 31 | — | — | — | 3 ascenseurs | 21,2 | 16,8 |
| `logique` | 66 | — | — | 26 | 1 capteur de visée, minuteries, bascules | 21,1 | 15,8 |
| `portes` | 58 | — | 37 | — | — | 15,3 | 5,5 |
| `kit` | 57 | — | — | — | — | 13,3 | 5,4 |
| `elevators` | 15 | — | — | — | 3 ascenseurs | 12,4 | 7,9 |
| `separateur-prisme` | 59 | — | — | 18 | — | 12,3 | 4,5 |
| `lumieres` | 40 | — | — | — | 7 lumières, 1 capteur, 2 décals cachés | 11,5 | 4,6 |
| `optique` | 53 | — | — | — | 5 lasers, 5 récepteurs, 6 optiques | 11,3 | 3,0 |
| Campagne, max (`core`) | 34 | — | 21 | 5 | — | 8,9 | 3,1 |
| Stations simples (7 à 24 entités) | — | — | — | — | — | 2,4 à 7,4 | 0,9 à 2,8 |

« — » : valeur non relevée dans ce tableau.

Lecture :

- N réel maximal : **87 corps** (`showcase`). Plafond du schéma : 150 entités, davantage de corps avec les collisionneurs.
- Tick le plus cher : **37,6 µs**, soit **0,11 %** du budget de 33 333 µs sur cette machine.
- Les ascenseurs rendent le repos coûteux : `hauteurs` 26,7 µs, `plateformes` 16,8 µs. Cause : `moveElevators` à chaque tick.
- `logique` reste à 15,8 µs au repos : minuteries, bascules et capteur de visée échantillonnés.

### 3.2 Montée en charge (salle synthétique)

Salle `switch` + N solides ajoutés, robot en route.

| Solides ajoutés | Corps | µs par tick |
|---|---|---|
| 30 | 41 | 13,9 |
| 70 | 81 | 21,4 |
| 130 | 141 | 35,6 |

Croissance linéaire : environ **0,2 µs par corps et par tick**. Au plafond du schéma : ≈ 36 µs.

### 3.3 L'absence de phase large compte-t-elle ?

**Non, aux tailles réelles.**

| Argument | Chiffre |
|---|---|
| N maximal livré | 87 |
| N maximal permis | ≈ 150 (plus les collisionneurs) |
| Coût linéaire mesuré au plafond | ≈ 36 µs, 0,11 % du tick |
| Marge avant 5 % du tick, même machine | Facteur ≈ 45 |
| Gain d'une grille uniforme | Au mieux quelques dizaines de µs |
| Coût d'une grille | Mise à jour des corps mobiles, invalidations, risque sur le rejeu |

Même avec un ancien PC 10 fois plus lent (facteur **NON MESURÉ**), le tick resterait près de 1 % du budget. Une phase large serait de la complexité sans effet mesurable. À rouvrir si le plafond de 150 entités est relevé, ou si un profil matériel montre un tick > 2 ms.

Les vrais coûts ne sont pas les collisions du robot. Ce sont les **sondages multipliés par N** : lumière × obstruction, cibles d'interaction par image.

## 4. Déterminisme

| Sujet | État | Preuve |
|---|---|---|
| Pas fixe | Oui | `clock.ts:32` |
| Ordre d'évaluation du graphe | Stable (ordre topologique calculé au chargement) | `room.ts:388` |
| Rejeu | Entrées par tick rejouées sur un `World` neuf ou un instantané | `replay.ts:26` |
| Empreinte de salle | FNV-1a de la salle validée ; un rejeu refuse une autre salle | `replay.ts:40`, `session.ts:957` |
| Instantané | Versionné (1 et 2), strict, sans valeurs dérivées | `world-snapshot.ts:16-21` |
| Point de reprise | Versions 1 à 3, migrations explicites | `checkpoint.ts:20`, `:50`, `:70` |
| Flottants | `atan2` appliqué seulement en rotation (idempotence au dernier bit) | `world.ts:999-1000` |
| Aléatoire, horloge murale | Aucun dans le runtime | Lecture des sources |
| Itération de `Map` / `Set` | Ordre d'insertion : stable | `world.ts:1037`, `world.ts:1432` |
| Contenu d'une photo | Calculé hors tick, puis **injecté comme action** : le rejeu reste exact | `session.ts:676` |
| Suspension | Hors logique : aucune influence | `suspension.ts:48` |

Risque à surveiller : tout cache ajouté (optique, capteurs, cibles) doit donner le même résultat après restauration qu'en jeu continu. Le test existe pour les projections (`tests/optics-audit.test.ts:13`). Il faut le même par cache.

## 5. § 15 — Ce qui valide une énigme aujourd'hui

| Mécanisme de validation | Nature | Où | Sérialisé | Inspectable |
|---|---|---|---|---|
| Sortie verrouillée par signal | **Seule condition de victoire en jeu** : `exit.locked` + entrée `in` | `room.ts:45`, `world.ts:1201-1202`, `session.ts:262` | Oui (salle) | Lien visible dans l'éditeur |
| Terminal | Réponse parmi une liste ; indice ; anciens codes | `room.ts:50`, `world.ts:456` | Oui | Panneau du terminal |
| Clavier, sélecteur, bouton à crans | Nombre envoyé au graphe | `room.ts:163-166` | Oui | Oui |
| Comparateur | `equal`, `at-least`, `at-most`, `between`, `one-of` | `room.ts:139`, `src/content/signal-migration.ts:253` | Oui | Oui |
| Somme, sélecteurs, conversion | Arithmétique du graphe | `room.ts:133`, `signals.ts:22-57` | Oui | Oui |
| ET, OU, NON, OU exclusif | Portes du graphe | `room.ts:128-131` | Oui | Oui |
| Bascule (mémoire) | `latch` : set / reset | `room.ts:153` | Oui (instantané) | Voyant |
| Minuterie, retard | `signal-timer`, `tick-delay`, `timed-button` | `room.ts:152-157` | Oui | Voyant |
| Séquence | 2 à 16 pas sur 3 ports + remise à zéro | `room.ts:155`, `sequence.ts:6` | Oui | Voyant ; progression non montrée |
| Compteur | N appuis | `room.ts:156` | Oui | Voyant |
| Socle | Objet attendu présent | `room.ts:127` | Oui | Voyant |
| Plaque, zone, plaque de poids | Présence, poids | `room.ts:143-147` | Oui | Voyant |
| Récepteur laser | Couleur + seuil de concentration | `room.ts:172` | Oui | Raison de fin de trajet (`src/runtime/optics/trace.ts:55-62`) |
| Capteur de lumière | Éclairé, couleur | `room.ts:275` | Oui | Voyant seulement |
| Lecteur photo | Code logique projeté au centre | `room.ts:77`, `world.ts:523` | Oui | Voyant seulement |
| Matrice photosensible | Motif de cellules | `room.ts:209`, `world.ts:561` | Oui | Voyant seulement |
| Objectifs du Lab | Suite ordonnée (signal, valeur), tolérance 0,001 | `src/content/sandbox-objectives.ts:8`, `src/core/sandbox-check.ts:4` | **Non** : table TypeScript hors salle | **Utilisé par les tests uniquement** (`tests/sandbox-check.test.ts`) |
| Vérifications d'auteur | Erreurs et avertissements statiques | `src/content/level-checks.ts:23` | Calculé, jamais stocké | Oui (réglages du niveau) |

### 5.1 Écart avec le système commun demandé

| Exigence | Déjà couvert par le graphe ? | Écart |
|---|---|---|
| ET / OU / NON | **Oui** | Aucun. |
| Comparaisons | **Oui** (5 modes) | Aucun. |
| Tolérances | **Partiel** | `between` sert de fenêtre. `equal` est strict (`===`, `signal-migration.ts:255`). La tolérance 0,001 n'existe que dans `SandboxCheck` (`sandbox-check.ts:28`). |
| États mémorisés | **Oui** | `latch`, `counter`. |
| Séquences temporelles | **Oui** | `sequence`, minuteries. « Maintenu pendant N s » se compose, sans nœud dédié. |
| Sérialisable | **Oui** pour le graphe et son état | Les **objectifs** ne sont pas dans la salle. |
| Inspectable | **Partiel** | Liens visibles et éditables (`src/apps/sandbox-editor.ts`, `linkRow`). Valeurs en direct par voyant seulement. |
| Diagnostic « pourquoi » | **Absent**, sauf lasers | Aucun moyen de dire quelle entrée bloque une porte, ni pourquoi un capteur est éteint. |
| Objectif de niveau déclaré | **Absent** | Le niveau se termine par une sortie. Aucune liste d'étapes pour le joueur, l'auteur ou les tests. |
| Validation hors signaux | **Absent**, et c'est voulu | Tout passe par le graphe. À garder. |

Conclusion : le « système commun » **existe déjà**, c'est le graphe de signaux. Il manque trois choses, pas un second moteur.

### 5.2 Extension minimale, sans doubler le graphe

| # | Ajout | Forme | Réutilise | N'ajoute pas |
|---|---|---|---|---|
| A | **Objectifs dans la salle** | `room.objectives` facultatif, versionné : `[{ id, label, signal, expected, tolerance? }]` + `order: 'sequence' \| 'any'`. `signal` = id d'entité existante. Migration de schéma. | `ExpectedSignal` (`sandbox-check.ts:2`), `SandboxCheck` | Aucun opérateur. Aucune expression. |
| B | **Suivi par événements** | `SandboxCheck.observe` branché sur le bus (`world.ts:1433`). Zéro sondage. État = nombre d'étapes prouvées, dans l'instantané. | `EventBus` (`bus.ts:14`) | Aucun coût par tick. |
| C | **`explain(id)`** | Fonction **pure** sur le graphe : arbre `{ id, type, valeur, entrées: [{ port, source, valeur, satisfaite }] }`, descendu jusqu'aux sources. | `signalOrder`, table `ports` (`room.ts:333`) | Aucun état. Hors tick : appelée par le Lab à la demande. |
| D | **Raisons des capteurs** | Chaque source physique expose `why(id)` : hors portée, masqué par X, mauvaise couleur, trop faible, cellule (l, c) fausse, plafond atteint. | `PathEnd` (`trace.ts:55-62`), `photoLights`, `illuminates` | Aucune logique nouvelle : les branches existent, elles jettent la raison. |
| E | **Tolérance sur `equal`** | Champ `tolerance` facultatif du comparateur, 0 par défaut (comportement actuel exact). | `compareNumber` (`signal-migration.ts:253`) | Pas de nouveau mode. |
| F | **Progression de séquence** | Lecture seule de `Sequence.progress` pour l'inspecteur. | `sequence.ts:51` | Rien dans la salle. |

Règles à tenir :

1. Un objectif **référence** une sortie du graphe. Il ne calcule rien. Toute condition composée reste un nœud visible.
2. `explain` et `why` ne modifient jamais le monde. Ils ne tournent pas dans le tick.
3. Les objectifs du Lab migrent de `sandbox-objectives.ts` vers les scènes. Le test `tests/sandbox-check.test.ts` garde sa forme.
4. Pas d'`eval`, pas de langage d'expression dans les contenus (AGENTS.md).
5. Le texte « pourquoi » est produit côté `apps` à partir de données typées. Le runtime ne renvoie pas de phrases.

### 5.3 Exemple de diagnostic attendu dans le Lab

```
Porte « Sas » fermée
└─ ET « Accord » = faux
   ├─ a ← Socle « Module A » = vrai
   └─ b ← Capteur « Cellule rouge » = faux   ← bloquant
        raison : éclairé, mauvaise couleur (reçu 1,0 / 1,0 / 1,0 ; attendu rouge)
```

Données nécessaires : `explain` (C) pour l'arbre, `why` (D) pour la dernière ligne.

## 6. Recommandations classées

| # | Action | Où | Gain attendu | Risque | Mesure exigée |
|---|---|---|---|---|---|
| 1 | Ne pas appeler `moveElevators` quand aucun ascenseur ne bouge ni n'est commandé | `world.ts:1005`, `world.ts:748` | Repos de `hauteurs` : 26,7 → ≈ 9 µs (estimé) | Faible | Tick au repos, rejeu des scènes à ascenseurs |
| 2 | Capteurs de lumière et décals révélés sur changement (version de géométrie + d'éclairage) ; liste des décals cachés calculée au chargement | `world.ts:1024-1028`, `world.ts:888`, `world.ts:875` | Supprime O(S × lumières × N) par tick | Moyen : invalidation | Rejeu 71 scènes, `lumieres`, `showcase` |
| 3 | Cache des cibles d'interaction par (pose, `changes`) | `world.ts:1127`, `session.ts:335` | Supprime O(entités × N) par **image** | Faible | Temps d'image CPU, sélection au clavier |
| 4 | `explain(id)` + raisons des capteurs, panneau « pourquoi » du Lab | `signals.ts:79`, `trace.ts:55`, `world.ts:536` | Fonction demandée (§ 15) ; aucun coût par tick | Faible | Tests unitaires par type de nœud |
| 5 | Objectifs dans la salle, suivis par le bus | `room.ts:824`, `sandbox-check.ts:4`, `world.ts:1433` | Validation sérialisée, sans sondage | Moyen : migration de schéma | `tests/sandbox-check.test.ts` inchangé |
| 6 | Graphe : index des liens par port au chargement, `Map` réutilisée | `signals.ts:64-83` | Moins d'allocations par changement ; µs **NON MESURÉ** | Faible | Compteur d'allocations |
| 7 | Plaques, zones, capteur de visée : ne tester que si le robot ou un mobile a bougé | `world.ts:1022-1031` | Quelques µs au repos | Faible | Tick au repos |
| 8 | Index id → entité pour `position()` et `photoDisk` | `world.ts:208`, `world.ts:708-729`, `elevators.ts:43` | Supprime des `find` linéaires | Faible | — |
| 9 | Tolérance facultative du comparateur `equal` | `signal-migration.ts:255`, `room.ts:139` | Énigmes à valeurs continues | Faible | Test d'équivalence des signaux |
| 10 | **Ne pas faire** : phase large, moteur physique, second système de validation | — | — | — | Rouvrir si tick > 2 ms sur matériel réel |

### 6.1 État au 2026-12-03 : ce qui a été fait, ce qui est écarté sur mesure

Profil du tick au repos (150 000 ticks à chaud sous Node, puis la page elle-même par `tools/engine-audit/idle-loop.mjs --dev`), avant toute modification :

| Salle | Tick au repos (Node, à chaud) | Où va le temps |
|---|---:|---|
| `showcase` | 15,9 µs | `position` 23 %, `obstruction` 18 %, tests de lumière (`isLit`, `isRevealed` et leurs fermetures) ≈ 15 %, terrain (`surfaceUnder`, `groundAt`, `settle`) ≈ 14 % |
| `plateformes` | 13,0 µs | `position` 20 %, `refreshSignals` 12 %, `commitOutputs` 8 %, `opticalScene` 7 % |
| `hauteurs` | 19,6 µs | `position` 21 %, `refreshSignals` 14 %, `opticalScene` 7 %, `commitOutputs` 7 %, collision de la plateforme 7 % |

Dans la page (Vitrine, Normal, au repos), toute la simulation pèse ≈ 1,8 ms par seconde sur 5,8 ms de script, dont ≈ 0,5 ms pour les tests de lumière.

| # | Décision | Raison mesurée |
|---|---|---|
| 3 | **Fait** ([11 § 9](11-benchmarks.md)) | Requêtes par image au repos, sommées sur 78 salles : 549 → 210 µs ; clé = révision **et** position du robot |
| 4 | **Fait** ([18](18-diagnostic-pourquoi.md)) | — |
| 1 | **Écarté** | Le « repos » de `hauteurs` et de `plateformes` n'en est pas un : une plateforme en mode cycle y bouge presque à chaque tick, et son déplacement doit rafraîchir les signaux et la scène optique. Il n'y a rien à sauter. L'estimation « 26,7 → ≈ 9 µs » reposait sur une lecture fausse. |
| 2, 7 | **Écarté** | Gain plafonné à ≈ 0,5 ms par seconde de repos dans la page, soit 8 % du script, sous le seuil de 15 % en dessous duquel une mesure n'est pas établie ([11 § 5](11-benchmarks.md)). La clé d'invalidation devrait couvrir la pose du robot, la tête, la lampe, le projecteur, chaque bloc, porte, glissière et plateforme : la clé bien plus simple des cibles d'interaction était déjà fausse au premier essai. Risque sans gain mesurable. |
| 6, 8 | **Écarté** | `evaluate` (graphe) : 1,7 % du tick de la salle la plus chargée en signaux ; aucun `find` linéaire n'apparaît dans les seize premières fonctions d'aucun profil. |
| 5 | **Fait** ([19](19-objectifs-de-niveau.md)) | 312 empreintes identiques ; coût du tick dans le bruit |
| 9 | **Fait** ([18 § 8](18-diagnostic-pourquoi.md)) : champ `tolerance` facultatif du comparateur « Égal à » | Fonction, pas optimisation ; 312 empreintes identiques |

La décision D2 tient : le tick le plus cher mesure 20 µs pour un pas de 33 333 µs. `position()` est la seule fonction qui domine partout ; la rendre moins chère demanderait de rendre ses résultats partagés (aujourd'hui chaque appel rend un tableau neuf, que certains appelants modifient) : refonte à risque pour un gain de l'ordre de 4 µs par tick, non engagée.

## 7. Ce qui reste non mesuré

- Tout coût sur un ancien PC réel.
- Coût de `interactables()` par image (hors tick, non couvert par le script).
- Allocations par tick (pression sur le ramasse-miettes).
- Coût de `sampleTracks` par image dessinée.
- Tick d'une salle au plafond avec capteurs de lumière nombreux : aucun contenu de ce type n'existe.
