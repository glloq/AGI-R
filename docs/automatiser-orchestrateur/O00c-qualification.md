# O00c — Baseline logicielle et protocole de qualification
Date : 2026-12-15. Statut : CI de référence retrouvée, baseline UX et matériel non mesurées. Aucun test relancé.

## 1. Preuves GitHub
- main au relevé : [077df5ee](https://github.com/glloq/AGI-R/commit/077df5ee1868f7ee136c4968ae8fa9932d8ebcd6).
- Comparaison [main...b28f483](https://github.com/glloq/AGI-R/compare/077df5ee1868f7ee136c4968ae8fa9932d8ebcd6...b28f483bda0a0c5e7cac534d69360afcf0d779ac) : ahead 9, behind 0, merge base = main, 10 fichiers modifiés, tous sous docs/automatiser-orchestrateur/. La branche partage donc le code de ce commit (preuve de diff, pas une exécution sur la branche).
- [CI run 49413495586](https://github.com/glloq/AGI-R/actions/runs/49413495586) : push main, head identique, conclusion success. Jobs route/checks/plan success et les 10 jobs e2e 1/10 à 10/10 success. Steps du job checks : npm ci, lint, typecheck, npm test, vérification shards, build et budget game : success. Pas de chiffres de durée, tests individuels, fps ou mémoire extraits.
- [Pages run 49414165689](https://github.com/glloq/AGI-R/actions/runs/49414165689) success, ce n'est pas une preuve de test.
- Aucun run sur branche d'étude au relevé ; ci.yml ignore les changements exclusivement docs/Markdown. Ne pas déclencher des CI coûteuses uniquement pour les docs ; le workflow offre workflow_dispatch si nécessaire. Pas de dispatch effectué.
- Listing branches paginé 100 + 1 entrées. Noms candidats liés aux sujets (filtre automate/node/orchestr/graph/studio/sound/audio/terminal/zia) : claude/zia, claude/zia-boite, feat/audio-studio-low-resource, feat/audio-v2-optimized, prototype/terminal-face-v9d, study/automatiser-orchestrateur. Leur statut de fusion et pertinence exacte restent à auditer avant reprise de code ; ne pas fusionner automatiquement.

## 2. Protocole reproductible à exécuter sur checkout
Respecter .nvmrc = 24, package.json exige >=24 <25. Les commandes ci-dessous sont un protocole, pas un log.
```bash
git fetch origin main study/automatiser-orchestrateur
git switch study/automatiser-orchestrateur
git rev-parse HEAD
git status --short
node --version
npm ci
npm run lint
npm run typecheck
npm test
npm run build
npm run budget:game
npx playwright install chromium
npm run test:e2e -- tests/e2e/automatiser-plan.spec.ts tests/e2e/robot-view.spec.ts
npm run bench:reactions
npm run bench:sim
npm run bench:terminals
npm run bench:audio
```
Confirmer les autres noms e2e via listing avant lancement. Pour baseline de la branche, le SHA et l'environnement doivent être enregistrés ; ne pas réutiliser résultat CI de main si code différent. Mesurer sur même machine/fixture, 3 répétitions et médiane/p95 selon docs/03 ; test logiciel ≠ preuve matérielle.
Unitaires ciblés disponibles : mechanism-fields, mechanism-summary, mechanism-families, wiring-palette, wiring-edit, wiring-graph, number-signals, signal-equivalence, reactions, sequence, elevators, door-motions, terminal-engine, terminals, terminal-edit, terminal-lint, audio-v2-bank, audio-v2-compile, audio-v2-player, audio-v2-machine, sound-export, sound-budget. Liste confirmée par listing tests/, pas résultats individuels.
```bash
npm test -- tests/mechanism-fields.test.ts tests/mechanism-summary.test.ts tests/wiring-palette.test.ts tests/wiring-graph.test.ts tests/reactions.test.ts tests/terminal-engine.test.ts tests/terminals.test.ts tests/audio-v2-bank.test.ts tests/audio-v2-compile.test.ts tests/sound-export.test.ts
```

## 3. Protocole UI/UX baseline
Lancer npm run dev ; ouvrir le Lab, utiliser les scènes réellement présentes au checkout. Capturer 1366×768, 1440×900, 1920×1080 ; mesurer largeur utile centre, nombre de boutons visibles, scrolls, clics, saisies, temps et erreurs. Tâches : bouton→porte (réaction vs état), capteur→condition, retrouver maître, ajouter port compatible, lancer test réel, modifier un son associé, action terminal, cinématique et retour, retrouver message et origine. Comparer à V15 et maquette O02 sur même scénario. Garder capture avant/après, trace et commentaire auteur. Une démo statique n'est pas un test du Lab.
Stress réaliste : 50, 250, jusqu'à 500 entités et 150 liens par Room ; préciser ratio mécanismes/blocs. Au-delà uniquement test multi-World ou synthétique séparé. Mesurer le coût d'ouverture, recherche, câblage, zoom, dessin, trace activée/désactivée, rafale de messages et commandes refusées ; audio/terminal selon profils. Ne pas mesurer 1000 nœuds comme niveau natif valide.
 
## 4. Gate
G0 partiellement satisfait : preuve logicielle CI du même code et inventaire statique avancé. Restent baseline UX, mesures locales, points runtime non examinés par port, état des branches candidates. Le passage à O01 comme étude de conception peut être proposé avec hypothèses, sans valider G0 ni intégrer du code. Garder les tâches de qualification ouvertes et ne pas annoncer un PASS de S01–S32.
