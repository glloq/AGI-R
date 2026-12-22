# CONSO-1 : consommation de R-01 sous l'icône batterie (+0,5 ko gz au jeu)

- **Quoi** : la part payée par chaque posture et le cran montré (`src/runtime/robot-body.ts`), les 12 crans de l'icône (`src/apps/player-corner.ts`).
- **Mesure** (2026-12-22, `tools/bundle-budget.mjs` après le build) : JavaScript initial 447,8 ko gz sur main (778c962), 448,7 ko avec la branche des bras (PR 425, +0,9), 449,2 ko avec CONSO-1 par-dessus (+0,5). La PR contient les deux tant que la 425 n'est pas fusionnée, d'où cette note.
- **À la demande** : le détail de la batterie (posture, durée restante) est dans `player-settings.ts`, chargé au premier clic ; les réglages d'auteur restent dans le Lab.
- **Pourquoi pas tout à la demande** : la batterie se vide à chaque pas de la simulation, et l'icône est visible dès la première image.
