# 39 — Atelier d'animation, de séquences et de cinématiques (lots AN-00 à AN-16)

Date : 2026-12-03 ; fenêtre du mode réorganisée le 2026-12-04 (§ 10 à 10.4, [ADR 0070](adr/0070-espace-de-travail-animer.md)). Contrats en vigueur que ce document précise sans les remplacer : [03 Performance](03-performance.md), [10 Mécanismes](10-mecanismes.md), [14 Chargement adaptatif](14-adaptive-loading.md), [15 Objectifs du bac à sable](15-sandbox-objectives.md), [35 Signaux en crans et nombres](35-signaux-crans-et-nombres.md), [37 Modèles importés](37-modeles-importes.md). Décision : [ADR 0062](adr/0062-atelier-animation.md). Guide d'auteur : [40 Guide des animations](40-guide-animations.md).

État : **implémenté et testé** (unitaire, intégration, navigateur en rendu logiciel). **Rien n'est qualifié sur matériel** : ce conteneur n'a ni carte graphique ni ancien PC. Les mesures du § 12 disent pour chacune d'où elle vient.

Un auteur anime les objets d'un niveau dans AGI-R Lab (mode « Animer ») : clés, comportements prêts à l'emploi, convoyeurs, séquences reliées aux signaux, cinématiques. Tout est donnée JSON de la salle (schéma v25). Le jeu, le Studio et l'aperçu lisent ces données avec **le même moteur**.

## 1. Où y accéder

| Action | Où |
|---|---|
| Animer un objet, poser des clés, régler un comportement | Studio en édition (« Éditer »), bouton « Animer » de la barre du haut ; le bouton n'existe pas pendant que le niveau joue |
| Créer une animation pour un usage précis (ambiance, mécanisme, séquence, cinématique, robot) | Mode « Animer » → bibliothèque, à gauche → « + » de l'usage |
| Faire agir R-01 | Mode « Animer » → onglet « Robot » |
| Relier une animation à un bouton, une plaque, un capteur | Onglet « Logique » du panneau « Animer », ou les blocs « Animation », « État d'animation », « Valeur d'animation » du catalogue |
| Poser un convoyeur qui transporte | Catalogue → « Convoyeur » |
| Régler une cinématique (caméras, verrou des commandes, passage) | Mode « Animer » → bibliothèque → « Caméras », réglages de l'animation → « Cinématique » |
| Voir les scènes de référence | Lab → catalogue → ANIM-01 à ANIM-07 |
| Mesurer | `npm run bench:anim`, scène ANIM-06, onglet « Diagnostic » |

## 2. Audit de l'existant (lot AN-00)

Ce qui existait avant le chantier, et ce qu'il en a été fait. Rien n'a été dupliqué : l'atelier ajoute un moteur de lecture et un éditeur, et se branche sur le reste.

| Besoin | Existant avant | Décision |
|---|---|---|
| Temps | Tick fixe de 30 Hz (`core/clock.ts`), `World.step` | **Réutilisé.** Le moteur d'animation n'a ni horloge ni minuteur : il avance au tick du monde |
| Rendu | Rendu à la demande, 20 images par seconde, 30 au plus (`apps/session.ts`, docs/03) | **Réutilisé.** Le lieur visuel dit si une valeur a changé ; sinon aucune image n'est dessinée |
| Signaux | Graphe de signaux oui/non et nombres (`runtime/signals.ts`, docs/35), traits des mécanismes | **Réutilisé.** Un contrôleur d'animation est un mécanisme ordinaire, avec des entrées et une sortie |
| Mouvements simulés | Portes, plateformes, coulisses, chariots, ascenseurs (`runtime/world.ts`, `elevators.ts`) | **Conservés.** Une animation ne remplace pas un mécanisme : le registre refuse `motion.offset` sur un objet qui en a un |
| Séquence d'activations | Mécanisme `sequence` (ordre d'appuis, `runtime/sequence.ts`) | **Conservé**, sans rapport : il valide un ordre, il ne joue rien dans le temps |
| Hiérarchie | Lien `parent` entre entités, arbre de scène (`content/hierarchy.ts`) | **Réutilisé** pour entraîner les enfants d'un objet animé (visuel) |
| Modèles articulés | Mécanisme `articulated`, pièces et clips GLB, `ModelRig` (docs/37) | **Réutilisé.** La propriété `model.part` pilote une pièce ou un clip du modèle |
| Humeurs de R-01 | `runtime/robot-mood.ts` (docs/36) | **Réutilisé** par l'événement `react` |
| Sons | `audio/cues.ts` | **Réutilisé** par l'événement `sound` (liste fermée) |
| Capacités du robot | Chenilles, cou, lampe, saut, pince (`tracked-drive.ts`, `gripper.ts`…) | **Réutilisées.** Une piste « robot » passe par elles : rien ne téléporte R-01 |
| Caméra | Une caméra de jeu (`orbit-camera.ts`) | **Conservée, unique.** Les caméras virtuelles sont des données ; la cinématique pose la caméra du jeu |
| Lumières et ombres | `rendering/room-lights.ts`, budget de lumières, politiques d'ombre (docs/38) | **Réutilisé.** Intensité et couleur animées ne redessinent pas les ombres ; `light.on` passe par la simulation |
| Lots statiques | Regroupement des décors fixes (`content/static-entity.ts`, `level-manifest.ts`) | **Étendu** : un décor animé sort du lot |
| Sauvegarde | Instantané du monde (`runtime/world-snapshot.ts`), points de reprise | **Étendu** : état des lecteurs et des convoyeurs |
| Migrations | Chaîne v1 → v24 de `content/room.ts` | **Étendu** : v24 → v25 (animations), puis v25 → v26 (blocs logiques en coulisses, § 7.2) ; données optionnelles seulement |
| Éditeur | Document de salle, annuler/rétablir, sélection, poignées, inspecteur généré (`apps/sandbox-editor.ts`, `entity-fields.ts`) | **Réutilisé.** Pas de second éditeur ni de seconde scène : même document, même historique |
| Diagnostic | Contrôles de niveau (`content/level-checks.ts`), « Pourquoi ? » | **Étendu** : validation croisée et conflits d'écriture |
| Catalogue du Lab | `content/lab-catalog.ts`, objectifs (`sandbox-objectives.ts`) | **Réutilisé** pour les sept scènes de référence |
| Mesure | `tools/engine-audit` (bancs Node et navigateur) | **Étendu** : `animation-bench.test.ts` |

Ce qui n'existait pas et a été ajouté : des clés éditées dans le navigateur, un registre des propriétés animables, des comportements procéduraux, un convoyeur fonctionnel, des blocs de lecture pour le graphe de signaux, des cinématiques, et l'éditeur.

## 3. Architecture

Le découpage suit les couches du dépôt (`core ← content ← runtime ← rendering ← apps`). Aucune couche ne connaît celle qui la suit.

```mermaid
flowchart TB
  subgraph content["content/animation — données"]
    schema["schema.ts<br/>clips, pistes, caméras"]
    props["properties.ts<br/>registre des propriétés"]
    behav["behaviours.ts<br/>comportements"]
    easing["easing.ts"]
    validate["validate.ts<br/>références, conflits"]
    edit["edit.ts · presets.ts<br/>opérations pures"]
  end
  subgraph runtime["runtime/animation — simulation"]
    compile["compile.ts<br/>clips compilés"]
    engine["engine.ts<br/>un lecteur par clip"]
    conveyors["conveyors.ts"]
  end
  world["runtime/world.ts<br/>tick 30 Hz, signaux, collisions, instantané"]
  subgraph rendering["rendering/animation — image"]
    binder["binder.ts<br/>liaisons visuelles"]
    belt["belt.ts<br/>tapis"]
  end
  view["rendering/view.ts"]
  session["apps/session.ts<br/>rendu à la demande, cinématique"]
  subgraph studio["apps/animation-editor — Studio"]
    dock["index.ts · panes.ts · timeline.ts"]
    preview["preview.ts<br/>moteur d'aperçu"]
    guides["guides.ts"]
  end
  content --> compile --> engine
  engine <--> world
  conveyors <--> world
  engine --> binder --> view --> session
  belt --> view
  edit --> dock
  dock --> preview --> engine
  session --> dock
```

| Module | Rôle | Taille |
|---|---|---|
| `content/animation/schema.ts` | Schéma des clips, pistes, caméras ; limites | 203 lignes |
| `content/animation/properties.ts` | Registre typé de ce qu'une animation peut changer | 173 |
| `content/animation/behaviours.ts` | Comportements évalués depuis le temps seul | 210 |
| `content/animation/easing.ts` | Interpolations, angles | 118 |
| `content/animation/validate.ts` | Références croisées avec la salle, conflits d'écriture | 299 |
| `content/animation/edit.ts`, `presets.ts` | Opérations d'édition pures, comportements prêts à l'emploi | 671, 217 |
| `runtime/animation/compile.ts` | Clips aplatis, curseurs de clés | 367 |
| `runtime/animation/engine.ts` | Lecteurs, portes, priorités, contrôleurs, cinématique | 942 |
| `runtime/animation/conveyors.ts` | Convoyeur fonctionnel | 80 |
| `rendering/animation/binder.ts`, `belt.ts` | Écriture des valeurs sur les objets Three.js | 421, 87 |
| `apps/animation-editor/*` | Mode « Animer » (chargé à la demande) | 3 330 |

Le mode « Animer » est un morceau chargé à la demande : un joueur ne le télécharge jamais.

### 3.1 Deux domaines, deux cadences

C'est la règle qui garde le système léger.

| | Fonctionnel | Visuel |
|---|---|---|
| Ce que c'est | Ce dont une énigme peut dépendre : solide qui bouge, lumière allumée, signal, convoyeur | Ce qui ne change que l'image : rotation, échelle, émission, couleur, opacité, défilement, intensité |
| Quand | À chaque tick de simulation (30 par seconde) | Quand la vue dessine (20 images par seconde, 30 au plus) |
| Où | `runtime/animation/engine.ts`, par le monde | `rendering/animation/binder.ts`, par la vue |
| Déterministe | Oui : fonction du nombre de ticks | Oui : fonction du temps du monde |
| Dans la sauvegarde | Oui | Non (recalculé) |
| Dépend du profil graphique | **Non, jamais** | Non (les mêmes valeurs ; « animations réduites » calme les clignotements rapides) |

Un clip d'ambiance (boucle sans fin, démarrée avec le niveau, faite de pistes visuelles que rien ne commande) n'a **aucun état** : il se lit depuis le temps du monde, ne coûte rien à la simulation et n'entre pas dans la sauvegarde.

### 3.2 Ordre dans un tick

```mermaid
sequenceDiagram
  participant W as Monde (tick 30 Hz)
  participant C as Contrôleurs
  participant L as Lecteurs
  participant S as Solides
  participant G as Graphe de signaux
  W->>C: lit les signaux du tick précédent
  C->>L: démarre, arrête, met en pause, règle la vitesse
  L->>L: avance (une porte d'attente peut retenir)
  L->>S: déplace les solides si rien ne bloque
  L->>W: événements (son, humeur, autre clip, robot)
  L->>G: sorties : lumières, contrôleurs, blocs de lecture
  W->>W: ascenseurs, convoyeurs, robot, plaques et zones
```

Un contrôleur lit les signaux du tick précédent : une boucle « animation → signal → animation » avance d'un tick par tour, elle ne peut pas tourner sans fin dans un tick.

### 3.3 Chemin d'une image

```mermaid
flowchart LR
  tick["Tick du monde"] --> rev{"Une valeur<br/>a changé ?"}
  rev -- non --> idle["Aucune image<br/>data-render-state = idle"]
  rev -- oui --> bind["Lieur : écrit position,<br/>matériau, lumière"]
  bind --> draw["Une image<br/>(20/s, 30 au plus)"]
```

Le lieur garde la dernière valeur écrite de chaque propriété. Une valeur inchangée coûte une comparaison et rien d'autre. Un clip fini qui tient sa dernière pose n'écrit plus rien : le rendu revient au repos.

## 4. Données (schéma v25, puis v26)

Une salle porte un bloc optionnel `animations` :

```json
{
  "animations": {
    "clips": [{
      "id": "barriere", "label": "Barrière", "duration": 2, "loop": "none", "end": "hold",
      "tracks": [{
        "id": "leve", "type": "keys", "targets": ["barrier"], "property": "transform.rotation",
        "pivot": [-0.9, 0, 0],
        "keys": [{ "t": 0, "v": [0, 0, 0] }, { "t": 2, "v": [0, 0, 80], "ease": "ease-in-out" }]
      }]
    }],
    "cameras": []
  }
}
```

Limites, identiques dans tous les profils : 64 clips par salle, 32 pistes par clip, 256 clés par piste, 32 cibles par piste, 16 caméras, 600 s par clip, 4 niveaux de sous-séquences.

**Migration v25 → v26** : elle n'ajoute que le champ optionnel `backstage` d'une entité (§ 7.2) ; une salle v25 reste identique et ses blocs logiques restent visibles.

