# Audit des interfaces (L16)

Date : 2026-12-02. Base : `dd2d13f`. Références : [contrat de performance](../03-performance.md), [audit du chargement](../32-audit-chargement.md), [audit structurel](01-audit-structurel.md). Fondé sur la lecture de `index.html`, `src/style.css`, `src/apps/*.css`, des modules d'interface de `src/apps/`, de `src/loading/boot-screen.ts`, et des écritures DOM de `src/apps/session.ts` et `src/rendering/view.ts`. Les comptages viennent de `grep` sur la base ci-dessus ; les lignes citées sont celles de cette base.

**Objet.** Faire l'état des interfaces du Player, du Lab (éditeur 3D), du Studio (plan 2D) et du Benchmark : cohérence graphique, composants dupliqués, écouteurs, écritures DOM et leur fréquence, CSS mort, effets coûteux, accessibilité, intégration des fenêtres, indépendance vis-à-vis de l'échelle 3D. Puis classer les corrections pour le lot L16.

## 1. Méthode et limites

- Lecture du code et comptages `grep`. **Aucun temps n'a été mesuré** : ni profil de style/layout, ni temps de script par image. Tout coût cité est **NON MESURÉ**. Les fréquences (par passe de rendu, toutes les 500 ms, sur événement) sont lues dans le code, donc sûres ; leur poids en millisecondes ne l'est pas.
- CSS mort : une classe est dite morte quand aucun fichier `*.ts` ou `*.html` de `src/` et `index.html` ne la contient (recherche stricte, bornes de mot). Les classes construites par gabarit ont été vérifiées à la main (`photo-slot-memory`, `data-hide-left/right` ne sont **pas** mortes).
- **Non audité en détail** : le plan 2D (`studio.ts`, `studio-plan.ts`, `src/apps/plan/`), la cadence de redessin du canevas de `floor-plan-dialog.ts`, `studio-catalog.ts`, `image-picker.ts`, `benchmark.ts`. Ils ne sont comptés que dans les tableaux.
- Aucun contrôle visuel en navigateur ni lecteur d'écran : les constats d'accessibilité sont des constats de balisage.

## 2. Synthèse

**Ce qui est sain et doit rester.**

- **Interface légère, sans framework** : HTML natif, `<dialog>` natif, 73 Ko de CSS source (≈ 8,9 Kio gzip d'après `docs/STATUS.md`), deux feuilles chargées à la demande avec leur fenêtre.
- **Aucun effet coûteux** : zéro `backdrop-filter`, zéro `will-change`, zéro `transition`, zéro `animation` dans `src/style.css` et `src/apps/*.css`. Les seules animations sont celles de l'écran de démarrage (`index.html`).
- **Interface à la résolution native**, indépendante de l'échelle 3D (§ 11) : c'est déjà conforme à la mission.
- **Écritures DOM gardées côté session** : `expose()` compare avant d'écrire (`session.ts:407-409`), la ligne d'état et le HUD robot n'écrivent qu'au changement.
- **Écouteurs nettoyés par `AbortController`** dans la session, l'éditeur et le Player.

**Ce qui coûte ou dessert l'interface.**

1. **Le travail « de repos » de la session** : à chaque passe de rendu (20 Hz, 30 en Fluidité), même quand l'image n'est pas redessinée, la boucle reconstruit 23 chaînes de diagnostic, une signature JSON du HUD, la liste des cibles à portée et la ligne d'état (§ 7.1). Rien n'est écrit au DOM si rien ne change, mais tout est recalculé.
2. **Dix écritures `dataset` non gardées par image dessinée** dans `view.ts` (§ 7.2), dont une qui recalcule une clé déjà calculée par la session.
3. **Les panneaux d'édition se reconstruisent en entier** à chaque changement de l'éditeur, après un `JSON.stringify` de l'entité, de toutes les entités, voire de la salle entière (§ 7.3). Les aperçus de glissement ne sont pas regroupés par image.
4. **Aucun jeton de style commun** : 202 couleurs en dur dans `style.css` (106 valeurs distinctes), trois ambres pour le même état « sélectionné », 12 rayons, 31 tailles de police (§ 4).
5. **Composants recopiés** : 8 copies de l'assistant `el`, 9 manières d'ouvrir une fenêtre, Aide et Réglages écrits deux fois, deux mises en œuvre d'onglets dont une sans clavier (§ 5).
6. **Sept classes CSS mortes** et une règle globale `output { position: absolute }` qui oblige à 10 annulations (§ 8).
7. **Un seul effet permanent en jeu** : `filter: drop-shadow` sur le cadre photo, de la taille de la vue, en vue robot (§ 9).

## 3. Inventaire

### 3.1 Feuilles de style

| Fichier | Octets | Lignes | Chargement | `var(--…)` | Couleurs hex (occurrences / distinctes) |
|---|---:|---:|---|---:|---|
| `index.html` (CSS et SVG de démarrage en ligne) | 12 008 | 133 | immédiat | 3 | 18 / 16 |
| `src/style.css` | 50 594 | 765 | immédiat, toutes applications | 63 | 202 / 106 (+ 17 `rgba()`) |
| `src/apps/level-dialog.css` | 4 267 | 50 | avec « Réglages niveau » | 13 | 11 / 8 |
| `src/apps/model-dialog.css` | 2 717 | — | avec « Mes modèles » | 8 | 6 / 4 |
| `src/apps/studio.css` | 3 696 | — | avec le plan 2D | 1 | 18 / 14 |
| **Total** | **73 282** | | | | |

`src/style.css` sert le Player, le Lab, le Studio et le Benchmark : le Player charge donc les règles de l'éditeur (`.studio-*`, `.editor-*`, arbre de scène, panneau d'objet). Part exacte des règles propres à l'éditeur : NON MESURÉ.

### 3.2 Interfaces

