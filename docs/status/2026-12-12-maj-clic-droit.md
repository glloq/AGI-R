# Maj + clic droit : monter ou descendre la vue (2026-12-12)

Demande de greg (19 h 04) : dans les vues 3D des éditeurs du Lab, un glisser au clic droit commencé avec Maj enfoncé change de mouvement.

- Construire (caméra au sol comme caméra libre) : Maj tenu au moment où le clic droit s'enfonce → tout le glisser fait monter ou descendre le pivot (hauteur pure, bornée de -5 à 30 m), et le mouvement gauche-droite glisse sur le côté. Lâcher Maj pendant le glisser ne change rien. `liftFocus` dans `src/apps/session.ts`.
- Meshs : même geste (`panLift` dans `src/rendering/mesh-asset/viewport-scene.ts`).
- Maj + clic gauche dans le vide garde le glissement habituel (pas de conflit).
- Marche aussi caméra vue de dessus (où le glissement « libre » dans le plan de l'écran ne monte pas).
- Textes d'aide mis à jour (bulle « Caméra au sol/libre », aide du Studio).
- Sens : « on attrape le monde », comme le clic droit habituel : tirer vers le bas fait monter la vue.
- Schéma : inchangé. Poids du jeu : inchangé à 0,1 ko près.

## Tests

- Typecheck, lint, unitaires (336 fichiers, 4 022 tests).
- `tests/e2e/vue-clic-molette.spec.ts` : nouveau cas Maj + clic droit (le pivot monte, caméra vue de dessus) ; le clic droit seul garde la hauteur.

## Question

- 520. Sens du geste : tirer vers le bas fait monter la vue (comme le clic droit actuel, on « attrape » le monde). Inverser ?
