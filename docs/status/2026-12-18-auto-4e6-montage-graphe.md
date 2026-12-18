# AUTO-4e.6 — montages dans le graphe (2026-12-18)

- Maj+clic sur un objet du graphe l'ajoute ou le retire de la sélection (la même que celle de la salle et de « Câblage »). Les objets choisis sont entourés en bleu.
- À partir de 2 objets, une barre « N objets choisis » propose « Dupliquer avec leurs fils » (aussi Ctrl+D dans le graphe, `duplicateMontage`, une seule étape d'annulation) et « Isoler » (seule la logique des objets choisis reste ; « Tout montrer » revient).
- Code : `mixed-view.ts` (barre `[data-mixed-montage]`, `fill(..., picked)`), `index.ts` (`pick` via `editor.selectGroup`, `duplicate`). Test : `automatiser-graphe-fils.spec.ts` (montage) ; graphe-fils, graphe-fiche, synthèse, qualification 24/24.
- Reste : retirer les onglets Réactions et Câblage (leurs vues restent joignables par « En grand »).