| Application | Éléments d'interface | Modules |
|---|---|---|
| Démarrage | carte de chargement, logo animé, transmissions | `index.html`, `loading/boot-screen.ts` |
| Player | canevas, ligne d'état, bouton d'interaction, HUD robot, panneaux de mise au point, carnet, Aide, Réglages, HUD de mesures | `play.ts`, `layout.ts`, `session.ts`, `session-hud.ts`, `robot-view-hud.ts`, `interaction-focus.ts`, `focus-panels.ts`, `focus-widgets.ts`, `notebook-dialog.ts` |
| Lab (éditeur 3D) | coquille à trois colonnes, catalogue, arbre de scène, panneau d'objet, barre de caméra, éclairage, niveau, modèles, plan de sol, UV, textures, 5 fenêtres de coquille | `lab.ts`, `studio-shell.ts`, `studio-markup.ts`, `sandbox-editor.ts`, `lab-editing.ts`, `scene-tree.ts`, `object-panel.ts`, `entity-fields.ts`, `editor-camera-bar.ts`, `lighting-panel.ts`, `level-dialog.ts`, `model-dialog.ts`, `floor-plan-dialog.ts`, `uv-dialog.ts`, `studio-*.ts`, `image-picker.ts` |
| Studio (plan 2D) | barre d'outils, étagère, plan, propriétés | `studio.ts`, `studio-plan.ts`, `studio-editor.ts`, `plan/` |
| Benchmark | lanceur et résultats | `benchmark.ts`, `benchmark-runner.ts` |

### 3.3 Construction du DOM et écouteurs, par module

