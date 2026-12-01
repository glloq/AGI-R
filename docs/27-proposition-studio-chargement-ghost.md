# Proposition de mise à jour — réglages de niveau (Studio), chargement V5, Ghost Protocol

Statut : PROPOSITION. Rien n'est fusionné ni implémenté par ce document.
Base commune : `main` = `a2bc44f`, 2026-12-01. Les deux branches partent exactement de ce commit et
se fusionnent l'une avec l'autre sans conflit (`git merge-tree`).

| Branche | Nature | Contenu |
|---|---|---|
| `feat/loading-animation-v5` (12 commits) | **Code + docs** | Logo V5 animé (SVG/CSS inline dans `index.html`), 25 transmissions humour/lore en rotation, retrait du spinner, démo autonome `public/demos/agi-r-loading-v5.html`, spec TR-01 (énigmes via transmissions, non implémentée) dans docs/14 et docs/20, STATUS. |
| `design/ghost-protocol` (3 commits) | **Docs seules** | `docs/level-settings.md` (panneau « Niveau », bloc `Room.settings`, capacités du robot, lots LS-0 à LS-7) et `docs/ghost-protocol.md` (codes leurres sur terminal, archives statiques, lots GP-0 à GP-4). Aucun code. |

## 1. Vérifications effectuées sur `feat/loading-animation-v5`

Dans un worktree propre de la branche, `npm ci` puis :

| Commande | Résultat |
|---|---|
| `npm run typecheck` | OK |
| `npm run lint` | OK (le JavaScript inline de `index.html` n'est pas couvert par ESLint) |
| `npm test` | 77 fichiers, 462 tests, tous passés |
| `npm run build` | OK ; `dist/index.html` 13,43 Kio (5,15 Kio gzip) |
| `npx playwright test tests/e2e/loading.spec.ts` | 10/10 passés (Chromium local via `AGI_R_CHROMIUM=/opt/pw-browsers/chromium`) |
| `npx playwright test` (suite complète) | voir § 1.1 |

Non mesuré : coût réel sur ancien PC (scénario B07), temps de boot avant/après avec
`tools/benchmark-loading.mjs`. L'animation n'est donc **pas qualifiée matériel**.

### 1.1 Suite e2e complète

_En cours au moment du commit (suite lancée sur la branche, 106 tests) ; résultat à reporter ici._

## 2. Revue du chargement V5 — à corriger avant fusion

Points solides : aucun délai artificiel, pas de faux pourcentage, `prefers-reduced-motion`
respecté, rAF de l'orbite borné à 650 ms, minuteur de transmissions arrêté sur prêt / erreur /
onglet masqué, erreurs techniques prioritaires, aucune dépendance ajoutée.

| # | Constat | Proposition |
|---|---|---|
| C1 | `#boot` devient un écran **plein écran opaque**. Or `reportBoot('loading')` est émis à chaque création de session (`session.ts:52`), changement de scène du Lab (`lab.ts:544`), « Tester » du Studio, transition de salle du Player et perte de contexte WebGL (`session.ts:731`). L'éditeur disparaît donc derrière l'écran vert à chaque rechargement, avec rotation de transmissions. Avant : carte modale sur fond assombri. | Plein écran + animation **uniquement au premier démarrage du document**. Rechargements suivants : classe `boot--compact` (carte, logo statique réduit, statut réel, pas de transmissions ou seulement si le chargement dépasse ~1,5 s, sans jamais retarder la disparition). |
| C2 | Catalogue de 25 textes et logique de rotation en JavaScript inline : ni TypeScript strict, ni lint, ni test unitaire ; le contenu n'est pas une donnée versionnée (contraire à AGENTS.md). | Garder **SVG + CSS inline** (peinture immédiate). Déplacer le catalogue dans `src/content/boot-transmissions.json` (schéma zod, `schemaVersion: 1`, identifiants stables — c'est le TR-01a minimal) et la rotation dans `src/loading/transmissions.ts`, fonction pure testée (tirage sans remise, pas de répétition entre cycles, arrêt). Démarrée depuis `main.ts`, qui pose déjà le premier statut : aucun retard perceptible. |
| C3 | `body { background: #070e09 }` est global : il change le fond de toutes les routes (Studio, Lab, Player) et pas seulement de l'écran de démarrage. | Restreindre au `#boot`, ou valider explicitement le nouveau fond global. |
| C4 | Règles CSS dupliquées (`#boot .boot-logo-screen` déclaré trois fois) et minifiées à la main dans `index.html`. | Une seule déclaration lisible. |
| C5 | La démo `public/demos/agi-r-loading-v5.html` est publiée sur GitHub Pages avec le jeu. | Acceptable (référence esthétique) ; sinon la déplacer dans `docs/`. |
| C6 | STATUS indique « test navigateur et CI à confirmer ». | Ajouter un test e2e : logo visible avant le moteur, transmission affichée, disparition dès `ready`, aucun minuteur actif ensuite, mode compact au 2ᵉ chargement, mouvement réduit. |

