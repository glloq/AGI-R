# Correctifs : halo de la lampe de tête, conduits avec la finition des murs (2026-12-12)

Fil « Optimiser et embellir le jeu » ; détails dans [docs/61 § 19](../61-optimisation-et-rendu-du-jeu.md).

- Le halo de la lampe de tête est retiré. Il faisait un flash blanc autour de la tête en 3e personne (retour de greg). Le faisceau reste.
- Les conduits prennent la finition des murs (question 400, accord de greg). Couloir de Complexe : 39 → 37 matériaux sur 40 en « PC modeste ».
- Schéma : inchangé (champs optionnels retirés des conduits générés). Poids du jeu : inchangé.
- Où regarder dans Complexe : la réserve noire en 3e personne, lampe allumée (F) ; les conduits du couloir.

## Tests

- En entier : typecheck, lint, unitaires (332 fichiers).
- Moniteur de ressources mesuré sur Complexe avant/après. Suite navigateur complète en CI avant fusion.
