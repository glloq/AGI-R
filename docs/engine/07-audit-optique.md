# 07 — Audit optique et photographie (§ 13)

État au 2026-12-02, branche `claude/eloquent-shannon-py7f6e`. Audit en lecture seule : aucun code modifié.
Les numéros de ligne sont ceux du commit `1a1eee9`.

Sources lues : `src/runtime/optics/{trace,elements,photo-path}.ts`, `src/runtime/{robot-projector,photo-match,photo-sight,lighting,world}.ts`,
`src/rendering/{robot-photo,projection-clip}.ts`, `src/apps/{session,session-photo}.ts`, `src/content/room.ts`,
`docs/27`, `docs/28`, `tests/optics-{3d,audit,parity}.test.ts`.

## 0. Méthode et limites des chiffres

| Chiffre | Origine | Statut |
|---|---|---|
| Coûts par tick et par appel (µs) | Script jetable (Vitest, Node 22, conteneur), 2 000 à 20 000 itérations après échauffement | **Mesuré, logiciel.** Pas une qualification matérielle. |
| Coût GPU des 3 spots de projection | — | **NON MESURÉ** |
| Coût de `readPixels` à la prise de photo | — | **NON MESURÉ** |
| Budget de référence | Tick à 30 Hz = 33 333 µs | Contrat `docs/03` |

## 1. Deux familles de lumière, deux moteurs

| Famille | Logique | Rendu | Plafonds |
|---|---|---|---|
| **Laser** (mécanisme `projector`) | `traceOptics` (`src/runtime/optics/trace.ts:106`) | Segments dessinés par la vue (`src/rendering/view.ts:312`, `view.ts:515`) | `OPTICAL_LIMITS` (`trace.ts:9`) : 4 réflexions, 8 interactions, **8 branches** par source |
| **Photo** (projecteur du robot) | `photoProjections` (`src/runtime/optics/photo-path.ts:363`) | Pool de spots à diapositive (`src/rendering/robot-photo.ts:390`) | `PHOTO_LIMITS` (`photo-path.ts:51`) : 2 réflexions → **3 projections**, portée 6 m |

Les deux partagent les éléments (`src/runtime/optics/elements.ts:103`). Aucune ne lit un pixel.

## 2. État réel de chaque élément

