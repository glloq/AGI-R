# 01b — Audit : audio, interfaces du jeu, animations, mémoire associée

Complément du [01](01-audit-existant.md) (§ 9). Base : `main` = `50e46fd`. Lecture du code ; aucun comportement de navigateur observé ici, les chiffres viennent des documents cités. **C** = constaté dans le code, **H** = hypothèse à mesurer. `session.ts` = `src/apps/session.ts`, `view.ts` = `src/rendering/view.ts`, `world.ts` = `src/runtime/world.ts`.

## 1. Audio

`src/audio/cues.ts` (choix du son, pur) et `src/audio/sound-player.ts` (`SoundPlayer`).

| Sujet | Constat | Preuve |
|---|---|---|
| Contextes | un `SoundPlayer` par session, donc un `AudioContext` par salle, créé au premier son, fermé à la sortie ; un contexte neuf par salle | `session.ts:245`, `sound-player.ts:50-57`, `:134` |
| Sons | **synthèse pure** : oscillateurs et bruit filtré ; aucun fichier, aucun décodage, aucune mémoire d'échantillons | `sound-player.ts:97`, `:112` |
| Spatialisation | aucune (ni `PannerNode` ni atténuation) ; décision de docs/engine/30 | — |
| Création de nœuds | par événement seulement, jamais par tick ni par image ; `noise()` remplit un `AudioBuffer` neuf par appel (≈ 8 640 échantillons pour un choc) ; une mélodie programme jusqu'à 24 nœuds d'un coup | `sound-player.ts:85`, `:114` |
| Limite de voix | aucune ; seule garde : le même signal n'est pas rejoué sous 120 ms | `sound-player.ts:33`, `:68` |
| Pause, onglet caché | le contexte n'est jamais suspendu | `session.ts:488-501`, `:1368` |
| Réglage muet | `localStorage` lu à chaque son | `apps/layout.ts:28-36` |

