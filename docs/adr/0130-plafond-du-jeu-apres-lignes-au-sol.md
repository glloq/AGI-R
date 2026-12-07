# ADR 0130 — Plafond du jeu porté de 401 à 402 ko gz à la fusion des lignes au sol

Date : 2026-12-07. Statut : accepté, **à confirmer par le concepteur**. Documents : ADR 0127, ADR 0129 (lignes au sol), docs/54, `tools/bundle-budget.mjs`. Suite de la fusion de `main` dans `claude/gallant-mayer-9zjd4g`.

## Contexte

La branche des lignes au sol (lots L0 à L3) avait tenu le jeu à 394,0 ko gz, sous le plafond de 394 ko de l'époque. Pendant ce temps, `main` est passé à **400,9 ko** et a porté le plafond à 401 ko (ADR 0127).

Ce que les lignes ajoutent au premier téléchargement, mesuré avant la fusion : **+0,8 ko gz**. Cela se répartit ainsi :
- le schéma `routes`, validé à la frontière comme toute donnée de salle (0,4 ko) ;
- le branchement dans la vue et la session (0,4 ko).

Le générateur et le rendu des lignes (environ 4,4 ko gz) sont chargés à la demande, seulement si le niveau a des lignes. Les trappes (L3) n'ajoutent rien au premier téléchargement : leur suivi est dans ce module.

Mesure après fusion : **401,7 ko gz**, 33 fichiers.

## Décision

1. `GAME_BUDGET.ceiling` passe de 401 à **402 ko** : la mesure, arrondie au ko supérieur. L'objectif DP8 reste à **350 ko**.
2. Rien de la logique des lignes ne passe dans le premier téléchargement en dehors du schéma et du branchement.

## Conséquences

- `npm run budget:game` repasse au vert. Toute hausse ultérieure demande un nouvel ADR.
- La piste de l'ADR 0127 reste ouverte, en lot à part : charger `runtime/robot-gesture.ts` seulement si la salle a des gestes, pour environ 1 ko. Elle n'est pas faite ici, parce qu'elle change le moment où les gestes sont disponibles, ce qui sort du sujet de la fusion.
- Si le concepteur refuse cette hausse, il faut faire cette piste avant de pousser sur `main`.

## Mise à jour : fusion avec le mode BD (2026-12-07)

`main` a porté le plafond de 401 à 404 ko pour le mode BD (ADR 0128, numéro pris par `main` : les ADR de cette branche passent de 0128–0130 à 0129–0131). Les deux hausses s'additionnent : après la fusion de `main` dans `claude/gallant-mayer-9zjd4g` (lots L0–L4, T0–T3b), le jeu mesure **404,1 ko gz**. Le plafond passe à **405 ko** (401 + 3 pour le mode BD + 1 pour les lignes et les tracés), sans hausse supplémentaire. La piste des gestes à la demande reste la première économie à faire.
