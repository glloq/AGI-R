# ADR 0130 — Plafond du jeu porté de 404 à 410 ko gz pour la physique du déplacement

Date : 2026-12-07. Statut : **proposé — à confirmer par le concepteur avant la fusion sur `main`.** Documents : ADR 0101 (DP8), ADR 0127, ADR 0128, ADR 0129, `tools/bundle-budget.mjs`.

## Contexte

`main` mesure **403,5 ko gz** de JavaScript initial pour le jeu, plafond 404 ko (ADR 0128). L'outil dit : « ne jamais le relever sans ADR ».

La physique du déplacement (ADR 0129) ajoute au jeu du code **du jeu** : il sert à chaque pas de simulation, dans toutes les salles.

| Module du jeu | Ajout (gz) |
|---|---|
| `world` : contact, équilibre, télémétrie, instantané | +1,7 ko |
| `push-blocks` : dynamique des blocs | +1,4 ko |
| `build` : schéma v55, matériaux, validation | +1,0 ko |
| `terrain`, `lighting`, `mesh-registry`, `robot` (code redécoupé entre fichiers) : contact, normale | +0,9 ko |
| `session` : réactions visuelles (`DriveFeel`) | +0,9 ko |
| `robot-body` : profils de conduite | +0,1 ko |

Mesure de l'outil : **409,4 ko gz** (+5,9 ko, +1,5 % ; la somme du tableau, 6,0 ko, diffère par les arrondis). Une première version mesurait 410,6 ko ; sortir du jeu les noms, les infobulles et les règles de l'inspecteur (`physics-authoring.ts`) a rendu 1,2 ko.

Hors du jeu, chargés par le Lab seulement : la section de l'inspecteur, la sonde et la couche de diagnostic, la scène de qualification.

Pistes pour ne pas relever le plafond :

- **Charger la dynamique des blocs à la demande** (−1,4 ko, insuffisant seul) : `new World(room)` est synchrone dans le jeu, le Lab, les tests et les bancs ; il faudrait l'injecter partout. Écartée dans ce lot.
- **Charger `DriveFeel` à la demande** (−0,9 ko) : la coque réagirait après la première seconde de jeu. Possible, non fait.
- **Retirer une capacité** : contraire à la demande.

## Décision proposée

`GAME_BUDGET.ceiling` passe de 404 à **410 ko**, la mesure arrondie au ko supérieur. L'objectif DP8 reste à **350 ko**.

La branche porte déjà cette valeur pour que `npm run budget:game` y soit lisible. **Si le concepteur refuse**, remettre 404 dans `tools/bundle-budget.mjs` : la vérification échoue alors de 5,4 ko, à regagner par les deux chargements à la demande ci‑dessus et par les pistes de l'ADR 0127.

## Conséquences

- Ce coût est du téléchargement, pas du calcul par image.
- Toute hausse ultérieure demande un nouvel ADR.
