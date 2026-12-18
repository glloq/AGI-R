# 0178 — Liaisons : min/max des pièces mobiles, publiés au repos du min

Décision du 18 décembre 2026 (lots AR-1 à AR-3, docs/105 ; demande de greg du même jour).

Une pièce mobile d'un asset Meshs porte un champ optionnel `min` (° ou m) : elle va de `min`
(part 0) à `travel` (part 1). Absent, rien ne change (0 à `travel`). Pas de montée de version de
l'asset (champ optionnel), ni du manifeste des modèles, où `min` est seulement lu pour l'affichage.

Pourquoi « cuire » le min à la publication (`bakeLimits`) plutôt que d'apprendre le min au rig des
salles : le rig, les clips GLB et l'export Blender restent identiques (part × course depuis le
repos), et un modèle publié avant reste valide. Le prix : le repos du modèle publié est la pose au
min, pas la pose modelée ; c'est la règle unique affichée partout (« curseur à 0 = au min »).

Animer lit les deux bouts dans `modelMotions(...).range` et propose un curseur par articulation
qui écrit des clés dans des pistes « Pièce articulée » ordinaires (`keyModelParts`).

Revenir en arrière : retirer `min` des pièces (les modèles publiés gardent leur pose de repos).
Preuves : `tests/mesh-asset-liaisons.test.ts` (parité atelier / rig des salles avec min),
`tests/e2e/meshs-liaisons.spec.ts`.