## 3. Revue de `design/ghost-protocol`

La spec est prudente et alignée sur le code réel (vérifié : `submitAnswer` en `world.ts:874`,
résultat `'accepted' | 'incorrect' | 'unavailable'`, `cues.ts:52`, `focus-panels.ts:144`,
`ROOM_SCHEMA_VERSION = 10`, `data-room-settings` dans `sandbox-editor.ts`). Ajustements proposés :

| # | Constat | Proposition |
|---|---|---|
| G1 | Fichiers non numérotés (`level-settings.md`, `ghost-protocol.md`), contrairement à `docs/01` … `docs/26`. | Renommer en `28-parametres-niveau.md` et `29-ghost-protocol.md` ; ajouter LS/GP à `docs/08-roadmap.md` et `docs/17-suivi-avancement.md`. |
| G2 | La spec prévoit un nouveau panneau « Niveau ». Or l'inspecteur **sans sélection** affiche déjà la salle : taille, ambiance, batterie (`object-panel.ts:376-384`). | Le panneau Niveau doit **reprendre et remplacer** cette section salle (même `editor.commit`, même undo/redo), pas la dupliquer. Le bouton « Niveau » de la barre ouvre cette vue. |
| G3 | Version du schéma : la spec laisse « appliquer la politique du dépôt ». La politique effective est un incrément par champ facultatif (v6 `inspect`, v7 `angle`, … v10 `photo`). | v11 : `settings` (migration identité) ; v12 : `terminal.ghost`. Tester le `roomFingerprint` des salles existantes (inchangé). |
| G4 | Le LS-3 couvre sept capacités d'un coup ; `gripper` et `photoMemory` peuvent bloquer le joueur. | Découper : LS-3a `lamp` + `jump` (gardes simples dans `World.perform`, actions `lamp`/`jump`), LS-3b `camera` / `projector` / `zoom` (session + HUD), LS-3c `gripper` / `photoMemory` / `notebook` (transitions, objets tenus). |
| G5 | « Ghost » existe déjà dans le code (`view.ts:100`, boîte de prévisualisation d'éditeur). | Nommer le module `content/ghost-protocol.ts` et le résultat `'ghost'` explicitement documenté pour éviter la confusion. |

## 4. Articulation des trois chantiers

- **Deux notions d'« archives »** coexistent : TR-01 (terminal d'archives en jeu qui affiche les
  fragments de transmissions débloqués) et Ghost (fichiers statiques `public/archives/`, codes
  leurres). Proposition : un seul vocabulaire diégétique « Archives R-01 », deux mécanismes
  distincts. Les archives statiques Ghost ne sont **jamais** des fragments TR-01 requis (elles
  restent hors du chemin de résolution). Le futur terminal d'archives TR-01b pourra afficher des
  textes Ghost en lecture seule (phase ultérieure GP).
