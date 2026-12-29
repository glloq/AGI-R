# Ranger et remplacer des objets (essai)

29 décembre 2026. Demande de l'auteur : aligner, répartir et remplacer des objets dans Construire, seulement si les gestes restent très simples. **C'est un essai, à juger avant la version finale.**

## Gestes

- **Choisir** : Maj + clic, comme avant. Le choix au cadre a été essayé puis retiré : l'auteur n'en veut pas (29 décembre).
- **Ranger** : dès deux objets, une barre propose « À égale distance » (le premier et le dernier restent) et « Côte à côte ». La direction se déduit de leur place ; la rangée se cale contre le mur que l'un d'eux touche. Le survol montre où ils iront.
- **Remplacer…** : dans cette barre, ou dans l'inspecteur pour un seul objet. Un clic sur une image essaie l'objet, toujours à partir de celui d'origine.

## Code

`src/runtime/tidy-objects.ts` et `replace-object.ts` (purs), `src/apps/arrange-bar.ts`. L'objet remplacé garde son identifiant : fils, réactions, trajet et objets posés dessus restent. Un mécanisme n'est proposé que s'il garde les mêmes prises.

## Limites

- Un assemblage se change pièce par pièce. Affiches, capsule et éléments du plan ne se remplacent pas ici.
- La liste « Modèle » de l'inspecteur fait double emploi.
