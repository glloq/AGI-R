# 2026-12-18 — Poignées des liaisons alignées sur les pièces (lot AR-5)

Retour de greg (20 h 06) sur AR-4 : départ de l'arc aligné avec la pièce, trait depuis le centre
de rotation, rond au lieu du point ; translation en curseur posé sur la pièce. docs/105 § 8.

## Fait

- `viewport-scene.ts` : `PivotView.centre` (centre de ce que porte la pièce, repère du nœud) ;
  arc orienté vers lui, rayon jusqu'à lui ; rayon du centre à la poignée ; rond blanc ; rail de
  translation par le centre de la pièce avec butées.
- `viewport.ts` : centre transmis (`localBounds`), prise à 16 px autour du rond.

## Tests

- typecheck, lint : verts. Navigateur : `meshs-liaisons.spec.ts`, `meshs-parts.spec.ts` : 9/9.

## Bras plus court (greg, 20 h 32)

« L'avant-bras est trop court par rapport à la pièce Bras » : le bras (épaule → coude) du bras
articulé perd un tiers de sa longueur (`ARM_REACH = 2/3`, `robotArmPieces(…, reach)`), l'avant-bras
et la suite gardent leur longueur et suivent la nouvelle extrémité. Le décor figé du kit ne change
pas (reach = 1). Test : `tests/mesh-asset-liaisons.test.ts` (longueurs des deux segments).
