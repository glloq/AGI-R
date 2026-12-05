# Interactions focalisées — étude et implémentation

Statut : **implémenté et testé** (lots I1 à I5), le 2026-12-01. Décision : [ADR 0020](adr/0020-panneaux-d-interaction-focalises.md). L’étude d’origine suit ; les écarts décidés pendant l’implémentation sont listés ci-dessous.

> **Depuis le schéma v16** ([docs/35](35-signaux-crans-et-nombres.md)), un levier ou une manivelle envoie son **cran** (1 à N), et non plus un angle ; les angles de ce document décrivent le dessin du cadran et des crans, pas le signal. **v18** ajoute deux panneaux : le **sélecteur rotatif** (`choices` : ses positions nommées, clic ou flèches) et le **clavier à chiffres** (`keypad` : touches 0 à 9, ⌫, Valider, ou le clavier physique ; action `enter-number`). Le **bouton à crans** reste une action directe (E passe au cran suivant).

Question posée : remplacer la logique actuelle, où E déclenche une action unique, par un **panneau focalisé sur l’objet avec lequel on interagit**. Par exemple, le terminal affiche son écran et une zone de texte, et la manivelle affiche un cadran pour choisir son angle.

## État d’implémentation

| Lot | État | Où |
|---|---|---|
| I1 Noyau, manivelle et levier | Fait | `src/runtime/affordance.ts`, `World.affordance`, action `set-step`, `src/apps/interaction-focus.ts`, `src/apps/focus-widgets.ts` |
| I2 Terminal et console | Fait | `src/apps/focus-panels.ts` (panneaux réponse et console), action `console`, `src/rendering/console/paint.ts` partagé avec l’écran 3D |
| I3 Choix de cible | Fait | `World.interactables()`, Tab et Maj+Tab, clic dans la vue, HUD « Cible 2/3 (Tab) » |
| I4 Lecture | Fait | Schéma de salle v6 (`inspect`), marquages `clue` lisibles d’office, note `reading` au carnet |
| I5 Studio, tactile, caméra | Fait | Aperçu du cadran et du levier et fiche de lecture dans l’inspecteur, bouton d’action et boutons de cran de 44 px, option « Cadrer » |

Style : les panneaux suivent le kit low poly. Ils utilisent des plaques chanfreinées, des facettes à deux tons sans flou, un cadran polygonal, des bras bicolores à pommeau hexagonal et la console olive et crème du modèle. Le focus clavier est signalé en ambre. Voir `src/style.css` (section « Focus panels ») et `src/apps/focus-widgets.ts`.

Scène de qualification : Lab « Interactions focalisées » (`?page=sandbox&scene=focus`). Tests :
- unitaires : `tests/interaction-focus.test.ts`, `tests/session-hud.test.ts` et `tests/room-migration.test.ts` ;
- navigateur : `tests/e2e/focus.spec.ts`, plus le test d’inspecteur dans `tests/e2e/agir-studio.spec.ts`.

Écarts avec l’étude :
- **Pas de raccourci Maj+E** : E ouvre toujours le panneau d’un réglage, à la demande du projet. Les e2e de campagne passent par le panneau.
- **Ordre des cibles** : les commandes passent avant les choses seulement lues. Sinon un marquage-indice au sol prendrait E au socle qu’il désigne (salle de démo).
- **Portée de lecture** : 2,5 m, contre 0,85 m pour les commandes. On lit une affiche sans la toucher.
- **Tab** n’est capturé que s’il y a au moins deux cibles. Sinon la page garde son ordre de tabulation habituel.
- **Choix de cible** : il est conservé tant que les mêmes objets restent à portée. Un nouvel objet à portée rend la main à la cible la plus prioritaire.
- **Conduire depuis la vue** referme le panneau ouvert.
- **Cadrage caméra** : désactivé par défaut. Le bouton « Cadrer » du panneau l’active, et le choix est mémorisé dans le navigateur. Il n’existe pas dans les sessions éditables du Studio, où l’éditeur possède la caméra.
- **Inspection et secrets visuels** : le panneau ne montre que les données de l’objet (texte, œuvre, marquage). Il ne superpose jamais d’images, donc un secret en deux images reste illisible sans la projection.

