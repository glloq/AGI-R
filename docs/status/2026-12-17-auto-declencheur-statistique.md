# Déclencheur « statistique de la partie atteint… » (docs/97)

Date : 2026-12-17. Fil « Améliorer l'onglet Automatiser ».

## Pourquoi
Les réactions ZIA de Complexe « trop de chocs » et « chute de plus de 2 m » se lançaient « toutes les 2 s » avec une condition : Automatiser affichait une horloge au lieu de la vraie cause, et la réplique pouvait tarder de 2 s.

## Fait
- Nouveau déclencheur `{ on: 'stat-reaches', stat, compare, value }` (src/content/reactions.ts), sans montée de schéma (variante ajoutée, comme `capsule`).
- Moteur (src/runtime/reactions.ts) : se déclenche au passage du seuil, une mémoire par déclencheur.
- Réactions : sujet « Statistiques de la partie » dans « Ce qui déclenche », avec comparaison et valeur.
- Phrase : « Quand « Chocs contre un mur ou un objet » (partie) vaut au moins 5 ». Au passage, « passe à vaut au moins » corrigé en « vaut au moins » pour les nombres et les mémoires.
- Complexe : zia-chocs et zia-grande-chute utilisent le nouveau déclencheur.

## Tests
- tests/play-stats.test.ts : rien à 4 chocs, la réplique dès le 5e. Vitest complet vert.
