# DG-1 : dialogues des IA en nœuds (+2,1 ko gz au jeu)

- **Quoi** : `src/content/dialogues.ts` (schéma des 8 nœuds, contrôle du graphe, `dialogueLinks`), `src/runtime/dialogues.ts` (exécution déterministe, sauvegarde), l'étape « Lancer le dialogue », le canal des messages dans `runtime/zia.ts`, le dialogue du Chat roux de Complexe.
- **Mesure** (2026-12-17, `node tools/bundle-budget.mjs`) : JavaScript initial 457,0 ko gz sur main, 459,1 ko avec DG-1 (cible 450, limite 500).
- **Pourquoi pas à la demande** : le schéma fait partie de celui du niveau, validé au chargement ; le runtime avance dans le même pas de simulation que les réactions qui le lancent, et la sauvegarde le relit avant la première image.
- **Piste** : `dialogueLinks` et les mots des nœuds ne servent qu'au Lab ; les sortir du chunk du jeu quand l'éditeur DG-2 arrive.
