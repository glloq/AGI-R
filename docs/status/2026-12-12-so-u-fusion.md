# Préparation de la fusion des lots SO-U vers `main` (2026-12-12)

Pour l'agent qui fusionne. Demande de greg du 12 décembre : préparer la fusion sur `main` ; la
fusion elle-même est faite par le fil qui tient le projet, quand c'est possible.

## Quoi fusionner

- Branche : `claude/happy-albattani-1ztx5p`. Code testé : `b25af7c` ; les commits suivants n'ajoutent
  que cette note.
- Elle **contient `main` à `c992358`** (PR #165, sélecteur de couleur), fusionné en local : tant que
  `main` ne bouge pas, la fusion est sans conflit. Si `main` a avancé, fusionner `main` dans la
  branche en local d'abord (`git merge origin/main`), comme le veut docs/80 ; la branche ne touche
  aucun fichier en `merge=union` (`docs/STATUS.md`, `src/content/schema-version.ts`).
- Elle **contient SO-V5** (commit `ccde0be`, PR #155, encore ouverte) : les lots SO-U sont bâtis
  dessus. Fusionner cette branche fusionne donc aussi SO-V5 ; la PR #155 n'a alors plus rien à
  apporter et peut être fermée. L'autre ordre marche aussi : #155 d'abord, puis cette branche.
- Aucune PR n'est ouverte pour cette branche.

56 fichiers, +4 983 / −465 lignes face à `main`. Lots, un compte rendu chacun dans `docs/status/` :

| Lot | Ce qu'il apporte | Touche |
|---|---|---|
| SO-V5 | Moteur de son étendu : décroissance, passe-bande, 6 couches, variation, gain en dB | jeu (lecteur audio), schéma (champs optionnels), atelier |
| SO-U1 | Atelier Sons dans les panneaux du Lab, étage et zoom dans le coin du plan | Lab |
| SO-U2 | Sources en arbre par étage et par pièce, nœud « Robot », bibliothèque, onglet « Ajouter » | Lab |
| SO-U3 | Inspecteur par usage, une portée par objet, préécoute en pied | Lab |
| SO-U4 | Types de points en couleurs, filtres cumulables, « Son continu » | Lab |
| SO-U5 | Ligne de budget « Sons » avec détail | Lab |
| SO-U9 | Zones d'écoute sur le plan ; son assourdi derrière un mur | jeu (règle d'écoute, lecteur), Lab |
| SO-U10 | Le son entre les étages, réglable par source ; objets sur le plan des sons | jeu (règle d'écoute), schéma (un champ optionnel), Lab |
| SO-U11 | Passe d'optimisation de l'atelier | Lab ; jeu : un cache dans la règle d'écoute, résultats identiques |
| SO-U12 | Les sons dans l'export joueur | Lab (export) |

## Ce que le coordinateur doit donner ou trancher

1. **Préfixe de lot « SO-U »** : provisoire, jamais reçu du coordinateur (docs/80). Les fichiers
   `docs/status/2026-12-12-so-u*.md` et les noms de tests le portent ; à confirmer ou à renommer.
2. **`docs/87-atelier-sons-interface.md`** : document sans numéro, faute d'en avoir reçu un.
   `tests/doc-numbers.test.ts` passe (aucun numéro en double). Lui donner un numéro, ou le laisser
   ainsi.
3. **Variante « sas hydraulique »** (démonstration de SO-V5) : absente de la nouvelle Complexe, qui
   garde une seule variante sonore (décision de CX-1 pour le budget audio « PC modeste »). Elle
   reste dans `tests/fixtures/maps/complexe-v1.ts`. Décision de greg attendue.
4. **Fichiers du jeu changés par la branche**, pour mémoire (greg a demandé le 12 de ne plus toucher
   au cœur ; ces changements datent d'avant) : `src/audio/sound-player.ts` et `cue-assets.ts`
   (SO-V5, passe-bas des sons assourdis de SO-U9), `src/audio/occlusion.ts` (planchers, `soundPath`,
   cache de SO-U11), `src/apps/session.ts` (14 lignes : appel de `soundPath`, attribut
   `data-sound-muffled`). Le carnet n'est pas touché.

## Schéma des salles

Champs **optionnels ajoutés** seulement : `ROOM_SCHEMA_VERSION` ne monte pas, aucune migration,
`MIGRATION_ORDER` inchangé. Un ancien document reste valide.

- SO-V5 : `attack`, `decay` sur une couche ; `filter`, `q` sur une couche de bruit ; `vary` sur une
  recette ; 6 couches au lieu de 4.
- SO-U10 : `soundTransmission.floor` (part du son qui traverse un plancher ; absente : 20 %).

Niveaux publiés régénérés (`npm run game:package`) : aucun fichier de `public/game/` ne change.

## Poids et coûts

- Jeu : **425,1 ko gz** de JavaScript initial, contre 424,3 ko pour `main` à `c992358` (les deux
  construits et mesurés ici avec `npm run build` puis `npm run budget:game`). **+0,8 ko**, sous le
  seuil de 1,5 ko : pas de note dans `tools/budget-notes/`. Cible 450 ko, limite 500 ko.
- Atelier Sons : module du Lab à la demande, 65,4 ko brut (24,1 ko gz) ; absent du jeu.
- `docs/couts/lab.md` et `docs/couts/jeu-interface.md` sont à jour (SO-U9 à SO-U12).

## Complexe (code 4127) : où regarder

La carte est celle de CX-1, plus le **Jingle d'accueil** (haut-parleur d'ambiance au mur nord du
hall, portée 8 m, joué une fois au démarrage). Garde-fous vérifiés par `tests/maps.test.ts` :
`checkFloorPlan` sans problème, 118 objets, budget « PC modeste » sans dépassement.

- **En jeu** : le jingle sonne une fois au départ, clair dans le hall. La ventilation de l'étage de
  ZIA revient toutes les 10 s : claire à l'étage, assourdie dans le hall, sous elle (côté est).
- **Lab, Sons** : choisir le Jingle d'accueil (pastille violette). Sa zone s'arrête au mur est et
  continue en pointillés dans la salle rouge ; « Simuler les portes ouvertes » la fait passer par la
  porte ; à l'étage, la marque « ↓ RDC ». Filtres de types au-dessus du plan, arbre à gauche,
  inspecteur à droite, ligne « Sons » sous l'en-tête.
- **Exporter** → « Exporter pour le jeu » : le message compte « 2 réglage(s) de son sans effet ».

## Tests sur l'état à fusionner

Lancés en entier sur `b25af7c` :

- `npx tsc --noEmit` : sans erreur. `npx eslint .` : sans erreur.
- `npm test` : 350 fichiers, 4 100 tests réussis, 2 sautés (ceux de `main`, inchangés).
- `npm run game:package` : 4 tests réussis, rien de modifié.
- `npm run build`, `npm run budget:game` : voir « Poids et coûts ».

Suite navigateur complète : 468 tests réussis, voir « Suite navigateur » ci-dessous.

## Limites connues

- **Implémenté et testé ; non qualifié sur matériel.** Les mesures de coût viennent d'un Chromium
  sans carte graphique ; l'assourdissement (`MUFFLE_HZ`, 700 Hz) et la part des planchers (20 %)
  sont des premiers réglages, à juger à l'oreille.
- Lots prévus et non faits : SO-U6 (point sonore), SO-U7 (texte flottant), SO-U8 (ambiance
  importée) ; voir `docs/87-atelier-sons-interface.md`.

## Suite navigateur

Suite complète, une passe sur `b25af7c` (le commit suivant, `0a9e9b0`, n'ajoute que cette note), le
13 décembre. Un seul navigateur, réglages de la CI (`CI=1`, 2 reprises), `--trace off`, en deux
moitiés équilibrées lancées l'une après l'autre :

    node tools/e2e-shard.mjs 1/2   puis   CI=1 npx playwright test <ces tests> --trace off --reporter=list
    node tools/e2e-shard.mjs 2/2   puis   la même commande

| Moitié | Tests | Réussis | Échecs | Instables | Durée |
|---|---:|---:|---:|---:|---:|
| 1/2 | 238 | 238 | 0 | 1 | 55,2 min |
| 2/2 | 230 | 230 | 0 | 0 | 49,4 min |
| **Total** | **468** | **468** | **0** | **1** | 104,6 min |

**Aucun échec.** Un test instable, réussi à la première reprise : `tests/e2e/hud-joueur.spec.ts:49`,
« Game over : batterie à 0 %, écran noir « LOW BATTERY »… ». À la première tentative, l'indicateur
`.player-lag` est resté caché pendant les 10 s d'attente. C'est un test de `main` sur l'interface du
joueur, que cette branche ne modifie pas ; il dépend du temps réel, sur une machine sans carte
graphique.

`main` n'a pas bougé depuis `c992358` à la fin de la passe : **la branche est prête à être fusionnée.**

### Seconde passe, indépendante

Une autre session a relancé la même suite en même temps, dans un autre conteneur, sur `0a9e9b0` (même
code que `b25af7c`), le 13 décembre de 00 h 18 à 02 h 10 (heure de Paris), avec les mêmes commandes
plus `AGI_R_CHROMIUM=/opt/pw-browsers/chromium` (le Playwright du dépôt, 1.65.1, y cherchait une autre
version du navigateur que celle installée) :

| Moitié | Tests | Réussis | Échecs | Reprises | Durée |
|---|---:|---:|---:|---:|---:|
| 1/2 | 238 | 238 | 0 | 0 | 55,8 min |
| 2/2 | 230 | 230 | 0 | 0 | 54,1 min |
| **Total** | **468** | **468** | **0** | **0** | 109,9 min |

Aucune reprise dans cette passe : `hud-joueur.spec.ts:49` y a réussi du premier coup, ce qui confirme
une instabilité de temps réel et non un défaut de la branche. `git fetch origin main` à la fin :
toujours `c992358`.

### Après la fusion de `main` à `686a058` (PR #164, Z-12)

`main` a reçu Z-12 pendant les passes ci-dessus. Fusionné en local dans la branche (`d16d2ce`), sans
conflit, bien que trois fichiers soient touchés des deux côtés (`src/apps/session.ts`,
`src/content/maps/complexe.ts`, `src/content/room.ts`). Relancés en entier sur `d16d2ce` :
`npx tsc --noEmit` et `npx eslint .` sans erreur ; `npm test` : 351 fichiers, 4 106 tests réussis,
2 sautés ; `npm run game:package` : 4 tests réussis, rien de modifié ; jeu 427 ko gz (cible 450).

Troisième passe de la suite navigateur lancée sur `d16d2ce` (mêmes commandes). **greg a demandé de
fusionner sans attendre sa fin** (13 décembre, 2 h 36 heure de Paris) : à ce moment, moitié 1/2,
132 tests réussis sur 238, aucun échec, aucune reprise. La passe continue après la fusion ; son
résultat final est donné dans le fil du projet, et tout échec sera corrigé sur une nouvelle branche.

## Décisions après la fusion (2026-12-13)

Fusion faite : PR #166 (`fa05603`) ; PR #155 fermée. Réponses de greg et du coordinateur :

- **540** Préfixe de lot « SO-U » : gardé tel quel.
- **541** Le document de l'interface prend le numéro 87 : `docs/87-atelier-sons-interface.md`.
- **542** Variante « sas hydraulique » : laissée hors de Complexe, aucun test ni démonstration n'en a
  besoin (elle reste dans `tests/fixtures/maps/complexe-v1.ts`).
