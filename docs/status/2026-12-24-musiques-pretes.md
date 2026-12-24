# MUSIQUE-3 : choisir une musique prête dans Sons

Base : `89afdb9`. docs/185, ADR 0257.

- Inspecteur d'un haut-parleur : liste des 154 musiques, recherche, ambiances, écoute et choix en un clic.
- Une écoute « une fois » s'arrête d'elle-même, y compris pour une musique importée.
- `catalogue.json` : champ `ambiance` sur chaque entrée.
- Jeu : rien de plus à télécharger.

## Tests

Unitaires : `tests/music-catalogue.test.ts` (154 musiques converties, 100 comparées à leur partition native). Navigateur : `tests/e2e/sons-musique.spec.ts`. Suite complète par la CI.

## Limites

Le classement par ambiance des 75 boucles est une proposition, à corriger dans `catalogue.json`. Écoute non jugée à l'oreille par l'agent.