## 1. Fonctionnement actuel

Relevé dans le code :

| Élément | Comportement actuel | Code |
|---|---|---|
| Ciblage | `World.nearestInteractable()` : l’entité interactive la plus proche de l’œil, à portée (`robotDimensions.reach`) et non occultée. Une seule cible, choisie sans intervention du joueur. | `src/runtime/world.ts` |
| Action | E pousse `{ type: 'interact', entity }` dans la file du tick. `World.interactions` associe un effet unique à chaque type. | `src/apps/session.ts`, `src/runtime/world.ts` |
| Interrupteur, bouton temporisé, compteur | Bascule, impulsion, incrément. | idem |
| Manivelle (`crank`, `stops`) | Chaque E avance d’un cran (`+2π/stops`). Pour reculer d’un cran, il faut faire le tour complet. | idem |
| Levier (`lever`, `detents`) | Chaque E passe au cran suivant en aller-retour (0→1→2→1→0). La position voulue n’est pas directement accessible. | idem |
| Console `ai-console` | E fait, selon l’état : allumer, insérer la **première** disquette portée, éjecter ou éteindre. Le joueur ne choisit ni l’action ni la disquette. | `useConsole` |
| Terminal à réponse | Seul cas qui ouvre déjà un `<dialog>` modal : question, champ de réponse, indice repliable. La conduite est stoppée, la simulation continue. | `src/apps/terminal.ts` |
| Socle, module | E pose ou reprend l’objet attendu. | `socket`, `item` |
| Bloc poussable | Rouler contre lui le pousse ; E le pousse d’un pas (5 cm par défaut) dans la direction du robot (ADR 0083). | `push-block` |
| Sortie | E change de salle si elle n’est pas verrouillée ; sinon, « verrouillé » s’affiche dans le HUD. | `session.ts` |
| Objet en pince | G saisit ou pose, R/T tournent de 15°. Aucun panneau. | `gripper.ts` |
| Projecteur photo | P, Page↑/Page↓ (angle). | `session.ts` |
| Carnet | N ouvre un `<dialog>` modal qui met le jeu en attente. | `notebook-dialog.ts` |
| Vue robot | En première personne, E prend une photo. | `session.ts` |

Limites constatées :

1. **Réglages aveugles** : manivelle et levier imposent des cycles. On ne peut pas choisir directement un angle, et un dépassement oblige à refaire le tour.
2. **Surcharge de E** : la console enchaîne quatre effets selon un état peu visible. Avec deux disquettes, on ne choisit pas celle à insérer.
3. **Cible imposée** : quand deux commandes sont proches, la plus proche gagne. Il n’existe pas de moyen de passer à l’autre.
4. **Aucune affordance souris ou tactile** : tout passe par le clavier, sauf le terminal.
5. **Lisibilité** : les petits indices (plaques, écrans, décalques) ne peuvent être lus que par le zoom de la vue. Il manque une vue d’inspection rapprochée, qui servirait aussi de représentation de secours, imposée par AGENTS.md.
6. **Deux dialogues isolés** (terminal, carnet) aux règles différentes : l’un met le jeu en pause, l’autre non, et chacun gère son propre focus.

## 2. Principe proposé : le focus d’interaction

On n’ouvre pas un modal pour tout. Ajouter un écran pour basculer un interrupteur rendrait le jeu **plus lourd**, à l’inverse de l’objectif. La règle :

> **Une seule action possible : E l’exécute directement. Plusieurs états, une valeur à choisir ou un texte à lire ou écrire : E ouvre le focus de l’objet.**

Quatre familles :

