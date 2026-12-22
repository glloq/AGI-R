# TACTILE-1 et 2 : actions sur les objets, jeu au doigt (+1,0 ko gz)

- Quoi : raccords dans `session.ts` (liste des actions offertes, manche ajouté aux touches, angle de la caméra pour le cadre photo du téléphone, un doigt par glisser) et mise en page dans `style.css`.
- Combien : 446,9 → 447,9 ko gz. L'écart de 2 ko mesuré par la CI avec main contient aussi le lot des bras (PR 425, environ 1 ko), dont cette branche contient les commits.
- Pourquoi pas à la demande : le reste l'est déjà. Les boutons (`action-spots-hud.ts`) se chargent après la première image, les commandes tactiles (`touch-controls.ts`) seulement sur un écran tactile. Ce qui reste est lu à chaque tick ou décide de la mise en page avant la première image.
- Sous la cible de 450 ko.