L'audio ne consomme ni téléchargement ni mémoire décodée : c'est déjà la solution la plus légère. Restes à instruire : suspendre le contexte en pause et onglet caché (**H** : coût du fil audio d'un contexte actif mais silencieux), mettre en cache le tampon de bruit, plafonner les voix avec priorité aux sons d'indice.

## 2. Interfaces du jeu

La boucle fait environ 20 passes par seconde au repos (sommeil entre deux échéances, ADR 0052). Le dessin est décidé par une signature ; les écritures DOM sont gardées par valeur (`expose`, `session.ts:507-520`).

| Élément | Cadence constatée | Preuve |
|---|---|---|
| `data-simulation-ticks` | **écriture DOM à chaque passe** | `session.ts:944` |
| autres attributs de diagnostic | calculés par passe, écrits sur changement | `session.ts:507-520` |
| ligne d'état | chaîne reconstruite par passe, écrite sur changement | `apps/session-hud.ts:43`, `session.ts:1032` |
| sous-titre d'annonce | `world.announcements()` par passe (`filter().sort().map()`, trois tableaux même sans annonce) | `session.ts:948`, `runtime/announcements.ts:81-86` |
| HUD capacités et modes | sur événement | `apps/capability-hud.ts:49-53` |
| HUD de la vue robot | objet + 25 champs par passe, DOM champ par champ sur changement | `apps/robot-view-hud.ts:205-214` |
| panneau d'interaction ouvert | `world.affordance()` par passe (`new Map` de toutes les entités) | `apps/interaction-focus.ts:142-144`, `world.ts:2191` |
| terminal | `refresh(now)` par passe **même fermé** (`new Map`) ; ouvert : `engine.view()` complet par passe pour comparer une révision | `apps/terminal-ui.ts:557`, `:303` |
| HUD de métriques | toutes les 500 ms, deux écritures non gardées même HUD masqué | `session.ts:1046`, `:1049` |
| progression du jeu | toutes les 500 ms : instantané de **toutes les salles** puis `JSON.stringify`, puis `textContent` non gardé | `player.ts:152-169`, `:297-300`, `journey.ts:133-145` |

- **Lectures de mise en page forcées** : aucune dans le chemin par image (un `ResizeObserver` met la taille en cache, `view.ts:417-423`). Exception : le terminal lit `scrollHeight` à chaque lettre pendant la frappe automatique, 70 fois par seconde (`terminal-ui.ts:246`).
- **Minuteries et observateurs** : aucun `setInterval` côté jeu ; un seul observateur.
- **Écouteurs** : tous sous `AbortController`, sauf `host.addEventListener('pointerdown', …, { capture: true })` (`terminal-ui.ts:494`), jamais retiré alors que `host` est la scène persistante du jeu : la fermeture retient la session libérée de chaque salle à terminal. **Fuite constatée (C), ampleur non mesurée.**
- **Journal de rejeu** : alimenté à chaque tick jusqu'à 20 000 entrées (`session.ts:240`, `:785`) alors que son lecteur `recording()` (`:1267`) n'a aucun appelant dans `src`, `tests` ni `tools`.
- **CSS** : ni `backdrop-filter` ni `will-change` ; trois animations bornées (démarrage, curseur et attente du terminal), coupées par `prefers-reduced-motion`. Effets statiques dont le coût de composition n'est pas mesuré : `filter: drop-shadow` sur le cadre photo et chaque glyphe de capacité (`style.css:380`, `:1160`, `:1175`), `text-shadow` sur tout le texte du terminal (`:924`).
- **Textures de canvas** : écran de console 256 × 176 repeint sur changement de clé (`rendering/console/screen.ts:32-41`) ; un visage à clignement repeint et redessine deux images toutes les 4 s par console allumée, au repos compris (`runtime/console-screen.ts:10`, `:64`) ; diapositives 512² sur changement.

## 3. Animations

Principe en place, à conserver : **la logique est instantanée au tick, le mouvement est dessiné en présentation.** `AnimationEngine` n'a ni horloge ni minuterie et sort tôt sans lecteur actif (`runtime/animation/engine.ts:314-350`) ; le lieur visuel sort tôt si la révision du moteur n'a pas changé (`rendering/animation/binder.ts:190-242`).

| Élément | Mécanisme | Coût constaté |
|---|---|---|
| Portes | interpolation `smoothstep` côté vue (`rendering/door-motion.ts:24-56`) | image seulement pendant le mouvement ; 13 portes : 1,95 µs par image (docs/engine/28) |
| Tapis roulants | décalage de l'UV d'un quad (`rendering/animation/belt.ts:72`) | **`changes++` à chaque tick tant qu'un tapis tourne** (`world.ts:1629`) : toute la scène est redessinée à 20 img/s, même tapis hors champ |
| Caméras balayantes | cône (`rendering/animation/view-cone.ts:31`) | idem (`world.ts:1643`) |
| Ascenseurs | cinématique par tick, position recopiée sans interpolation | idem pendant le mouvement |
| Voyants | horloge commune à 1 Hz, échange de matériau sur changement (`content/light-language.ts:43`) | sur changement |
| Modèles importés | `ModelRig`, seul usage d'`AnimationMixer`, avancé à la main (`rendering/imported-model.ts:238-357`) | un clip en boucle garde la scène en redessin continu (docs/engine/27 § 4.1) |
| Robot | poses analytiques (`rendering/robot-lowpoly.ts:257-331`), humeurs sur l'horloge murale (`runtime/robot-mood.ts`) | en attente : une respiration de 3 s toutes les 10 s, regards toutes les 8 à 15 s ; images par minute **non mesurées** (docs/36) |
| Suspension | 7 ressorts sur `performance.now()` | redessine tant qu'ils bougent |

Matrices : aucun `matrixAutoUpdate = false` dans `src` ; Three.js recompose la matrice locale de chaque objet à chaque image dessinée (coût non mesuré, **H** : faible).

**Constat structurant (C)** : une salle où un tapis, une caméra ou un clip tourne en boucle ne connaît jamais le repos, et paie le remplissage plein écran à chaque échéance pour quelques pixels qui changent. C'est le poste où la contrainte « salle fermée, caméra souvent fixe » n'est pas encore exploitée (fiches T-05 et T-44).

## 4. Calculs permanents remplaçables par une mise à jour sur changement (C)

| # | Où | Aujourd'hui | Sur changement de |
|---|---|---|---|
| 1 | `player.ts:297-300` | instantané + JSON de toute la campagne toutes les 500 ms | révision du monde, ou événement de progression |
| 2 | `session.ts:944` | attribut écrit à chaque passe | hors diagnostic : jamais |
| 3 | `terminal-ui.ts:557`, `:303` | `new Map` et vue complète par passe | révision exposée par le moteur du terminal |
| 4 | `runtime/announcements.ts:81-86` | liste triée par passe | début ou fin d'une annonce |
| 5 | `view.ts:1566-1573` | clé d'écran par console et par passe | démarrage, clignement, parole |
| 6 | `interaction-focus.ts:144`, `world.ts:2191` | `Map` de toutes les entités par passe | révision du monde |
| 7 | `session.ts:1046`, `:1049` | écritures non gardées, HUD masqué compris | valeur |
| 8 | `session.ts:785` | journal sans lecteur | à ne tenir que si un enregistrement est demandé |
| 9 | `terminal-ui.ts:494` | écouteur jamais retiré | signal d'abandon de la session |
| 10 | `world.ts:1629`, `:1643` | tapis et caméras forcent un redessin à chaque tick | fiche T-44 (révision de présentation distincte) |

Aucun de ces points n'est chiffré : ils sont regroupés dans le lot X-IDLE du [backlog](05-backlog-experimentation.md), avec la boucle au repos de la page du jeu pour banc (`tools/engine-audit/idle-loop.mjs` ne mesure aujourd'hui que le Studio).

## 5. Déjà en place, déjà écarté

**En place** : rendu sur signature, sommeil de la boucle, HUD écrits sur changement, écran de console repeint sur clé, sorties anticipées du moteur d'animation, `ResizeObserver`, `AbortController`, terminal chargé à la demande, points U1, U2, U4, U5, U7, U12 à U14 de docs/engine/10.

**Écarté** : arrêt complet de la boucle au repos (ADR 0052) ; U6, U8, U10 (docs/engine/10 et 17, faute de gain mesurable) ; tampons typés pour l'animation (docs/39 § 12, 500 valeurs animées tiennent 20 img/s) ; spatialisation audio (docs/engine/30).

**Mesures existantes** : script au repos 6,5 à 7,7 ms par seconde et 23 à 36 réveils par seconde après l'ADR 0052 (docs/engine/11 § 9) ; 500 valeurs animées : 200,7 µs et 91,1 ko par image (docs/39 § 12) ; terminal : 1,8 à 3,4 µs par pas (docs/47 § 10). Aucune ne porte sur un GPU intégré réel.
