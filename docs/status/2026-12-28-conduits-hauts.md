# 2026-12-28 · CONDUITS-15 · Conduits jusqu'à 20 m, d'un étage à l'autre

Suite de la demande de greg du 2026-12-27 sur les pièces hautes, [docs/212](../212-conduits-hauts.md), ADR 0284. Branche `claude/project-thread-r6wdvz`, partie de celle de la PR 601. Aucune question posée (plage 3300-3319).

## Fait

- Un conduit monte jusqu'à 20 m et relie deux étages, ou une pièce posée en hauteur. Les murs sont percés à sa hauteur ; planchers et plafonds ne le sont jamais.
- Outil Conduits : cliquer le sol d'une autre pièce suffit, le palier et la pente sont calculés. La liste des hauteurs nomme les sols.
- Complexe : conduit du grand hall à l'étage de ZIA (20 objets de plus, plafond du test à 250 ; moniteur du Lab à 76 % en « PC modeste » avant la fusion du groupe 601-610).
- Corrigé au passage : le jeu exporté perdait la hauteur des pièces « Posée à » (PIECES-23), dont se servent le masquage des pièces et la vue.

## Tests

- `tests/duct-high.test.ts` : R-01 conduit du sol du hall à l'étage, en redescend, rejoint une pièce posée à 3 m, suit une montée en spirale ; refus ; export.
- `tests/complexe-grand-hall.test.ts` : la montée jouée dans Complexe.
- `tests/e2e/conduits-hauts.spec.ts` : les deux gestes à la souris dans la vue 3D.
- Lancés de façon ciblée dans le navigateur : les specs des conduits et des pièces (37 tests, verts) ; unitaires, typecheck et lint en entier, verts. Jeu : 436,6 ko, +0,1 ko. La suite navigateur complète reste à jouer sur la PR prête.

## Limites

- Non mesuré sur le PC de greg.
- Un embranchement relie deux conduits du même étage de départ.
