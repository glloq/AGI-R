# ADR 0133 — Plafond du jeu porté de 405 à 411 ko gz pour la physique du déplacement

Date : 2026-12-07. Statut : **appliqué à la fusion sur `main`**, demandée par le concepteur le 2026-12-07 après que le relèvement lui a été signalé ; il n'y a pas eu de confirmation écrite distincte. Rédigé sous le numéro 0130 sur la branche, renuméroté à la fusion (0130 désigne sur `main` le plafond après les lignes au sol). Documents : ADR 0101 (DP8), ADR 0127, ADR 0128, ADR 0130, ADR 0132, `tools/bundle-budget.mjs`.

## Contexte

`main` mesure **404,1 ko gz** de JavaScript initial pour le jeu, plafond 405 ko (ADR 0130). L'outil dit : « ne jamais le relever sans ADR ».

La physique du déplacement (ADR 0132) ajoute au jeu du code **du jeu** : il sert à chaque pas de simulation, dans toutes les salles. Répartition mesurée sur la branche avant la fusion (403,5 → 409,4 ko) :

| Module du jeu | Ajout (gz) |
|---|---|
| `world` : contact, équilibre, télémétrie, instantané | +1,7 ko |
| `push-blocks` : dynamique des blocs | +1,4 ko |
| `build` : schéma v60, matériaux, validation | +1,0 ko |
| `terrain`, `lighting`, `mesh-registry`, `robot` (code redécoupé entre fichiers) : contact, normale | +0,9 ko |
| `session` : réactions visuelles (`DriveFeel`) | +0,9 ko |
| `robot-body` : profils de conduite | +0,1 ko |

Les deux passes d'optimisation qui ont suivi ajoutent 0,4 ko. Après fusion avec `main` (lignes au sol, câbles et tuyaux), l'outil mesure **410,5 ko gz** : +6,4 ko, +1,6 %. Une première version mesurait 1,2 ko de plus ; sortir du jeu les noms, les infobulles et les règles de l'inspecteur (`physics-authoring.ts`) les a rendus.

Hors du jeu, chargés par le Lab seulement : la section de l'inspecteur, la sonde et la couche de diagnostic, la scène de qualification.

Pistes pour ne pas relever le plafond :

- **Charger la dynamique des blocs à la demande** (−1,4 ko, insuffisant seul) : `new World(room)` est synchrone dans le jeu, le Lab, les tests et les bancs ; il faudrait l'injecter partout. Écartée dans ce lot.
- **Charger `DriveFeel` à la demande** (−0,9 ko) : la coque réagirait après la première seconde de jeu. Possible, non fait.
- **Retirer une capacité** : contraire à la demande.

## Décision

`GAME_BUDGET.ceiling` passe de 405 à **411 ko**, la mesure arrondie au ko supérieur. L'objectif DP8 reste à **350 ko**.

**Pour revenir dessus** : remettre 405 dans `tools/bundle-budget.mjs` ; la vérification échoue alors de 5,5 ko, à regagner par les deux chargements à la demande ci‑dessus et par les pistes de l'ADR 0127.

## Conséquences

- Ce coût est du téléchargement, pas du calcul par image.
- Toute hausse ultérieure demande un nouvel ADR.