| Élément | État | Schéma | Logique | Scènes de qualification | Tests | Limite connue |
|---|---|---|---|---|---|---|
| Laser | **Implémenté, testé** | `projector`, `room.ts:167` | `trace.ts:106` | `optics`, `optique`, `vertical-light` | `optics-parity`, `optics-3d` | Rayon unique, largeur paraxiale. |
| Miroir plan | **Implémenté, testé** | `mirror`, `room.ts:236` | `elements.ts:58` | `angle`, `alignment`, `photo-mirror` | `optics-3d`, `photo-path` | Contour rectangulaire. |
| Miroir courbe | **Implémenté, testé** | `mirror.curvature` | Paraxial | `mirror-concave`, `mirror-convex`, `miroirs-courbes` | `lens-optics`, `lens-scenes` | Pas de déformation selon la distance (`docs/27`). |
| Miroir à 2 axes | **Implémenté, testé** | `mirror.gimbal`, `room.ts:238` | `gimbalFrame` | `optical-bench` | `lens-scenes:146` | Une seule scène. |
| Lentille sphérique | **Implémentée, testée** | `lens`, `room.ts:247` | Mince, ABCD | `lens-convergent`, `lens-divergent`, `lens-combination`, `lentilles` | `lens-optics` | Pas de flou de mise au point (ADR 0029). |
| Lentille cylindrique | **Implémentée**, rendu approché | `lens` | Exacte | `lens-cylinder` | `lens-optics`, `lens-scenes` | Étirement visuel approché. |
| Prisme | **Implémenté, testé** | `prism`, `room.ts:193` | Déviation + dispersion RVB | `optical-prism`, `separateur-prisme` | `lens-scenes:114`, `optics-audit:82` | Dispersion pour les **lasers seulement**. |
| Filtre | **Implémenté, testé** | `optical-filter`, `room.ts:179` | Spectre RVB flottant | `filter`, `photo-filter` | `optical-filters` | — |
| Diaphragme | **Implémenté, testé** | `aperture`, `room.ts:200` | Ouverture pilotée par un nombre | `photo-mask`, `photo-matrix` | `mask-scenes`, `optics-audit:42` | Circulaire. |
| Séparateur | **Implémenté, testé** | `splitter`, `room.ts:187` | Partage R/T, branche | `beam-splitter`, `separateur-prisme` | `lens-scenes:96`, `:130`, `optics-audit:100`, `:121` | Au-delà de 8 branches : part non tracée, non retirée. |
| Récepteur laser | **Implémenté, testé** | `receiver`, `room.ts:172` | Spectre + seuil de concentration | `optics`, `optique` | `optics-parity` | — |
| Capteur de lumière | **Implémenté, testé** | `light-sensor`, `room.ts:275` | Lampes, lampe du robot, projecteur | `lighting`, `lumieres`, `photo-double-mirror` | `photo-path:95`, `showcase` | Évalué **à chaque tick**. |
| Lecteur photo | **Implémenté, testé** | `photo-reader`, `room.ts:77` | Code logique au centre de l'image | `photo-lock`, `photo-floppy` | `photo-lock`, `photo-floppy` | Lit le centre seulement. |
| Matrice photosensible | **Implémentée** | `photo-matrix`, `room.ts:209` | 2×2 à 5×5 cellules, contenu d'auteur | `photo-matrix`, `photo-masques` | `mask-scenes` | Luminance du contenu logique, seuil fixe 0,5. |
| Projection photo | **Implémentée, testée** — robot seulement | `projectorSchema`, `robot-projector.ts:37` | `photo-path.ts:363` | `photo`, `photo-optique` | `robot-projector`, `photo-path` | Une seule source dans le monde. |
| Projection réfléchie | **Implémentée, testée** | — | Sources virtuelles, découpe Sutherland–Hodgman (`photo-path.ts:94`) | `photo-mirror`, `photo-double-mirror`, `photo-miroirs` | `photo-path`, `optics-audit:33` | 3 projections au plus. |
| Capture | **Implémentée** ; partie WebGL non testée en unitaire | `photoContentSchema`, `robot-projector.ts:13` | `photo-match.ts:70`, `:172` | `photo-recursive`, `moire`, `cipher` | `visual-secret`, `photo-lock` | Lecture GPU synchrone (§ 4). |
| Disquette photo | **Implémentée, testée** | `item.disk.kind = 'photo'`, `room.ts:91`, `:103` | `RobotProjector`, `robot-projector.ts:90` | `photo-floppy` | `photo-floppy`, `optics-audit:108` | Projetée **uniquement tant que le robot la porte**. |
| Banc optique horizontal | **Implémenté, testé** | `optical-rail`, `optical-carriage` + `slider` | Position par signal | `optical-bench` | `lens-scenes:146` | Une scène. |
| Banc optique vertical | **Partiel** | Même schéma (`slider.travel` est un vecteur) | Rien de spécifique | **Aucune scène** | Aucun | Non qualifié. |
| Faisceau hors banc | **Implémenté** | `projector.elevation` | Tout solide non-porte est un obstacle (`elements.ts:154`) | `vertical-light` | `optics-3d` | — |
| Écran translucide | **Non trouvé** dans `src/` | — | — | — | — | Annoncé en O4 (`docs/27`). À vérifier. |
| Photographier dans un miroir | **Absent** | — | — | — | — | Aucun reflet planaire rendu. |
| **Projecteur indépendant à disquette** | **Implémenté et testé le 2026-12-03** (constat de l'audit : absent) | `photo-projector` (v22) | Projections du robot, plafond partagé par salle | `photo-projector` | `photo-projector`, e2e `photo-projector` | Coût de rendu non qualifié. Voir § 3 et [20](20-projecteur-a-disquette.md). |

## 3. Projecteur indépendant à disquette

> **Fait le 2026-12-03** : [20-projecteur-a-disquette.md](20-projecteur-a-disquette.md), [ADR 0054](../adr/0054-projecteur-a-disquette.md). Ce qui suit est le constat et la proposition de l'audit. Deux écarts à la réalisation : pas de liste `accepts`, et un partage du plafond par rang (image directe de chaque source d'abord) au lieu de « le robot d'abord » ; au-delà de deux projecteurs fixes, le schéma refuse la salle au lieu d'avertir.

