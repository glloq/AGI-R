# SLIME-9 : un slime montre la rotation et la largeur d'une animation

- Fait : « Rotation » et « Échelle » (hauteur et largeur à part) d'une animation se voient sur un slime, dans Animer et en jeu, par-dessus la direction qu'il suit ; il reste les pieds au sol. « Rotation » est proposée pour lui dans l'inspecteur d'Animer.
- Son volume de contact ne change pas.
- Code : `turnSlime` (`src/rendering/slime/joints.ts`), chargé seulement avec les slimes. Test : `tests/character-life.test.ts`.
