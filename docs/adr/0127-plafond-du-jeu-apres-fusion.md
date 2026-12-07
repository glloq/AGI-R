# ADR 0127 — Plafond du jeu porté de 394 à 401 ko gz à la fusion des gestes et humeurs de R‑01

Date : 2026-12-07. Statut : accepté, **à confirmer par le concepteur**. Documents : ADR 0101 (DP8), `tools/bundle-budget.mjs`. Suite de la fusion de `main` (lot G) dans `claude/friendly-turing-fypf7f`.

## Contexte

Le lot G de `main` a ramené le JavaScript initial du jeu de 482,8 à **393,2 ko gz** et fixé le plafond à 394 ko. L'outil dit : « ne jamais le relever sans ADR ». La branche fusionnée apporte au jeu des fonctions **du jeu**, pas de l'atelier :

- humeurs de R‑01 E3 (découragement), E4 (fausse piste), R4 (objet saisi), T10 (pénombre), S2/S3 (`robot-mood.ts` +8,5 k de code rendu, `session.ts` +4,7 k) ;
- gestes de l'auteur joués par une animation ou une réaction, avec sons de clés et volume (`runtime/robot-gesture.ts`, cœur de `content/animation/gesture.ts`) ;
- paupières de la visière (`robot-lowpoly.ts` +1,9 k) ;
- départ supposé et `World.placeRobot`, prêt de rendu à l'atelier Meshs (`world.ts` +2,2 k).

Mesure après fusion : **402,7 ko gz**. Les fonctions d'édition des gestes (modèles, miroir, glisser une pose, durée…) étaient dans le même module que le schéma lu par le jeu, et donc dans le jeu. Elles ont été déplacées dans `content/animation/gesture-edit.ts`, que seul le Studio charge : **400,9 ko gz** (−1,8 ko).

Pistes écartées après mesure :

- **Regrouper le cœur du jeu en un seul fichier** (`manualChunks` sur tout ce que `session.ts` importe) : 401,8 ko, pas mieux. Le découpage en 34 fichiers (29 sur `main`) n'est pas la cause de la hausse. En plus, le Studio chargeait alors tout le jeu dès l'ouverture.
- **Charger les humeurs à la demande** : elles servent dans toutes les salles (repos, chocs, lumière), et leur chargement différé changerait le premier rendu. Ce serait une refonte hors du sujet de la fusion.

## Décision

1. `GAME_BUDGET.ceiling` passe de 394 à **401 ko**, la mesure arrondie au ko supérieur. L'objectif DP8 reste à **350 ko**.
2. Le code d'édition reste hors du jeu : un module que le jeu lit ne porte que le schéma et ce que le jeu exécute (règle appliquée à `gesture.ts`).

## Conséquences

- La CI (`npm run budget:game`) repasse au vert. Toute hausse ultérieure demande un nouvel ADR.
- Piste pour redescendre, en lot à part : charger `robot-gesture.ts` seulement si la salle a des gestes (~1 ko), et isoler de `session.ts` ce qui ne sert qu'au Studio (pose d'édition, écoute des actions, prêt du rendu).
- Si le concepteur refuse cette hausse, il faut l'une de ces deux pistes avant de pousser sur `main`.
