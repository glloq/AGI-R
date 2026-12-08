# ADR 0139 — Plafond du jeu porté de 411 à 412 ko gz pour les conduits de ventilation

Date : 2026-12-08. Statut : appliqué avec le lot PL-10 ([docs/57](../57-refonte-plan-2d.md) § 2.2), signalé au concepteur dans le fil du chantier. Documents : ADR 0101 (DP8), ADR 0133, `tools/bundle-budget.mjs`.

## Contexte

`main` mesure **411,0 ko gz** de JavaScript initial pour le jeu, plafond 411 ko (ADR 0133) : la marge est nulle.

Les conduits de ventilation du plan (PL-10) ajoutent au jeu ce qu'il faut pour les jouer, et seulement cela :

| Module du jeu | Ajout |
|---|---|
| `build` : schéma v63 (`floorPlan.ducts`, `zone.duct`), migration, message « impossible dans un conduit » | ≈ 0,15 ko |
| `world` : règle du conduit (mode compact imposé, retour au mode d'avant, instantané `duct`) | ≈ 0,1 ko |
| `session` : vue robot imposée dans le conduit, vue d'avant rendue à la sortie | ≈ 0,05 ko |

La génération des conduits (`content/floor-plan-ducts.ts`), l'outil du plan et la validation restent hors du jeu (fenêtre du plan, chargée par le Lab). Mesure après le lot : **411,3 ko gz**.

Pistes pour ne pas relever le plafond : retirer une capacité (contraire à la demande), ou charger à la demande une partie du jeu déjà présente (`DriveFeel`, −0,9 ko, ADR 0133), ce qui retarderait les réactions de la coque. Non fait dans ce lot.

## Décision

`GAME_BUDGET.ceiling` passe de 411 à **412 ko**, la mesure arrondie au ko supérieur. L'objectif DP8 reste à **350 ko**.

**Pour revenir dessus** : remettre 411 dans `tools/bundle-budget.mjs` ; la vérification échoue de 0,3 ko, à regagner par le chargement de `DriveFeel` à la demande.

## Conséquences

- Coût de téléchargement, pas de calcul par image : la règle du conduit ne coûte rien dans une salle sans conduit (aucun volume `duct`).
- Toute hausse ultérieure demande un nouvel ADR.
