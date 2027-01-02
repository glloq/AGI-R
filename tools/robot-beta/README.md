# Brancher un nouvel export de R-01 (maillage final)

Procédure pour l'export Blender final de greg (docs/120 § RIG-4). Rien à retoucher dans le code
du rig tant que les noms des pièces restent ceux d'AGIR_R3.glb : les longueurs sont mesurées sur
le modèle au chargement.

1. `node tools/robot-beta/convert.mjs <export.glb>` écrit `public/robot/r01-beta.glb`
   (ombre peinte par `shade.mjs`) et garde le modèle tel quel dans `tools/robot-beta/r01-beta.plain.glb`.
   Pour revenir au modèle sans ombre : copier `r01-beta.plain.glb` sur `public/robot/r01-beta.glb`.
   - « Pièces inconnues » : le script les liste toutes ; ajouter chacune à `PARTS` (pièce de
     l'export → charnière qui la porte, nom dans le jeu).
   - « Pièces de PARTS absentes » : simple avertissement (une pièce retirée du modèle).
2. `npx vitest run tests/robot-beta.test.ts tests/suspension-rig.test.ts` : le contrat du rig.
   Chaque test dit ce qui ne va plus (budget, collision, yeux à 34 cm, genou sur le tibia dans les
   3 modes et pendant les changements de mode, tibia dans sa course, souplesse).
3. Si la camisole change aussi : `node tools/robot-beta/convert-vest.mjs <camisole.glb> <export.glb>`.

## Ce que le rig lit sur le modèle (aucune valeur à recopier)

| Mesure | Où |
| --- | --- |
| Genou | centre du rond du bout de la cuisse (`thigh_l`, cercle ajusté, RIG-6) = barre du tibia |
| Pied, pivot du tibia | bas du cube gris du pied (`foot_l`, matériau `Material.001`) |
| Cheville (`PIVOT_ankle_L/R`, RIG-8) | centre du cube du pied (`foot_l`) ; le cube = base du vérin, il penche avec le tibia |
| Haut du tibia | haut de `knees_slider_l` |
| Course du tibia | `agirMax` de `SLIDE_knee_L` (12 cm par défaut) |
| Hanches | origine de `thigh_l` |
| Œil, lampe | `EMPTY_eye` (sinon le pivot de la tête) |
| Chenilles, crampons | boîte de `track_l`, `track_grouser` |

Les réglages de mouvement (inclinaisons, durées, ressorts) sont en tête de
`src/rendering/robot-beta.ts` : `SWAY`, `SWAY_SPRING`, `CHANGE_SECONDS`, `WINDOWS`,
`LEAN_RANGE`, `HUMANOID_LEAN`, `KNEE_BEND`, `SHIN_TILT`.

## Bras (RIG-5b)
Chaque pièce mobile du bras doit avoir son origine sur sa charnière (greg). Une exception dans
AGIR_R3 : le coude plie au milieu des deux demi-cylindres, que l'export ne marque pas ; sa
position est écrite dans `PIVOTS` (`at: { source: [...] }`, repère de l'export). Au nouveau
maillage, si l'origine d'une pièce marque ce point, remettre `at: '<pièce>'`.
