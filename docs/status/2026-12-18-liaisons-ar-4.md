# 2026-12-18 — Liaisons visibles et manipulables dans Meshs (lot AR-4)

Retour de greg (18 h 23, après essai du bras articulé, PR 293) : cercles des rotations, axes,
manipulation directe dans la vue 3D, traits des translations ; tous les curseurs de l'assemblage
dans l'inspecteur quand rien n'est choisi. Doc : docs/105 § 7.

## Fait

- `rendering/mesh-asset/viewport-scene.ts` : `PivotView` porte id, min, valeur, repère à 0 et
  rayon ; `drawPivots` dessine arc min→max + cercle pâle + traits de bout (rotation) ou trait
  min→max (translation) et un point où est la pièce ; `joints` et `jointPoint` pour la prise.
- `apps/mesh-editor/viewport.ts` : `jointViews` (repère de la pièce à 0, porteuse posée),
  `jointAt` (prise à 10 px), `jointShare` (angle sur le plan du cercle, point le plus proche sur
  l'axe), glisser `joint` en Assemblage et Configuration ; diagnostic `data-mesh-joints`.
- `apps/mesh-editor/inspector.ts` : bloc « Articulations (N) » quand rien n'est choisi ; les
  curseurs « Essayer » partent de la pose modelée (`modelledShare`) et leur valeur suit une pose
  faite dans la vue. `model.setPreview` oublie la pose d'une pièce revenue à sa pose modelée.

## Tests

- typecheck, lint, `npx vitest run` : verts.
- Navigateur ciblé : `meshs-liaisons.spec.ts` (curseurs du bloc, glisser le cercle de la
  tourelle), `meshs-parts.spec.ts`, `meshs-assemblages-animes.spec.ts` : verts. Une passe a vu
  `meshs-parts:7` taper « 90120 » dans Max (panneau redessiné pendant `fill`) ; rejoué seul 3 fois
  puis avec ses voisins : vert.

## Limites

- Les gizmos ne s'affichent pas dans les autres modes (Modélisation, Apparence…).
- La prise est à 10 px du tracé ; deux cercles qui se croisent : le plus proche gagne.
