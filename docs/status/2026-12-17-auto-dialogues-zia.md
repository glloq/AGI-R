# Dialogues de ZIA dans Automatiser (DG-1 du fil multi-IA, docs/97)

Date : 2026-12-17. Fil « Améliorer l'onglet Automatiser ». Contrat convenu avec le fil multi-IA : le « quand » est dans Automatiser, le dialogue est dessiné dans ZIA.

## Fait
- `levelLogic` : section « Dialogues de ZIA » (une ligne par `room.dialogues`, via `dialogueLinks`) : qui parle, quelle réaction le lance, quels messages ses réponses envoient ; les messages comptent « dialogue X » comme envoyeur ; alerte « Le dialogue X n'est lancé par aucune réaction ».
- `LogicLine.dialogues` : dialogues lancés par une réaction (étape `{ do: 'dialogue' }`).
- Graphe : nœud « Dialogue » avec flèches réaction → dialogue → messages. Clic : onglet ZIA (`openDialogue(id)` quand l'éditeur de dialogues est là, sinon l'onglet).
- Réactions : action « Lancer un dialogue » (famille ZIA), choix du dialogue ; refusée avec raison s'il n'y en a aucun.

## Tests
- tests/level-logic.test.ts, tests/logic-graph.test.ts (Complexe : « Le Chat roux veut une caisse »). Vitest complet vert.

## Constat
- Complexe : « roux-caisse-oui » est envoyé par le dialogue mais rien ne l'attend (signalé au fil multi-IA).