`innerHTML =` / `replaceChildren` / `addEventListener` / affectations `on<événement> =`. `removeEventListener` dans `src/apps` : **0** (nettoyage par signal ou par retrait de l'élément).

| Module | innerHTML | replaceChildren | addEventListener | `on… =` |
|---|---:|---:|---:|---:|
| `object-panel.ts` | 0 | 5 | 1 | 56 |
| `floor-plan-dialog.ts` | 3 | 6 | 10 | 29 |
| `level-dialog.ts` | 0 | 3 | 3 | 24 |
| `model-dialog.ts` | 1 | 8 | 1 | 21 |
| `sandbox-editor.ts` | 4 | 2 | 11 | 19 |
| `scene-tree.ts` | 2 | 4 | 0 | 15 |
| `session.ts` | 0 | 0 | 13 | 1 |
| `studio.ts` | 1 | 0 | 0 | 12 |
| `lighting-panel.ts` | 0 | 2 | 0 | 11 |
| `lab.ts` | 0 | 1 | 4 | 10 |
| `focus-panels.ts` | 1 | 2 | 3 | 10 |
| `entity-fields.ts` | 0 | 3 | 8 | 6 |
| `studio-editor.ts` / `studio-shell.ts` / `studio-plan.ts` | 0 / 1 / 0 | 3 / 0 / 3 | 0 / 0 / 0 | 8 / 8 / 7 |
| `robot-view-hud.ts` / `uv-dialog.ts` / `editor-camera-bar.ts` | 1 / 0 / 1 | 0 / 0 / 0 | 4 / 5 / 5 | 7 / 7 / 2 |
| autres (14 modules) | 2 | 6 | 14 | 30 |

Les `innerHTML =` servent tous à poser un gabarit une fois, à la création ; aucun n'est dans une boucle de jeu.

## 4. Incohérences graphiques

- **Trois variables seulement à la racine** (`style.css:1-9`) : `--line #32434c`, `--muted #b8c7d1`, `--accent #91dbce`. Dix variables `--lp-*` existent mais sont limitées à `.focus-panel, .interact-button` (`style.css:497-510`). Tout le reste est en dur.
- **Couleurs** : 202 occurrences hexadécimales pour 106 valeurs distinctes dans `style.css`. Les plus fréquentes : `#d7a464` ×19 (ambre de sélection, sans variable), `#fff` ×18, `#f2b632` ×9, `#132129` ×7, `#3d535e` ×6, `#91dbce` ×5 (copie de `--accent`), `#f2c68f` ×4, `#10181d` ×4.
- **État « sélectionné »** (`[aria-pressed="true"]`, 15 règles) : trois ambres — `#d7a464` (7 règles), `#f2b632` (4), `#f2c68f` (2) —, le turquoise dans les panneaux de mise au point, et `#2f6e8a` pour `.editor-keep`. Un même état a donc cinq aspects.
- **Valeur de repli contradictoire** : `var(--accent, #4cd9ff)` (`style.css:493`) contre `var(--accent, #91dbce)` (`style.css:668`). Sans effet tant que `--accent` existe, mais trompeur.
- **Rayons** : 4px ×13, 6px ×12, 8px ×6, 5px ×6, 3px ×6, 0 ×6, 7px ×2, puis 0.6rem, 0.65rem, 0.4rem, 2px, 999px. Douze valeurs pour trois usages (champ, carte, pastille).
- **Tailles de police** : 31 valeurs distinctes (.85rem ×18, .78rem ×12, .8rem ×10, 1rem ×7, .82rem ×7, .9rem ×5…), avec deux écritures de la même valeur (`.85rem` et `0.85rem`).
- **Unités** : 590 valeurs en `px` contre 160 en `rem`, mélangées dans les mêmes blocs.
- **Fenêtres** : quatre aspects de base pour le même objet.

| Sélecteur | Fond | Bordure | Rayon | Voile |
|---|---|---|---|---|
| `dialog` (`style.css:51-59`) | `#172832` | `#557583` | .65rem | `#09141bba` (`:61`) |
| `.studio-modal` (`:364`) | `#17252e` | `var(--line)` | 8px | `rgba(0,0,0,.55)` (`:366`) |
| `.notebook` (`:369`) | — | `#2f4450` | 6px | `rgba(0,0,0,.55)` (`:370`) |
| `.studio-floating` (`:469-474`) | propre | propre | propre | sans (non modale) |

- **Libellé du profil** : la liste propose encore « Fluidité · 30 FPS » (`layout.ts:86`, `studio-shell.ts:86`, et `lighting-panel.ts:91,95`, `studio-markup.ts:59`) alors que docs/32 (M6) et docs/38 (E5) proposent « Qualité ». Décision de vocabulaire à prendre une fois, pour les cinq endroits.
- **Plan 2D** : `studio.css` reprend les mêmes ambres et fonds en dur (`#d7a464`, `#14222a`, `#18252e`, `#f2c68f`) au lieu de variables.

## 5. Composants dupliqués

### 5.1 Fenêtres : 15 `<dialog>`, 9 manières de les ouvrir

| Fenêtre | Création | Ouverture | Retour du focus | Remarque |
|---|---|---|---|---|
| Aide, Réglages (Player) | gabarit `layout.ts:76-93` | `showModal` `layout.ts:103` | natif | câblage `:102-113` |
| Charger, Exporter, Nouvelle scène, Aide, Réglages (Lab) | gabarit `studio-shell.ts:39-102` | `showModal` `:188` | natif | câblage `:187-198` |
| Réglages niveau | programmatique `level-dialog.ts` | `showModal` `:642` | natif | onglets ARIA `:82-119` |
| Mes modèles | `innerHTML` `model-dialog.ts:98` | `showModal` `:441` | natif | `cancel` géré `:150` |
| Carnet | `notebook-dialog.ts:10-13` | `showModal` `:57` | manuel `:49` | touche N `:47` |
| Plan de sol | `floor-plan-markup.ts:41` | `floor-plan-dialog.ts:711` | natif | |
| UV | `uv-dialog.ts:174` | à la création | — | retirée à la fermeture `:171` |
| Éclairage | `studio-markup.ts:26` | **`show()`** non modale `lighting-panel.ts:241` | — | `.studio-floating` |
| Panneau de mise au point | `interaction-focus.ts:78`, créé et retiré à chaque ouverture | **`show()`** non modale `:124` | manuel vers le canevas `:55` | `keydown` `:113-121` |

Chaque module refait l'ouverture, la fermeture, Échap et le retour du focus. Aucun comportement n'est faux à la lecture, mais neuf variantes sont à maintenir.

### 5.2 Aide et Réglages écrits deux fois

Le balisage et le câblage sont recopiés entre `layout.ts:76-93,102-113` et `studio-shell.ts:73-102,187-198` : mêmes trois cases (`showMetrics`, `soundEnabled`, `reducedAnimations`), même liste de profils, mêmes libellés. Toute évolution (par exemple le renommage du profil) doit être faite deux fois.

### 5.3 Assistants DOM

- **`el` défini 7 fois** : `floor-plan-dialog.ts:20`, `focus-panels.ts:42`, `level-dialog.ts:49`, `lighting-panel.ts:10`, `object-panel.ts:29`, `robot-view-hud.ts:73`, `uv-dialog.ts:31` ; plus `element` (`model-dialog.ts:68`). Signatures voisines, pas identiques.
- **Boutons** : `level-dialog.ts:57`, `sandbox-editor.ts:378`, `studio-models.ts:58`, `focus-widgets.ts:115`.
- **Champs** : `hint` (`level-dialog.ts:56`), `range` (`lighting-panel.ts:17`), `slider` (`object-panel.ts:87`), `select` (`model-dialog.ts:75`).
- **Saisie différée** : deux minuteries indépendantes pour la même idée — 200 ms dans `lighting-panel.ts:122-147`, 250 ms dans `object-panel.ts:26-61`.

### 5.4 Onglets

Deux mises en œuvre : `level-dialog.ts:82-119` (rôles `tablist`/`tab`/`tabpanel`, flèches, `tabindex` tournant) et `studio-shell.ts:105-107,178-185` (clic seulement, pas de navigation au clavier entre onglets). La seconde est la moins accessible et sert la colonne la plus utilisée du Lab.

## 6. Gestion des événements

### 6.1 Écouteurs globaux

| Site | Cible et événement | Nettoyage | Remarque |
|---|---|---|---|
| `session.ts:781` | `document` `visibilitychange` | signal | |
| `session.ts:783-785` | `window` `keydown`, `pointerdown`, `pointermove`, `wheel` (capture, passif) | signal | alimente l'humeur du robot ; **appelé à chaque mouvement de souris** |
| `session.ts:786-787,792` | `window` `blur`, `keyup`, `keydown` | signal | |
| `sandbox-editor.ts:859` | `window` `keydown` (capture) | signal (`:896`) | |
| `studio-tools.ts:124` | `window` `keydown` | signal | |
| `play.ts:203`, `benchmark.ts:36` | `window` | signal / durée de la page | |
| `main.ts:65,70,75` | `window` | durée de la page | |
| `loading/browser.ts:50` | `window` | retiré dans `finish` (`:29`) | seul `removeEventListener` du dépôt d'interface |
| `boot-screen.ts:137` | `document` `visibilitychange` | **jamais retiré** | monté une fois : fuite bornée, mais l'écouteur survit à l'écran de démarrage |

En mode édition du Lab, **trois `keydown` sur `window`** (session, éditeur, outils) plus la capture de l'humeur traitent chaque frappe. Aucun conflit constaté à la lecture ; l'ordre de priorité entre eux n'est écrit nulle part.

### 6.2 Écouteurs sans signal ni retrait

- **`editor-camera-bar.ts:161-166`** : quatre écouteurs sur la scène (`pointerup`, `pointermove`, `wheel`, `keyup`), chacun déclenchant `requestAnimationFrame(sync)` **sans regroupement** : plusieurs `pointermove` dans une image programment plusieurs `sync`. `sync()` (`:100-111`) écrit `cube.style.transform`, `zoom.value`, `height.value` et `height.max` sans comparer. `dispose()` ne fait que `bar.remove()` : les quatre écouteurs restent sur la scène.
- **`lab.ts:220` et `:228`** : `click` et `pointerover` en capture sur l'hôte, sans signal.
- **`lab.ts:386`** : écouteur `diagnostic` qui écrit `trace.textContent` toutes les 500 ms, même quand la trace est masquée.

### 6.3 Bus de changement de l'éditeur

`showSelection()` (`sandbox-editor.ts:291-293`) prévient les abonnés par `queueMicrotask`. Il est appelé depuis 16 sites, plus un appel direct (`:630`). Cinq abonnés : `lab.ts:212`, `level-dialog.ts:632`, `lighting-panel.ts:234`, `object-panel.ts:1051`, `scene-tree.ts:326`. Le bus ne dit pas **ce qui** a changé : chaque abonné recalcule sa clé complète (§ 7.3).

## 7. Écritures et recalculs DOM

### 7.1 Par passe de rendu, dans la boucle de session

La boucle (`session.ts:588-779`) entre dans `if (render)` (`:607`) à la cadence de rendu — 20 Hz, 30 en Fluidité. L'image n'est dessinée que si la signature change (`:617-618`), **mais tout ce qui suit s'exécute à chaque passe, image dessinée ou non**.

| Site | Travail à chaque passe | Écriture DOM | Coût |
|---|---|---|---|
| `session.ts:613-616` | signature d'image : `consoleKey(world)`, 4 `toFixed`, 2 `join` | aucune | NON MESURÉ |
| `session.ts:684-756` | **23 `expose()`** hors bloc 500 ms : chaînes construites avant comparaison (13 `toFixed`, 9 `join`, 6 `map` dans la boucle) | seulement si la valeur change | NON MESURÉ |
| `session.ts:730-741` → `robot-view-hud.ts:209-213` | objet littéral + **`JSON.stringify` de signature** ; `photoFrame()` appelé deux fois (`:731`, `:748`) ; `entities.find` pour l'étiquette de disquette (`:735`) quand une disquette est active | gardée | NON MESURÉ |
| `session.ts:752` → `world.ts:1127-1143` | **`targets()` → `world.interactables()`** : boucle sur toutes les entités, test d'obstruction par candidate, tri ; puis `map(id).join()` (`:337`) | aucune | NON MESURÉ |
| `session.ts:753-754` → `session-hud.ts:42-59` | ligne d'état reconstruite | seulement si le texte change | NON MESURÉ |
| `session.ts:758-760` | libellé du bouton d'interaction ; `interactButton.hidden` **réécrit sans comparaison** | gardée pour le texte, non pour `hidden` | NON MESURÉ |
| `session.ts:761` → `interaction-focus.ts:137-150` | panneau fermé : sortie immédiate. **Panneau ouvert** : `world.affordance()` → `reachable()` → `interactables()` une **seconde fois** + `new Map(room.entities…)` (`world.ts:1165-1179`) + `panel.frame(world)` | écran de console repeint seulement si sa clé change (`focus-panels.ts:334-342`) | NON MESURÉ |

**Toutes les 500 ms** (`session.ts:762-776`) : `readMetrics()` (parcours de scène pour la mémoire de textures), `hud.textContent`, 4 `expose()`, événement `diagnostic` → `lab.ts:386` et `sandbox-editor.ts:850-856` (projection + `dataset.editAnchor`). Le HUD de mesures est écrit même quand il est caché par `visibility: hidden` (`style.css:43`).

**Sur événement** : `expose` des photos (`:672-679`, à la prise de vue), dont un `JSON.stringify` des cadres d'indices.

### 7.2 Par image dessinée, dans `view.ts`

Écritures `dataset` sur le canevas à chaque `stage()` :

| Ligne | Attribut | Gardée ? | Remarque |
|---|---|---|---|
| `view.ts:508` | `consoleScreens` | non | recalcule `consoleKey(world)`, déjà calculée pour la signature de session |
| `view.ts:527` | `suspension` | non | 4 `toFixed` + `map` + `join` |
| `view.ts:606` | `viewMode` | non | **seul attribut par image lu par une règle CSS** (`style.css:91`, viseur du robot) |
| `view.ts:629-634` | `projection`, `projectionMode`, `projectionWidth`, `projectionSnap`, `projections` | non | 5 écritures |
| `view.ts:675` | `orbitDistance` | non | en vue orbitale |
| `view.ts:682` | `viewTransition` | non | pendant et après une transition |
| `view.ts:414`, `:443`, `:552` | `roomMask`, `opticReasons`, `contactShadows` | **oui** | modèle à suivre |
| `view.ts:438` | `debugLayers` | non | débogage seulement |

Réécrire un attribut `data-*` avec la même valeur ne change pas le rendu, mais le navigateur peut tout de même notifier la mutation et réévaluer les sélecteurs d'attribut qui en dépendent. Effet réel sur le style : NON MESURÉ. La garde coûte une comparaison de chaînes ; elle rend ces écritures cohérentes avec `expose()`.

### 7.3 Sur changement de l'éditeur

| Panneau | Clé de comparaison | Reconstruction | Site |
|---|---|---|---|
| Objet | `JSON.stringify(entity)` | `replaceChildren` du panneau entier ; conservé tant qu'un champ a le focus | `object-panel.ts:982-1050` (`:1041`) |
| Arbre de scène | `JSON.stringify` des champs de **toutes** les entités | `replaceChildren` de l'arbre + `scrollIntoView` | `scene-tree.ts:262-301` (`:284`, `:296`, `:300`) |
| Réglages niveau (ouvert) | `JSON.stringify([current, room])` — **la salle entière** — + `updateCount(room)` (contrôles du niveau) | `replaceChildren` de l'onglet | `level-dialog.ts:176-196` |
| Éclairage | clé puis reconstruction complète | `replaceChildren` | `lighting-panel.ts:204-229` (`:221`) |

- Les clés évitent la reconstruction quand rien n'a changé : c'est correct. Mais **un changement d'un champ reconstruit tout le panneau**, et la sérialisation de la salle entière se paie à chaque notification, y compris pendant un glissement.
- **Aperçus de glissement** (`sandbox-editor.ts:716-730`) : `edit.select`, `ghost` et `gizmo` à chaque `pointermove`, sans regroupement par image. Une souris à 125 Hz ou plus produit plusieurs mises à jour par image rendue.
- `roomCentre` (`sandbox-editor.ts:286-289`) : `flatMap` puis `Math.min(...xs)` à chaque appel.
- Coût de ces reconstructions sur une grande salle : NON MESURÉ. Elles ne touchent que l'édition, jamais le jeu.

## 8. CSS mort ou redondant

**Mort** (aucune référence dans `*.ts` / `*.html`) :

| Sélecteur | Ligne (`style.css`) |
|---|---|
| `.optic-reasons` | 33-34 |
| `.settings-preview`, `.settings-preview canvas` (×2) | 305-306 |
| `.edit-quick` | 342 |
| `.visual-secret-previews`, `.visual-secret` | 376-380 |
| `.chamfer` (dans une liste de sélecteurs) | 512 |
| `.studio-pick` | 666-667 |

**Redondant.**

- **`output { position: absolute; … }`** (`style.css:24`) est une règle globale sur la balise : **10 règles** la défont ensuite par `position: static`. Une classe (`.status-line`) sur le seul `<output>` concerné supprimerait les dix annulations.
- **21 redéclarations de `[hidden]`** et **14 `!important`**, dont `.model-dialog [hidden] { display: none !important }` et `.model-dialog-check { display: flex !important }` (`model-dialog.css:5-6`) : symptôme de règles `display` trop générales qui écrasent l'attribut `hidden`. Une seule règle de base `[hidden] { display: none !important }` les remplace.
- **Sélecteurs déclarés plusieurs fois** : `.studio-top` ×3, et ×2 pour `.studio-title h1`, `.studio-shell[data-mode="edit"] [data-hud]`, `.studio-floating`, `.studio-center`, `.studio-actions`, `.step-dial`, `.catalog-groups ul`, `.catalog-groups button`.
- `#91dbce` écrit 5 fois en dur à côté de `var(--accent)`.

Gain en octets du retrait du CSS mort : de l'ordre de quelques centaines d'octets sur 50 Ko ; l'intérêt est la lisibilité, pas le poids.

## 9. Effets coûteux

| Effet | Présence | Permanent en jeu ? |
|---|---|---|
| `backdrop-filter` | **aucune** | — |
| `will-change` | **aucune** | — |
| `transition`, `animation`, `@keyframes` dans `style.css` et `apps/*.css` | **aucune** | — |
| `filter: drop-shadow(0 0 2px #000)` sur `.photo-frame` (`style.css:350`) | 1 | **oui, en vue robot** : élément de la taille de la vue, au-dessus du canevas. Coût de composition NON MESURÉ |
| `box-shadow` statiques (`style.css:111`, `301`, `305`, `310`, `473`, `619`, `704`, `718`) | 8 | `.photo-slot` (`:111`) en vue robot ; les autres dans l'éditeur. Jamais animées |
| `clip-path` (chanfreins des panneaux de mise au point) | statique | pendant qu'un panneau est ouvert |
| `perspective` / `preserve-3d` (cube de vue) | éditeur | non |
| `:has()` — `main:has(.studio-shell)` (`style.css:223`), `button:has(> .icon)` (`style.css:737`) | 2 | évalués partout ; coût NON MESURÉ. **Compatibilité** : `:has()` n'est actif par défaut dans Firefox qu'à partir de la version 121 ; Firefox ESR 115, dernière version pour Windows 7 et 8, l'ignore. Sur ces postes, le Lab garde la largeur et les marges du Player et les boutons à icône perdent leur alignement. Non vérifié en navigateur |
| Animations de démarrage (`index.html:43-47`) | 4 ponctuelles + `agiBootTwinkle 1.8s infinite` | **non** : seulement tant que l'écran de démarrage est affiché |
| `box-shadow: 0 0 0 100vmax` sur la carte compacte (`index.html:21`) | 1 | non : pendant le chargement compact |

**Conclusion.** L'interface respecte déjà la consigne « pas d'animations CSS coûteuses ni de flous permanents ». Le seul point à traiter est le `drop-shadow` du cadre photo : un contour sombre doublé (`outline` + `box-shadow` intérieur, ou deux bordures) donne la même lisibilité sans filtre. À vérifier visuellement : le cadre doit rester lisible sur fond clair comme sur fond sombre (règle « ne jamais retirer un indice »).

`prefers-reduced-motion` : pris en compte pour le fondu des transmissions (`index.html:80`) et pour le logo en JavaScript (`boot-screen.ts:63`). Comme `src/` n'a ni transition ni animation, rien d'autre n'est à couvrir. Le réglage interne `reducedAnimations()` (`layout.ts:46-58`) est mis en cache ; `soundEnabled()` (`layout.ts:28-36`) lit `localStorage` à chaque appel, mais seulement à chaque son (`sound-player.ts:63`).

## 10. Complexité, navigation, lisibilité, accessibilité

**Acquis.**

- Canevas focalisable (`session.ts:315`), libellé (`view.ts:233`), contour de focus (`style.css:23`).
- `<dialog>` natif : piège de focus, Échap et retour du focus fournis par le navigateur pour les fenêtres modales.
- Onglets de « Réglages niveau » complets au clavier (`level-dialog.ts:82-119`).
- Boutons des panneaux de mise au point ≥ 44 px ; classe `.visually-hidden` disponible.
- Attributs ARIA présents dans les modules principaux : `sandbox-editor.ts` 31, `studio-shell.ts` 26, `floor-plan-markup.ts` 17, `studio-markup.ts` 12, `object-panel.ts` 11, `robot-view-hud.ts` 11, `focus-widgets.ts` 10.

**À corriger.**

- **Onglets de la coquille du Lab** sans clavier (§ 5.4).
- **Ligne d'état en région vivante** (`<output data-status role="status">`, `layout.ts:96`) : réécrite à chaque changement d'état, donc annoncée à chaque fois par un lecteur d'écran. Fréquence réelle des changements en jeu : NON MESURÉ. À vérifier avant de décider (`aria-live="off"` pour les informations de position, annonce réservée aux événements).
- **Focus dans les panneaux de mise au point** : montré par un remplissage ambre parce que `clip-path` coupe les contours. Lisible, mais différent du reste de l'interface ; à documenter comme convention.
- **Fenêtres non modales** (Éclairage, panneau de mise au point) : pas de piège de focus natif ; le retour du focus est manuel dans un cas (`interaction-focus.ts:55`), absent dans l'autre.
- **Complexité du Lab** : `object-panel.ts` porte 56 affectations d'écouteurs et `floor-plan-dialog.ts` 29 dans un seul module chacun ; « Réglages niveau » couvre au moins les trois quarts de la page. Ce sont les deux écrans à simplifier en priorité si une refonte est décidée.
- **Mesures cachées mais calculées** : le HUD de mesures est alimenté toutes les 500 ms même masqué (§ 7.1).
- **Raccourcis** : trois gestionnaires `keydown` globaux en édition, sans table commune ni aide générée à partir d'elle ; l'Aide est un texte écrit à la main, en double (§ 5.2).

## 11. Résolution de l'interface et échelle 3D

- Le canevas est dimensionné en CSS : `canvas { display: block; width: 100%; height: 100%; }` (`style.css:22`).
- Le tampon de rendu est réglé par `renderer.setSize(width, height, false)` (`view.ts:454`) : le troisième argument `false` laisse le style intact. Le facteur vaut `min(échelle du profil, 1920 / largeur, 1080 / hauteur)` (`view.ts:446-455`).
- La taille de l'hôte est mise en cache par un `ResizeObserver` (`view.ts:318-324`) : **aucune lecture de mise en page pendant le dessin**.
- Le rendu principal n'appelle pas `setPixelRatio` (rapport 1) et crée son contexte sans anticrénelage (`renderer-pool.ts:45`).
- Les aperçus (`model-preview.ts:24`, `thumbnails.ts:46`) ont leurs propres moteurs de rendu, avec `antialias: true` et `preserveDrawingBuffer: true` : coût mémoire de ces contextes supplémentaires NON MESURÉ (hors du champ de cet audit, voir l'audit des ressources).

**Conclusion.** Le texte et les contrôles HTML restent à la résolution native de l'écran quel que soit le profil (Éco à 0,65 compris). Seul ce qui est dessiné **dans** le canevas suit l'échelle 3D : écrans de console en jeu, étiquettes 3D. Le panneau de mise au point repeint l'écran de console dans son propre canevas 2D, donc net. Rien à corriger ; à protéger par un test (le canevas garde sa taille CSS quand l'échelle change).

## 12. Recommandations classées

Gain et coût sont des estimations de lecture ; **aucun gain n'est mesuré**. Chaque correction touchant la boucle de jeu doit être accompagnée d'une mesure avant/après (temps de script par passe au repos, scène de référence) avant d'être déclarée acquise.

### 12.1 Corrections sûres et locales (L16-A)

| N° | Correction | Site | Gain attendu | Risque | Coût |
|---|---|---|---|---|---|
| U1 | Ne calculer les diagnostics `expose()` que si l'image est dessinée ou si `world.revision` a changé | `session.ts:684-756` | 23 constructions de chaînes en moins par passe au repos (NON MESURÉ) | faible ; les tests e2e lisent ces attributs : garder la mise à jour au changement | faible |
| U2 | Mettre `interactables()` en cache par `world.revision` (et position du robot) ; une seule évaluation partagée par `targets()` et `affordance()` | `session.ts:752`, `interaction-focus.ts:137-150`, `world.ts:1127-1179` | une à deux boucles sur toutes les entités en moins par passe (NON MESURÉ) | moyen : la clé de cache doit couvrir tout ce qui change la portée | moyen |
| U3 | Garder les 10 écritures `dataset` de `stage()` (même modèle que `:414`) ; réutiliser la `consoleKey` de la session | `view.ts:508,527,606,629-634,675,682` | moins de mutations d'attributs par image (NON MESURÉ) | très faible | faible |
| U4 | Comparer les champs du HUD robot au lieu de `JSON.stringify` ; appeler `photoFrame()` une fois | `robot-view-hud.ts:209-213`, `session.ts:731,748` | une sérialisation en moins par passe | très faible | faible |
| U5 | Regrouper `sync` par image (un seul `requestAnimationFrame` en attente), comparer avant d'écrire, passer un signal aux 4 écouteurs | `editor-camera-bar.ts:100-111,161-166` | fin de la fuite d'écouteurs ; moins d'écritures de style en édition | très faible | faible |
| U6 | Remplacer `filter: drop-shadow` du cadre photo par un double contour | `style.css:350` | suppression du seul filtre permanent en vue robot (NON MESURÉ) | faible ; contrôle visuel de lisibilité obligatoire | faible |
| U7 | Supprimer le CSS mort | `style.css:33-34,305-306,342,376-380,512,666-667` | lisibilité | très faible (recherche stricte faite) | très faible |
| U8 | Remplacer `output { position: absolute }` par une classe ; une règle `[hidden]` de base | `style.css:24` + 10 annulations + 21 `[hidden]` | 30 règles en moins, 14 `!important` à revoir | faible ; contrôle visuel du Player et du Lab | faible |
| U9 | Ne pas alimenter le HUD de mesures ni la trace du Lab quand ils sont masqués | `session.ts:762-776`, `lab.ts:386` | `readMetrics()` évité toutes les 500 ms hors diagnostic | moyen : `expose` de `drawCalls`/`triangles` sert aux tests et au gouverneur — séparer lecture et affichage | faible |
| U10 | Regrouper les aperçus de glissement par image | `sandbox-editor.ts:716-730` | une mise à jour par image au lieu d'une par `pointermove` | faible | faible |
| U11 | Retirer l'écouteur `visibilitychange` à la fin du démarrage ; signal sur `lab.ts:220,228` | `boot-screen.ts:137`, `lab.ts:220,228` | propreté | très faible | très faible |
| U12 | Corriger la valeur de repli de `--accent` | `style.css:493` | cohérence | nul | très faible |
| U14 | Remplacer les deux `:has()` par une classe posée à la construction (`main.is-studio`, `button.has-icon`) | `style.css:223,737` | mise en page correcte du Lab sur Firefox ESR 115 (anciens PC) | très faible | très faible |
| U13 | Navigation au clavier des onglets de la coquille (réutiliser la logique de `level-dialog.ts:82-119`) | `studio-shell.ts:105-107,178-185` | accessibilité | faible | faible |

**État au 2026-12-03.** U1, U2 et U4 sont appliqués et mesurés ([11 § 9](11-benchmarks.md)) : script au repos −23 à −29 % par ces seuls caches, −32 à −36 % avec le sommeil de la boucle ([ADR 0052](../adr/0052-sommeil-de-la-boucle-au-repos.md)). U1 a pris une autre forme que prévu : les valeurs écrites sont gardées en mémoire et les textes de nombres ne sont reconstruits que si un nombre change, ce qui ne retarde aucun attribut attendu par les tests. U2 : la clé est la révision du monde **et** la position du robot — la révision seule était fausse (voyage entre salles). U3 était déjà en place dans `view.ts`. U9 : fait pour l'estimation des textures seulement (elle parcourait la scène à chaque lecture) ; le reste de `readMetrics()` est inchangé. 

| N° | État | Ce qui a été fait ou pourquoi non |
|---|---|---|
| U5 | **Fait, testé** | Une seule mise à jour par image pour la barre de caméra ; un style ou un curseur n'est écrit que s'il change ; les quatre écouteurs posés sur la scène partent avec la barre (signal). Gain NON MESURÉ (édition seulement). |
| U7 | **Fait** | 13 règles sans aucun usage retirées, revérifiées par recherche de chaque classe dans `src/` et `index.html` (`.optic-reasons`, `.settings-preview`, `.visual-secret*`, `.studio-pick`, `.edit-help`, `.edit-quick`). Les classes composées à l'exécution (`focus-…`, `photo-slot-…`, `data-hide-…`) sont vivantes et gardées. |
| U11 | **Fait en partie** | Les deux écouteurs que le Lab posait sur l'élément de page (qui survit au Lab) partent avec lui. L'écouteur `visibilitychange` de l'écran de démarrage reste : cet écran est monté une fois et sert à chaque chargement de salle, ce n'est pas une fuite. |
| U12 | **Fait** | Repli de `--accent` aligné sur la valeur du thème. |
| U13 | **Fait, testé** | Onglets Catalogue / Arborescence : un seul arrêt de tabulation, flèches, Début et Fin ; les flèches ne bougent pas la caméra. |
| U14 | **Fait, testé** | `main.is-studio` posé par la coquille (retiré quand le Lab se démonte) ; chaque bouton à icône porte `has-icon`. La règle `:has()` reste en second pour un bouton qui serait oublié, et le test échoue si les deux ensembles diffèrent. Firefox ESR 115 lui-même : NON TESTÉ (pas de Firefox ici). |
| R7 | **Fait, testé** | Le profil s'appelle « Qualité · 30 FPS » dans le Lab et le Player, et dans les guides (docs/11, 25, 27, 28, 30, 33). L'identifiant `fluid` des données et des préférences enregistrées ne change pas : aucune migration. |
| U6 | Non appliqué | Gain NON MESURÉ, et le cadre photo est une indication fonctionnelle (ce que la photo garde) : pas de changement visuel sans mesure qui le justifie. |
| U8 | Non appliqué | 26 éléments `output` dans une dizaine de panneaux dépendent de la règle de base ou de ses annulations ; aucun gain mesurable, contrôle visuel de chaque panneau nécessaire. Nettoyage à faire avec la refonte R2/R3. |
| U10 | Non appliqué | L'image n'est dessinée qu'à 20 ou 30 par seconde et les aperçus ne font que poser un état : gain NON MESURÉ, et le dernier mouvement devrait être rejoué avant le relâchement. |

Test : `tests/e2e/interface.spec.ts`.

### 12.2 Refontes à décider (L16-B)

| N° | Refonte | Sites | Gain attendu | Risque | Coût |
|---|---|---|---|---|---|
| R1 | Jetons de style à la racine (couleurs de surface, **un seul** `--selected`, 3 rayons, 5 tailles de texte) et remplacement des valeurs en dur | `style.css`, `apps/*.css` | cohérence visuelle, feuille plus courte | moyen : changements visibles, à valider écran par écran | moyen à élevé |
| R2 | Un module unique Aide + Réglages pour le Player et le Lab | `layout.ts:76-113`, `studio-shell.ts:73-102,187-198` | fin de la double maintenance | faible | moyen |
| R3 | Assistants communs `ui/dom.ts`, `ui/dialog.ts`, `ui/tabs.ts`, `ui/fields.ts` (§ 13) | 8 copies de `el`, 9 ouvertures de fenêtre | moins de code, comportement uniforme | moyen : beaucoup de fichiers touchés ; à faire module par module | moyen |
| R4 | Bus de l'éditeur avec motif de changement (sélection / entité / salle) et mise à jour ciblée des panneaux | `sandbox-editor.ts:291-293`, `object-panel.ts:982-1050`, `scene-tree.ts:262-301`, `level-dialog.ts:176-196`, `lighting-panel.ts:204-229` | fin des `JSON.stringify` de salle entière et des reconstructions complètes | élevé : cœur de l'éditeur | élevé |
| R5 | Scinder `style.css` : base + Player d'un côté, éditeur chargé avec le Lab | `style.css` | CSS initial du Player réduit (NON MESURÉ) | moyen : ordre de cascade | moyen |
| R6 | Table unique des raccourcis, source de l'Aide et des trois `keydown` | `session.ts:792`, `sandbox-editor.ts:859`, `studio-tools.ts:124` | priorité explicite, aide toujours à jour | moyen | moyen |
| R7 | Renommer le profil « Fluidité » (décision commune avec docs/32 M6 et docs/38 E5) | `layout.ts:86`, `studio-shell.ts:86`, `lighting-panel.ts:91,95`, `studio-markup.ts:59` | vocabulaire cohérent | faible ; les tests qui lisent le libellé sont à adapter | faible |
| R8 | Politique de la région vivante de la ligne d'état | `layout.ts:96` | lecteur d'écran moins bavard | moyen : à valider avec un lecteur d'écran | faible |
| R9 | Découper `object-panel.ts` et `floor-plan-dialog.ts` par section | `object-panel.ts`, `floor-plan-dialog.ts` | maintenance | moyen | élevé |

**État au 2026-12-03 (R2, R3).** Mesure : `git diff --shortstat -- src` et taille des fichiers de `dist/assets` avant et après, même machine.

| N° | État | Ce qui a été fait ou pourquoi non |
|---|---|---|
| R2 | **Fait, testé** pour les réglages | Le choix du profil et les quatre préférences du joueur (mesures, sons, animations réduites, résolution adaptative) ont un seul balisage et un seul câblage (`profileField`, `preferenceFields`, `wirePreferences`, `src/apps/layout.ts`), utilisés par le Player et le Lab. L'aide partageait déjà son texte (`controlsHelp`) ; le Lab garde ses lignes propres (chargement de la scène suivante, aide de l'édition). |
| R3 | **Fait en partie, testé** | `src/apps/dom.ts` (créé par un lot précédent) remplace les cinq dernières copies identiques de `el` (`focus-panels`, `lighting-panel`, `floor-plan-dialog`, `object-panel`, `uv-dialog`) et deux copies de `field`. Le pas au clavier des onglets est une fonction commune (`tabStep`), utilisée par les réglages du niveau et le panneau de gauche. Restent deux assistants différents par nature (`robot-view-hud` écrit du balisage, `model-dialog` pose des attributs). |
| R3, `ui/dialog.ts` | Non fait | Les neuf ouvertures sont un appel à `showModal()` : Échap et le retour du focus sont déjà ceux du navigateur. Un assistant n'enlèverait aucun code. |
| R3, `ui/fields.ts` | Non fait | `range`, `slider`, `checkbox` existent en un exemplaire chacun, avec des signatures propres à leur panneau : rien de dupliqué à réunir. |