| Famille | Présentation | Mécanismes concernés |
|---|---|---|
| **F0 Direct** | Pas de panneau. Invite dans le HUD, E agit. | `switch`, `timed-button`, `counter`, `item`, `socket` à objet unique, `push-block`, `exit` |
| **F1 Réglage** | **Tiroir compact non bloquant** (bas ou côté de l’écran), la vue 3D reste visible. Représentation schématique générée depuis les données, avec la valeur courante et les valeurs possibles. | `crank`, `lever`, puis les commandes futures : `mirror`, `projector` et `optical-filter` en mode `controlled`, `slider` manuel, molette, sélecteur à N positions |
| **F2 Écran ou dialogue** | **Panneau large** : écran de l’objet, texte et actions. La conduite est suspendue. | `terminal`, `ai-console`, futur clavier à code, lecteur de documents ou galerie de disquette |
| **F3 Inspection** | Panneau de lecture **sans action sur le monde** : vue rapprochée et texte ou image net. | Plaques, affiches, décalques (`decal`), écrans d’indice, disquette portée, photo prise |

Hors focus, sans changement : la conduite, la pince (G, R/T restent dans le HUD, car on doit voir l’objet bouger pendant qu’on manœuvre), la photo et le projecteur.

## 3. Cas d’usage et expérience attendue

### 3.1 Manivelle (F1)

- **Affichage** : cadran SVG avec `stops` graduations, l’aiguille sur le cran courant, l’axe (`x`/`y`/`z`) et l’angle en degrés. Les graduations restent lisibles même à 32 crans.
- **Commandes** : ←/→ ou A/D passent au cran précédent ou suivant. Un glisser circulaire à la souris ou au doigt aimante sur le cran le plus proche. Un clic sur une graduation y va directement. Avec un pavé numérique, la saisie de l’indice suivie d’Entrée est optionnelle.
- **Retour visuel** : la vue 3D reste visible et orientable (glisser), pour voir le miroir ou le rayon lié bouger. C’est le cœur de l’énigme. Le panneau **ne montre pas** l’effet en aval (miroir, détecteur) : il ne révèle pas la solution.
- **Application** : chaque changement de cran est une action du monde (§5). Pas de bouton « Valider », car la manivelle agit en continu comme dans la réalité.
- **Échap, E ou s’éloigner** ferme le panneau. Le dernier cran reste appliqué.

### 3.2 Levier à crans (F1)

Glissière verticale ou arc avec les `detents` (angles déclarés, parfois inégaux). Les commandes sont celles de la manivelle, sans rebouclage. Les crans sont espacés selon leur angle réel, pour que la forme du levier se lise.

### 3.3 Commandes optiques futures (F1)

Miroir orientable fixe, projecteur ou filtre en mode `controlled` piloté à la main, coulisse manuelle. Le même composant « cadran » ou « glissière » sert, avec ses bornes et son pas. On n’ajoute un type de commande que si un mécanisme l’utilise réellement (pas de widget sans usage).

### 3.4 Terminal à réponse (F2)

Reprendre `terminal.ts` dans le même hôte de focus : un cadre style CRT (vert phosphore, comme la console) avec la question, un champ de réponse, l’indice repliable, les messages « Réponse incorrecte » et « Terminal déjà validé ». Garder la saisie directe au clavier, la soumission par Entrée, l’ajout au carnet et l’historique des tentatives de la visite (non persistant). La simulation continue (minuteries), la conduite est suspendue.

### 3.5 Console AGI-R (F2)

