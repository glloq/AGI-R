# AUTO-4e.7 — « Orchestrer » et un seul graphe (2026-12-18)

Demande de greg (2026-12-18, 10 h 52) : « fait les changements pour l'onglet orchestrer (ancien automatiser) ».

- L'atelier « Automatiser » s'appelle « Orchestrer » dans tout le Lab (bouton des ateliers, messages, aides). L'adresse `atelier=automatiser`, les noms de fichiers et les identifiants du code ne changent pas (liens et sauvegardes gardés).
- Onglets : seul « Graphe » reste. « Réactions » et « Câblage avancé » montrent leur onglet seulement quand ils sont ouverts (« En grand » depuis la fiche du volet droit, ou pendant le test, où le graphe n'existe pas) ; on revient par « Graphe » ou ←.
- L'atelier s'ouvre toujours sur le Graphe. La préférence `classic` (jamais écrite par l'atelier) sert aux tests des anciennes vues : `automationWithoutGraph` (tests/e2e/helpers.ts).
- Tests : Vitest 434 fichiers verts ; 24 specs navigateur d'Orchestrer (123 tests) verts, 3 adaptés puis rejoués (19/19).
