# 2026-12-28 · ANIMER-11 · La vue 3D d'Animer dans l'inspecteur

Branche `claude/project-thread-r1uhm2`, docs/127.

## Ce qui change dans le Lab

La vue 3D s'ouvre en haut de l'inspecteur, sur l'objet choisi, et la timeline prend tout le centre. Le bouton « Vue 3D », à droite de l'en-tête, la remet au centre au-dessus des animations. Il ne replie plus les animations.

## Code

`src/apps/animation-editor/view-place.ts`, mise en page dans `index.ts` (`applyLayout`), vue `selection` dans `framing.ts`. Jeu, schéma et niveaux inchangés.

## Tests

- Nouveau : e2e `animer-vue-inspecteur` (première visite).
- Les autres tests e2e partent de la vue au centre (`playwright.config.ts`), car ils glissent des objets dans une grande vue.

## Limite

Dans l'inspecteur, les aides de la vue (grille, pas, collisions) ne sont pas affichées : passer au centre pour les régler.