- **Écran** : afficher dans le panneau **le même canvas 256 × 176** que `ConsoleScreen` (copie `drawImage` au changement de `screenKey`, ou affichage direct du canvas), agrandi en pixels nets (`image-rendering: pixelated`). Une seule fonction de dessin : c’est exactement les « deux présentations d’un même modèle d’état » de la [spécification de la console](19-terminal-interactif.md).
- **Actions explicites** : Marche/Arrêt, « Insérer… » avec **la liste des disquettes portées** (libellé, genre, icône) et « Éjecter ». Chaque bouton est désactivé avec sa raison (« Lecteur occupé », « Aucune disquette portée »).
- **Contenu** : les modes INFO/DIALOGUE paginés et IMAGE/GALLERY prévus par la spécification trouvent ici leur interface (Précédent/Suivant, zoom), sans dépendre de la lecture du petit écran 3D.
- **Lisibilité** : un mode « lecture nette » sans scanlines, déjà exigé par la spécification.

### 3.6 Clavier à code, cadenas à molettes (F2, futur)

Ces énigmes classiques n’existent pas encore. Le focus est leur interface naturelle : touches, molettes, tentative validée par le monde. À ajouter comme mécanismes de données (réponses normalisées, comme `terminal`), sans code de salle.

### 3.7 Socle et inventaire (F0, puis F2 si choix)

Le socle reste en action directe tant qu’il n’accepte qu’un `item`. Si un jour un socle accepte plusieurs objets ou si l’inventaire contient plusieurs candidats, E ouvre une **liste de choix** (même composant que l’insertion de disquette).

### 3.8 Inspection (F3)

- **Déclencheur** : I (touche libre à vérifier) ou un bouton « Inspecter » dans le focus, sur une entité marquée comme lisible (plaque, `decal`, écran d’indice, image de salle).
- **Contenu** : texte net (DOM) et/ou image source à résolution d’origine. On reprend l’image ou la texture fonctionnelle de l’entité, pas une capture du rendu. Cela garantit qu’**aucun indice n’est perdu** par le LOD, le profil économique ou les mipmaps (règle d’AGENTS.md).
- **Contrainte** : n’afficher que ce que le robot voit depuis sa position (portée et occlusion déjà validées par le monde). L’inspection ne doit pas devenir un raccourci qui révèle un indice caché ou un secret visuel. Les secrets par superposition (ADR 0010) restent exclus de l’inspection.
- Ajout au carnet en option (« Noter »).

### 3.9 Choix de la cible

Quand plusieurs entités sont à portée, Tab (ou molette en mode focus) passe à la suivante, dans un **ordre stable et déterministe** (distance (à égalité, la dernière dans la salle, comme avant)). Le HUD affiche « E · Manivelle (1/2) ». Le monde valide toujours la cible au moment de l’action.

### 3.10 Sortie verrouillée, refus

Pas de panneau. Le HUD donne une raison courte (« verrouillé », « mains pleines », « lecteur occupé »). Les refus d’actions dans un panneau s’affichent dans sa zone d’état (`role="status"`).

### 3.11 Studio et Sandbox

- En **jeu dans le Studio**, les mêmes panneaux s’ouvrent (même runtime, mêmes registres).
- En **édition**, l’inspecteur peut réutiliser le composant de cadran ou de glissière pour régler la valeur initiale ou visualiser `stops` et `detents` (aperçu fidèle de ce que verra le joueur).
- Le Sandbox peut enregistrer et rejouer les actions émises par les panneaux comme les autres (voir §5).

### 3.12 Règles d’expérience communes

