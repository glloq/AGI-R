# ORCH-ÉCLAIR : survoler une phrase éclaire ses objets

2026-12-28, branche `claude/project-thread-q1n5fq`. Détail : [docs/174](../174-orchestrer-clair.md).

- Dans Orchestrer, survoler une phrase entoure ses objets dans la vue 3D, avec leur nom : orange « Quand », violet « seulement si », bleu ce qu'elle fait. La vue les cadre s'il le faut, puis revient.
- Aucun champ de niveau, aucune migration, aucun code dans le jeu exporté.
- **Dans Complexe** : Orchestrer, énigme « Programme », phrase de la pédale (quatre objets, trois couleurs) ; « Bouton de la salle rouge » dans l'accueil.
- **Tests** : typecheck, lint et tests unitaires en entier ; dans le navigateur, `orchestrer-*`, `automatiser-*`, `logique-niveau`, `liens-ouverture` et `lab-niveaux` (58 tests, ceux qui passent par l’onglet et sa vue). Suite complète par la CI de la PR.
- **Pas mesuré** : la fluidité du retour de la vue sur le PC de greg.