**Migration v24 → v25** : explicite (`content/room.ts`), elle n'ajoute que des données optionnelles. Une salle sans animation reste identique et ne crée aucun moteur d'animation (`World.animation` vaut `undefined`).

**Aucun code dans les contenus** : une piste nomme une propriété du registre, un comportement de la bibliothèque ou une action d'une liste fermée. Ni chemin de script, ni expression.

### 4.1 Réglages d'un clip

| Champ | Effet |
|---|---|
| `duration`, `delay`, `speed`, `phase` | Durée, retard du premier départ, vitesse, décalage de départ |
| `loop` : `none`, `loop`, `ping-pong` ; `repeat` | Boucle, aller-retour, nombre de passages |
| `end` : `hold`, `reset` | À la fin : garder la dernière pose, ou rendre les valeurs de la salle |
| `autoplay` | Démarre avec le niveau |
| `priority` (−10 à 10) | Deux clips sur une même propriété : le plus prioritaire gagne, puis le dernier démarré |
| `exclusive` : groupe + `interrupt`, `refuse`, `queue` | Clips qui ne jouent jamais ensemble |
| `cinematic` : `lock` (`none`, `move`, `all`), `skippable` | Verrou des commandes, passage par Entrée |
| `markers`, `folder` | Repères de la timeline, dossier de la bibliothèque |

### 4.2 Pistes

| Type | Contenu |
|---|---|
| `keys` | Clés d'une propriété sur 1 à 32 objets ; `blend: add`, `turn` (angles), `pivot`, `path: smooth`, `stagger` (décalage entre cibles) |
| `behaviour` | Un comportement de la bibliothèque et ses paramètres, entre `start` et `end` |
| `signal` | Un canal nommé (oui/non ou nombre) lu par le graphe de signaux |
| `events` | Son, humeur, lecture d'un autre clip, attente d'un signal, attente d'un clip |
| `camera` | Plans de la caméra de cinématique |
| `robot` | Actions de R-01 par ses vraies capacités |
| `sub` | Un autre clip joué dans celui-ci (vitesse, répétitions) |

Chaque piste peut être muette (`enabled: false`), en solo, verrouillée, et rangée dans un groupe.

Interpolations : `step`, `linear`, `ease-in`, `ease-out`, `ease-in-out`, `smoothstep`, `sine`, `bounce`, `elastic`. Angles : `raw` (tours complets gardés), `short`, `cw`, `ccw`, `slerp`.

## 5. Registre des propriétés

`content/animation/properties.ts` est la seule liste de ce qu'une animation peut changer. Chaque entrée dit le type, l'unité, les bornes, le contrôle d'inspecteur, le domaine, ce qu'un changement peut toucher (collisions, ombres, énigmes), la valeur neutre et pourquoi un objet la refuse. L'inspecteur du Studio est généré depuis ce registre ; `tests/animation-schema.test.ts` vérifie qu'il est fermé et cohérent (identifiants uniques, booléens sans interpolation, addition réservée aux nombres et aux vecteurs).

| Propriété | Type | Domaine | Remarque |
|---|---|---|---|
| `motion.offset` | vecteur (m) | fonctionnel sur un solide, visuel sinon | Un solide s'arrête devant le robot et le porte |
| `transform.rotation` | angles (°) | visuel | La collision ne tourne pas |
| `transform.scale` | vecteur (×) | visuel | La collision ne change pas |
| `light.on` | oui/non | fonctionnel | Capteurs de lumière et marquages révélés la suivent |
| `light.intensity` | nombre (×) | visuel | Les capteurs ne la lisent pas ; les ombres ne sont pas recalculées |
| `light.color` | couleur | visuel | |
| `material.emission` | nombre (×) | visuel | Aucune lumière ni ombre de plus |
| `material.color` | couleur | visuel | |
| `material.opacity` | nombre | visuel | Un solide reste un obstacle |
| `visible` | oui/non | visuel | Ne jamais cacher ainsi un indice nécessaire |
| `uv.offset` | vecteur 2 (tour) | visuel | Défilement de texture, aucune géométrie ne bouge |
| `model.part` | nombre 0–1 | visuel | Pièce ou clip d'un modèle importé |

Un indice dont une énigme dépend doit passer par une propriété **fonctionnelle** (`light.on`, un solide, un signal). La règle d'AGENTS.md (« ne jamais retirer un indice nécessaire ») est tenue par construction : aucun profil ne change une valeur fonctionnelle, et les valeurs visuelles sont les mêmes dans tous les profils.

## 6. Comportements

Quatorze comportements procéduraux, évalués depuis le temps seul (aucun état, aucun tirage non reproductible) :

| Famille | Comportements |
|---|---|
| Éclairage | `blink` clignotement, `pulse` pulsation, `flicker` scintillement, `neon` néon défectueux, `fade` fondu, `color-cycle` alternance de couleurs |
| Rotation | `spin` rotation continue, `swing` oscillation, `index` rotation indexée |
| Translation | `slide` va-et-vient, `steps` avance par paliers, `shake` vibration |
| Matière | `scroll` défilement, `frames` suite d'images |

Vingt et un **comportements prêts à l'emploi** (`presets.ts`) les assemblent pour l'auteur : clignotement, pulsation, scintillement, néon défectueux, chenillard, gyrophare, alternance de couleurs, montée en puissance, urgence, ventilateur, engrenages, plateau indexé, balancier, va-et-vient, vibration, porte coulissante, vérin, plateforme élévatrice, barrière levante, défilement de texture, disparition en fondu. Un préréglage crée de vraies pistes, que l'auteur peut ensuite modifier ; ce n'est pas une boîte noire.

**Classe de coût.** La vue ne se redessine qu'à la demande (20 images par seconde au plus). Chaque préréglage porte donc une classe, affichée dans le Studio par la couleur de son bouton et par son info-bulle, et **vérifiée par un test** (`tests/animation-preset-cost.test.ts` : le préréglage est appliqué à un décor et à une lampe, on compte les images qu'il demande ; la classe déclarée doit être la classe mesurée).

| Classe | Critère mesuré | Préréglages (images demandées par seconde, sur 20) |
|---|---|---|
| Économe | moins de 5 images par seconde | alternance de couleurs 1,3 ; clignotement 2,0 ; chenillard 2,5 ; néon défectueux 3,9 |
| Modéré | de 5 à 13 | scintillement 8,0 ; plateau indexé 8,5 ; vibration 12,0 |
| Continu | plus de 13 | balancier 19,3 ; pulsation 19,8 ; urgence 19,8 ; va-et-vient 19,8 ; gyrophare 20,0 ; ventilateur 20,0 ; engrenages 20,0 ; défilement de texture 20,0 |
| Ponctuel | joue une fois, 0 image après la fin | disparition en fondu 5,3 ; porte coulissante 7,8 ; barrière levante 8,3 ; vérin 8,5 ; montée en puissance 8,8 ; plateforme élévatrice 15,3 (moyennes sur la fenêtre de mesure, 4 s au moins, mouvement compris) |

Aucun préréglage ne demande de mise à jour des ombres (0 par seconde pour les 21). Ces chiffres comptent des images demandées, pas un temps de processeur graphique : voir § 12.7.

« Animations réduites » (réglage du jeu, ou préférence du système) remplace les clignotements rapides par une valeur stable. Cela ne touche que les propriétés visuelles.

## 7. Animations et logique

Trois mécanismes relient un clip au graphe de signaux. Ce sont des entités ordinaires : on les relie comme un bouton à une porte.

| Bloc | Entrées | Sortie |
|---|---|---|
| **Animation** (contrôleur) | `start`, `stop`, `reset` (front montant) ; `pause`, `enable`, `reverse` (niveau) ; `speed`, `progress` (nombres) | Oui tant que le clip joue |
| **État d'animation** | — | Oui ou non selon le réglage : en cours, terminé, en pause, en attente, en erreur, a bouclé, ou un canal oui/non du clip |
| **Valeur d'animation** | — | Un nombre selon le réglage : progression, temps, étape (repères franchis), passages, ou un canal numérique du clip |

Mode `trigger` : `start` lance le clip. Mode `follow` : le clip va vers sa fin tant que l'entrée est vraie et revient quand elle est fausse (une barrière qui suit un interrupteur). `enable` à faux arrête le clip. `progress` relié : le temps ne court plus, le nombre place la tête de lecture.

Dans un clip, une piste `events` peut **attendre** : `wait` retient le clip jusqu'à ce qu'un signal ait la valeur demandée, `wait-clip` jusqu'à la fin d'un autre clip ; un délai (`timeout`) décide ensuite de continuer ou d'arrêter. C'est ce qui fait une séquence industrielle (ANIM-04) sans une ligne de script.

Le **convoyeur** (`conveyor`) est fonctionnel : il transporte les blocs poussables et le robot à la vitesse réglée (entrées `in`, `reverse`, `speed`), et sa sortie dit si quelque chose est dessus. Son tapis est une texture qui défile de la distance simulée : un appel de dessin, aucune géométrie animée.

```mermaid
flowchart LR
  btn["Bouton, plaque,<br/>capteur, sélecteur"] -- "start / stop / pause /<br/>enable / reverse / speed / progress" --> ctrl["Bloc « Animation »<br/>(contrôleur)"]
  ctrl --> clip["Clip"]
  clip -- "solide, lumière" --> sim["Simulation"]
  clip -- "canal (piste signal)" --> val["« Valeur d'animation »"]
  clip -- "statut" --> st["« État d'animation »"]
  ctrl -- "joue : oui/non" --> out["Porte, lampe, compteur,<br/>autre contrôleur…"]
  st --> out
  val --> out
  sim -- "capteur de lumière,<br/>plaque de poids" --> btn
```

Déroulement d'une séquence (ANIM-04) : le clip attend, lance deux autres clips, attend la fin de l'un, puis conclut.

```mermaid
sequenceDiagram
  participant B as Bouton « Départ »
  participant C as Contrôleur
  participant S as Clip « séquence »
  participant G as Interrupteur de sécurité
  participant T as Clip « tapis »
  participant P as Presse, porte
  B->>C: start (front montant)
  C->>S: joue
  S->>G: wait (signal vrai ?)
  Note over S: tête de lecture retenue
  G-->>S: vrai
  S->>T: play
  S->>T: wait-clip
  T-->>S: terminé
  S->>P: clés : presse, puis porte
  S-->>C: canal « done » = vrai
```

### 7.1 Conflits

Deux pistes qui écrivent la même propriété du même objet sont départagées dans l'ordre : priorité du clip, puis dernier démarré ; une piste `add` s'ajoute au lieu de remplacer. `animationConflicts` les liste dans l'onglet « Diagnostic » avec la règle qui s'applique (même animation, priorité, ordre de départ). Ce n'est pas une erreur : l'auteur décide en connaissance de cause. Les clips d'un même groupe exclusif ne sont pas en conflit, puisqu'ils ne jouent jamais ensemble.

### 7.2 Blocs logiques : en scène ou en coulisses (schéma v26)

**Pourquoi un bloc logique est une entité de la salle.** Dans ce moteur, le graphe de signaux relie des entités : un lien va de la sortie d'une entité à une entrée d'une autre, par leurs identifiants. Une porte ET, une mémoire, un délai sont donc des entités, dessinées par le modèle « Module logique » du kit. Les trois blocs d'animation suivent la même règle plutôt que d'ouvrir un second système de câblage : même graphe, même validation, même sauvegarde, mêmes outils (signaux forcés, journal, diagnostic).

**Ce que cela coûtait.** Un bloc qui ne sert qu'à la logique était quand même dessiné en jeu : un petit boîtier au sol, sans rôle pour le joueur. Le mode « Animer » annonçait même ses contrôleurs « invisibles en jeu », ce qui était faux.

**Le réglage.** Une entité peut porter `backstage: true` (« en coulisses ») :

| | En scène (par défaut) | En coulisses |
|---|---|---|
| Simulation, signaux, sauvegarde | oui | oui, à l'identique |
| Dessiné en jeu | oui : module du kit, avec voyant d'état pour les mémoires, délais, séquences et blocs d'animation | **non** : aucun objet n'est créé dans la vue |
| Visé, inspecté, saisi par le robot | selon le mécanisme | non |
| Dans le Studio | montré | caché à l'ouverture de la salle ; l'œil de l'arborescence ou « Tout montrer » l'affiche |

Règles du schéma : seuls les mécanismes de logique pure (`and`, `or`, `xor`, `not`, `latch`, `tick-delay`, `sequence`, `signal-timer`, `sum`, `number-select`, `boolean-select`, `compare`, `to-number`, `animation`, `animation-state`, `animation-value`) peuvent être en coulisses, et l'entité n'est pas solide. Un bouton, un capteur, une lampe ne le peuvent pas : le joueur doit les voir.

**Où cela se règle.** Inspecteur d'un bloc logique → « Présence en jeu » → *En coulisses*. Les contrôleurs et blocs de lecture créés par l'onglet « Logique » du mode « Animer » naissent en coulisses. Les portes posées depuis le catalogue restent en scène tant que l'auteur ne coche pas la case : rien ne change dans les salles existantes.

