# PIECE-ENTIERE et ORCH-ÉCLAIR 2 : la pièce entière, et le Schéma qui éclaire

2026-12-28, branche `claude/project-thread-q1n5fq`. Détail : [docs/219](../219-niveau-d-essai-complet.md) et [docs/174](../174-orchestrer-clair.md).

- « R-01 entre dans une pièce » et « ⛶ Couvrir toute la pièce » prennent tous les rectangles de la pièce, à 30 cm des murs. Passer d'un morceau à l'autre n'est ni sortir ni entrer.
- La zone utilise `colliders`, que le jeu lisait déjà pour les conduits : aucun champ nouveau, aucune migration. Les zones qui surveillent des pièces de production lisent aussi chaque boîte.
- Une zone en L appartient à sa pièce, même si son milieu tombe dans la pièce voisine (`standsAt`).
- Dans Orchestrer, survoler un nœud du Schéma (tout le niveau, feuilles, lignes de production) éclaire ses objets dans la vue 3D, comme une phrase.
- **À essayer** : Complexe, Orchestrer, Schéma ; et une pièce en L tracée dans Construire. Complexe n'a pas de pièce en plusieurs rectangles, rien n'y est ajouté.
- **Tests** : `lab-niveaux.test.ts` (pièce en L : contour, second choix, appartenance, traversée en jeu) et `orchestrer-phrases.spec.ts` (survol des nœuds).
- **Limite** : une zone déjà posée ne suit pas une pièce redessinée ensuite, comme avant ce lot.
