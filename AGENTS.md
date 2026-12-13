# Instructions permanentes pour les agents (Codex)

Lire README.md et docs/01-vision.md à docs/09-codex.md avant les changements structurants. docs/08-roadmap.md définit l'ordre des lots ; docs/03-performance.md est le contrat de performance. Pour tout chantier Lab/Sandbox, lire également docs/15-sandbox-objectives.md ; respecter les lots SB, leurs dépendances, les scènes de qualification et le contrat de chargement docs/14-adaptive-loading.md. Pour tout chantier optique ou photographique (miroirs, lentilles, filtres, disquette photo, capteurs de projection), suivre docs/27-moteur-optique-faisabilite.md (lots O0–O7) et le guide auteur docs/28-guide-enigmes-optiques.md : aucun pixel GPU dans la logique, plafonds identiques dans tous les profils (3 projections photo, 8 branches laser), parité de `tests/optics-parity.test.ts`.

## Règles impératives
- Rendu normal 20 FPS, plafond 30 FPS pour tous les profils, y compris Studio/Lab en prévisualisation jouable. Ne pas confondre simulation et rendu ; pas de rendu supplémentaire à chaque requestAnimationFrame.
- Priorité aux anciens PC, WebGL 2, TypeScript strict, Three.js direct, Vite, pas de framework 3D additionnel. Aucune dépendance lourde sans justification et benchmark.
- Moteur avant campagne ; aucune logique spécifique à une salle dans le runtime. Player, Studio et Lab partagent le même runtime et les mêmes registres.
- Données JSON versionnées, identifiants stables, schemas et validation aux frontières, migrations explicites, pas de eval ni code arbitraire dans les contenus.
- Pas de monolithe : séparer modules, interfaces, ownership des ressources, logique et rendu. Ne pas créer de packages vides ou de pseudo-fonctions pour simuler de l'avancement ; commencer par un noyau réellement utilisable.
- Ne jamais retirer un indice nécessaire via LOD, mode économique, réglage d'ombres, mipmaps ou compression. Prévoir représentation fonctionnelle de secours et test de lisibilité.
- Ne jamais déclarer un lot terminé si un test échoue, une fonction est simulée ou un résultat de performance n'a pas été mesuré. Distinguer implémenté/testé/qualifié matériel.
- Respecter les modifications existantes ; éviter les refontes hors sujet, conserver les interfaces compatibles ou fournir migration.

## Méthode
1. Inspecter le dépôt et l'état des lots ; choisir le premier lot non validé.
2. Implémenter une tranche verticale utilisable, avec tests unitaires et intégration.
3. Lancer typecheck, lint, tests, build, tests navigateur quand disponibles ; noter commandes et résultats exacts. Doser les tests selon la règle « Tests : ciblés d'abord » ci-dessous.
4. Ajouter une scène reproductible pour chaque nouvelle capacité graphique ou mécanisme.
5. Écrire le compte rendu du lot dans **son propre fichier** `docs/status/AAAA-MM-JJ-<lot>.md` (date, commit, lots, tests, limites, mesures réelles, prochaines tâches ; voir docs/status/README.md), jamais dans `docs/STATUS.md` (journal figé au 2026-12-11). Mettre à jour le rapport de la partie touchée dans `docs/couts/` quand le poids, le coût par image, la mémoire ou les shaders changent. Documenter les décisions structurantes dans docs/adr/.
6. Garder chaque PR cohérente, petites dépendances, tests non régressifs. Ne pas modifier des paramètres de dépôt, publier de secrets ou déployer un backend sans instruction.
7. En cas de blocage, documenter précisément et continuer les tâches indépendantes. Pas de contournement des critères.

