# ADR 0128 — Plafond du jeu porté de 401 à 404 ko gz pour le mode BD

Date : 2026-12-07. Statut : accepté, **confirmé par le concepteur** (réponse du 2026-12-07 à la question posée avant la fusion sur `main`). Documents : ADR 0101 (DP8), ADR 0127, `tools/bundle-budget.mjs`, [fiche du mode BD](../engine/low-resource/08-mode-bd.md).

## Contexte

`main` mesure **400,9 ko gz** de JavaScript initial pour le jeu, plafond 401 ko (ADR 0127). L'outil dit : « ne jamais le relever sans ADR ».

Le mode BD (contour noir et aplats de lumière, demandé par le concepteur) ajoute au jeu du code **du jeu** : il sert dans toutes les salles, dès la première image.

- `src/rendering/outline.ts` : normales lissées, coque du décor, coque par objet, matériau du trait ;
- `src/rendering/bd-tones.ts` : modification du shader des corps du kit et de R‑01 ;
- points d'accroche dans `view.ts`, `kit/scene.ts`, `robot-lowpoly.ts`, `session.ts`, `layout.ts`.

Mesure après fusion de `main` dans la branche du mode BD : **403,5 ko gz** (+2,6 ko, +0,65 %).

Piste écartée :

- **Charger le mode BD à la demande** : le plafond resterait à 401 ko, mais le trait arriverait après la première image, et la vue devrait gérer un état « sans contour, puis avec ». Proposée au concepteur, non retenue.

## Décision

`GAME_BUDGET.ceiling` passe de 401 à **404 ko**, la mesure arrondie au ko supérieur. L'objectif DP8 reste à **350 ko**.

## Conséquences

- La CI (`npm run budget:game`) reste verte. Toute hausse ultérieure demande un nouvel ADR.
- Ce coût est du téléchargement, pas du calcul par image : le coût à l'exécution du mode BD est mesuré à part (fiche 08, § 5).
- Les pistes de l'ADR 0127 pour redescendre restent ouvertes (gestes chargés à la demande, code du Studio sorti de `session.ts`).
