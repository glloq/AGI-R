# 2026-12-22, batterie au dos de R-01

Demande de greg : les trois rectangles en bas à gauche du dos n'avaient pas leur symétrie ; six
emplacements doivent montrer la batterie, en vert, puis en orange quand il ne reste que le dernier à
gauche. L'ancien affichage du robot est retiré.

- `tools/robot-beta/convert.mjs` : `MIRROR` complète `chassis_battery` par son miroir et le garde en
  maillage à part (`r01-beta.glb` : 90,7 → 92,9 Ko, +36 triangles). Un export déjà symétrique n'est pas
  doublé.
- `src/rendering/battery-cells.ts` : un maillage sans éclairage, couleurs écrites dans les sommets
  seulement quand un voyant change. Un voyant = 1/6 de la charge ; ils s'éteignent de droite à gauche ;
  le dernier tient jusqu'à 0. Sans règle de batterie dans le niveau : six verts.
- `view.ts` : la barre flottante au dos du robot est retirée. La pile de l'écran du joueur reste.

Coût : un appel de dessin, celui de l'ancienne barre dans un niveau à batterie ; un de plus dans un
niveau sans batterie. Limite : le robot provisoire (avant le chargement du modèle, ou réglage `lowpoly`)
n'a pas de voyants.

À tester dans Complexe (batterie limitée), vue 3e personne : rouler, regarder le dos dans les trois modes.
