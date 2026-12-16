# Prompt à envoyer à Codex (copier le bloc)
```text
Travaille sur le dépôt glloq/AGI-R, branche study/automatiser-orchestrateur. Récupère son dernier HEAD et préserve tout changement existant.

Objectif : implémenter progressivement la refonte complète de l'onglet Automatiser comme orchestrateur central de l'expérience joueur, à partir de l'étude O00–O02d déjà versionnée. Ne recommence pas l'étude à zéro et ne crée pas un nouveau prototype HTML indépendant à la place du vrai Lab.

Lis AGENTS.md, les docs obligatoires du dépôt et docs/automatiser-orchestrateur/07-passation-codex.md. Utilise 01-perimetre.md, 02-ui-cible.md, 03-ux-cible.md, 04-feuille-de-route.md, 05-validation.md, 06-journal.md et O03-plan-integration.md comme références vivantes. Les prototypes O02b/O02c servent de preuves ergonomiques et non de moteur à importer.

Je te délègue les choix techniques réversibles. Privilégie les décisions D01–D08 recommandées dans la passation : interface hybride native, palette contextuelle, feuilles auteur, graphe Canvas, sous-nœuds de projection, inspecteur commun, séquences compactes, robot/joueur/vue/ZIA, copie avec remappage, test et diagnostic natifs. Si le code actuel permet une solution plus simple et mieux adaptée, choisis-la et justifie l'écart.

Commence par O03-0 (checkout Node 24, baseline et tests réels). Je t'autorise à progresser par tranches qualifiées : O03a, O03b, O03c, O04, O05 puis O06 à O14 selon dépendances. Pour une tranche UI sans changement de schéma/runtime, qualifie son périmètre sans attendre tous les ports futurs. Ne déclare pas les gates globaux ni la validation auteur/matérielle réussis sans preuve. Arrête uniquement les tranches réellement bloquées, documente la cause et continue les travaux indépendants compatibles. Ne contourne pas les tests ou le contrat du dépôt.

Réutilise Room, editor.commit, GraphView, levelLogic, réactions, signaux, timeline, plan 2D et contrôleurs natifs. Pas de second moteur, second renderer, bus universel, serveur, logique spécifique à une salle, ports fictifs ou stockage parallèle des règles. Sépare métadonnées auteur, état de test et jeu exporté. Garde toutes les fonctions existantes et les indices. Respecte 20 FPS nominal / 30 FPS max et la limite dure 500 ko du jeu (cible ~450 ko selon AGENTS.md).

À chaque sous-lot : inspecte le code, compare les options si nécessaire, implémente une tranche utilisable, teste nominal/refus/undo/navigation/save/export selon impact, vérifie lint/typecheck/unitaires/E2E/build/budget selon AGENTS.md, mesure les coûts si concernés. Actualise systématiquement les deux documents cibles UI et UX, le journal et les preuves de validation ; produis le compte rendu docs/status prescrit et commits cohérents. Préserve l'historique, ne désactive aucun test, ne modifie pas main et ne fusionne pas dans main.

Avance autant que les preuves et les outils le permettent, sans t'arrêter après un simple plan. Pousse les tranches cohérentes sur la branche d'étude si disponible, indique les commits, les tests réellement lancés, les blocages et le point de reprise. Pour une preview vérifiée, donne le lien et trois gestes à tester. À la fin, prépare une branche réellement testable et un bilan des fonctionnalités livrées/restantes ; ne prétends pas avoir qualifié ce que tu n'as pas mesuré.
```