Résultat : 9 fichiers, 53 lignes ajoutées, 82 retirées ; paquets 1 836 038 → 1 834 362 octets (−1 676, −0,09 %), dont `lab` −1 214 ; `session` +29 et `index` +31 (les préférences communes y vivent). Aucun gain de temps visé ni mesuré : c'est une fin de double maintenance. Comportement vérifié par la suite navigateur complète (réglages du Player et du Lab, onglets, panneaux).

**Ordre conseillé.** U1 à U4 d'abord (boucle de jeu, mesure avant/après), puis U5, U6, U10 (éditeur et vue robot), puis U14 (compatibilité des anciens navigateurs), U7, U8, U11, U12 (nettoyage sans effet visible), U13, U9. R2 et R3 peuvent suivre sans décision de design ; R1, R4 et R5 demandent un accord préalable.

## 13. Composants communs proposés (sans framework)

Proposition minimale : quatre petits modules sans dépendance, sous `src/apps/ui/`, et un bloc de variables CSS. Chacun remplace du code existant ; aucun n'est créé vide.

| Module | Contenu | Remplace |
|---|---|---|
| `ui/dom.ts` | `el(tag, props?, ...enfants)`, `button(libellé, action, options?)`, `setText(nœud, texte)` et `setHidden(nœud, valeur)` qui comparent avant d'écrire | 8 copies de `el`/`element`, 4 assistants de bouton, les gardes écrites à la main |
| `ui/dialog.ts` | `openDialog(dialog, { modal, retour })` : `showModal()` ou `show()`, Échap, retour du focus à l'élément d'origine, nettoyage par signal | 9 mises en œuvre (§ 5.1) |
| `ui/tabs.ts` | `tabs(liste, panneaux)` : rôles ARIA, flèches, `tabindex` tournant — extrait de `level-dialog.ts:82-119` | les deux mises en œuvre d'onglets |
| `ui/fields.ts` | `field`, `range`, `select`, `checkbox`, et **une** saisie différée (`debounce`) | `hint`, `range`, `slider`, `select`, les deux minuteries 200/250 ms |
| `ui/settings.ts` | balisage et câblage d'Aide et de Réglages | `layout.ts:76-113`, `studio-shell.ts:73-102,187-198` |