| Sujet | Règle |
|---|---|
| Pause | **Pas de pause globale** (sauf carnet, qui reste à part). La simulation tourne ; la conduite est suspendue (`pressed.clear()`, `stopDrive()`) tant qu’un focus est ouvert. Les énigmes chronométrées restent honnêtes. |
| Vue 3D | Visible et orientable pendant F1 ; F2 et F3 peuvent la recouvrir partiellement. Option : cadrer la caméra orbitale sur l’objet à l’ouverture et revenir à la fermeture (même rendu, aucune caméra supplémentaire). |
| Ouverture et fermeture | E ouvre, Échap ou E ferme. Le focus est rendu au canvas. Fermeture automatique si la cible n’est plus valide (changement de salle, rechargement, objet retiré). |
| Clavier | Tout est faisable au clavier : flèches, Entrée, Tab, et les lettres AZERTY et QWERTY via `event.code`, comme les commandes actuelles. |
| Souris et tactile | Cibles de 44 px minimum, glisser circulaire ou linéaire, boutons explicites. Prépare le jeu sur tablette, sans le rendre obligatoire. |
| Accessibilité | `<dialog>` natif ou `role="dialog"` avec `aria-label`, `aria-valuenow` sur cadran et glissière (`role="slider"`), état annoncé par `role="status"`, contraste et texte non codé uniquement par couleur. |
| Sons | Réutiliser les signaux synthétisés (ADR 0015) : un clic de cran, un refus, une validation. |
| Carnet | Les panneaux peuvent ajouter une note (question, disquette lue, inscription inspectée), comme le terminal le fait déjà. |

## 4. Options d’implémentation comparées

| Option | Principe | Coût de rendu | Lisibilité, accessibilité | Effort | Avis |
|---|---|---|---|---|---|
| **A. Modal plein écran** | `<dialog>` qui masque la vue | Nul | Bonne | Faible | Bon pour F2/F3, **mauvais pour F1** : on ne voit plus l’effet du réglage |
| **B. Tiroir DOM non bloquant + widget SVG généré** | Panneau HTML ancré, cadran et glissière en SVG calculés depuis `stops`, `detents` et l’état | Nul côté WebGL ; DOM mis à jour seulement au changement | Très bonne (DOM natif, ARIA, texte net) | Moyen | **Recommandé pour F1 et F2** |
| **C. Gros plan 3D dans la vue principale** | Recadrer la caméra orbitale sur l’entité, contrôles DOM superposés | Une image à chaque changement de caméra, déjà couvert par la signature de rendu | Moyenne (dépend du profil, du LOD et de la taille d’écran) | Faible à moyen | **Complément optionnel** de B, jamais seul porteur de l’information |
| **D. Second renderer ou rendu hors écran pour une vignette 3D** | Comme `thumbnails.ts` du Studio, un `WebGLRenderer` dédié | Contexte WebGL et mémoire en plus ; risque de dépasser la limite de contextes | Image figée | Moyen | **À écarter dans le Player** (anciens PC, contrat de performance). Acceptable seulement en édition, comme aujourd’hui pour les vignettes |
| **E. Interface diégétique dans la 3D** (raycast sur les UV de l’écran, touches 3D cliquables) | Interaction directe sur le modèle | Rendu à chaque mouvement de pointeur | Faible au clavier et aux lecteurs d’écran, petits éléments peu lisibles | Élevé | Plus tard, et seulement en plus de B pour la console (prévu par la spécification de la console) |
| **F. Menu radial ou contextuel** | Liste d’actions autour du curseur | Nul | Moyenne | Faible | Utile pour choisir une action (console), insuffisant pour régler une valeur |

**Choix recommandé : B + C optionnel.**

- Un **hôte de focus unique** en DOM avec des **widgets SVG générés depuis les données** couvre toutes les familles F1 à F3, ne coûte aucun appel de rendu, reste lisible quel que soit le profil graphique et sert aussi de représentation fonctionnelle de secours.
- Le **recadrage de la caméra principale** (C) peut s’ajouter par une préférence, car il réutilise le rendu à la demande existant.
- Pas de second renderer en jeu.

## 5. Architecture recommandée

Le principe : **le monde décrit ce qui est possible, le panneau affiche, et toute modification repasse par une action typée du tick**. Cela garde le déterminisme, le rejeu et l’égalité Player/Studio/Sandbox.

### 5.1 Runtime (`src/runtime`)