### 3.1 Constat

- Le mécanisme `projector` est un **émetteur laser** (`room.ts:167` : angle, élévation, portée).
- La seule source d'image est le robot : `World.projections` part de `projectorFrame`, la tête du robot (`world.ts:496`, `world.ts:507`).
- Une disquette photo posée **ne se projette plus** (objectif `photo-floppy`, `src/content/sandbox-objectives.ts`).
- La console AGI-R accepte une disquette (`ai-console.accepts`, `room.ts:120`) mais ne projette rien.
- Le rendu sait déjà dessiner 3 projections indépendantes (`robot-photo.ts:390`).

Conclusion : le « projecteur dans lequel le joueur insère une disquette contenant une image » **n'existe pas**. Les briques existent.

### 3.2 Ce qu'il faut, sans dupliquer

| Couche | À ajouter | Réutilise | Où |
|---|---|---|---|
| Schéma | Mécanisme `photo-projector` : `radians`, `elevation`, `throwRatio`, `accepts` (ids de disquettes), entrée `in` facultative (alimentation). Sortie booléenne : « projette ». Migration de version de salle. | `ai-console.accepts`, `photoContentSchema` | `src/content/room.ts:43`, table `ports` (`room.ts:333`), `mechanism-traits.ts` |
| Contenu | La disquette garde `disk.photo` (image d'auteur, code) ou la photo enregistrée par le robot. Rien de nouveau. | `room.ts:103` | — |
| Runtime, état | Disquette insérée : même modèle que le socle (`socket`) et la console. Action `insert` / `eject`, dans l'instantané et le rejeu. | `world-snapshot.ts`, `DiskAccess` (`robot-projector.ts:78`) | `src/runtime/world.ts`, `src/runtime/consoles.ts` |
| Runtime, optique | `ProjectorFrame` fixe construit depuis l'entité. Appel de `photoProjections(scene, frame)` inchangé. | `photo-path.ts:363` | `world.ts:507` |
| Runtime, capteurs | `projectorLights`, `matrixMatches`, `readProjectedPhoto` lisent la **liste de toutes les projections**, plus seulement celles du robot. | `world.ts:523-588` | — |
| Rendu | Le pool reçoit une liste de projections avec leur diapositive. Une diapositive par source. | `PhotoProjection`, `SlideSpot` (`robot-photo.ts:284`) | `robot-photo.ts:449` |
| Kit | Asset `slide-projector`, fente visible, voyant d'état. | `kit/assets.ts` | `src/content/asset-kit.ts` |
| Lab | Scène `photo-projector` + objectif. | `sandbox-objectives.ts` | — |

### 3.3 Plafond : 3 projections, identique dans tous les profils

- Le plafond est **global à la salle**, pas par source. Robot et projecteurs fixes se partagent 3 projections.
- Raison : `CLIPPED_SPOTS = 4` (`src/rendering/projection-clip.ts:10`) et le coût d'un spot à ombre par projection.
- Règle d'attribution **déterministe** et logique, jamais décidée par le rendu : ordre stable (id de source, puis rang de réflexion). Le robot d'abord.
- Une projection écartée par le plafond l'est aussi pour les capteurs. Sinon logique et image divergent.
- Validation de contenu : avertissement d'auteur si une salle déclare plus de sources que le plafond ne peut en servir.
- Seule la taille des cartes d'ombre suit le profil (`robot-photo.ts:434`). Le nombre, non.

### 3.4 Parité et tests

| Test | Contenu |
|---|---|
| `optics-parity` | Inchangé : il porte sur les lasers. Doit rester vert. |
| Nouveau, logique | Un projecteur fixe avec disquette d'auteur active le même lecteur photo que le robot portant la même disquette, à pose égale. |
| Nouveau, plafond | 2 projecteurs fixes + robot devant 2 miroirs : exactement 3 projections, mêmes dans les trois profils. |
| Nouveau, rejeu | Insérer, éjecter, restaurer un instantané : mêmes signaux. |
| Navigateur | La projection reste lisible en profil économique (indice jamais retiré). |

## 4. Séparation logique / validation / contenu / rendu / décor

| Frontière | Respectée ? | Preuve |
|---|---|---|
| La logique ne lit aucun pixel | **Oui** | `photo-match.ts:8-11` ; contenu logique `photoContentSchema` (`robot-projector.ts:13`). |
| Le maillage ne change pas le résultat optique | **Oui** | Optique analytique (`room.ts:231-235`), éléments tirés des boîtes (`elements.ts:103`). |
| Le décor ne décide rien | **Oui**, par construction | Tout solide est un obstacle par sa boîte, pas par son visuel. |
| Les plafonds sont dans le runtime | **Oui** | `trace.ts:9`, `photo-path.ts:51`. |
| Le rendu dessine ce que la logique a calculé | **Oui** | `world.projections` → `PhotoProjection.place` (`robot-photo.ts:449`). |
| Le calage (« snap ») est décidé par la logique | **Fuite** | `snapProjection` est appelé depuis le rendu (`robot-photo.ts:470`) avec un état `snapped` gardé par le rendu. Fonction pure du monde, mais l'hystérésis vit côté vue. |
| Le contenu d'une photo vient de la géométrie | **Oui, avec une réserve** | `capturePhoto` (`src/apps/session-photo.ts:17`) projette avec la **caméra de rendu** (`camera.fov`, `gl.drawingBufferHeight`, `session-photo.ts:28`). Le résultat entre dans la file d'actions (`session.ts:676`), donc le rejeu reste exact. |
| Lecture GPU | **Synchrone, sur action seulement** | § 4.1. |
| Diagnostic | **Présent pour les lasers** | Fin de trajet typée (`trace.ts:55-62`), couche de débogage `optics` (`src/rendering/debug-layers.ts:15`). Absent pour « pourquoi ce capteur photo est éteint ». |

### 4.1 La capture lit-elle des pixels GPU de façon synchrone ?

Oui. `RobotPhoto.capture` appelle `gl.readPixels` sur **tout le tampon de dessin** (`src/rendering/robot-photo.ts:153`), puis `getImageData` pour l'exposition automatique (`robot-photo.ts:178`).

| Question | Réponse |
|---|---|
| Dans quelle boucle ? | La boucle d'image de la session, après le rendu, quand `capturePending` est vrai (`src/apps/session.ts:666-670`). |
| À chaque image ? | **Non.** Une fois par appui sur la touche photo. |
| Dans le tick de simulation ? | **Non.** Hors de `simulateTick`. |
| Les pixels entrent-ils dans la logique ? | **Non.** Seul le contenu géométrique part dans l'action `photo` (`session.ts:676`). |
| Coût | Blocage du pipeline GPU + copie de largeur × hauteur × 4 octets. **NON MESURÉ.** Un à-coup isolé est attendu sur ancien PC. |
| Autre lecture | `cropOf` (`robot-photo.ts:428`) : `getImageData` sur un canevas 2D, seulement quand une diapositive calée est repeinte. |

Verdict : conforme à la règle « aucun pixel GPU dans la logique ». Le seul risque est un à-coup à la prise de vue.

## 5. Coûts : ce qui est recalculé sans changement

### 5.1 Mesures (µs, Node 22, conteneur)

| Mesure | Scène | Valeur | Part du tick (33 333 µs) |
|---|---|---|---|
| `refreshSignals` seul | `optique` (5 lasers, 6 optiques) | 32,5 | 0,10 % |
| `refreshSignals` seul | `showcase` | 27,8 | 0,08 % |
| `refreshSignals` seul | `separateur-prisme` | 25,4 | 0,08 % |
| `refreshSignals` seul | `logique` (aucune optique) | 16,3 | 0,05 % |
| Tick au repos, projecteur **éteint** | `photo-masques` | 8,8 | 0,03 % |
| Tick au repos, projecteur **allumé** | `photo-masques` (4 capteurs, 1 matrice) | 53,2 | 0,16 % |
| Tick au repos, projecteur allumé | `photo-miroirs` (3 projections) | 31,2 | 0,09 % |
| Tick au repos, projecteur allumé | `photo-double-mirror` (3 projections) | 10,0 | 0,03 % |
| Accesseur `projections`, cache valide | `photo-miroirs` | 6,6 | — |
| Accesseur `projections`, cache valide | `lens-cylinder` | 1,8 | — |

Lecture : le projecteur allumé multiplie le tick au repos par 6 sur `photo-masques`. Le total reste à **0,16 % du budget** sur cette machine. Un ancien PC est plus lent d'un facteur **NON MESURÉ**.

### 5.2 Inventaire

| Recalcul | Où | Quand | Complexité | Cache existant | Nécessaire ? |
|---|---|---|---|---|---|
| Graphe de signaux complet | `world.ts:688` → `signals.ts:79` | Chaque `commitOutputs` **dont une valeur change** (sortie anticipée sinon, `world.ts:1420`) ; chaque tick tant qu'un ascenseur bouge (`world.ts:811`) | O(nœuds × liens du nœud), `links.find` par port (`signals.ts:83`), nouvelle `Map` par appel (`signals.ts:80`) | Sortie anticipée seulement | En partie : tout le graphe est réévalué pour un seul changement. |
| Scène optique | `world.ts:691` → `elements.ts:103` | Chaque `refreshSignals`, même pour un interrupteur sans lien optique | O(corps) ; tout solide devient un obstacle | Aucun | Non, si aucune position ni angle n'a changé. |
| Trace laser | `world.ts:696` → `trace.ts:106` | Chaque `refreshSignals` | O(sources × branches × pas × éléments) ; `firstHit` linéaire (`trace.ts:81`) ; file en `shift()` (`trace.ts:133`) | Aucun | Non, même condition. |
| Seconde évaluation du graphe | `world.ts:688-700` | Quand un récepteur est éclairé | Double le coût | — | Oui tant que les récepteurs alimentent le graphe. |
| Clé de cache des projections | `world.ts:507-516` | Chaque lecture de `projections` | Chaîne de texte : tous les corps mobiles + toutes les optiques | Le **résultat** est caché ; la **clé** est reconstruite | La clé coûte 1,8 à 6,6 µs par lecture. |
| `photoScene` | `world.ts:485` | Chaque accès | Alloue un objet et des fermetures | Aucun | Non. |
| `readProjectedPhoto` | `world.ts:523`, appelé `world.ts:1035` | Chaque tick, projecteur allumé avec code | `followRay` : O(optiques + corps) | Aucun | Non : dépend des mêmes entrées que les projections. |
| `projectorLights` | `world.ts:536` | Chaque tick, par capteur `projector` (`world.ts:894`, `world.ts:1027`) | 7 points × projections × obstruction O(corps) | Aucun | Non. |
| `matrixMatches` | `world.ts:561`, appelé `world.ts:1034` | Chaque tick, par matrice | lignes × colonnes × projections × obstruction ; 25 cellules au plus | Aucun | Non. |
| `isLit` | `world.ts:888` | Chaque tick, par capteur | O(lumières × corps) | Aucun | Non, sauf si un corps ou une lumière bouge. |
| Pose des spots | `robot-photo.ts:449` | Chaque image dessinée | Chaînes de pose par spot | Diapositive repeinte seulement si sa clé change | Acceptable : hors tick. |
| Repeinte de diapositive | `robot-photo.ts:284` | Changement de clé | Canevas 2D + envoi de texture | Par clé | Oui. |

### 5.3 Caches et invalidations

| Sujet | Existe | Manque |
|---|---|---|
| Résultat des projections | Oui, par clé texte (`world.ts:514`) | Une clé numérique : compteur de version de géométrie incrémenté dans `commitOutputs(…, geometryChanged)` (`world.ts:1413`) et à chaque mouvement de tête. |
| Résultat laser | Non | Même compteur : ne retracer que si la version optique a changé. |
| Scène optique | Non | Liste d'éléments gardée ; seuls les éléments mobiles sont repositionnés. |
| Capteurs photo | Non | Résultat par (version des projections, version de géométrie). Un tick sans changement ne recalcule rien. |
| Graphe | Sortie anticipée si aucune sortie n'a changé (`world.ts:1420`) | Marquage « sale » par nœud : ne réévaluer que l'aval du changement. |
| Test de non-régression | `optics-audit:13` (« le cache suit les corps qui bougent ») | À étendre à chaque nouveau cache : jeu et restauration donnent le même résultat. |

## 6. Complexité et plafonds

| Plafond | Valeur | Où | Identique dans tous les profils ? |
|---|---|---|---|
| Réflexions laser par trajet | 4 | `trace.ts:11` | Oui |
| Interactions par trajet | 8 | `trace.ts:13` | Oui |
| Branches par source | 8 | `trace.ts:19` | Oui |
| Pas par faisceau | éléments + 9 | `trace.ts:131` | Oui |
| Sources laser par salle | **Aucun plafond propre** | — | Borné par 150 entités (`room.ts:823`). |
| Projections photo | 3 | `photo-path.ts:53` | Oui |
| Portée photo | 6 m | `photo-path.ts:55` | Oui |
| Spots à plan de coupe | 4 | `projection-clip.ts:10` | Oui |
| Cellules de matrice | 25 | `room.ts:210` | Oui |
| Capteurs par salle | **Aucun plafond propre** | — | Coût linéaire, par tick. |

Pire cas théorique laser : 150 sources × 8 branches × 159 pas × 150 éléments. Irréaliste, mais non interdit par le schéma. Aucune salle livrée n'a plus de 5 lasers.

## 7. Recommandations classées

| # | Action | Où | Gain attendu | Risque | Mesure exigée |
|---|---|---|---|---|---|
| 1 | Version de géométrie optique : ne refaire `opticalScene` + `traceOptics` que si une position, un angle ou une source a changé | `world.ts:688-700`, `world.ts:1413` | Jusqu'à la moitié des 16 à 33 µs de chaque changement de signal sans effet optique (part exacte NON MESURÉE) | Moyen : toute invalidation oubliée casse le rejeu | `optics-parity`, `optics-audit:13`, rejeu sur 71 scènes |
| 2 | Capteurs photo évalués sur changement, pas par tick | `world.ts:1027-1035`, `world.ts:536`, `world.ts:561` | Tick projecteur allumé : 53 → ≈ 9 µs sur `photo-masques` (estimé) | Moyen | Même mesure, avant/après |
| 3 | Clé numérique pour le cache des projections ; `photoScene` gardé | `world.ts:485`, `world.ts:507-516` | 2 à 7 µs par lecture ; moins d'allocations | Faible | Compteur d'allocations, `optics-audit:13` |
| 4 | Projecteur indépendant à disquette (§ 3) | `room.ts:43`, `world.ts:507`, `robot-photo.ts:449` | Fonction demandée ; aucune dépendance nouvelle | Moyen : plafond global, migration | Scène Lab + tests § 3.4 |
| 5 | Ramener l'hystérésis du calage dans le runtime | `robot-photo.ts:470`, `photo-match.ts:123` | Séparation logique/rendu ; diagnostic possible | Faible | `photo-recursive` (`data-projection-snap`) |
| 6 | Plafonds d'auteur : sources laser et capteurs par salle, avec avertissement | `src/content/level-checks.ts`, `room.ts:828` | Borne le pire cas | Faible | — |
| 7 | Capture : lire le rectangle 4:3 utile au lieu de tout le tampon | `robot-photo.ts:147-160` | Moins d'octets copiés ; à-coup réduit | Faible | Temps de `capture` sur matériel réel |
| 8 | Diagnostic « pourquoi éteint » pour capteurs photo et matrices | `world.ts:536`, `world.ts:561`, `debug-layers.ts:15` | Lab : raison lisible (hors cône, masqué, couleur, plafond) | Faible | — |

## 8. Ce qui reste non mesuré

- Coût GPU de 1, 2 et 3 spots de projection avec ombre, par profil.
- Durée de `gl.readPixels` à la prise de vue sur ancien PC.
- Facteur de ralentissement CPU entre ce conteneur et la machine cible.
- Coût de la repeinte d'une diapositive (canevas 2D + envoi de texture).
- Banc optique vertical : aucune scène, aucun test.
