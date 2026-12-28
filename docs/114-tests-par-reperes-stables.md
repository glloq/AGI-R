# 114 — Tests e2e par repères stables (lot TESTS-5)

Demande de greg (19 décembre 2026, point 6 de la liste du coordinateur) : rendre les tests moins
fragiles pour que les fusions aillent plus vite. Décision : ADR 0186.

## Le constat (main du 19 décembre, 191 scénarios dans `tests/e2e/`)

| Façon de viser un contrôle | Occurrences | Fichiers |
| --- | ---: | ---: |
| `getByRole(…, { name: '<mots affichés>' })` | 1 737 | 150 |
| `getByLabel('<mots>')` | 415 | 47 |
| `getByText` / `hasText` | 108 | 40 |
| `toHaveText` / `toContainText` (vérifications) | 1 511 | 131 |
| `locator('[data-…]')` (repère stable) | quelques centaines | — |

Les noms les plus visés sont ceux du haut du Lab : « Éditer » (90), « Fermer » (90), l'onglet
« Outils » (66), le groupe « Ateliers » (61), « Réglages du niveau » (32), « Exporter » et sa
fenêtre (29 chacun), « Nouvelle scène » (21)… Un renommage du vocabulaire touche donc beaucoup de
fichiers : TEXTES-1a (vocabulaire de Construire) a modifié 12 scénarios, le passage d'« Automatiser »
à « Orchestrer » 6 ; et chaque fichier modifié est un conflit possible avec les autres fils.

Le code du Lab porte déjà un repère `data-*` sur presque tous ces contrôles (`data-edit-mode`,
`data-atelier-build`, `data-open-level`, `data-left-tab="tools"`…) : il suffit que les tests les
visent.

## La règle

1. **Un scénario vise un contrôle par son repère** `data-*`, rangé sous un nom stable dans
   `tests/e2e/ui.ts` (`hooks.atelier.meshs`, `hooks.open.exporter`, `hooks.dialog.reglagesNiveau`…).
   La clé ne change pas quand le libellé change.
2. **Les mots sont vérifiés une fois**, dans `tests/e2e/libelles.spec.ts` : chaque repère y est
   associé au nom que lit l'auteur (et un lecteur d'écran). Un renommage = une ligne là.
3. **Garde-fou** : `tests/e2e-reperes.test.ts` (suite rapide, sans navigateur) refuse qu'un scénario
   revienne aux noms déjà convertis. On y ajoute un contrôle quand il reçoit son repère.
4. Un bouton qui change de libellé selon l'état (« Éditer » / « Tester ») a un repère par état
   (`hooks.editer`, `hooks.tester` : `aria-pressed`), pour que le test attende le même état
   qu'avant.
5. Ce qui reste écrit en mots : les vérifications de contenu qui sont le sujet du test (un message,
   un résumé, un compte), et les contrôles propres à un seul scénario. Un nouveau test vise de
   préférence un repère ; un nouveau contrôle reçoit un `data-*` quand il est visé par un test.

## Après une fusion de main

Un scénario arrivé de main qui vise encore un mot déjà converti fait échouer
`tests/e2e-reperes.test.ts`. `node tools/e2e-reperes.mjs` le réécrit (idempotent) ; en cas de conflit
sur un fichier de test, prendre la version de main puis lancer l'outil.

## Horloge en pause : attendre que l'image soit dessinée

Avec `page.clock`, un scénario calcule ses images plus vite que le navigateur ne les dessine. Sans carte graphique, un trajet dans une pièce en laisse 13 à 34 s en attente sur les machines de GitHub. La pièce suivante attend la fin de cette file : la campagne (`player.spec.ts`) a ainsi dépassé ses 30 s trois fois de suite sur une machine (PR 611), et réussi sur une autre. File vidée, la même pièce s'ouvre en 0,3 s. Un joueur n'a pas cette file : son navigateur attend chaque image avant la suivante.

`untilDrawn` (`helpers.ts`) attend que la file soit vide. L'appeler avant de changer de pièce ou de mesurer une durée réelle, pas à chaque étape de `goTo` : les longs trajets y perdaient jusqu'à 2,5 fois leur temps et dépassaient leur limite (PR 624).

## Lots

| Lot | Contenu | État |
| --- | --- | --- |
| TESTS-5a | Haut du Lab : ateliers, Éditer/Tester, Charger/Exporter/Nouvelle scène/Plan/Réglages, leurs fenêtres, onglets du volet gauche. 633 lignes dans 119 fichiers (codemod), helpers, libelles.spec.ts, garde-fou. | fait (PR 320) |
| TESTS-5b | Sons (région, onglets du volet gauche avec `data-sound-tab`, fenêtre « Atelier ZzFX »), onglets de « Réglages du niveau » (`data-level-tab`), « Arborescence ». 139 lignes dans 25 fichiers. Outil `tools/e2e-reperes.mjs`. | fait |
| TESTS-5c | « Fermer » des fenêtres : `data-close` sur les boutons « Fermer » du Lab (hors Orchestrer et mini-jeux, travaillés ailleurs), `hooks.fermer` visé dans la fenêtre ; 64 lignes, seulement sur les fenêtres de `hooks.dialog.*` (l'outil vérifie que la variable vise bien l'une d'elles). | fait |
| TESTS-5e | Inspecteur, onglets de Meshs, fenêtres d'Orchestrer et des mini-jeux quand leurs fils auront fusionné. | à faire |
| TESTS-5d | `getByLabel` les plus fréquents (415). | à faire |

Les ateliers ZIA et Orchestrer sont travaillés par d'autres fils : leurs contrôles internes passent
après eux, pour ne pas croiser leurs PR.
