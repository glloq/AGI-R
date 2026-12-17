# AUTO-3 · onglet « Capacités » à gauche dans Automatiser (2026-12-17)

Fil « Améliorer l'onglet Automatiser » (docs/97, maquette validée par greg).

- **Fait** : nouvel onglet de gauche « Capacités » (entre Arborescence et Logique, Automatiser seulement ; `abilities-panel.ts`). Pour l'objet choisi : « Il signale (Quand…) » (ses déclencheurs), « Il sait faire (Faire…) » (ses actions), « Il fait seul (intégré) » (phrases d'AUTO-1, bouton « Régler dans Construire »). Plus « Toujours disponibles » : niveau qui commence, toutes les 30 s, objectifs atteints.
- **Un clic = une réaction déjà remplie** : la puce choisie devient le « Quand » ou le premier « Faire » de la nouvelle réaction, dont la fiche s'ouvre au centre (`reactionsPanel.create(mode, chosen)` ; l'autre moitié garde les valeurs par défaut d'avant).
- L'onglet choisi est retenu comme Arborescence et Logique.
- **Tests** : `tests/e2e/automatiser-capacites.spec.ts` (1/1, délais CI) ; typecheck et lint OK.
- **À tester** : Complexe → Automatiser → Arborescence → « Interrupteur de la dalle » → onglet « Capacités » → « Quand il est actionné » : la réaction s'ouvre. Choisir « Tremplin » : « Il fait seul » + « Régler dans Construire ».
- **Suite** : AUTO-4, graphe unique (Mixte, Réactions et Câblage réunis), glisser une capacité dans le graphe.