## Travail en parallèle sans conflits (docs/80)
- Plusieurs fils travaillent en même temps : n'écrire un numéro partagé (doc, ADR, préfixe de lot, plage de questions) qu'après l'avoir reçu du coordinateur. `tests/doc-numbers.test.ts` refuse un numéro de `docs/`, `docs/adr/` ou `docs/engine/` en double.
- Schéma des salles : un champ **optionnel ajouté** ne monte pas `ROOM_SCHEMA_VERSION` et n'ajoute pas de migration (un ancien document reste valide). La version ne monte que pour une vraie conversion (renommer, déplacer, retirer un champ, changer une unité) : son code va dans `src/content/migrations/<id>.ts` et son id en dernière ligne de `MIGRATION_ORDER` (`src/content/schema-version.ts`, en `merge=union`) ; son numéro est sa place dans la liste, donné à la fusion (main + 1). Plus jamais de `toVnn` ni de numéro écrit à la main ; après la fusion de main, régénérer les niveaux publiés (`npm run game:package`) et les contenus JSON.
- Aperçus et PR (docs/90, ADR 0160) : chaque push dont le build passe publie la branche sur `https://glloq.github.io/AGI-R/apercu/<branche, / remplacé par ->/` (Jeu et `studio/` pour le Lab, stockage séparé ; index : `/AGI-R/apercu/`). Donner ce lien à greg dès qu'une nouveauté est testable, sans attendre la fusion. Travailler sans PR ou en PR brouillon (suite légère) ; ouvrir la PR **prête** à la fin du lot : la CI y joue la suite complète sur la branche fusionnée avec `main`, et c'est cette suite verte qui autorise la fusion. Si `main` a reçu entre-temps un lot qui touche les mêmes parties, fusionner `main` dans la branche et attendre la nouvelle suite.
- Une branche = un lot, fusionnée vite. Une branche qui vit plus d'un jour fusionne `main` chaque matin, en local (`git merge origin/main`) : les fichiers en `merge=union` de `.gitattributes`  s'y fusionnent sans conflit, ce que le bouton « Merge » de GitHub ne fait pas.
- Poids du jeu : limite dure 500 ko, cible ~450 ko (greg, 2026-12-11), dans `tools/bundle-budget.mjs` ; un lot ne relève pas la limite. Une branche qui ajoute plus de 1,5 ko au jeu par rapport à main joint `tools/budget-notes/<lot>.md` (quoi, combien, pourquoi pas à la demande). `npm run budget:parts` dit où va le poids ; `docs/couts/` dit ce qui est déjà optimisé.
- Fichiers générés hors du dépôt : `docs/engine/data/import-graph.*` (`npm run audit:imports` les écrit à la demande ; le test d'architecture n'en a pas besoin).

## Carte « Complexe » : la carte crash test
- Complexe (`src/content/maps/complexe.ts`, code 4127) est la carte de test de l'auteur (greg, 2026-12-10) : à chaque grosse évolution du moteur, du rendu ou du Lab (nouveau mécanisme, nouvel élément du plan 2D, nouveau tracé, nouvel effet de lumière, nouveau schéma), l'adapter dans la même PR pour qu'elle montre la nouveauté et qu'il la teste en jeu en quelques minutes. Toute sa logique peut changer (pièces, parcours, énigmes, objectifs).
- Garder ses garde-fous : `checkFloorPlan` sans problème, sous 250 objets (8 de marge), budget « PC modeste » mesuré dans le moniteur de ressources sans dépassement, jeu sous son plafond de poids ; mettre à jour `tests/maps.test.ts` (dont une partie jouée par nouveauté).
- Dans le rapport de fusion, dire où regarder dans Complexe (salle, geste) pour tester la nouveauté.

## Tests : ciblés d'abord
- La suite navigateur complète dure plus de 20 minutes : ne pas la rejouer à chaque itération. Pendant le travail, lancer seulement les tests des parties touchées et de leurs voisines (ce qui importe le module modifié, les scènes et niveaux qui l'utilisent, les tests du même fichier). Typecheck, lint et tests unitaires, rapides, restent lancés en entier.
- Choisir les tests voisins par raisonnement, pas par habitude : suivre les imports (`npm run audit:imports`), le schéma et les migrations touchés, les contenus régénérés, les helpers de test partagés.
- La suite complète (unitaire et navigateur) reste obligatoire aux grandes étapes : avant une fusion vers `main`, à la fin d'un lot qui change le moteur ou le Lab (runtime, rendu, schéma des salles, chargement, registres partagés), après une fusion de `main` qui apporte beaucoup de commits, et après un changement d'outillage (Three.js, Vite, Playwright). Une seule passe, sur l'état final ; ne pas la relancer pour un changement qui ne touche ni le code ni les tests.
- Un test en échec dans une passe complète se rejoue seul, puis avec ses voisins, avant de relancer quoi que ce soit d'autre. Dire dans STATUS ce qui a été lancé en entier, ce qui l'a été de façon ciblée, et pourquoi.
- Cela n'allège aucun critère : un lot n'est pas terminé tant qu'un test qui le concerne échoue, et aucun test n'est sauté, désactivé ou mis en quarantaine pour gagner du temps.

## Commandes cibles
Installer avec npm ci (lockfile commité), npm run dev, npm run typecheck, npm run lint, npm test, npm run test:e2e, npm run build, npm run preview. Adapter au code existant si nécessaire et documenter. Aucune de ces commandes n'est supposée exister avant le lot P0.
