# 2026-12-31 · L'humanoïde aussi animé que le tank tête levée

- Fait : version debout de chaque humeur de R-01 (corps, bras, genoux, pieds), cinq attentes propres à l'humanoïde, réglage à part dans Personnages (« Ses formes », Humanoïde), cinq gestes tout prêts, « cabrer » et « pencher » d'un geste actifs debout. docs/245, ADR 0317.
- Champ nouveau, facultatif : `settings.robotMoodsStanding`.
- Poids : +0,5 ko au premier chargement (449,4 ko) ; 8 ko à la demande si le niveau permet l'humanoïde.
- Où regarder : Complexe, touche 3, puis E dans le vide, un mur heurté, et une minute sans rien toucher.
- Tests : `robot-standing`, `robot-moves`, tous les unitaires ; navigateur : `personnages` (R-01), `robot-mood`, `robot-modes`, `robot-gestures`, `coherence-personnages`. La suite complète est laissée au groupe de fusion.
- Pas fait : vaciller debout au bord pendant la conduite.
