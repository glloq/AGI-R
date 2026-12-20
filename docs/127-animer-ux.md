# 127 — Onglet Animer : passe UX (lots ANIMER-2…)

Demande de greg (2026-12-20, 8 h 24) : « continuer amélioration UX sur onglet Orchestrer et ZIA et
Animer pour les 7 prochaines heures ». Ce fil prend Animer ; Orchestrer et ZIA ont leurs fils. On
ne touche ni à l'atelier Orchestrer, ni à l'onglet ZIA, ni à la partie « Sortie de boîte » de
Complexe (fil de la camisole).

## Audit (Complexe, 1366 × 768, main 533b1cc)

| # | Friction | Où | Lot |
|---|---|---|---|
| 1 | « Rien ne lance « Sortie de boîte » : elle ne jouera jamais » alors qu'une réaction d'Orchestrer la joue ; badge « 1 » sur Diagnostic | Diagnostic, Logique | ANIMER-2a |
| 2 | Onglet Logique : « Aucune règle pour l'instant » pour une animation lancée par une réaction | Logique | ANIMER-2a |
| 3 | Actions de R-01 et événements écrits avec l'id des données (`look`, `straitjacket`, `sound`) | Timeline | ANIMER-2b |
| 4 | Noms des plans de caméra, des actions et des sons qui se chevauchent | Timeline | ANIMER-2b |
| 5 | Boutons « M / S / V » en lettres, à deviner | En-têtes de pistes | ANIMER-2b |
| 6 | « 5/32 pistes » peu clair | En-têtes de pistes | ANIMER-2b |

Les lots suivants s'ajoutent ici au fil de la passe.

## ANIMER-2a — qui lance l'animation

`src/content/animation/clip-starters.ts` lit, dans les réactions d'Orchestrer et les programmes du
terminal, ceux qui lancent une animation (`play`, `resume`, `rewind`, nœud `animation`), sans
dépendre de `level-logic.ts` (pas de cycle avec `wiring-reading.ts`).

- Remarques (`advice.ts`) : une animation lancée par une réaction active n'a plus « elle ne jouera
  jamais ».
- Onglet Logique : une phrase « La réaction « … » la lance » (bouton vers Orchestrer) ; plus de
  « Aucun contrôleur : rien ne la démarre » dans ce cas.

## ANIMER-2b — timeline lisible

- Actions de R-01 et événements dits en mots courts (`item-text.ts`) : « Tête », « Camisole ôtée »,
  « Lance « … » », le nom du son (« levage »)…
- Un nom s'arrête avant l'élément suivant de la piste, coupé par « … » (`fitText`), pour les
  actions, les événements, les gestes et les plans de caméra.
- En-têtes : œil (joue / muette), casque (solo), cadenas (verrou) au lieu de M, S, V ; « 5 pistes
  (32 au plus) ».

## ANIMER-2c — inspecteur sans sélection

Rien de choisi dans la vue : les réglages de l'animation ouverte viennent en tête de la colonne de
droite, l'invite « Sélectionnez un ou plusieurs objets… » passe dessous (elle prenait le haut).
