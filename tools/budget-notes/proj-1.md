# PROJ-1 : projecteurs d'images (+3,0 ko gz au jeu)

- **Quoi** : 7 noms de modèles et 2 toiles dans le kit, le champ `projection` du schéma et ses règles, la table des projecteurs (`src/content/projectors.ts`), la vue qui crée et met à jour les projections (`src/rendering/view.ts`).
- **Mesure** (2026-12-22, `npm run budget:parts`) : JavaScript initial 465,3 ko gz sur main (7bf4993), 468,3 ko avec PROJ-1 (limite 500). Environ 1,5 ko de code ; le reste vient du découpage en 5 fichiers de plus, partagés avec les morceaux à la demande.
- **À la demande** : le calcul de l'image et son dessin (`rendering/projector-picture.ts`, `runtime/projected-picture.ts`), les animations (`rendering/console/clips.ts`), les modèles (lot 36 du kit), les fiches du Lab.
- **Piste** : regrouper les petits morceaux partagés au build.
