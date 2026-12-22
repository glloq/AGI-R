# INSPECTEUR-8 : les arches dans l'arborescence (2026-12-22)

Cinquième lot des audits d'usage de Construire (docs/139).

## Fait
- « Ouvertures sans cadre » dans l'arborescence : arches et passages nus ; un clic ouvre « Portes et trappes » dessus.
- L'ouverture choisie est marquée dans la liste de l'outil.
- Un choix refusé (une arche pour une porte commandée dans « Orchestrer ») ne reste plus affiché, et sa raison est dite.
- « Apparence » repliée pour les pièces d'ascenseur du plan et les volumes invisibles ; messages des outils plus petits.
- Code du Lab seulement, aucun changement de schéma.

## Tests
- Tests unitaires entiers, typecheck, lint ; `inspector-folds.test.ts`.
- `plan-openings.test.ts` (`bareOpenings`), `porte-inspecteur.spec.ts` (une arche choisie dans l'arborescence, remplacée par une porte).

## Limites
L'outil Conduits attend la fusion du fil qui le modifie.
