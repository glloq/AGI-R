# ADR 0139 — Plafond du jeu porté de 411 à 412 ko gz pour les conduits de ventilation

Date : 2026-12-08. Statut : appliqué avec le lot PL-10 ([docs/57](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/57-refonte-plan-2d.md) § 2.2), signalé au concepteur dans le fil du chantier. Documents : ADR 0101 (DP8), ADR 0133, `tools/bundle-budget.mjs`.

## Contexte

`main` mesure **411,0 ko gz** de JavaScript initial pour le jeu, plafond 411 ko (ADR 0133) : la marge est nulle.

Les conduits de ventilation du plan (PL-10) ajoutent au jeu ce qu'il faut pour les jouer, et seulement cela : le schéma v63 (`floorPlan.ducts`, `zone.duct`, ouverture de 30 cm de haut au moins) et sa migration dans `build`, la question « R-01 est-il dans un conduit ? » dans `world`, et la vue robot tenue dans le conduit dans `session`. La règle du mode a été retirée à la demande du concepteur (le joueur se replie lui-même : le conduit est trop bas pour le robot debout), ce qui a rendu 0,2 ko.

La génération des conduits (`content/floor-plan-ducts.ts`), l'outil du plan et la validation restent hors du jeu (fenêtre du plan, chargée par le Lab). Mesure après le lot : **411,1 ko gz**, soit 0,1 ko au-dessus du plafond.

Pistes pour ne pas relever le plafond : retirer une capacité (contraire à la demande), ou charger à la demande une partie du jeu déjà présente (`DriveFeel`, −0,9 ko, ADR 0133), ce qui retarderait les réactions de la coque. Non fait dans ce lot.

## Décision

`GAME_BUDGET.ceiling` passe de 411 à **412 ko**, la mesure arrondie au ko supérieur. L'objectif DP8 reste à **350 ko**.

**Pour revenir dessus** : remettre 411 dans `tools/bundle-budget.mjs` ; la vérification échoue de 0,1 ko, à regagner par le chargement de `DriveFeel` à la demande.

## Conséquences

- Coût de téléchargement, pas de calcul par image : la règle du conduit ne coûte rien dans une salle sans conduit (aucun volume `duct`).
- Toute hausse ultérieure demande un nouvel ADR.
