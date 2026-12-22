# INSPECTEUR-7 : les outils de Construire (2026-12-22)

Quatrième lot des audits d'usage de Construire (docs/139, qui liste chaque constat et sa correction).

## Fait
- Aides des outils en une phrase, textes d'état exacts, listes sans intrus, « Autres tracés » repliés.
- La couleur d'une porte du plan passe dans le plan (`doors[].tint`, champ existant) : aucun changement de schéma.
- Code du Lab seulement.

## Tests
- Typecheck, lint, tests unitaires entiers ; `equipment.test.ts` complété.
- Navigateur, ciblés en local : portes, équipements, tracés, escaliers, plateformes, convoyeurs, projecteurs, catalogue. Suite complète : CI de la PR.

## Limites
L'outil Conduits attend la fusion du fil qui le modifie.

## Suite navigateur

`floor-plan-portals.spec.ts` (« conduits jumeaux joués ») dépassait sa limite de 420 s en CI, ici et sur la PR 415 ;
sur main il prenait déjà de 270 à 410 s. Même parcours et mêmes comparaisons, dans une fenêtre de 960 × 540
(1,2 min au lieu de 1,5 en local), et limite CI portée à 540 s. La cause de la hausse en CI n'est pas établie.
