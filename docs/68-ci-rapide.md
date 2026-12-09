# CI plus rapide (2026-12-09)

Demande de greg : la validation sur GitHub prend trop de temps. Mesures prises sur les runs de CI du 8 et du 9 décembre.

## Constat

- **Chaque push vers une branche qui a une PR lançait la CI deux fois** (`push` et `pull_request`) : 16 jobs au lieu de 8, pour le même code. Le compte a droit à 20 jobs à la fois ; avec plusieurs fils actifs, les jobs attendaient jusqu'à 25 min avant de démarrer.
- **Runners déséquilibrés.** `--shard` de Playwright coupe la liste ordonnée des tests en parts égales en nombre : le runner qui recevait les parcours de `sandbox.spec.ts` durait 30 min, un autre 18, les deux runners « campagne » 2 et 6 min. Le run attendait toujours le plus lent.
- La suite navigateur coûte **122 min** de runner par passage (377 tests, mesurés sur la CI) ; l'installation (npm, Chromium, build) ne prend qu'environ 1 min par runner.
- Durée murale d'un run sur `main` sans file d'attente : 25 à 31 min.

## Ce qui change

1. **Un seul run par push**, sur toute branche (`push`), plus de `pull_request` : la PR affiche les vérifications de son dernier commit. `workflow_dispatch` permet de relancer à la main. Les fusions dans `main` gardent leur run complet.
2. **Huit runners équilibrés par durée** : `tools/e2e-shard.mjs` pèse chaque test avec sa durée mesurée (`tests/e2e/durations.json`) et les distribue du plus long au plus court, chacun au runner le moins chargé (≈ 15,3 min de tests par runner). Tous les runners calculent la même répartition : chaque test tourne une seule fois. Un test absent du fichier (nouveau) tourne quand même, pesé à la durée médiane.
3. **Garde-fou** : le job `checks` lance `node tools/e2e-shard.mjs --check 8`, qui demande à Playwright ce que sélectionne chaque runner et échoue si un test manque ou tourne deux fois.
4. Chaque runner imprime la durée de ses tests dans son journal (lignes `e2e-durée`).

Aucun test supprimé, sauté ni mis en quarantaine.

## Gain attendu

| | Avant | Après |
|---|---|---|
| Jobs par push sur une branche avec PR | 16 | 9 |
| Runner le plus lent (tests) | 30 min | ≈ 16 min |
| Durée murale sans attente | 25–31 min | ≈ 17–18 min |
| Attente en file quand plusieurs fils poussent | jusqu'à 25 min | divisée environ par deux (deux fois moins de jobs) |

## Rafraîchir les durées

Quand des tests sont ajoutés ou deviennent plus lents, l'équilibre se dégrade doucement. Pour le refaire à partir d'un run complet :

```
for id in $(gh api "repos/glloq/AGI-R/actions/runs/<run>/jobs" --jq '.jobs[]|select(.name|startswith("e2e"))|.id'); do
  gh api repos/glloq/AGI-R/actions/jobs/$id/logs > /tmp/e2e-$id.log
done
node tools/e2e-durations.mjs /tmp/e2e-*.log
node tools/e2e-shard.mjs --plan 8
```

## Pistes non appliquées (choix de greg)

- Suite légère sur les branches (unitaires et tests navigateur des parties touchées), suite complète sur `main` et chaque nuit.
- Tests les plus longs (parcours de plus d'une minute : campagne au clavier, conduits jumeaux, démos de `sandbox.spec.ts`, endurance de 50 chargements) seulement sur `main` et la nuit : environ 20 min de runner en moins par push.
- Plus de runners (10 ou 12) : ≈ 13 ou 11 min, mais plus de jobs par push, donc plus d'attente quand plusieurs fils poussent ensemble.
