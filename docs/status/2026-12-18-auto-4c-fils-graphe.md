# AUTO-4c — tirer des fils dans le graphe (docs/97)

Date : 2026-12-18. Fil « Améliorer l'onglet Automatiser ».

## Fait
- Chaque objet à mécanisme du « Graphe » a un port (rond turquoise à droite). On tire du port vers un autre objet du graphe, ou vers une ligne de l'Arborescence à gauche (objets que le graphe ne montre pas encore).
- Au lâcher, un petit menu propose :
  - « Tant que « A » est actif : <entrée> » : un fil du câblage (mêmes règles : type, boucle, remplacement confirmé) ;
  - « Quand « A » <événement> : <verbe> « B » » : une réaction pré-remplie dont la fiche s'ouvre à droite (AUTO-4b) ;
  - la raison quand aucun fil n'est possible (ex. « déjà commandé par une réaction : une entrée a un seul maître »). Échap ou « Annuler » ferme.
- L'objet choisi est toujours un nœud du graphe, même sans logique (pour en tirer un premier fil).
- `src/content/graph-connect.ts` : `graphConnection(room, from, to)` (pur, testé).

## Tests
- tests/graph-connect.test.ts ; tests/e2e/automatiser-graphe-fils.spec.ts (réaction, refus, fil vers l'arborescence).
- Navigateur (CI=1) : synthese, qualification, mesure-o03, graphe-fiche, capacites : 32/32. Vitest complet vert.