1. **Description des possibilités, pure et testable** : `World.affordance(entityId): Affordance | undefined`, calculée depuis l’état et la configuration, sans DOM.

   ```ts
   type Affordance =
     | { kind: 'direct' }                                                    // F0
     | { kind: 'dial'; stops: number; index: number; axis: Axis }            // crank
     | { kind: 'detents'; angles: readonly number[]; index: number; axis: Axis } // lever
     | { kind: 'answer'; prompt: string; hint?: string; solved: boolean }    // terminal
     | { kind: 'console'; powered: boolean; disk?: DiskSummary; carried: readonly DiskSummary[] }
     | { kind: 'inspect'; text?: string; image?: string };                   // F3
   ```

   Un registre par type de mécanisme, comme `World.interactions`, évite un `switch` monolithique. Un nouveau mécanisme déclare son affordance là où il déclare son interaction.

2. **Nouvelles actions explicites**, ajoutées à `WorldAction` sans retirer `interact` :

   ```ts
   | { type: 'set-step'; entity: string; index: number }          // crank, lever : cran visé
   | { type: 'console'; entity: string; op: 'power' | 'eject' }
   | { type: 'console'; entity: string; op: 'insert'; item: string }
   ```

   - Le monde revalide **portée, occlusion, bornes et propriété de l’objet** (comme `submitAnswer` le fait avec `nearestInteractable`). L’action est atomique : sortie refusée, état inchangé.
   - On transmet un **indice de cran entier**, jamais un angle flottant venu de l’interface. Le rejeu reste exact aux deux cadences.
   - `interact` garde son effet actuel (cran suivant, enchaînement de la console). Les tests de campagne (`press(world, 'crank')`) et les anciens rejeux restent valides.
   - Pour le compteur, les états internes (`leverSteps`) doivent suivre le cran choisi : `set-step` met à jour le même état que `interact`.

3. **Choix de cible** : `World.interactables()` renvoie la liste triée et stable. `nearestInteractable()` devient son premier élément, ce qui ne change pas le comportement actuel.

### 5.2 Application (`src/apps`)

- `interaction-focus.ts` : hôte unique, propriétaire du `<dialog>` ou du tiroir, de l’ouverture et de la fermeture, de la suspension de conduite, du retour du focus au canvas et de la fermeture automatique. Il expose `open(entity)`, `close()`, `refresh()` et `dispose()`.
- `focus-panels/` : un module par famille (`dial.ts`, `detents.ts`, `answer.ts`, `console.ts`, `inspect.ts`), chacun avec une fonction `(affordance, emit) → élément`. **Chargement à la demande** (`import()`) au premier usage, pour ne pas alourdir le démarrage ([chargement adaptatif](14-adaptive-loading.md)). Les panneaux n’accèdent jamais au `World` directement : ils reçoivent l’affordance et émettent des `WorldAction`.
- Les actions émises passent par **la même file** que le clavier (`queue.push`), donc dans la trace, les sons (`cueForAction`), le rejeu exporté par le Sandbox et la sauvegarde. Seule exception, déjà en place : la réponse au terminal, appliquée immédiatement et journalisée dans `applied`.
- **Rafraîchissement** : le panneau se met à jour quand la révision du monde change, à la cadence de la session (20/30 Hz au plus), jamais à chaque `requestAnimationFrame`. SVG et DOM ne sont modifiés que si l’affordance a changé (comparaison de clé, comme `screenKey`).
- `terminal.ts` devient le panneau `answer`, et `notebook-dialog.ts` peut adopter l’hôte pour le focus et la fermeture, tout en gardant sa pause.
- `session.ts` : la branche `key === 'e'` délègue à l’hôte (F0 : `interact`, F1 à F3 : `open`). Pas de logique propre à un mécanisme dans la session, ce qui la déleste au passage du cas particulier du terminal.

### 5.3 Rendu (`src/rendering`)

