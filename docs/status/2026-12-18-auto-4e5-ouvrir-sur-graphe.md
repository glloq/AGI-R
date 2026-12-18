# AUTO-4e.5 (1re moitié) — l'atelier s'ouvre sur le Graphe (2026-12-18)

- « Automatiser » s'ouvre désormais sur « Graphe » (un seul graphe, réponse 921 de greg). Il se rouvre ensuite sur la dernière vue choisie : préférence `graph` (vrai par défaut) à côté de `view` dans `agi-r.automation-editor.v1`.
- Hors édition, rien ne change (le graphe n'existe qu'en édition).
- Tests : les specs qui testent « Réactions » ou « Câblage avancé » démarrent sur ces vues via `automationWithoutGraph(page)` (tests/e2e/helpers.ts) : automation-editor, automatiser-qualification, capability-hud, level-palette, logique-niveau, reaction-motions, reactions, robot-gestures. Nouveau test : `automatiser-graphe-fils.spec.ts` « l'atelier s'ouvre sur le Graphe ».
- Reste : porter les montages (sélection multiple, dupliquer avec fils, copier/coller, isoler) puis retirer les onglets Réactions et Câblage ; leurs vues restent joignables par « En grand » depuis la fiche du volet droit.