**Quand garder un bloc en scène.** Quand il fait partie de l'énigme : une armoire de relais dont les voyants disent quelles mémoires sont prises, une séquence dont le joueur lit l'avancement, un module qu'il doit repérer pour comprendre ce qui commande une porte. Les portes simples (ET, OU, NON) n'ont pas de voyant : pour montrer leur sortie, on leur relie un « Voyant ».

Tests : `tests/backstage.test.ts` (schéma, migration, simulation identique, scènes ANIM) et deux tests de navigateur (le jeu ne dessine pas le bloc ; l'inspecteur le remet en scène).

## 8. Cinématiques

Une cinématique est un clip qui a un réglage `cinematic`. Pendant qu'elle joue : les commandes sont verrouillées (`move` : conduite et actions ; `all` : la caméra aussi), une piste `camera` enchaîne des plans sur des caméras virtuelles (coupe ou transition, suivi d'un objet ou du robot, orbite, champ, roulis), une piste `robot` fait agir R-01.

- **Une seule caméra de rendu.** Une caméra virtuelle est une pose ; la session la donne à la caméra du jeu. Aucune seconde vue, aucune seconde passe.
- **R-01 n'est jamais téléporté.** `goto`, `turn`, `look`, `head`, `jump`, `lamp`, `interact`, `grip` passent par ses capacités : il roule, il est bloqué par les murs, il met le temps qu'il faut. Une action impossible prend fin après son délai.
- **Passage** (touche Entrée) : seulement si la cinématique ne fait ni agir le robot ni attendre. La validation refuse `skippable` sur un clip qui attend un signal ou fait agir le robot, car le monde ne peut pas sauter l'état que ces actions produisent.
- Le passage est une action du monde (`cinematic-skip`), rejouable et déterministe comme les autres.

### 8.1 Contrôleur de caméra

```mermaid
flowchart LR
  track["Piste « camera »<br/>plans : t, caméra, transition"] --> pose["engine.cameraPose()<br/>pose interpolée au tick"]
  cams["Caméras virtuelles<br/>position, cible ou suivi,<br/>champ, roulis, orbite"] --> pose
  pose --> q{"Un plan cadre<br/>l'image ?"}
  q -- oui --> game["Caméra du jeu<br/>= pose de la cinématique"]
  q -- non --> orbit["Caméra du jeu<br/>= orbite ou vue robot"]
  game --> one["Une seule passe de rendu"]
  orbit --> one
```

La pose est calculée par la simulation (elle suit un objet ou le robot là où le monde les met) ; la session la lit quand elle dessine. La vue robot attend la fin du plan : R-01 est dessiné tant qu'une cinématique le filme.

### 8.2 Couches du robot

```mermaid
flowchart TB
  subgraph clip["Clip de cinématique"]
    rt["Piste « robot »<br/>goto, turn, look, head, jump,<br/>lamp, interact, grip, react"]
  end
  rt -- "action qui dure :<br/>porte d'attente" --> drive["engine.robotDrive()<br/>consigne gaz + direction"]
  rt -- "action immédiate" --> host["host.robot(action)"]
  drive --> world["World.drive()<br/>chenilles, collisions, pentes"]
  host --> caps["Capacités réelles :<br/>cou, lampe, saut, pince, interaction"]
  rt -- "react" --> mood["Humeur (présentation)"]
  lock["Verrou cinématique"] -. "annule les commandes du joueur" .-> world
  world --> state["État du monde<br/>(sauvegardé, rejouable)"]
  caps --> state
  mood --> view["Vue seulement"]
```

Une action qui dure (`goto`, `turn`) tient le clip à une porte : la tête de lecture attend que le robot soit arrivé. Bloqué, il abandonne après son délai et le clip continue ou s'arrête, selon `otherwise`.

## 9. Sauvegarde et rejeu

L'instantané du monde porte l'état des lecteurs (statut, tête de lecture, retard, porte tenue, ordre de départ) et des convoyeurs. Il est absent quand tout est au repos. Les clips d'ambiance n'y sont pas : ils se recalculent depuis le temps. `tests/animation-engine.test.ts` et `tests/animation-scenes.test.ts` vérifient qu'un monde restauré au milieu d'un clip finit dans le même état qu'un monde qui n'a pas été interrompu. Un solide animé est normalement là où ses clips le mettent : sa place se déduit des têtes de lecture. Il peut pourtant en être tenu à l'écart. C'est le cas quand un arrêt, un saut de tête de lecture ou une interruption lui demande de bouger alors que le robot ou un autre obstacle est en travers, et qu'aucun clip en lecture ne peut être retenu à la place. Sa place est alors sauvegardée (`held`, facultatif) : sinon le rechargement le mettrait dans l'obstacle et refuserait la sauvegarde. `tests/animation-chaos.test.ts` tire des salles et des commandes au hasard (300 graines de 600 pas en chasse) et vérifie qu'une partie relue de sa sauvegarde continue à l'identique.

## 10. Mode « Animer » du Studio

Pas de second éditeur : le mode réorganise la fenêtre du Studio en **espace de travail d'animation**, sur le **même document** et le **même historique** (annuler/rétablir) que le reste du Studio. Le bouton « Animer » n'est offert qu'en édition ; pendant que le niveau joue, la barre du haut ne garde que « Éditer ».

```
┌──────────────┬───────────────────────────────┬──────────────────┐
│ Bibliothèque │ Aperçu (vue 3D réduite)       │ Réglages de      │
│ par usage    │ + choix de la vue             │ l'animation      │
│              ├───────────────────────────────┴──────────────────┤
│ Caméras      │ Lecture · onglets · poses                        │
│ Aides        │ Comportements │ Timeline │ Robot │ Logique │ Diag│
│ Réutiliser   │ Ligne d'état                  budget du niveau   │
└──────────────┴──────────────────────────────────────────────────┘
```

Ce qui disparaît dans le mode : l'onglet « Catalogue » du volet de gauche et l'inspecteur d'objet du Lab à droite (il ne reste à droite que les réglages d'animation). On pose et on règle les objets en quittant le mode ; l'arborescence reste accessible pour sélectionner.

| Zone | Contenu |
|---|---|
| Bibliothèque (gauche, toute la hauteur) | Animations **par usage** (§ 10.1), caméras (avec un avertissement quand une caméra est hors de la salle), aides visuelles et éclairage de la vue, import/export `agi-r-animations` |
| Aperçu (haut, centre) | La vue d'édition, réduite, avec son **choix de vue** (§ 10.2) |
| Réglages (haut, droite) | Champs générés depuis le registre des propriétés et la définition des comportements ; dans l'ordre : clé ou plan choisi, piste (comportement et paramètres d'abord, organisation en dernier), objet sélectionné, animation |
| Barre de lecture | Choix de l'animation, nouvelle animation (vide, sans usage imposé), lecture, pause, arrêt, tick suivant, début et fin, tête de lecture en secondes, vitesse de l'aperçu, repli du panneau |
| Barre d'édition | Les cinq onglets, « Auto », « Poser une clé », abandon de la pose, aperçu isolé ou synchronisé (bouton à bascule) |
| Comportements | Les 21 préréglages par famille, colorés selon leur classe de coût (§ 6), grisés avec la raison quand l'objet sélectionné ne les accepte pas ; un choix « nouvelle animation » ou « animation ouverte » ; à côté, les **réglages** du comportement qui vient d'être appliqué, la boucle et « Démarre avec le niveau » |
| Timeline | Canvas 2D : pistes, clés, repères ; marque de conflit sur les pistes qui écrivent la même propriété ; sélection multiple, déplacement, copier-coller, duplication, inversion, étirement ; muet, solo, verrou, groupes. À l'ouverture d'une animation, l'échelle se cale sur sa durée |
| Robot | Les actions de R-01 dans l'animation ouverte (§ 10.3) |
| Logique | Les règles de l'animation en phrases, celles de l'atelier « Automatiser », avec le lien qui y mène (lot AT-20, [docs/44 § 19](44-critique-automatiser.md)) ; « Démarre avec le niveau », création et liaison des contrôleurs et des blocs de lecture (Démarrer, Arrêter, Remettre au début ; les autres entrées sous « Autres commandes ») ; signaux forcés |
| Diagnostic | État des clips, remarques, conflits, compteurs (pas simulés et au repos, évaluations, visuels écrits ou inchangés), signaux forcés, journal borné et filtrable |
| Ligne d'état | Sous le panneau, sur toute sa largeur : ce que le dernier geste a fait et ce qu'il reste à faire ; à droite, le **budget du niveau** (images par seconde que ses animations demandent une fois lancé) |

**Partage de la hauteur.** Le panneau du bas prend 60 % de la hauteur disponible sous la barre du haut (réglable de 30 à 78 % par sa poignée, mémorisé), l'aperçu le reste, jamais moins de 200 px. Tailles mesurées dans Chromium : à 1440 × 900, bibliothèque 260 × 815, aperçu 804 × 320, réglages 320 × 320, panneau 1136 × 489 ; à 1366 × 768, aperçu 730 × 248, panneau 1062 × 381 ; à 1024 × 600, bibliothèque repliée, aperçu 654 × 200, panneau 986 × 261. La page ne défile à aucune de ces tailles.

### 10.1 Animations par usage

La bibliothèque range les animations en cinq groupes. L'usage n'est **pas enregistré** : il se lit dans ce que l'animation contient et dans ce qui la démarre (`content/animation/usage.ts`), donc il n'est jamais faux et aucune salle n'a besoin de migration. Première règle qui convient :

| Usage | Règle | « + » crée |
|---|---|---|
| Cinématiques | Une piste « Caméra », ou un verrou des commandes sans piste « Robot » | 4 s, déplacement verrouillé, passable ; une piste « Caméra » sur la première caméra de la salle (créée depuis la vue s'il n'y en a pas) |
| Robot | Une piste « Robot » (même avec un verrou des commandes) | 4 s, une piste « Robot » avec une première réaction ; ouvre l'onglet « Robot » |
| Séquences | Une piste d'événements, de signal ou de sous-animation | 4 s, une piste d'événements avec un premier son ; ouvre la timeline |
| Mécanismes | Ne démarre pas avec le niveau, ou est commandée par un bloc « Animation » ou par une autre animation | Une animation vide qui attend ; ouvre « Comportements » |
| Ambiance | Tout le reste : démarre seule avec le niveau | Une animation vide, en boucle, démarrée avec le niveau ; ouvre « Comportements » |

Une animation change donc de groupe d'elle-même : décocher « Démarre avec le niveau » sur une ambiance en fait un mécanisme. Un comportement appliqué pendant qu'une animation **vide** est ouverte va dans celle-ci (elle prend la durée et la boucle du préréglage) : « + Ambiance », un objet, un comportement, et l'ambiance existe.

### 10.2 Vues de l'aperçu

L'aperçu est petit : il montre ce que l'animation anime plutôt que toute la salle. Un sélecteur dans son coin choisit la vue ; « Recadrer » la replace.

| Vue | Ce qu'elle montre |
|---|---|
| Cadrer l'animation (par défaut) | La boîte de tout ce que l'animation ouverte déplace : ses cibles, là où ses clés et ses comportements les emmènent (échantillonnés), les points où va le robot (`animation-editor/framing.ts`) |
| Dessus | La même boîte, vue d'en haut : trajets, convoyeurs, déplacements du robot |
| Libre | La vue reste où l'auteur la place |
| Caméra de l'animation | L'image que verra le joueur (piste « Caméra ») ; chaque caméra de la salle est aussi proposée |
| Robot | La vue suit la doublure du robot pendant la lecture |

Ces vues utilisent la **caméra de l'éditeur** : pas de second rendu, pas de seconde fenêtre WebGL. Le cadrage est posé une fois, quand la vue, l'animation ouverte ou son contenu change ; l'auteur peut ensuite tourner et zoomer. La cadence de rendu ne change pas. En quittant le mode, la vue d'édition retrouve la place qu'elle avait.

### 10.3 Volet « Robot »

Tout ce que fait R-01 dans l'animation ouverte, dans l'ordre, chaque action avec ses réglages à côté d'elle. Les données sont celles de la piste « Robot » : la timeline et les réglages de droite montrent les mêmes actions.