Variables CSS à ajouter à `:root` (noms indicatifs, valeurs = celles déjà dominantes) :

```css
:root {
  --surface-0: #10181d;  --surface-1: #132129;  --surface-2: #172832;
  --line: #32434c;       --line-strong: #3d535e;
  --text: #fff;          --muted: #b8c7d1;
  --accent: #91dbce;     --selected: #d7a464;   --warn: #e6c15a;  --error: #ff9b8f;
  --radius-s: 4px;       --radius-m: 6px;       --radius-l: 8px;
  --text-xs: .78rem;     --text-s: .85rem;      --text-m: 1rem;   --text-l: 1.15rem;
}
```

**Règles d'usage.** Pas de framework, pas de DOM virtuel, pas de dépendance. Les assistants restent de simples fonctions ; la mise à jour ciblée (R4) se fait en gardant des références aux nœuds, pas en comparant des arbres. Toute écriture répétée passe par un assistant qui compare avant d'écrire.

## 14. Tests et mesures à prévoir pour L16

- **Mesure de référence manquante** : temps de script par passe de rendu au repos (image non dessinée), Player, scène de référence, profil Éco. Sans elle, U1 à U4 restent « implémentés », pas « qualifiés ».
- Test unitaire : `expose()` et les écritures de `stage()` n'écrivent pas quand la valeur est inchangée (compteur de mutations avec `MutationObserver` en test navigateur).
- Test navigateur : la taille CSS du canevas et la taille des textes HTML ne changent pas quand l'échelle 3D passe de 1 à 0,65.
- Test navigateur : onglets de la coquille utilisables au clavier (U13).
- Contrôle visuel : cadre photo lisible sur fond clair et sombre après U6 ; captures avant/après pour U8 et R1.
- Non-régression : les tests e2e existants lisent `canvas.dataset.*` ; U1, U3 et U9 ne doivent retarder aucune valeur qu'ils attendent.
