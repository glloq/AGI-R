# Maj + clic droit : l'autre mode de déplacement (2026-12-12)

Demande de greg (19 h 04, précisée à 19 h 43) : le bouton « Caméra au sol / Caméra libre » des aides de la vue choisit le mode du clic droit, hauteur (Z) bloquée ou non. Maj enfoncé au moment où le clic droit commence prend l'autre mode, pour tout le glisser.

- Construire : caméra au sol + Maj → la vue glisse dans le plan de l'écran, donc en hauteur aussi ; caméra libre + Maj → la vue glisse sur le sol, hauteur bloquée. Lâcher Maj pendant le glisser ne change rien. `swap` dans `src/apps/session.ts`.
- Meshs (pas de bouton, glisse toujours dans le plan de l'écran) : Maj + clic droit glisse sur le sol, hauteur bloquée (`panGround` dans `src/rendering/mesh-asset/viewport-scene.ts`).
- Maj + clic gauche dans le vide garde le glissement habituel (pas de conflit).
- Textes d'aide mis à jour (bulle du bouton, aide du Studio).
- Schéma : inchangé. Poids du jeu : inchangé à 0,1 ko près.

## Tests

- Typecheck, lint, unitaires (336 fichiers).
- `tests/e2e/vue-clic-molette.spec.ts` : nouveau test, les quatre cas (au sol / libre, avec ou sans Maj).
