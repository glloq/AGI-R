# 2026-12-28 · Une seule commande par tapis de conduit

Suite de [docs/223](../223-tapis-courbes-et-releves.md), accord de greg du 2026-12-28 (liste des petites améliorations du Lab). Aucune question posée.

## Fait

- Le tapis d'un conduit se commande en une fois : Orchestrer ne propose plus que « … · tout le tapis », au lieu d'une ligne par morceau. Aucun champ nouveau (`mechanism.lead` existait).
- Redessiner un conduit remettait son tapis « en marche » même quand l'auteur l'avait réglé à l'arrêt : le réglage reste.
- Revenir au motif à chevrons laissait l'ancien motif sur les morceaux : corrigé.

## Anciens niveaux

Rien ne change avant la première modification du plan. Ensuite, un morceau câblé ou réglé à part le reste.

## Où regarder

Complexe n'a pas de tapis de conduit : Construire, Outils, Conduits, choisir une vitesse dans « Tapis roulant », puis Orchestrer.

## Tests

`tests/duct-belt-command.test.ts` (nouveau), `tests/e2e/conduit-tapis.spec.ts` ; toute la suite unitaire.
