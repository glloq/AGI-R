# LOGIQUE-1 : la table à composants (2026-12-23)

Demande de greg (2026-12-23) : préparer un mini-jeu avec les portes logiques, en table à brancher. Conception : docs/164, ADR 0236.

## Fait
- Table 3D du kit (lot 38) et son jeu : poser ET, OU, OU EX, NON, tirer les fils, obtenir le résultat demandé. Six niveaux, tirage avec solution garantie.
- Lab : Outils › Mini-jeux › Table à composants ; difficulté, autre circuit, solution, essai dans l'inspecteur.
- La fenêtre des mini-jeux accepte un jeu hors catalogue d'arcade.

## Schéma
- `terminal.circuit` facultatif (`level` 0 à 5, `seed`, `reset`, `live`). Ni montée, ni conversion.

## Où tester
- Complexe, salle rouge, contre le mur sud : E sur la table.

## Coût
- Jeu : 443,9 → 444,1 ko gzip hors écran de démarrage ; le reste à la demande.

## Tests
- Complets : typecheck, lint, `npm test` ; suite navigateur complète sur la pull request.
- Nouveaux : `tests/logic-table.test.ts`, `tests/complexe-table-composants.test.ts`, `tests/e2e/table-composants.spec.ts`.

## Limites
- Le résultat est tiré au sort : l'auteur ne l'écrit pas encore à la main (LOGIQUE-2).
- La table 3D montre toujours les trois mêmes composants, pas ceux du joueur (LOGIQUE-3).
