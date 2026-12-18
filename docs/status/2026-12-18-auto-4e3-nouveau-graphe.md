# AUTO-4e.3 — « + Nouveau » dans le graphe (2026-12-18)

Lot 3 du plan AUTO-4e (docs/97) : ce que seule la vue « Réactions » savait créer se crée depuis le graphe.

- Barre du graphe : menu « + Nouveau… » (Réaction, Mémoire, Lien d’état, puis les « Énigmes toutes prêtes » des modèles).
- La fiche créée s’ouvre dans le volet droit, sous la 3D, comme les réactions (AUTO-4b) ; le graphe reste au centre. « En grand » rouvre la même fiche dans la vue Réactions (pour un lien d’état : la liste des liens).
- Les mouvements enregistrés restent créés depuis l’action Mouvement d’une fiche (« Enregistrer comme mouvement »), désormais dockée à droite.
- Code : `mixed-view.ts` (menu `[data-mixed-new]`), `reactions-panel.ts` (`newMemory`, `newLink`, `useModel` exposés), `index.ts` (`dockReaction` accepte `link`).
- Test : `tests/e2e/automatiser-graphe-fils.spec.ts` (4e test) ; mesure-o03, graphe-fiche, synthèse verts (20/20).

Reste : AUTO-4e.4 (montages, graphe au clavier), AUTO-4e.5 (ouvrir sur le Graphe, retirer Réactions et Câblage).
