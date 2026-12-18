# Lots ≤ 5 du plan global (TELEPORT-1, RENDU-3, OUTILS-3, PLATEFORMES-1, PIECES-2)

Jeu : 460,8 → 463 ko gz (+2,2 ko), sous la limite de 500 ko.

- RENDU-3 (~0,9 ko) : halo des ouvertures à leur forme et halos des conduits éclairés
  (room-mask.ts, chargé par la vue du jeu : le masque des pièces est dessiné en jeu).
- PLATEFORMES-1 (~0,7 ko) : écran HOST DISCONNECT (session), signe du trou noir (floor-markers),
  règle par trou (world).
- OUTILS-3 (~0,4 ko) : cône de caméra coupé par sa pièce (view-cone, `coneBox`).
- PIECES-2 (~0,2 ko) : génération des trappes (floor-plan-hatches.ts, chargé avec le plan).
- Pourquoi pas à la demande : tout est dessiné ou joué par la vue du jeu dès la première salle
  qui en a ; l'outil « Pièces » et l'outil des pièges restent dans le Lab.
