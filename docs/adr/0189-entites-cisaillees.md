# 0189 — Entités cisaillées pour les conduits en pente

Décision du 19 décembre 2026 (docs/117, lot CONDUITS-5).

Les murs et le toit d'un conduit en pente sont des boîtes à surface **cisaillées** : champ facultatif
`entities[].shear = { axis, rise }` (pas de migration). Le dessus et le dessous montent de `rise` d'un
bout à l'autre de `axis` ; `position`/`size` restent la boîte englobante. Le rendu passe par
`surfacePatches` (faces planes, normales recalculées) : pas de nouveau maillage ni de shader.

Contraintes vérifiées par le schéma : seulement sur une entité à surface, sans mécanisme, |rise| ≤
hauteur. Les collisions gardent la boîte englobante (parois du conduit, toit non solide).

Écarté : une rotation (`tilt`) des parois, qui décolle les coins et double les coques ; un maillage
extrudé à part, plus lourd pour le jeu.

Revenir en arrière : retirer `incline` d'un conduit rend la montée au milieu du côté (PL-14a).

## Complément du 29 décembre 2026 (docs/117 § 21, lot CONDUITS-20)

`shear.bends` (facultatif, pas de migration) plie le dessus ou le dessous d'une boîte cisaillée en un ou
plusieurs points `[place, hauteur]`, en fractions de sa longueur et de la montée. Le toit d'une pente
garde ainsi sa distance au sol, mesurée d'équerre, et se raccorde aux parties plates **dans la même
pièce** : cinq objets par pente au lieu d'un de plus à chaque pli.
