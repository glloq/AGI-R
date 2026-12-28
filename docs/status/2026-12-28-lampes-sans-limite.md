# 2026-12-28 · Lampes sans limite de nombre

Demande : un niveau doit pouvoir avoir plus de 16 lampes sans ralentir. Doc : docs/209, ADR 0281.

- **En jeu** : toutes les lampes sans ombre éclairent, quel que soit leur nombre. Chaque point du décor ne calcule que les lampes de sa pièce. Aucune lampe ne change au passage d'une porte.
- **Dans le Lab** : la vue d'édition montre les lampes proches de la vue, y compris au bout d'un grand niveau ; « Tester » montre tout.
- **Le niveau 2** avait 18 lampes : deux restaient noires en jeu, elles éclairent.
- **Schéma** : inchangé. **Poids du jeu** : 436,6 → 436,7 ko.
- **Complexe** : grand hall, au sud de l'accueil, guirlande de 18 lampes de couleur (222 objets, plafond du test à 230).
- **Mesures** (rendu logiciel) : 48 lampes coûtent le prix des 16 d'avant, écarts dans le bruit. Pas mesuré sur un vieux PC ni sur un téléphone.

## Tests
- Tous les tests unitaires, typecheck et lint, en local. Navigateur ciblé : `lampes-nombreuses.spec.ts` (échoue sur l'ancienne version). Suite complète : CI de la PR.

## Limites
- Les lampes à ombre restent limitées par le budget par pixel ; au-delà, elles éclairent sans ombre.
- Un niveau sans plan 2D n'a pas de pièces : chaque point y parcourt toutes les lampes.
