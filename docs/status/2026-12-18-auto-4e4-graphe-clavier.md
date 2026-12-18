# AUTO-4e.4 (1re partie) — le graphe au clavier (2026-12-18)

- ← → : nœud le plus proche dans la colonne voisine ; ↑ ↓ : nœud voisin dans la même colonne.
- L sur un objet qui a un port : le fil est armé (contour pointillé) ; L ou Entrée sur l’objet cible ouvre le même menu qu’au glisser (fil « tant que » ou réaction « quand ») ; Échap désarme.
- F2 : ouvre la fiche du nœud (réaction, mémoire, règle dans le volet droit, nom prêt à taper) ; sur un objet, le choisit.
- Le focus reste sur son nœud quand le graphe se redessine.
- Code : `mixed-view.ts`, CSS `.logic-node[data-pulling]`, `:focus-visible`. Test : `automatiser-graphe-fils.spec.ts` (5e test).

Reste de 4e.4 : les montages (sélection multiple, dupliquer avec fils, copier/coller, isoler) de « Câblage ».
