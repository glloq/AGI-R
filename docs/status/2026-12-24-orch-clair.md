# ORCH-CLAIR : Orchestrer clair et facile (2026-12-24)

- Fait : arrivée en phrases par pièce, réglages au centre, choix en deux temps avec recherche, « + Quand… faire… », volet gauche sans doublon, schéma à un clic. docs/174, ADR 0246.
- Complexe : aucun objet ajouté, ses 69 réactions et liens servent de démonstration.
- Tests : `tests/logic-phrases.test.ts`, `tests/e2e/orchestrer-phrases.spec.ts` ; les tests du graphe partent de « Schéma » (`schemaMode`).
- Pas de montée de schéma, rien de plus dans le jeu.
- Suite possible : éclairer dans la vue 3D les objets de la phrase survolée.
