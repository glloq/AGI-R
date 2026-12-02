# 16 — Plan de tests et de non-régression

## Commandes

| Commande | Ce qu'elle vérifie | Résultat au dernier passage |
|---|---|---|
| `npm run typecheck` | TypeScript strict | réussi |
| `npm run lint` | ESLint | réussi |
| `npm test` | tests unitaires et d'intégration, dont les frontières de couches | 102 fichiers, 706 réussis, 2 ignorés (Blender absent) |
| `npm run build` | paquets de production | réussi |
| `npm run test:e2e` | navigateur (Chromium ; rendu logiciel dans ce conteneur) | voir [README](README.md), « Tests » |
| `npm run audit:imports` | graphe d'imports, rapport | 0 cycle, 0 frontière franchie |
| `npm run bench:sim` | coût et déterminisme de la simulation | 312 empreintes identiques à la référence |
| `node tools/engine-audit/render-bench.mjs` | campagne de rendu | [11](11-benchmarks.md) |

## Tests ajoutés par ce chantier

| Fichier | Garantie |
|---|---|
| `tests/shadow-filter.test.ts` | le correctif de shader s'applique à Three.js tel qu'installé et échoue bruyamment si Three.js change ; le rayon de chaque ombre suit le filtrage ; politiques du niveau ; salle sombre ; la lampe ne prend jamais le créneau d'une lampe de l'auteur |
| `tests/room-migration.test.ts` (complété) | v19 → v20 ne change que le numéro ; chaque version de 5 à 19 arrive à la version courante ; versions inconnues laissées au schéma |
| `tests/level-manifest.test.ts` | déterminisme et invalidation du manifeste ; même règle de fusion que la vue ; même plan de lumière que le moteur ; politiques ; dépendances des sorties ; **toutes les salles livrées dans les pires cas de docs/03** |
| `tests/resolution-governor.test.ts` | régulateur sur horloge simulée : inaction, descente, plancher, saccade isolée, essais de remontée espacés, retour à 100 %, cible 30 img/s |
| `tests/architecture.test.ts` | aucune couche n'importe une couche supérieure ; three seulement dans `rendering/` et `apps/` ; aucun cycle |
| `tests/e2e/engine-settings.spec.ts` | onglet du Lab ; bascule du filtrage **sans aucun programme lié** ; retour à l'image d'origine ; scène d'indice d'ombre, lampes allumées : l'image change (0,01 % des pixels) sans qu'aucun pixel bouge de plus d'un dixième de l'échelle ; ombre de la lampe selon la politique en Éco ; lampe à ombre en Éco dans une salle sombre ; export v20 |
| `tools/engine-audit/sim-bench.test.ts` | hors `npm test` : mêmes entrées, même état final dans chaque salle et chaque mode |

## Garanties existantes dont dépend ce chantier

| Garantie | Test |
|---|---|
| La logique optique donne les mêmes valeurs dans tous les profils | `tests/optics-parity.test.ts` |
| Rejeu déterministe (instantané + entrées) | `tests/replay.test.ts`, `tests/world.test.ts` |
| Budgets de lumière et suivi du robot | `tests/lighting.test.ts`, `tests/level-needs.test.ts`, `tests/floor-plan-v9.test.ts` |
| Bail des ressources partagées | `tests/lease.test.ts` |
| Cadence 20 / 30 img/s selon le taux de l'écran | `tests/core.test.ts` (horloge du moteur) |

## Manques, par priorité

1. **50 allers-retours en navigateur** avec relevé du tas et du nombre de programmes : NON FAIT.
2. **Comparaisons visuelles par profil** sur des scènes de référence (marquage révélé, projection) : une seule comparaison automatique existe (filtrage, sur la scène d'indice d'ombre). Un outil de capture par profil reste à écrire.
3. **Lisibilité des indices d'ombre avec une lecture** : comparée en vue d'ensemble seulement ; la vue rapprochée du robot et un écran réel restent à faire. Leçon de ce chantier : la vue d'édition sous « lumière de travail » ne dessine aucune ombre, une comparaison d'images y est vide de sens (première version du test, corrigée).
4. **Firefox** : aucune exécution automatique.
5. **Mesures sur matériel** : Intel HD 4400 / HD 520, protocole complet — seule voie de qualification.