- Aucun changement obligatoire.
- Console : exposer en lecture le canvas de `ConsoleScreen` (ou une méthode `paintInto(canvas)`) pour que le panneau affiche les mêmes pixels sans dupliquer le dessin.
- Option C : un « focus caméra » dans l’état de la session (cible et distance de l’orbite), interpolé sur quelques ticks puis restauré. Il entre déjà dans la signature de rendu.

### 5.4 Données et schéma

- **Aucune migration nécessaire pour F0 à F2** : tout se déduit des mécanismes existants (`stops`, `detents`, `prompt`, `disk`).
- F3 demande de marquer les entités lisibles : un champ optionnel `inspect` (texte court, référence d’image) dans le **schéma de salle v6**, avec une migration v5 → v6 qui l’ignore. À faire seulement avec le premier contenu qui en a besoin.
- Aucun code ni script dans les données.

## 6. Découpage en lots proposé

| Lot | Contenu | Critères d’acceptation |
|---|---|---|
| **I1 Noyau et manivelle** | `affordance()`, action `set-step` (manivelle et levier), hôte de focus, panneaux `dial` et `detents`, invite HUD « E · Régler » | Tests unitaires : bornes, portée, occlusion, refus atomique, `interact` inchangé, rejeu identique à 20 et 30 Hz. E2E : ouvrir la manivelle de « Manivelle et miroir », choisir le cran 3 au clavier puis à la souris, vérifier l’angle source et miroir, Échap rend le focus au canvas. Mesure : `data-render-state="idle"` reste atteint avec le panneau ouvert et immobile. Scène Lab dédiée. |
| **I2 Terminal et console** | Panneau `answer` (migration de `terminal.ts`), panneau `console` avec écran partagé, choix de disquette, marche/arrêt et éjection explicites | Campagne e2e inchangée (terminal), deux disquettes portées dont la seconde est insérée, refus « lecteur occupé », aucune duplication d’objet, sauvegarde et rechargement. |
| **I3 Choix de cible** | `interactables()`, Tab, compteur dans le HUD | Ordre stable testé, la cible revalidée par le monde, aucun changement quand une seule cible est présente. |
| **I4 Inspection** | Schéma v6 `inspect`, panneau F3, note au carnet | Migration v5 → v6 testée, rien d’inspectable hors portée ou occulté, lisibilité vérifiée en profil économique, secrets visuels exclus. |
| **I5 Studio et tactile** | Composants de cadran et de glissière dans l’inspecteur, cibles tactiles, focus caméra optionnel | E2E en émulation tactile, égalité de comportement Player/Studio/Sandbox. |

Ordre conseillé : I1 → I2 → I3, puis I4 et I5 selon les besoins de contenu. I1 seul apporte déjà le gain principal (réglage direct), avec un risque faible, sans changement de schéma.

## 7. Risques et questions ouvertes

- **Rythme** : passer par un panneau pour la manivelle ajoute une étape. Décision : pas de raccourci, les e2e de campagne ont été mis à jour (`turnSteps`). À surveiller en playtest.
- **Facilité** : choisir directement un cran rend certaines énigmes plus rapides à résoudre par essais. Cela relève du contenu (nombre de crans, liaisons, fenêtres de tolérance), pas de l’interface. À surveiller en playtest.
- **Écran** : sur 1366 × 768, le tiroir F1 ne doit pas masquer l’objet réglé ni son effet. Prévoir une position (bas ou côté) selon le rapport d’aspect, et la vérifier en e2e à cette taille.
- **Manette** : non couverte aujourd’hui. La structure (actions discrètes, ordre de focus) la permet plus tard.
- **Inspection et triche** : l’inspection ne doit montrer que ce que la vue 3D rend déjà lisible de près. À valider pour chaque type d’indice.
- **Mesuré en rendu logiciel seulement** : un e2e vérifie que `data-render-state="idle"` est atteint avec le panneau ouvert et immobile. Le chunk des panneaux pèse environ 10 Ko minifiés (4 Ko gzip). Aucune mesure n’a été faite sur une machine cible.