- **Où vit chaque réglage** : `Room.settings` (capacités, règles, activation Ghost, message
  par défaut) → panneau Niveau ; `terminal.ghost` (leurres, message) → inspecteur du terminal ;
  transmissions TR-01 → catalogue **de campagne**, panneau « Transmissions » séparé, plus tard.
  Le Ghost Protocol n'utilise pas l'écran de chargement.
- **Studio** : barre existante = Charger / Exporter / Nouvelle scène / Plan / Éditer /
  Éclairage / Aide / Réglages. Ajout d'un seul bouton « Niveau » (édition seulement).
  « Réglages » reste aux préférences locales du joueur (dont le mode de chargement).

## 5. Ordre de mise à jour proposé

| Lot | Contenu | Critères d'acceptation | Dépend de |
|---|---|---|---|
| **U0** | Intégrer `feat/loading-animation-v5` + corrections C1–C4, C6. | typecheck, lint, unitaires, build, e2e complet verts ; test e2e du boot ; mesure boot avant/après (≥ 10 échantillons, cache froid) dans STATUS. | — |
| **U1** (LS-1) | `Room.settings` facultatif, schéma v11, `content/level-settings.ts` (résolveur pur), export JSON Schema, room-bundle. Aucun interrupteur visible. | Anciennes salles identiques (fingerprint, snapshots) ; roundtrip import/export ; clés inconnues refusées. | — (parallélisable avec U0) |
| **U2** (LS-2) | Bouton « Niveau » : Général (titre, spawn), Ambiance (réutilise `ambienceControls`), Robot (batterie existante). Déplace la section salle de l'inspecteur. Corrige la propriété `floorPlan.ambience.level` ↔ `room.lighting.ambient`. | Undo/redo, brouillon, retour plan 2D sans perte ; e2e Studio. | U1 |
| **U3a** | Capacités `lamp`, `jump` : garde dans `World.perform`, HUD désactivé avec motif, lampe éteinte à l'entrée. Scène Lab. | Action directe et via `apply` refusées ; rejeu déterministe ; aucun changement sans `settings`. | U1, U2 |
| **U3b / U3c** | `camera` / `projector` / `zoom`, puis `gripper` / `photoMemory` / `notebook`. | Idem + transitions de salle, objet tenu, mémoire photo conservée. | U3a |
| **U4** (GP-1) | `terminal.ghost` (v12), résultat `'ghost'`, message `textContent`, aucune note au carnet, onglet Ghost du Niveau (activation + message). Scène `terminal-lab`. | Réponses réelles inchangées ; collision réel/leurre refusée ; Ghost OFF = `incorrect` ; snapshots inchangés après Ghost. | U1, U2 |
| **U5** (GP-2) | Une archive statique écrite à la main sous `public/archives/r01/`. | e2e sur build `/AGI-R/` : zéro requête archives au boot, en salle, après réponse Ghost ; 404 sans effet. | U4 |
| **U6** (GP-3 / LS-4) | Inspecteur du terminal (leurres), diagnostics auteur du Niveau. | Validation, undo/redo, export/import. | U4 |
| Plus tard | TR-01b–d (fragments, terminal d'archives, panneau Transmissions), LS-6 (PhotoProjection paresseuse). | Selon docs/14 et docs/level-settings. | U0, U3 |

Budget commun (à mesurer, pas acquis) : 20 FPS nominal / 30 max inchangés, 0 dépendance, 0
travail par frame ajouté, surcoût JS du chunk de boot ≤ 4 Kio gzip pour U0+U1.

## 6. Décisions demandées au concepteur

1. **C1** — rechargements internes en carte compacte (recommandé) ou plein écran V5 partout ?
2. **C3** — le fond `#070e09` doit-il devenir le fond global du jeu ?
3. **U3** — commencer les capacités par `lamp` + `jump` (recommandé) ou par `camera` / `projector` ?
4. **G1** — renuméroter les deux docs de la branche design en 28/29 ?
