# CI plus rapide (2026-12-09)

Demande de greg : la validation sur GitHub prend trop de temps. Mesures prises sur les runs de CI du 8 et du 9 décembre.

## Constat

- **Chaque push vers une branche qui a une PR lançait la CI deux fois** (`push` et `pull_request`) : 16 jobs au lieu de 8, pour le même code. Le compte a droit à 20 jobs à la fois ; avec plusieurs fils actifs, les jobs attendaient jusqu'à 25 min avant de démarrer.
- **Runners déséquilibrés.** `--shard` de Playwright coupe la liste ordonnée des tests en parts égales en nombre : le runner qui recevait les parcours de `sandbox.spec.ts` durait 30 min, un autre 18, les deux runners « campagne » 2 et 6 min. Le run attendait toujours le plus lent.
- La suite navigateur coûte **122 min** de runner par passage (377 tests, mesurés sur la CI) ; l'installation (npm, Chromium, build) ne prend qu'environ 1 min par runner.
- Durée murale d'un run sur `main` sans file d'attente : 25 à 31 min.

## Ce qui change

1. **Un seul run par push**, sur toute branche (`push`), plus de `pull_request` : la PR affiche les vérifications de son dernier commit. `workflow_dispatch` relance à la main (suite complète ou légère).
2. **Suite complète sur `main`, chaque nuit et à la demande** (choix 10 et 11 de greg) : les 377 tests sur **10 runners** équilibrés par durée (choix 13) : `tools/e2e-shard.mjs` pèse chaque test avec sa durée mesurée (`tests/e2e/durations.json`) et les distribue du plus long au plus court, chacun au runner le moins chargé (≈ 12,2 min de tests par runner). Un test absent du fichier (nouveau) tourne quand même, pesé à la durée médiane. La nuit (3 h à Paris), le run ne rejoue rien si le dernier commit de `main` a déjà passé sa suite complète.
3. **Suite légère sur les autres branches** (choix 11 et 12), choisie par `tools/e2e-plan.mjs` à partir des fichiers que la branche change par rapport à `main` :
   - les fichiers de test dont le nom partage un mot significatif avec un chemin modifié (`src/apps/mesh-editor/…` → `meshs-*.spec.ts`, `src/runtime/optics/…` → `optics`, `photo-optics`) ;
   - les fichiers de test modifiés eux-mêmes, et ceux qui chargent une salle figée modifiée de `tests/e2e/fixtures/` ;
   - un jeu de fumée rapide (entrée du jeu, échauffement, interface, campagne, départ du robot, en-tête du Lab, barre d'ateliers, Construire, accueil de Meshs) ;
   - un jeu « moteur » (physique, poussée, repos, modes du robot, itinéraire bloqué, contours, ombres, chargement, cartes, objectifs) quand `src/runtime`, `src/rendering`, `src/geometry`, `src/loading` ou `src/core` changent ;
   - **sans les tests de plus d'une minute** (10 tests, 18 min de runner : campagne au clavier, conduits jumeaux, démos de `sandbox.spec.ts`, endurance de 50 chargements…), sauf si la branche modifie leur fichier ;
   - un runner par tranche de 10 min de tests, 10 au plus.
   Un changement de l'outillage commun (dépendances, config Playwright/Vite/TypeScript, `tests/e2e/helpers.ts`, `index.html`, workflows, `tools/e2e-*`) lance la suite complète.
4. **Garde-fou** : le job `checks` lance `node tools/e2e-shard.mjs --check 10`, qui demande à Playwright ce que sélectionne chaque runner et échoue si un test manque ou tourne deux fois.
5. Chaque runner imprime la durée de ses tests dans son journal (lignes `e2e-durée`).

Aucun test supprimé, désactivé ni mis en quarantaine : tous tournent au moins sur `main`. Le risque accepté par greg : une casse qu'une branche ne voit pas apparaît au run de `main` qui suit la fusion.

## Gain attendu

| | Avant | Après |
|---|---|---|
| Jobs par push sur une branche avec PR | 16 | 3 à 12 (selon les parties touchées) |
| Durée murale d'une branche, sans attente | 25–31 min | ≈ 6 à 14 min |
| Durée murale sur `main`, sans attente | 25–31 min | ≈ 14 min |
| Attente en file quand plusieurs fils poussent | jusqu'à 25 min | bien moindre (beaucoup moins de jobs) |

Estimations sur les branches actives du 9 décembre : 1 à 5 runners de suite légère (8 à 42 min de tests au total au lieu de 122).

## Machines inégales et délai des tests

Sur un run complet, chaque runner a mis de 0,65 à 1,33 fois la durée mesurée de ses tests : les machines de GitHub ne vont pas toutes à la même vitesse. Le run dure donc environ 1,3 × 12 min ≈ 16 min de tests au pire. Les scénarios d'environ 55 s (console de maintenance `terminals.spec.ts:39`, pavillon `speaker.spec.ts:6`, flèche de conduit `floor-plan-portals.spec.ts:160`) dépassaient le délai de 60 s sur les machines lentes et échouaient trois fois de suite : le délai d'un test en CI passe à 120 s (30 s en local, inchangé).

## Rafraîchir les durées

Quand des tests sont ajoutés ou deviennent plus lents, l'équilibre se dégrade doucement. Pour le refaire à partir d'un run complet :

```
for id in $(gh api "repos/glloq/AGI-R/actions/runs/<run>/jobs" --jq '.jobs[]|select(.name|startswith("e2e"))|.id'); do
  gh api repos/glloq/AGI-R/actions/jobs/$id/logs > /tmp/e2e-$id.log
done
node tools/e2e-durations.mjs /tmp/e2e-*.log
node tools/e2e-shard.mjs --plan 10
```

Voir ce que la suite légère jouerait pour une branche : `git diff --name-only origin/main...HEAD > /tmp/ch.txt && node tools/e2e-plan.mjs light /tmp/ch.txt`.
- docs/90 (2026-12-13) : aperçus par branche, publication dès le build, suite complète sur la PR prête (ADR 0160).
- docs/159 (2026-12-22) : 13 places partagées par les PR, `main` rejoue la suite légère après une fusion et la complète deux fois par jour, tests déjà verts non rejoués (ADR 0231).