- **Palette** : aller à un point, se tourner, regarder, tête, sauter, lampe, actionner, saisir, réagir. Un clic place l'action à la tête de lecture ; la piste « Robot » est créée si l'animation n'en a pas.
- **Aller à un point** : la destination se saisit, ou se prend d'un clic au « Centre de la vue » ou sur l'« Objet sélectionné ».
- **Dans la vue** (2026-12-07) : à côté de ces boutons, « Dans la vue » arme la prise ; le clic suivant dans la vue donne la destination : le sol sous le pointeur, ou le pied de l'objet touché (murs et plafonds coupés par la caméra traversés, comme pour « Viser »). Une étape d'historique ; le clic ne choisit aucun objet. Échap ou le bouton à nouveau : annulé. Quitter le volet ou le mode arrête la prise.
- **Trajet dans la vue** (2026-12-07, `guides.ts`) : avec l'aide « Trajectoires », la vue trace en mauve le trajet de R‑01 dans l'animation ouverte : de son départ supposé (le départ de la salle, sauf réglage ci-dessous) à chaque destination « Aller à », dans l'ordre de la piste, avec un piquet et une croix au sol à chaque destination, une flèche pour chaque « Se tourner » et une ligne de visée pour chaque « Regarder ». C'est la ligne droite que suit la doublure de l'aperçu, pas le vrai chemin (« Tester » le montre). Une piste « Robot » désactivée n'est pas tracée.
- **Caps dans la vue** (2026-12-07, `routeMarks`) : chaque « Se tourner » est une flèche de 60 cm au sol, là où R‑01 se tient à ce point du trajet (la destination d'avant, sinon le départ), vers son cap (0° : vers −Z ; 90° : vers −X, comme en jeu). Sa pointe se prend comme une destination et tourne la flèche vers le pointeur, par 5° (Ctrl : 1°) ; le relâcher écrit le cap (une étape), Échap le rend. Une flèche qui tombe sur un piquet passe devant lui. Mesure (SwiftShader, 6 actions, 200 mouvements) : 0,051 ms en moyenne, 0,2 ms p95, 0,5 ms max par mouvement ; non qualifié sur matériel.
- **Regards dans la vue** (2026-12-07) : chaque « Regarder » est une ligne de visée de 1,5 m tirée de l'œil de R‑01 (34 cm au-dessus du sol au repos ; les actions « Tête » d'avant le montent ou le baissent de 2 cm par cran, entre −10 et +12 cm, comme le monde, sans vérifier le plafond), là où il se tient sur son trajet, selon son cap du moment, puis tournée par le regard tel que le monde le prend (±90° de côté, ±45° en hauteur, `clampAim`). Le cap du moment : 0° au départ (comme la doublure), le sens de la marche après chaque destination, le cap demandé après un « Se tourner ». **Viser** (bouton de l'action) : la ligne suit le pointeur dans la vue sans rien écrire ; un clic tourne la tête vers ce point (objet touché, sinon sol), une étape ; un point hors de portée est dit et la tête s'arrête au bout de sa course ; Échap annule. Mesure du survol armé (SwiftShader, 6 actions, 200 mouvements) : 0,19 ms en moyenne, 0,4 ms p95, 2,5 ms max ; non qualifié sur matériel.
- **Objet d'« Actionner » pris dans la vue** (2026-12-07) : sur chaque « Actionner », « Dans la vue » arme la même prise ; le clic suivant choisit l'objet touché s'il s'actionne (port `interactive` de son type), une étape. Le sol, un mur ou un objet qui ne s'actionne pas sont refusés avec un message, sans rien écrire ; Échap annule.
- **Portée de « Actionner »** (2026-12-07) : dans la vue, chaque « Actionner » est un trait de l'œil de R‑01, là où il se tient sur son trajet, à l'objet : vert à portée (0,85 m, comme `findInteractables` du monde), rouge au‑delà. Le diagnostic le dit aussi (`out-of-reach`, § 10.5). Les obstacles entre l'œil et l'objet ne sont pas vérifiés.
- **Trajet barré** (2026-12-07, `content/animation/robot-route-check.ts`) : le jeu mène R‑01 droit à sa destination (`robotGoal`) ; un « Aller à » dont la ligne droite traverse un solide fixe (boîte solide, sans forme ni mécanisme, vue par le robot, entre une marche — 7 cm — et sa hauteur — 38 cm —, que ni une animation ni une réaction ne déplace) l'arrête contre lui jusqu'à la fin de sa patience. Dans la vue, la jambe est mauve jusqu'à l'endroit où R‑01 touche l'obstacle (boîte grossie de son rayon, 20 cm), rouge au‑delà, avec une croix rouge à cet endroit. Ne comptent pas : l'obstacle contre lequel il se tient au départ de la jambe (il s'en détourne), l'objet pris comme destination (« Objet sélectionné », il s'arrête contre lui) et un contact à moins de 9 cm de la destination (le jeu la tient pour atteinte à 10 cm). Le diagnostic le dit (`route-blocked`, § 10.5) avec « Contourner ».
- **Trajet enregistré en pilotant** (2026-12-07, `content/animation/robot-recording.ts`) : pendant le test du niveau, « ● Enregistrer le trajet » (barre de test du Diagnostic) donne le clavier à la vue ; tant que l'enregistrement tourne, le bouton compte les secondes et les mètres depuis le début de l'enregistrement, ou depuis la dernière relance du niveau ; R‑01 se pilote comme en jeu (ZQSD ou flèches), avec ses vraies collisions. Dix fois par seconde, l'atelier lit la simulation (temps, position, cap), sans rien dessiner de plus ; la session signale chaque action du joueur appliquée par le monde, avec son résultat (`onAction`). « ■ Arrêter et écrire » revient à l'édition et écrit le trajet dans l'animation ouverte au début du test, à la tête de lecture, en une étape (Ctrl+Z) :
  - un « Aller à » vers le point de départ de l'enregistrement s'il est à plus de 10 cm de l'endroit où la piste met R‑01 à cet instant ;
  - chaque passage en mouvement est réduit à quelques destinations. Une destination est gardée là où le trajet s'écarte de plus de 12 cm de la ligne droite, ou là où la ligne droite toucherait un solide fixe (même règle que « Trajet barré », 4 cm à l'intérieur du corps, puisque R‑01 a pu frôler un mur) ;
  - les actions sur place que le monde a acceptées (Actionner, pince, lampe, saut, tête). Chacune est écrite là où R‑01 se trouvait : une destination est gardée à cet endroit, même en pleine course, et un « Se tourner » est ajouté avant si R‑01 faisait face ailleurs que dans la direction d'arrivée. Plusieurs crans de tête dans le même sens forment une seule action. Une action refusée par le monde n'est pas écrite ;
  - un « Se tourner » si R‑01 finit tourné de 12° ou plus par rapport à sa direction d'arrivée.

  Un « Aller à » retient l'animation jusqu'à l'arrivée : le temps passé à rouler ne compte donc pas. Les actions sont placées au temps où R‑01 attendait avant elles, puis 0,05 s plus tard l'une après l'autre. Un enregistrement survit à une relance du niveau (« Recommencer », « Depuis le départ supposé ») : il écoute la nouvelle session, et les actions sur place d'avant la relance sont oubliées avec le trajet d'avant. Les actions de la piste placées après la tête de lecture sont décalées d'autant, et l'animation est allongée si besoin. Si le trajet dépasse la place qui reste sur la piste (32 actions), la tolérance est doublée, jusqu'à quatre fois ; au-delà, l'écriture est refusée et le message le dit. Revenir à l'édition autrement abandonne l'enregistrement, et le message le dit. Un niveau relancé pendant l'enregistrement repart de là. Au plus 10 minutes d'enregistrement.
- **Départ supposé** (2026-12-07, salle v54, `content/animation/robot-start.ts`) : une animation lancée par un signal (un bouton à l'autre bout de la salle, une séquence) ne trouve pas R‑01 au départ de la salle. L'auteur peut lui donner, dans le volet, un départ supposé : X, Z et cap saisis, le « Point visé » au centre de la vue, ou « Devant l'objet » (devant l'objet sélectionné, du côté du départ de la salle, tourné vers lui : là où R‑01 se tient pour l'actionner). Chaque réglage est une étape d'historique ; « Celui de la salle » le retire. Il est écrit dans l'animation (`robotFrom: { at: [x, z], heading }`, cap par défaut 0°) et lu par tout l'atelier par la même fonction `robotStartOf` : le trajet dessiné et ses caps, les regards, la portée d'« Actionner », le trajet barré et « Contourner » (§ 10.5), la destination par défaut d'un nouvel « Aller à », le départ de l'enregistrement (« Aller à » vers le départ ajouté s'il en est à plus de 10 cm). À l'inverse, un enregistrement dans une animation qui ne démarre pas au lancement du niveau, sans départ réglé et sans « Aller à » ni « Se tourner » avant la tête de lecture, règle le départ supposé là où il a commencé (point et cap, dans la même étape) au lieu d'ajouter un « Aller à » depuis le départ de la salle (`recordedStart`) et la doublure de l'aperçu (qui y revient à l'arrêt). **Le jeu ne le lit pas** : en jeu, R‑01 part toujours de là où il se trouve, et « Tester » montre le vrai trajet. Pour voir ce vrai trajet depuis ce départ, la barre de test a « Depuis le départ supposé » (2026-12-07) : le niveau est relancé avec R‑01 posé là, à son cap (`World.placeRobot`, appliqué par la session avant l'instantané initial du journal de rejeu, donc rejouable ; refusé une fois que le temps a tourné) ; la salle n'est pas modifiée et « Recommencer » repart du départ de la salle. L'animation se lance alors comme en jeu, ou en forçant son signal. Sans départ réglé, une animation qui ne démarre pas au lancement du niveau le dit dans le volet.
- **Destinations glissées dans la vue** (2026-12-07) : tant que le volet est affiché, le survol du piquet ou de la croix d'une destination (à 12 pixels près) la désigne ; un appui la prend et la glisse sur le sol, au centimètre. Le trajet suit le pointeur sans rien écrire (`draftRoute` du plan de travail) ; le relâcher écrit la destination (une étape, l'action choisie) ; Échap pendant le glisser la rend. Un appui ailleurs tourne la caméra, comme avant. Piste verrouillée ou désactivée, aide « Trajectoires » coupée : rien à prendre. Mesure (SwiftShader, 1366 × 768, 6 destinations, 200 mouvements) : 0,045 ms en moyenne, 0,1 ms p95, 0,4 ms max de JavaScript par mouvement ; non qualifié sur matériel.
- **Commandes du joueur** : libres, déplacement verrouillé, ou tout verrouillé pendant que l'animation joue. Une animation qui fait agir le robot ne peut pas être passée (§ 8), le volet ne le propose pas.
- Sans animation ouverte : « Nouvelle animation du robot ».

Limites inchangées : une piste « Robot » par animation, 32 actions au plus ; le départ supposé est une hypothèse de l'auteur, rien ne vérifie qu'une animation lancée par un signal trouve bien R‑01 là ; dans l'aperçu une doublure va droit à ses points, « Tester » montre le vrai trajet. Le trajet est tracé à 3 cm au-dessus du niveau 0, comme l'anneau de la doublure : sur un sol surélevé, il passe dessous.

### 10.4 Une page à part pour les animations : les voies possibles

Demande du concepteur : comment disposer d'une page propre à la gestion des animations. Cinq voies, de la moins à la plus coûteuse ; le détail et le choix sont dans l'[ADR 0070](adr/0070-espace-de-travail-animer.md).

| Voie | Ce que c'est | État |
|---|---|---|
| A. Espace de travail dans le Lab | La fenêtre du Studio réorganisée (ce paragraphe 10) : même page, même moteur, même historique | **Fait** |
| B. Adresse directe | Un lien (`?page=sandbox&scene=…&atelier=animer`) qui ouvre le Lab directement dans l'atelier, et une entrée dans le menu d'accueil | **Fait** (2026-12-06) : `atelier=animer`, `meshs`, `automatiser`, `terminaux` ou `construire` ; un nom inconnu est signalé dans la ligne d'état du Studio. Pas de menu d'accueil à part : le Lab est la page d'accueil, et le README donne les liens |
| C. Fenêtre détachée | La timeline et les réglages dans une seconde fenêtre du navigateur (second écran), l'aperçu restant dans le Lab ; les deux se parlent par messages | Non fait ; moyen |
| D. Page autonome | Une page `?page=animations` avec son propre moteur et sa propre vue, qui échange la salle avec le Lab comme « Plan 2D et fichiers » | Non fait ; lourd, second contexte WebGL |
| E. Bibliothèque hors salle | Une page qui gère des fichiers `agi-r-animations` réutilisables, sans salle ouverte : classer, renommer, prévisualiser sur un objet témoin | Non fait ; moyen, complémentaire |

**Aperçu non destructif.** L'aperçu est une seconde instance du moteur du jeu (`AnimationEngine` en mode `preview`) qui rejoue le document édité. Il n'écrit rien dans la salle : quitter le mode ou arrêter la lecture rend chaque objet à sa pose. Deux modes : *isolé* (le clip ouvert seul) et *synchronisé* (tous les clips du niveau). L'aperçu avance sur la boucle de la session ; il n'a pas de minuteur et ne dépasse pas la cadence de rendu.

```mermaid
flowchart TB
  doc["Document de la salle<br/>(annuler / rétablir)"] -- "à chaque modification" --> prev["Moteur d'aperçu<br/>AnimationEngine (preview)"]
  loop["Boucle de la session<br/>(pas de minuteur propre)"] -- "ticks entiers" --> prev
  prev --> binder["Lieur visuel du jeu"]
  binder -- "écrit sur les objets<br/>de la vue d'édition" --> view["Vue d'édition"]
  stop["Arrêt, sortie du mode"] --> restore["Lieur : rend chaque objet<br/>à la pose de la salle"]
  restore --> view
  prev -. "n'écrit jamais" .-> doc
```

**Capture de pose.** (Sans mode « Enregistrer » depuis le 2026-12-22 : une animation ouverte suffit.) Déplacer, tourner ou redimensionner un objet dans la vue règle une pose en attente à la tête de lecture. Les **trois anneaux** de l'outil « Tourner » règlent la rotation X, Y et Z de la pose par le pas du réglage « Rotation » (Maj : sens inverse), sans tourner la salle ; « Poser une clé » ou le ◆ de la piste l'écrit (ou « Auto », désactivée par défaut) ; sans pose en attente, « Poser une clé » écrit la pose actuelle.

**« Tester »** replie le panneau en une barre pour que le jeu prenne la fenêtre (2026-12-06) ; son bouton de repli le déplie sur le vrai jeu, chaque nouveau test repartant replié : état des clips, pause, tick suivant, ralenti et accéléré, signaux forcés (marqués, retirés en quittant), journal. La fenêtre se réorganise pour le jeu : la vue sur toute la largeur, le panneau dessous, plafonné à 34 % de la hauteur ; la bibliothèque, les réglages et le choix de vue sont retirés, et la barre du haut n'offre que « Éditer », qui ramène à l'atelier.

**Aides visuelles** (trajectoires, pivots, poses fantômes, caméras) : tracées dans la vue d'édition seulement, jamais dans le jeu.

**Modifier pendant la lecture.** Changer un réglage reconstruit l'aperçu depuis le document ; si l'aperçu jouait, il reprend au même instant avec la nouvelle valeur.

**Éclairage de la vue.** La vue d'édition a trois éclairages (« Lumière de travail », « Lampes allumées », « Comme au départ »), réglables depuis les aides visuelles. Sous la lumière de travail, une lampe éteinte ne montre rien : appliquer un comportement à une lampe fait donc passer la vue en « Lampes allumées », et la ligne d'état le dit. Ce réglage ne change que la vue d'édition.

**Démarrage et déclencheur.** Relier l'entrée « Démarrer » d'un contrôleur à une source décoche « Démarre avec le niveau » dans le même pas d'historique : sans cela l'animation jouerait déjà et le déclencheur ne se verrait pas.

**Budget du niveau.** À chaque changement du document, le niveau est rejoué sans être affiché (`rendering/animation/demand.ts` : le vrai monde et le vrai lieur visuel sur des objets de substitution) et l'on compte les images que ses animations demandent : pendant les 4 premières secondes, puis une fois finis les mouvements ponctuels qui démarrent avec lui. La ligne d'état affiche la seconde valeur, avec la couleur des classes de coût (§ 6). Les animations qui attendent un signal ne comptent pas : c'est le coût du niveau laissé seul. Coût de cette mesure elle-même, relevé sous Node sur la machine de développement (médiane de 5 passages) : 2 à 10 ms pour les six scènes ANIM, 14, 20 et 41 ms pour le banc de charge à 10, 100 et 500 animations ; elle part 300 ms après le dernier changement, hors de l'image en cours. Non mesuré dans un navigateur ni sur matériel ancien.

**Conflits.** Une piste qui écrit une propriété qu'une autre écrit aussi porte un « ! » sur sa tête ; l'info-bulle dit qui d'autre écrit et quelle règle départage, le clic ouvre le diagnostic.

**Un comportement de plus dans l'animation ouverte.** Par défaut un préréglage crée sa propre animation. Le choix « L'animation ouverte » en fait des pistes de plus : il démarre, boucle et s'arrête avec elle ; la durée s'allonge si ses clés en ont besoin.

**Ouverture.** Une salle sans animation ouvre le mode sur « Comportements » ; sinon sur l'onglet utilisé la dernière fois (Timeline par défaut).

**Fenêtres étroites.** Sous 1 100 px de large, la bibliothèque se replie en entrant dans le mode (elle se rouvre d'un bouton). La hauteur disponible est mesurée sous la barre du haut du Studio, qui passe sur deux lignes à 1 366 px de large et moins, et suivie quand cette barre change de hauteur : le panneau se termine toujours dans la fenêtre. Sous 760 px de panneau, les boutons « début » et « fin » disparaissent (touches Début et Fin), « Poser une clé » se réduit à son icône et l'aimantation perd son libellé : les deux barres et les outils de la timeline tiennent chacun sur une ligne aux quatre tailles testées. Sous 900 px de large, la grille est abandonnée et les zones s'empilent (disposition de secours, non testée en navigateur).

![Mode « Animer » dans une fenêtre de 1024 × 600](assets/animer/taille-1024x600.jpg)

### 10.5 Finitions : conseils, courbe d'interpolation, confirmation sur place (lot AN-17)

Rien ici ne change les données d'une salle ni le moteur de jeu.

**Conseils du diagnostic** (`src/content/animation/advice.ts`, fonctions pures). Ce sont les cas silencieux : la salle est valide, elle s'enregistre et se joue, mais elle ne fait pas ce que l'auteur croit. Chaque remarque est une phrase d'auteur suivie du geste qui la règle.

| Remarque | Quand | Geste proposé |
|---|---|---|
| `nothing-played` | Aucune piste, ou toutes désactivées | « Ouvrir » (timeline) |
| `never-starts` | Ni « Démarre avec le niveau », ni contrôleur, ni autre animation qui la lance (événement « Lancer », sous-séquence) | « Démarrer avec le niveau » (une étape d'annulation) ou « La relier à un signal » (volet Logique) |
| `no-start-wire` | Un contrôleur, mais aucun fil sur « Démarrer » ni sur « Avancement » | « Relier « Démarrer » » ou « Démarrer avec le niveau » |
| `solid-turn` | Une piste active de rotation ou d'échelle vise un objet solide | « Ouvrir la piste » ; le texte dit d'animer le « Déplacement » (simulé) pour ouvrir un passage |
| `solid-hidden` | Une clé « Visible » éteinte, ou une clé d'opacité à 0,05 ou moins, sur un objet solide | « Ouvrir la piste » |
| `gesture-cut` | Sur une piste Robot, un geste de R‑01, ou une réaction autre que « surprise », commence avant la fin du geste précédent : il le coupe. Pas de remarque si « Aller à » ou « Tourner » s'intercale, car ils retiennent la piste (docs/36 § 12.7) | « Ouvrir la piste » ; le texte donne l'instant où le geste finirait |
| `out-of-reach` | Sur une piste Robot, un « Actionner » vise un objet plus loin de l'œil de R‑01 que sa portée (0,85 m), là où son trajet le mène à cet instant (le départ, puis chaque destination « Aller à » dans l'ordre des temps). Le jeu refuserait l'action. Une destination posée sur l'objet lui-même (au centimètre, « Objet sélectionné ») compte comme atteinte : le robot s'arrête contre lui. Calculé dans `content/animation/advice.ts` avec la portée et la hauteur d'œil que l'éditeur lui passe (`robotDimensions`). Le cap et la place de départ supposés sont ceux du début du niveau (point de départ de la salle, cap 0°) : pour une animation lancée plus tard, R‑01 part d'où il se trouve ; sans elles (lecture du câblage), pas de remarque (2026-12-07) | **« Approcher »** : un « Aller à » sur l'objet (au centimètre), à mi-chemin entre l'action d'avant (ou 0 s) et « Actionner », une étape ; refusé si « Actionner » est à 0 s ou sans place avant lui, ou si la piste est pleine (`content/animation/robot-approach.ts`). « Ouvrir la piste » ; le texte donne l'instant, la distance et la portée |
| `route-blocked` | Sur une piste Robot, un « Aller à » mène R‑01 tout droit à travers un solide fixe (§ 10.3, « Trajet barré ») : il s'y arrêtera et attendra la fin de sa patience. Une destination dans l'obstacle est dite comme telle. Chaque jambe part de la destination d'avant, dans l'ordre des temps, depuis le départ supposé de l'animation (§ 10.3, sinon celui de la salle) ; solides à mécanisme et objets animés ignorés (ils bougent) ; sans les mesures du robot (lecture du câblage), pas de remarque (2026-12-07) | **« Contourner »** : jusqu'à 4 « Aller à » de passage, répartis dans le temps avant l'action barrée (qui garde son instant), une étape ; chemin cherché sur une grille de 10 cm dans une fenêtre de 3 m autour de la jambe (A*, obstacles grossis du rayon et de 8 cm de marge, coins non coupés), puis raccourci tant que la ligne droite reste libre. Refusé si le trajet est déjà libre, la destination dans l'obstacle (« Déplacez la destination »), aucun passage trouvé, trop de passages, la piste pleine ou pas de place avant l'action. « Ouvrir la piste » |
| `start-inside` | Le départ supposé de R‑01 (§ 10.3) est dans un solide fixe (son corps le chevauche de plus de 9 cm, même règle d'obstacles que `route-blocked`) : le trajet et les remarques partent d'un point où il ne peut pas être. Seulement si l'animation a une piste Robot et que les mesures du robot sont connues (2026-12-07) | **« Devant l'objet »** : le départ devant ce solide, du côté du départ de la salle, tourné vers lui (`frontOf`, comme le bouton du volet), une étape. « Ouvrir la piste » |

Règles : une animation sans piste active n'est pas en plus signalée comme « jamais lancée » (une chose à la fois) ; un bloc qui ne fait que lire une animation ne la lance pas ; « Arrêter » seul ne la lance pas ; une piste désactivée ne produit aucune remarque de solide. Les six scènes de référence n'en produisent aucune (testé).

Où elles se lisent : en tête du volet Diagnostic (« À corriger ou à savoir »), en édition comme pendant le test (sans boutons pendant le test) ; leur nombre sur l'onglet Diagnostic, quel que soit le volet affiché ; pour une piste, sous sa description dans l'inspecteur, là où elle se règle. Le compte de l'onglet est calculé une fois par version du document.

**État d'une animation en mots d'auteur.** `describe()` du moteur donne, en plus de sa phrase, ce qui est attendu par son objet (`awaited` : signal, animation, action du robot, délai, file). `conditionRemarks` en fait une remarque avec les noms de la salle et ce qui débloque (« attend « Bouton vert » (actionnez-le, ou forcez ce signal) ») ; pour une animation en erreur, la raison vient de la dernière ligne d'échec du journal (départ refusé par le groupe, délai d'attente dépassé, action du robot refusée). Le journal nomme les animations par leur nom et les actions par leur libellé (`noteText`).

**Courbe d'interpolation** (`easingPath` dans `easing.ts`, `ease-field.ts`). À côté du choix « Arrivée à cette clé » (clé de propriété, clé de signal numérique, plan de caméra), un dessin de 46 × 26 px : le temps va à droite, la valeur monte, deux traits fins marquent le départ et l'arrivée, si bien qu'un dépassement (« Élastique ») se lit au-dessus du trait d'arrivée. « Palier » est tracé en deux segments droits. Le dessin suit la liste dès qu'elle change.

**Courbes d'une piste de clés** (2026-12-07, `runtime/animation/track-curves.ts`, `setKeyComponent` dans `content/animation/edit.ts`). Dans l'inspecteur d'une piste de clés numérique (intensité, émission, opacité, pièce articulée) ou vectorielle (déplacement, rotation, échelle, défilement), un graphe de 72 px de haut montre chaque nombre de la valeur sur la durée de l'animation :
- **Tracé** : la valeur telle que le moteur la joue (`trackValueAt` : arrivées, sens de rotation, trajectoire lissée). Un « Palier » est tracé droit. L'échelle couvre les valeurs avec une marge (au moins ±5 pas autour d'une courbe plate).
- **Couleurs** : X rouge, Y vert, Z bleu ; une valeur seule en ocre. La légende montre un axe seul (utile quand des courbes plates se superposent : le point du dessus, Z, l'emporte sinon).
- **Points de clé** : chaque clé est un point sur chaque courbe. Le glisser vers le haut ou le bas règle ce nombre de la clé, au pas de la propriété (Ctrl : au dixième), dans ses bornes, et la courbe suit le pointeur. La valeur est écrite au relâcher (une étape) ; la clé est alors choisie et la tête de lecture va à son instant. Échap pendant le glisser rend la valeur.
- **Clavier** : ↑ ↓ d'un pas, ← → passent à la clé voisine ; le focus reste sur le graphe.
- **Clic sur le graphe** : place la tête de lecture à cet instant. Le défilement continu se fait dans la timeline : l'inspecteur est redessiné à chaque déplacement de la tête.
- **Piste verrouillée** : ses points le disent et ne changent rien.
- **Aperçu** : l'objet de la vue prend la nouvelle valeur au relâcher, pas pendant le glisser.
- Ctrl+Z et Ctrl+Y marchent depuis un point de clé, comme depuis un bouton du panneau ou de l'inspecteur d'Animer.
- **Composant partagé** : le graphe est `apps/curve-graph.ts`, le même que les courbes des gestes (docs/36) et des clips de Meshs (docs/53 § 7.6 ter).
- **Mesure** (1366 × 768, SwiftShader, déplacement à 5 clés sur 3 axes, 200 mouvements) : 0,2 ms médiane, 0,4 ms p95, 0,7 ms max de JavaScript par mouvement. Non qualifié sur matériel.

**Confirmation sur place** (`confirm.ts`). La boîte de dialogue du navigateur n'est plus utilisée dans le mode. Une question n'est posée que si la suppression emporte autre chose : une animation commandée ou lue par des blocs de signal, ou citée par d'autres animations ; une caméra dont des plans se servent. Elle s'ouvre sous le bouton, liste les conséquences une par ligne, donne le focus à « Annuler » ; Échap ou un clic ailleurs renonce et rend le focus au bouton. Une animation que rien ne cite part sans question, comme la dernière action du robot (qui emporte sa piste : l'info-bulle et la ligne d'état le disent). Dans tous les cas Ctrl+Z ramène tout.

**Annuler depuis un contrôle** (2026-12-07). Ctrl+Z et Ctrl+Y marchent aussi quand le focus est sur un contrôle du panneau ou de l'inspecteur d'« Animer » qui ne prend pas de texte : un bouton, un point de clé des courbes d'un geste (docs/36 § 12.7). Avant, il fallait d'abord rendre le focus à la vue. Un champ de texte, une liste ou un curseur garde ses propres touches. Les autres panneaux (terminaux, boîtes de dialogue) gardent leur propre historique.

**Découpage.** Le volet Diagnostic a son module (`diagnostics.ts`), sorti de `panes.ts`.

### 10.6 Brouillon de secours de la salle (2026-12-06)

Dans le Lab, une salle modifiée (Construire, Animer, Automatiser, Terminaux, plan d'étage, réglages du niveau) n'était gardée que par « Exporter » : un rechargement, un onglet fermé ou un plantage perdait le travail. Désormais :

- Une salle modifiée est écrite dans le magasin `rooms` de la base `agi-r-studio` (version 2, migration additive), une entrée par identifiant de salle. L'écriture a lieu **1,5 s après la dernière modification**, une fois par pause. Elle a lieu aussi tout de suite quand on passe en « Tester », quand on change de scène, quand la page est cachée ou fermée. Gardien commun avec Meshs : `DraftKeeper` (`apps/draft-keeper.ts`), câblé par `apps/room-recovery.ts`.
- « Modifiée » se juge à l'échéance, une fois par pause : la salle est comparée à ce qu'elle était quand l'éditeur l'a ouverte pour la première fois depuis son chargement. Entrer dans l'éditeur et en sortir sans rien changer n'écrit rien ; revenir par Ctrl+Z à l'état d'origine efface le brouillon. Une salle rapportée du plan 2D compte comme modifiée dès son retour.
- **Exporter** (la salle, ou la salle avec ses images) l'enregistre dans un fichier : son brouillon est effacé. L'export « pour le jeu » ne l'efface pas, car il retire des données d'édition.
- Les brouillons sont proposés en bas à gauche de la vue : « Salle « Titre » · n élément(s) · modifiée à HH:MM, non exportée », avec **Reprendre** et **Écarter**. Tous sont proposés à l'ouverture du Lab ; à chaque scène chargée ensuite, seul celui de cette salle l'est. **Reprendre** ouvre la salle dans l'éditeur, comme un fichier de salle. **Écarter** efface le brouillon.
- Un brouillon est relu par le schéma de salle, avec sa migration : un brouillon refusé n'est pas proposé. Au plus **8** brouillons, les plus récents.
- Un geste de R‑01 créé dans Animer, comme toute autre donnée de la salle, est donc repris (testé).
- Non gardés : l'historique d'annulation, la sélection, la vue.

Tests : `tests/draft-keeper.test.ts` (3 : « inchangé » lu à l'échéance, document déjà écrit non réécrit, écarter puis réécrire et adopter) ; `tests/e2e/room-recovery.spec.ts` (geste créé dans Animer, rechargement, Reprendre : le geste est là ; Exporter : le fichier a le geste, plus rien proposé ; Écarter ; entrer puis sortir de l'éditeur sans changement n'écrit rien ; aucune erreur JavaScript).

## 11. Scènes de référence (lot AN-14)

Sept scènes du catalogue du Lab, faites uniquement de données génériques. Chacune a ses objectifs (docs/15) et un test qui la résout dans le monde (`tests/animation-scenes.test.ts`).

| Scène | Clé | Ce qu'elle montre |
|---|---|---|
| ANIM-01 Éclairage industriel | `anim-eclairage` | Montée en puissance, néon défectueux, chenillard, alarme ; lumière fonctionnelle qui révèle une consigne et excite un capteur |
| ANIM-02 Convoyeurs | `anim-convoyeur` | Tapis décoratif (texture) et convoyeur fonctionnel, inversion, trois vitesses, barrière qui suit un signal |
| ANIM-03 Cellule robotisée | `anim-cellule` | Bras articulé par parenté, cycle de 8 s lancé par une plaque, cadence réglable |
| ANIM-04 Séquence industrielle | `anim-sequence` | Séquence avec attentes de signaux, sous-clips, arrêt et remise à zéro |
| ANIM-05 Cinématiques | `anim-cinematique` | Survol passable (6 caméras), visite où R-01 roule et actionne un interrupteur |
| ANIM-06 Banc de charge | `anim-charge` | 0, 10, 50, 100, 250, 500 animations d'un bouton |
| ANIM-07 Énigme temporelle | `anim-enigme` | Convoyeur, lumière fonctionnelle, cadran à arrêter au bon moment, projecteur et disquette photo |

ANIM-07 respecte le contrat optique (docs/27, docs/28) : une projection photo, aucun pixel lu, mêmes plafonds dans tous les profils.

## 11 bis. Étendre le système

Trois extensions sont prévues par la structure. Chacune se fait sans toucher au format des salles existantes.

**Ajouter une propriété animable**
1. L'ajouter à `definitions` dans `content/animation/properties.ts` : identifiant, libellé, description, type, bornes, contrôle, domaine, impact, valeur neutre, et la fonction `unavailable` qui dit quels objets la refusent et pourquoi.
2. Écrire son **adaptateur**, dans la couche de son domaine :
   - visuelle : un cas de plus dans `AnimationBinder.bind` (quel champ lié) et l'écriture correspondante dans `update` (`rendering/animation/binder.ts`), avec la valeur de repos rendue à la fin ;
   - fonctionnelle : l'effet passe par `AnimationHost` (`runtime/animation/engine.ts`), donc par le monde ; il faut alors dire ce qui entre dans l'instantané.
3. L'inspecteur, la timeline, la validation et le schéma la prennent du registre : rien à y ajouter.
4. Tests : `tests/animation-binder.test.ts` ou `tests/animation-engine.test.ts`.

**Ajouter un comportement**
1. Une entrée dans `behaviours` (`content/animation/behaviours.ts`) : paramètres typés avec bornes et valeurs par défaut, et une fonction pure `(temps, paramètres) → valeur`. Pas d'état, pas de `Math.random` : un tirage vient du hachage déterministe d'une graine.
2. Si « animations réduites » doit le calmer, donner sa valeur stable.
3. Facultatif : un préréglage dans `presets.ts`, qui apparaît alors dans l'onglet « Comportements ».
4. Test : `tests/animation-easing.test.ts` (valeurs à des instants donnés, périodicité).

**Ajouter un type de piste**
1. Un membre de plus dans `trackSchema` (`schema.ts`) ; si le type change ce qu'une salle peut contenir, c'est une nouvelle version du schéma de salle et une migration.
2. Sa compilation dans `compile.ts` (y compris à l'intérieur d'une sous-séquence), son exécution dans `engine.ts`, ses références dans `validate.ts`.
3. Ses éléments datés dans `timedItems` / `replaceItem` (`edit.ts`) : déplacement, copie, étirement et inversion fonctionnent alors dans la timeline sans autre code.
4. Son formulaire dans `apps/animation-editor/inspector.ts`.

## 12. Performances

Chaque chiffre dit d'où il vient. **Aucun ne qualifie un matériel** : ce conteneur n'a pas de carte graphique, et aucun ancien PC n'a été testé.

### 12.1 Nature des mesures

| Ce qui est donné | Nature | Outil, données |
|---|---|---|
| Coût du moteur d'animation : tick, image (moyenne, p95, p99), écritures, allocations, ouverture | **Mesure réelle**, processeur seul (Node 22, machine de développement, sans WebGL) ; médiane de 5 passes de 1 800 ticks | `npm run bench:anim` → `docs/engine/data/animation-bench.json` |
| Simulation des niveaux existants, avant et après le chantier | **Mesure réelle**, processeur seul ; état final comparé par empreinte | `npm run bench:sim` → `sim-bench-anim-avant.json`, `sim-bench-anim-apres.json` |
| Images par seconde, temps de script, appels de dessin, triangles, objets WebGL, tas, dans la page | **Mesure réelle en rendu logiciel** (Chromium sans écran, SwiftShader, 1280×720) | `tools/engine-audit/animation-browser.mjs` → `animation-browser.json` |
| Rendu des scènes existantes, avant et après | **Mesure réelle en rendu logiciel** | `tools/engine-audit/render-bench.mjs` → `render-bench-anim-avant.json`, `render-bench-anim-apres.json` |
| Libération des ressources entre deux scènes | **Comptage exact** des objets WebGL créés et détruits | `tools/engine-audit/room-cycles.mjs` → `room-cycles-anim.json` |
| Taille du code livré | **Mesure réelle** (`npm run build`) | `dist/assets` |
| Temps de la carte graphique, mémoire vidéo en octets | **Non mesuré** : le rendu logiciel ne les donne pas | — |
| Intel HD 4400 / HD 520, Firefox, écran 60 Hz réel | **Non réalisé** : aucun matériel | — |
| Session de plus d'une heure, onglet masqué pendant une animation | **Non réalisé** | — |
| 20 images par seconde, 30 au plus, sur la configuration minimale | **Objectif** de [docs/03](03-performance.md), non vérifié sur cette configuration | — |

Une « valeur animée » est une propriété d'un objet. Le banc (ANIM-06) anime jusqu'à quatre propriétés de 125 objets.

### 12.2 Coût du moteur, processeur seul

Mélange de rotations (comportement), lueurs (comportement), déplacements (clés) et couleurs (clés), tous en boucle. « Tick » : un pas de simulation du monde entier (30 par seconde). « Image » : une mise à jour des liaisons visuelles (20 par seconde).

| Valeurs animées | Tick (µs) | Image, moyenne (µs) | p95 (µs) | p99 (µs) | Pire image (µs) | Écritures par image | Alloué par image (ko) | Ouverture du monde (ms) | Liaison des visuels (ms) |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 0 | 2,6 | 0,3 | 0,4 | 0,6 | 279 | 0 | 2,8 | 3,21 | 3,47 |
| 10 | 1,4 | 24,4 | 30,4 | 49,1 | 1 942 | 10 | 10,9 | 2,63 | 2,89 |
| 50 | 1,4 | 47,2 | 67,2 | 98,6 | 2 443 | 50 | 21,6 | 3,12 | 3,14 |
| 100 | 1,2 | 72,4 | 98,1 | 132,1 | 2 596 | 100 | 35,2 | 2,3 | 2,61 |
| 250 | 1,5 | 122 | 164,2 | 218,9 | 5 080 | 250 | 60,2 | 2,64 | 2,7 |
| 500 | 1,4 | 200,7 | 252,2 | 344,1 | 8 997 | 490,6 | 91,1 | 2,34 | 2,38 |

- **La simulation ne voit pas les animations décoratives** : le tick reste entre 1 et 3 µs de 0 à 500 valeurs.
- 500 valeurs coûtent 0,2 ms par image, soit **0,4 % des 50 ms** d'une image à 20 par seconde ; l'image la plus chère sur 100 (p99) coûte 0,34 ms. Le coût est proportionnel : environ 0,4 µs par valeur écrite, plus 0,2 µs par objet lié qui n'a rien à écrire.
- « Pire image » : la plus longue des 6 000 images mesurées (ramasse-miettes compris). Jusqu'à 9 ms, une fois ; à surveiller sur une machine lente.
- Ouvrir le monde et lier les visuels prend 2 à 3,5 ms, que la salle ait 0 ou 500 valeurs animées : les clips sont compilés une fois.

Par famille, au plus haut palier de chacune :

| Famille | Valeurs | Tick (µs) | Image, moyenne (µs) | p99 (µs) | Écritures par image | Alloué par image (ko) |
|---|---:|---:|---:|---:|---:|---:|
| Mélange (rotation, lueur, déplacement, couleur) | 500 | 1,4 | 200,7 | 344,1 | 490,6 | 91,1 |
| Comportements seuls | 500 | 1,7 | 219,2 | 401,3 | 490,6 | 87,6 |
| Clés seules | 500 | 1,7 | 206,7 | 403,4 | 490,6 | 87,3 |
| Transformations (rotation, déplacement, échelle) | 375 | 1,4 | 144,2 | 277,6 | 365,6 | 62,2 |
| Matière (lueur, couleur, opacité, défilement) | 500 | 1,5 | 152 | 261,6 | 496,9 | 71,3 |
| Lumières (intensité, couleur, allumage) | 375 | 15,9 | 133,2 | 196,9 | 240,6 | 46 |
| Clips terminés qui tiennent leur pose | 500 | 5,2 | 0,1 | 0,2 | 0 | 2,3 |
| Solides simulés | 125 | 111,7 | 29,8 | 62,5 | 118,8 | 325,8 |

- **Un clip terminé ne coûte rien** : 0 écriture, 0,1 µs par image. C'est le cas de la plupart des animations d'une énigme (une porte qui s'est ouverte, une séquence finie).
- Les **lumières** coûtent 16 µs par tick parce que leur allumage est fonctionnel : il passe par le graphe de signaux.
- Les **solides simulés** sont les seuls à peser sur la simulation : 112 µs par tick pour 125 solides qui bougent ensemble, 0,34 % des 33 ms d'un tick. Chaque solide est testé contre le robot et les blocs poussables.

### 12.3 Optimisation faite pendant le lot

La première mesure (`animation-bench-avant-optimisation.json`) a montré deux défauts, corrigés avant de conclure :

- chaque image allouait de la mémoire pour chaque objet lié (fonctions locales, copies de vecteurs, un ensemble par matériau, couleurs relues par expression régulière) ;
- chaque solide animé testait à chaque tick sa collision contre **tous** les corps de la salle, alors que seul lui bouge : coût quadratique, 1,9 ms par tick pour 125 solides.

| Cas | Mesure | Avant | Après |
|---|---|---:|---:|
| 500 valeurs mélangées | image, moyenne (µs) | 408,1 | 200,7 |
| | image, p99 (µs) | 910,4 | 344,1 |
| | alloué par image (ko) | 362,3 | 91,1 |
| 500 valeurs de matière | image, moyenne (µs) | 318,1 | 152 |
| | image, p99 (µs) | 1 092,3 | 261,6 |
| | alloué par image (ko) | 343,3 | 71,3 |
| 375 valeurs de lumière | image, moyenne (µs) | 251 | 133,2 |
| | image, p99 (µs) | 341,7 | 196,9 |
| | alloué par image (ko) | 240,4 | 46 |
| 10 valeurs (125 objets liés) | image, moyenne (µs) | 52,6 | 24,4 |
| | image, p99 (µs) | 106,1 | 49,1 |
| | alloué par image (ko) | 62 | 10,9 |
| 10 solides simulés | tick (µs) | 193,9 | 59,4 |
| | alloué par image (ko) | 593,9 | 161 |
| 100 solides simulés | tick (µs) | 1 591,9 | 105,9 |
| | alloué par image (ko) | 4 395,2 | 297,5 |
| 125 solides simulés | tick (µs) | 1 852,3 | 111,7 |
| | alloué par image (ko) | 5 456 | 325,8 |

Ce qui a changé : le lieur garde ses valeurs dans des tableaux réutilisés et n'a plus de fonction locale ; les comportements écrivent leur vecteur dans un tampon ; une couleur se lit chiffre par chiffre et se mélange en une seule chaîne ; un solide qui bouge n'est testé que contre le robot et les blocs poussables (la liste est faite une fois). Le comportement est identique : les 79 tests d'animation et les 316 empreintes de § 12.5 n'ont pas bougé. Le banc refuse désormais un retour en arrière (plus de 180 ko alloués par image, ou plus de 0,9 ms par tick pour des solides).

**Ce qui reste** : 91 ko alloués par image pour 500 valeurs, soit 1,8 Mo par seconde. Ce sont surtout des nombres : une valeur circule comme une valeur JavaScript générique (nombre, couleur ou vecteur), et un nombre à virgule rendu par une fonction est une petite allocation. Le ramasse-miettes mesuré dans la page reste sous 2,1 ms par seconde (§ 12.4). Les supprimer demanderait des tampons typés par propriété : lot d'évolution, à ne faire que si une mesure sur matériel le justifie.

### 12.4 Dans la page (rendu logiciel)

ANIM-06 jouée comme un joueur : R-01 roule jusqu'au bouton et l'actionne. Dix secondes par palier.

| Profil | Valeurs animées | État du rendu | Images dessinées par seconde | Ticks par seconde | Script (ms/s) | Ramasse-miettes (ms/s) | Natif, dont le tramage logiciel (ms/s) | Appels de dessin | Triangles | Géométries | Textures | Tas JS (Mio) |
|---|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Économique | 0 | repos | 0 | 30 | 7,6 | 0,13 | 13 | 142 | 2 178 | 18 | 3 | 14,6 |
| Économique | 10 | actif | 20 | 30 | 45,2 | 0,99 | 336 | 142 | 2 178 | 18 | 3 | 16,8 |
| Économique | 50 | actif | 20,1 | 30,1 | 42,6 | 1,38 | 339 | 142 | 2 178 | 18 | 3 | 17,5 |
| Économique | 100 | actif | 20 | 30 | 41 | 0,8 | 329 | 142 | 2 178 | 18 | 3 | 19,3 |
| Économique | 250 | actif | 20 | 30 | 43,3 | 1,95 | 340 | 142 | 2 178 | 18 | 3 | 19,2 |
| Économique | 500 | actif | 20 | 30 | 43,7 | 1,88 | 330 | 142 | 2 178 | 18 | 3 | 22,4 |
| Normal | 0 | repos | 0 | 30,1 | 7 | 0 | 10 | 142 | 2 178 | 18 | 5 | 18,6 |
| Normal | 10 | actif | 20,1 | 30,1 | 50,1 | 1,39 | 846 | 142 | 2 178 | 18 | 5 | 18,4 |
| Normal | 50 | actif | 20,1 | 30 | 45 | 0,65 | 799 | 142 | 2 178 | 18 | 5 | 18,6 |
| Normal | 100 | actif | 20,2 | 30,2 | 42,8 | 1,05 | 807 | 142 | 2 178 | 18 | 5 | 19,4 |
| Normal | 250 | actif | 20,2 | 30,1 | 45,2 | 2,07 | 791 | 142 | 2 178 | 18 | 5 | 20,9 |
| Normal | 500 | actif | 20,2 | 30,4 | 54,3 | 1,96 | 814 | 142 | 2 178 | 18 | 5 | 22 |

- **Au repos, rien n'est dessiné** (0 image par seconde) ; la simulation continue à 30 ticks par seconde.
- **20 images par seconde tenues de 10 à 500 valeurs**, dans les deux profils. Le plafond de 30 n'est jamais approché : la boucle n'ajoute aucun rendu.
- Le temps de script (41 à 54 ms par seconde, 4 à 5 % d'un cœur) est celui de **dessiner 20 images**, pas celui des animations : il ne change presque pas de 10 à 500.
- **Appels de dessin, triangles, géométries et textures ne bougent pas** avec le nombre d'animations : aucune ressource n'est créée par image. Les 142 appels viennent des 125 objets de la scène, chacun animable donc sorti des lots statiques.
- Le tas JavaScript monte de 18 à 22 Mio (copies des matériaux animés, une par objet).
- La colonne « natif » est le tramage logiciel : elle ne dit rien d'une carte graphique.
- Les valeurs animées sont les mêmes dans les deux profils (règle du § 3.1) ; seul le coût de dessin diffère.

| Studio, mode « Animer » (ANIM-03) | État du rendu | Images dessinées par seconde | Script (ms/s) | Ramasse-miettes (ms/s) | Natif (ms/s) |
|---|---|---:|---:|---:|---:|
| mode Animer au repos | repos | 0 | 4 | 0 | 21 |
| aperçu en lecture (cycle) | actif | 19,5 | 42,2 | 0,94 | 192 |
| après « Arrêter » | repos | 0 | 3,8 | 0 | 23 |

- Le mode « Animer » ouvert ne dessine rien tant que rien ne bouge.
- En lecture, l'aperçu dessine **19,5 images par seconde** : il suit la cadence du jeu et ne la dépasse pas. Le script (42 ms par seconde) comprend le moteur d'aperçu, les liaisons et la timeline redessinée à chaque déplacement de la tête de lecture.
- Après « Arrêter », le rendu revient au repos.

### 12.5 Coût d'un niveau sans animation

**Simulation.** Les 79 scènes du Lab et de la campagne qui existaient avant le chantier, dans 4 modes (repos, conduite, lampe, projecteur), 1 800 ticks chacune : **316 états finaux sur 316 ont la même empreinte** avant (`5e831ec`) et après. Tick moyen : 5,00 µs avant, 5,03 µs après (écart dans le bruit de la mesure). Une salle sans animation ne crée pas de moteur d'animation.

**Rendu** (profil Normal, protocole court, rendu logiciel) :

| Scénario | Scène | Images/s avant | après | CPU par image, médiane (ms) avant | après | Appels de dessin avant | après | Triangles avant | après | Textures (Mio) avant | après |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| B01 | kit | 19,9 | 19,9 | 1,1 | 1,1 | 40 | 40 | 4 450 | 4 450 | 17,1 | 17,1 |
| B02 | hauteurs | 19 | 19 | 1,2 | 1,2 | 38 | 38 | 10 428 | 10 428 | 20,1 | 20,1 |
| B03 | demo | 19,9 | 19,9 | 1,2 | 1,2 | 37 | 37 | 4 214 | 4 214 | 15,3 | 15,3 |
| B04 | optique | 15,8 | 15,5 | 1,2 | 1,2 | 43 | 43 | 2 042 | 2 042 | 22,3 | 22,3 |
| B05 | cinq scènes | 17 | 16,7 | 1,3 | 1,3 | 50 | 50 | 6 324 | 6 324 | 21,6 | 21,6 |
| B06 | showcase | 18,2 | 17,5 | 1,6 | 1,6 | 76 | 78 | 7 154 | 7 194 | 31,2 | 31,2 |

Aucun écart au-delà de la variation d'un passage à l'autre. Les 76 et 78 appels de B06 sont cette variation : deux passages de plus sur chaque version ont donné 78 et 76 avant, 78 et 78 après.

**Code livré** (`npm run build` ; minifié et, entre parenthèses, compressé gzip, chiffres de Vite) :

| Morceau | Avant | Après | Qui le charge |
|---|---:|---:|---|
| `session` (moteur de jeu) | 224,3 ko (78,2) | 267,2 ko (92,1) | Tout le monde : +42,9 ko (+13,9 compressés) pour le moteur d'animation, les liaisons et le convoyeur |
| `lab-editing` (Studio) | 177,1 ko (60,6) | 196,6 ko (66,6) | Le Studio, en édition |
| `animation-editor` (mode « Animer ») | — | 113,9 ko (39,2) | À la première ouverture du mode seulement |

*Correction (2026-12-03).* La première version de ce tableau donnait 244,3 ko (84,5) pour `session`, soit +20 ko. Il manquait un second fichier, `engine` (le moteur d'animation, 23,6 ko, 8,4 compressés), que `session` importait et que tout joueur chargeait donc aussi : le vrai total était déjà de 268,0 ko (92,9). Les deux sont aujourd'hui réunis en un seul fichier ; le poids chargé par le joueur n'a pas changé depuis (268,0 → 267,2 ko).

**Scènes de référence**, pour comparer (µs par tick, même banc) :

| Scène | Au repos (µs par tick) | En conduite (µs par tick) |
|---|---:|---:|
| anim-eclairage | 2,75 | 5,37 |
| anim-convoyeur | 3,22 | 5,95 |
| anim-cellule | 2,99 | 5,89 |
| anim-sequence | 3,44 | 6,65 |
| anim-cinematique | 2,3 | 4,74 |
| anim-charge | 3,85 | 9,59 |
| anim-enigme | 4,53 | 11,39 |

Elles coûtent autant qu'une scène ordinaire du Lab (5 µs en moyenne).

### 12.6 Ressources

15 allers-retours entre ANIM-01 et ANIM-03 (matériaux copiés, lumières animées, tapis) : textures 7, tampons 91, programmes 17, cibles 3, objets de sommets 29, **identiques du 1ᵉʳ au 15ᵉ**. Croissance par aller-retour entre le 5ᵉ et le 15ᵉ : 0 pour chaque type d'objet graphique. Le tas lu par la page monte de 69 ko par aller-retour ; c'est l'ordre de grandeur déjà relevé sur les scènes sans animation (30 ko, [docs/engine/11 § 18](engine/11-benchmarks.md)), où un ramasse-miettes complet avait montré qu'aucun objet ne restait. Ce contrôle complet n'a pas été refait ici.

Les copies de matériau d'un objet animé sont détruites quand la salle se ferme ou que l'aperçu s'arrête (`tests/animation-binder.test.ts`).

### 12.7 Ce que ces mesures ne disent pas

- Le coût sur une carte graphique intégrée ancienne. Un objet animé est un appel de dessin de plus qu'un décor fixe ; c'est sur ce point qu'une mesure matérielle est attendue en premier.
- Le coût des ombres : une rotation ou un déplacement d'objet qui porte une ombre redessine les cartes d'ombre concernées. Le lieur le signale à la vue, qui applique sa politique existante ([docs/38](38-audit-eclairage-ombres.md)) ; le nombre de mises à jour n'a pas été compté.
- La tenue sur plusieurs heures, et le comportement quand l'onglet est masqué pendant une cinématique.

## 13. Tests

| Suite | Fichier | Tests |
|---|---|---|
| Interpolations, angles, couleurs, comportements, courbe dessinée | `tests/animation-easing.test.ts` | 13 |
| Schéma, migration, registre | `tests/animation-schema.test.ts` | 7 |
| Moteur (lecteurs, portes, priorités, solides, robot, instantané) | `tests/animation-engine.test.ts` | 20 |
| Lieur visuel, pièce et clip d'un modèle importé | `tests/animation-binder.test.ts` | 7 |
| Opérations d'édition, conflits par piste | `tests/animation-edit.test.ts` | 19 |
| Aperçu, aides visuelles | `tests/animation-preview.test.ts` | 4 |
| Scènes de référence | `tests/animation-scenes.test.ts` | 11 |
| Coût des 21 préréglages (classe déclarée = classe mesurée) | `tests/animation-preset-cost.test.ts` | 1 |
| Budget d'un niveau (images demandées au départ et au repos) | `tests/animation-demand.test.ts` | 3 |
| Blocs logiques en coulisses (schéma v26) | `tests/backstage.test.ts` | 4 |
| Usage d'une animation, animation neuve par usage, cadrage de l'aperçu | `tests/animation-usage.test.ts` | 4 |
| Conseils du diagnostic, état en mots d'auteur, journal | `tests/animation-advice.test.ts` | 9 |
| Courbes d'une piste de clés : tracé égal au moteur, palier, échelle, point de clé au pas et dans les bornes, valeur toujours valide | `tests/animation-track-curves.test.ts` | 6 |
| Trajet, caps, regards et portée de R‑01 dans la vue : ordre, sens du jeu, cap du moment, course du cou, brouillons, segments, vert ou rouge | `tests/animation-preview.test.ts` | 4 |
| Remarque « Actionner » hors de portée : instant, distance, portée, destination sur l'objet, ordre des temps, rien sans les mesures du robot | `tests/animation-advice.test.ts` | 1 |
| « Approcher » : à mi-chemin, sur l'objet au centimètre, document valide, remarque réglée ; refus (0 s, pas de place, piste pleine, autre action) | `tests/robot-approach.test.ts` | 2 |
| Trajet, portée et « Approcher » au hasard : 400 pistes (graine fixe), une marque par action spatiale, nombres finis, regards dans la course du cou, remarques sur de vrais « Actionner », chaque « Approcher » accepté valide et réglant sa remarque | `tests/robot-route-chaos.test.ts` | 1 |
| Trajet barré : obstacles retenus (solide, boîte simple, hauteur, immobile), point de contact, destination sur l'objet ou dedans, départ contre un objet, ordre des temps ; « Contourner » : passages répartis, trajet libéré, rangée d'objets, enclos refusé, refus dits ; 500 trajets au hasard (graine fixe), chaque détour accepté libère la jambe | `tests/robot-route-check.test.ts` | 5 |
| Remarque « trajet barré » : jambe, obstacle, « Contourner », destination dans l'objet | `tests/animation-advice.test.ts` | 1 |
| Jambe barrée rouge dans la vue (contact, croix, reste mauve) | `tests/animation-preview.test.ts` | 1 |
| Trajet barré dans le navigateur : « Aller à » à travers une caisse, +4 segments, remarque, « Contourner » (2 à 3 « Aller à »), plus de rouge, Ctrl+Z en une étape | `tests/e2e/robot-route-blocked.spec.ts` | 1 |
| Trajet enregistré : lectures nettoyées, ligne droite, coin, attentes comptées, départ ailleurs, « Se tourner » final, jambes libres autour d'une caisse, tolérance relevée pour tenir dans la piste, écriture à la tête de lecture (décalage, allongement, piste créée, verrou), 300 pilotages au hasard (graine fixe) ; actions sur place : ordre, temps d'attente, point gardé en pleine course, « Se tourner » avant, crans de tête fusionnés ; piloté dans le vrai `World` autour d'une caisse puis rejoué par le jeu (fin à moins de 15 cm, même cap, sans « Aller à » abandonné) ; jusqu'à un interrupteur actionné puis reparti, rejoué : interrupteur basculé, R‑01 revenu ; départ supposé pris de l'enregistrement (animation lancée par un signal : point et cap, 180° et non −180°, pas d'« Aller à » depuis la salle ; pas pour une animation du lancement, un départ déjà réglé, une piste qui déplace R‑01 avant) | `tests/robot-recording.test.ts` | 12 |
| Trajet enregistré dans le navigateur : test du niveau, « Enregistrer le trajet », pilotage au clavier avec la lampe allumée en route (F), « Arrêter et écrire » (retour à l'édition, 1 à 6 « Aller à », la lampe écrite, dernière destination là où R‑01 s'est arrêté, départ supposé réglé là où l'enregistrement a commencé), Ctrl+Z en une étape (départ compris) ; retour à l'édition autrement : abandonné, rien d'écrit | `tests/e2e/robot-recording.spec.ts` | 1 |
| Départ supposé : départ de l'animation ou de la salle (hauteur de la salle, cap 0°), salle v53 lue en v54 sans changement, départ validé (cap borné, clé inconnue refusée), trajet dessiné et regard selon le cap de départ, « Actionner » à portée et trajet barré jugés depuis ce départ, doublure de l'aperçu partie de là et revenue à l'arrêt ; `World.placeRobot` : posé avant que le temps tourne (cap ramené dans ±π), refusé ensuite ou pour une valeur non numérique, instantané et restauration partis de là, trajet du jeu mené de là au but ; « Devant l'objet » (côté du départ, cap vers l'objet, depuis son centre même), départ dans une caisse dit (`start-inside`), rien une fois devant, sans départ propre, sans le corps du robot ou pour un objet animé | `tests/robot-start.test.ts` | 7 |
| Départ supposé dans le navigateur : animation du robot lancée par un signal (dit, départ de la salle), X, Z et cap écrits, nouvel « Aller à » parti de là, « Devant l'objet » sur la table, Ctrl+Z en une étape ; test « Depuis le départ supposé » en enregistrant (R‑01 posé au départ, roulé vers −X selon le cap, lampe gardée après la relance, pas d'« Aller à » vers le départ), « Recommencer » au départ de la salle ; « Point visé », « Celui de la salle » ; départ dans la caisse dit par le diagnostic et posé devant par « Devant l'objet » | `tests/e2e/robot-start.spec.ts` | 1 |
| Volet « Robot » au hasard : 120 actions (actions ajoutées, champs, « Dans la vue », destinations et caps glissés, Échap, caméra, Ctrl+Z/Y, onglets), aucune erreur JavaScript, au moins 6 marques glissées | `tests/e2e/robot-route-monkey.spec.ts` | 1 |
| Studio (navigateur) | `tests/e2e/animation-editor.spec.ts` | 14 |

Le test de navigateur principal suit le parcours complet d'un auteur : ouvrir une scène, sélectionner un objet, appliquer un comportement, régler un paramètre, lire et arrêter l'aperçu, ajouter une piste, enregistrer deux poses, déplacer des clés, relier l'animation à un interrupteur, forcer un signal, lire le diagnostic, annuler et rétablir, tester le niveau (pause, tick, signal forcé, redémarrage), exporter, réimporter dans un Studio neuf, comparer le JSON, puis jouer le niveau et actionner l'interrupteur. Un second test suit le chemin court : un comportement appliqué à une lampe en un clic (vue éclairée, classe de coût, message lisible), un paramètre changé à côté de la liste pendant que l'aperçu joue, puis un déclencheur qui décoche le départ automatique et que « Annuler » défait d'un pas. Un troisième couvre le budget du niveau, un comportement ajouté à l'animation ouverte, la marque de conflit, une pose prise sur les anneaux X et Z, et un contrôleur créé en coulisses que le jeu ne dessine pas ; un quatrième remet un bloc en scène depuis l'inspecteur. Un cinquième couvre la fenêtre réorganisée : bouton « Animer » absent pendant le jeu, catalogue et inspecteur d'objet retirés, panneau plus haut que l'aperçu, une animation créée par usage, un comportement reçu par une ambiance vide, les vues « Cadrer » et « Dessus », le volet « Robot » (action ajoutée, destination prise sur l'objet sélectionné, verrou des commandes), une cinématique avec sa caméra, l'export, la disposition pendant le test, puis le retour à l'éditeur. L'ouverture du mode est vérifiée à quatre tailles de fenêtre (1024×600, 1280×720, 1366×768, 1920×1080) : barres et outils sur une ligne, timeline sur plus de la moitié de la largeur, panneau au moins aussi haut que l'aperçu, ligne d'état dans la fenêtre, aucun défilement vertical, panneau repliable.

Commandes et résultats exacts : [STATUS](STATUS.md).

## 14. Limites connues

Ce que le système ne fait pas, dit sans détour.

**Physique**
- Rotation et échelle sont **visuelles** : les collisions du moteur sont des boîtes alignées (docs/10) et ne tournent pas. Une barrière qui se lève à l'image reste un obstacle tant qu'un mécanisme ou un `motion.offset` ne l'écarte pas. Le Studio le signale quand la cible est solide (§ 10.5) ; il ne sait pas si l'obstacle gêne réellement : il ne teste aucune collision de la forme tournée.
- Les enfants solides d'un objet animé le suivent à l'image seulement.
- Un solide animé porte le robot, pas les blocs poussables. Seul le convoyeur les transporte.
- Un décor animé n'a pas d'ombre de contact statique.

**Propriétés**
- Pas de remplacement de texture par clé (`uv.offset` et `frames` défilent dans une texture existante). `uv.offset` demande un matériau texturé.
- Une lumière ne tourne pas avec son support : `transform.rotation` tourne le visuel, pas le cône.
- `light.intensity` et `light.color` sont décoratifs : les ombres ne sont pas redessinées et les capteurs ne les lisent pas.
- `model.part` se règle par sa propre piste ; aucun modèle importé n'est livré dans le dépôt, donc ANIM-03 est faite de pièces du kit et aucun clip GLB n'est joué par une scène de référence.
- Pas de champ « sens de lecture » sur un clip : l'inverse passe par l'entrée `reverse` d'un contrôleur.

**Lecture**
- Un comportement décalé (`stagger`) tient sa valeur de départ avant son décalage au premier passage ; pour un chenillard propre, utiliser des clés (ce que fait le préréglage).
- Une cinématique passable ne peut contenir ni action du robot ni attente.
- Les signaux forcés du mode « Tester » ne portent que sur des sorties d'entités.

**Studio**
- La capture de pose par les anneaux tourne par pas (le réglage « Rotation », 1° au plus fin) ; une valeur exacte se saisit dans l'inspecteur. Les têtes de piste marquent les conflits de l'animation ouverte ; ceux des autres animations se lisent dans le diagnostic.
- Le budget du niveau ne compte pas les animations déclenchées par un signal, et ne mesure pas un temps de processeur graphique.
- Un préréglage crée son propre clip, en boucle et démarré avec le niveau (sauf quand une animation vide est ouverte : il va dedans) ; pour le commander par un signal, décocher « Démarre avec le niveau ».
- L'usage d'une animation est déduit, pas choisi : on ne peut pas ranger à la main une animation dans un autre groupe, ni créer ses propres groupes (le champ « dossier » existe toujours, visible en info-bulle).
- Dans le mode, le catalogue et l'inspecteur d'objet sont retirés : poser ou régler un objet demande de quitter le mode (un clic), la sélection reste.
- Le brouillon de secours (§ 10.6) garde une salle par identifiant : deux onglets qui modifient la même salle écrivent tour à tour le même brouillon, et le dernier écrit l'emporte. Il ne garde pas l'historique d'annulation.
- Les vues de l'aperçu cadrent une boîte englobante : une animation qui n'anime rien de situé (sons, signaux) garde la vue en place ; la vue « Robot » suit la doublure, pas le vrai robot.
- Pas de page à part pour les animations : voir § 10.4.
- Le robot de l'aperçu est une doublure cinématique : il montre la trajectoire demandée, pas les blocages. « Tester » montre le vrai.
- Les conseils du diagnostic ne lisent que le document : ils ne savent pas si le signal relié à « Démarrer » arrive un jour, ni si une animation lancée par une autre l'est vraiment en jeu. La raison d'une erreur vient du journal, borné à 200 lignes : passé ce nombre, la remarque renvoie au journal sans la dire.
- La courbe d'interpolation se lit, elle ne se modifie pas à la main : pas de poignées de Bézier. Les valeurs des clés, elles, se glissent sur les courbes de la piste ; leur instant se règle dans la timeline.

**Capacité**
- Une salle a 150 entités au plus. « 500 animations » veut dire 500 valeurs animées : 125 objets × 4 propriétés. Les familles « transformation » et « lumière » s'arrêtent à 375 (trois propriétés), la famille « fonctionnel » à 125.

**Qualification**
- Aucune mesure sur carte graphique, aucun ancien PC, Chromium seul. Voir § 12.
