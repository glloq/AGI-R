# Choisir au cadre, ranger et remplacer des objets

29 décembre 2026. Demande de l'auteur : aligner, répartir et remplacer des objets dans Construire, seulement si les gestes restent très simples. Il a essayé les gestes puis les a validés.

## Gestes

- **Choisir** : Maj + clic, ou Maj + glisser pour tracer un cadre, avec l'outil Sélection. Seuls les objets entièrement dans le cadre sont pris. Ni les murs et sols, ni ce qui est caché, ni ce qui est posé sur un meuble : il suit son meuble.
- **Ranger** : dès deux objets, une barre au bas de la vue propose « À égale distance » (le premier et le dernier restent) et « Côte à côte ». La direction se déduit de leur place ; la rangée se cale contre le mur que l'un d'eux touche. Le survol montre où ils iront, en rouge quand c'est impossible.
- **Remplacer…** : dans cette barre, ou dans l'inspecteur pour un seul objet. Un clic sur une image essaie l'objet, toujours à partir de celui d'origine ; « D'origine » le rend.

## La vue de travail

Dans Construire, le clic droit glisse la vue **sans changer sa hauteur**. **Ctrl + clic droit** prend la caméra libre le temps du glisser : la vue monte et descend aussi. Le bouton « Caméra libre » et l'effet de Maj sur le clic droit sont retirés : Maj sert à choisir. Le curseur de la hauteur, « Étage montré » et F (cadrer la sélection) y mènent aussi. Meshs ne change pas.

## Code

`src/runtime/tidy-objects.ts` et `replace-object.ts` (purs), `src/apps/arrange-bar.ts`, le glisser dans `src/apps/session.ts`. L'objet remplacé garde son identifiant : fils, réactions, trajet et objets posés dessus restent. Un mécanisme n'est proposé que s'il garde les mêmes prises. La liste de « Remplacer… » dit seulement ce qui peut aller à cette place ; la place exacte est cherchée au clic, et les images sont dessinées quand on les voit (RANGER-2).

## Limites

- Un assemblage se change pièce par pièce. Affiches, capsule et éléments du plan ne se remplacent pas ici.
- « Modèle », dans l'inspecteur, reste à part : il redessine le même objet en gardant sa taille et ses réglages.
