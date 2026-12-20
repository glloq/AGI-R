# 2026-12-20 — Vrille au boost sans perte totale des commandes (lot ROBOT)

Demande de greg : au boost, la perte de contrôle doit se voir, mais en vrille le joueur doit
encore pouvoir diriger, sans blocage.

## Fait

- `src/runtime/tracked-drive.ts` : pendant une toupie (tank) ou un trébuchement (humanoïde),
  les touches répondent à 50 % (`LOST_CONTROL`) au lieu de rien. Mains lâchées, la vrille
  s'éteint lentement comme avant (elle se voit) ; en braquant, elle s'arrête plus tôt.
  L'accélérateur garde la moitié de sa poussée.
- Plus d'enchaînement de vrilles : après une perte de contrôle, aucune autre ne peut partir
  pendant 1,2 s (`CALM_SECONDS`). Nouveau champ optionnel `drive.calm` dans l'instantané
  (pas de montée de schéma).
- Tests : `tests/robot-boost.test.ts` (contre-braquage, accélérateur, pas d'enchaînement).

## À tester en direct

Complexe, pièce sombre au sol huileux : Maj + virage serré. Le tank part en toupie ; braquer
dans l'autre sens doit le redresser vite, et on continue d'avancer.
