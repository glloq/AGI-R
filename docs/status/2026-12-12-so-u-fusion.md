# Préparation de la fusion des lots SO-U vers `main` (2026-12-12)

Pour l'agent qui fusionne. Demande de greg du 12 décembre : préparer la fusion sur `main` ; la
fusion elle-même est faite par le fil qui tient le projet, quand c'est possible.

## Quoi fusionner

- Branche : `claude/happy-albattani-1ztx5p`, tête `0a9e9b0` pour le code testé (`b25af7c` plus deux
  commits de documentation), plus le commit qui remplit « Suite navigateur ».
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
2. **`docs/atelier-sons-interface.md`** : document sans numéro, faute d'en avoir reçu un.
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

Suite navigateur complète : voir « Suite navigateur » ci-dessous.

## Limites connues

- **Implémenté et testé ; non qualifié sur matériel.** Les mesures de coût viennent d'un Chromium
  sans carte graphique ; l'assourdissement (`MUFFLE_HZ`, 700 Hz) et la part des planchers (20 %)
  sont des premiers réglages, à juger à l'oreille.
- Lots prévus et non faits : SO-U6 (point sonore), SO-U7 (texte flottant), SO-U8 (ambiance
  importée) ; voir `docs/atelier-sons-interface.md`.

## Suite navigateur

Lancée en entier le 13 décembre 2026 (00 h 18 à 02 h 10, heure de Paris) sur `0a9e9b0`, qui contient
`main` à `c992358` (`main` n'avait pas avancé : `git fetch origin main` le 13 à 02 h 10). Le code
est celui de `b25af7c` : les deux commits suivants ne touchent que `docs/status/`. Typecheck, lint,
`npm test` et `npm run game:package` n'ont donc pas été relancés (voir « Tests sur l'état à
fusionner »).

Commandes, l'une après l'autre, un seul navigateur, réglages de la CI (`CI=1` : 2 reprises) :

```
node tools/e2e-shard.mjs 1/2 > /tmp/shard1.txt     # 229 groupes, 71,8 min prévues
node tools/e2e-shard.mjs 2/2 > /tmp/shard2.txt     # 229 groupes, 71,8 min prévues
AGI_R_CHROMIUM=/opt/pw-browsers/chromium CI=1 npx playwright test $(cat /tmp/shard1.txt) --trace off --reporter=list
AGI_R_CHROMIUM=/opt/pw-browsers/chromium CI=1 npx playwright test $(cat /tmp/shard2.txt) --trace off --reporter=list
```

(`AGI_R_CHROMIUM` : le Playwright du dépôt, 1.65.1, cherche une autre version du navigateur que celle
installée dans le conteneur.)

| Moitié | Tests | Réussis | Échecs | Reprises | Durée |
|---|---|---|---|---|---|
| 1/2 | 238 | 238 | 0 | 0 | 55,8 min |
| 2/2 | 230 | 230 | 0 | 0 | 54,1 min |
| **Total** | **468** | **468** | **0** | **0** | **109,9 min** |

Aucun test instable : aucun n'a eu besoin d'une reprise. Prêt à fusionner.

Déjà passés sur l'état d'avant la fusion des trois derniers commits de `main`, de façon ciblée :
`tests/e2e/sounds-editor.spec.ts`, `speaker.spec.ts`, `game-export.spec.ts`,
`resource-monitor.spec.ts`, 15 tests sur 15.
