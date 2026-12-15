# Chocs du robot en gags (2026-12-15)

Demande de greg : « accentuer les sons des chocs du robot dans le décor pour rendre tous les chocs du joueur beaucoup plus vivants, limite gag ».

## Fait
- `src/audio/impacts.ts` : `GAGS` (boing, boulons, bonk + oiseaux, sifflet qui descend), `TIN` (tôle de R-01), `bumpSettings(famille, tour, force)` = choc de la matière ×1,5 + tôle + gag n° `tour` ; `gagSettings` = tôle + gag seuls (niveau qui a son propre son d'impact pour la famille). Tout est synthétisé (aucun fichier), ≤ 12 couches, même voix « thud » que le choc A9.
- `src/runtime/world.ts` : atterrissages durs de R-01 (`landings`, `landingSpeed`, `landedEntity`), au-delà de `LANDING_SPEED` = 2,5 m/s (chute d'environ 30 cm ; les petits sauts ne comptent pas). Présentation seulement, comme `bumps`.
- `src/apps/session.ts` : chaque choc et chaque atterrissage dur joue `shock()` ; le gag tourne d'un cran à chaque fois. Le son propre d'un niveau reste joué, le gag passe par-dessus (source `r01-gag`, pour ne pas être fusionné). Attribut `data-landing` exposé comme `data-knock`.
- Les caisses (blockKnocks) gardent leur choc normal, sans gag.
- Tests : `tests/chocs-gags.test.ts`. Poids du jeu 448,4 ko (cible 450).

## Suite possible
- Un réglage « Chocs comiques » (oui/non) dans Réglages du niveau si greg veut des niveaux sérieux.
- Gags propres à l'humanoïde (pas de tôle de tank).
