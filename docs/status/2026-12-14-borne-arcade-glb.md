# 2026-12-14 — La borne d'arcade prend le modèle Blender de greg

## Ce qui change pour l'auteur

La borne des mini-jeux (`arcade-cabinet`, MJ-12, docs/86 § 11) n'est plus dessinée en boîtes : elle
reprend l'export de greg (`arcades.glb`, 4 maillages, 178 triangles). Même taille par défaut
(0,62 × 1,5 × 0,6 m, étirée à la boîte de l'entité comme avant), même avant (+Z), mêmes couleurs :
la couleur du jeu choisi peint les côtés, le dessus, le fronton lumineux et les boutons ; le reste
est sombre. Le pupitre est bas (pour le R-01), la manette à gauche, deux boutons à droite, l'écran
penché vers l'arrière au-dessus.

L'écran du jeu (`arcadeScreenLayout`) est posé sur la face d'écran du modèle : le robot qui
s'approche et la caméra de la vue partagée suivent d'eux-mêmes (`screenFace`).

## Conversion

`node tools/arcade-cabinet/convert.mjs` lit `tools/arcade-cabinet/arcades.glb` (source gardée hors
du jeu) et écrit `src/content/arcade-cabinet-model.ts` : transformations des nœuds appliquées
(échelle 0,069, rotation 20°), lampe ignorée, caisse ramenée dans la boîte unité, boutons et
pastilles du pupitre exportés à l'envers retournés, triangles rangés par groupe de couleur. Un
maillage inconnu arrête le script (le ranger dans `ROLES`). `Mesher.facets` pose des triangles
importés en gardant leur sens (la caisse n'est pas convexe).

## Coût

178 triangles + la vitre (avant : ~200) ; toujours les deux maillages du kit (corps + lumière),
aucun appel de dessin en plus. Jeu : 440,8 ko gz sans le boot (+1,6 ko, cible 450).

## Où regarder dans Complexe

Pièce d'accueil, la borne `arcade-cabinet-1-cabinet` (x 1,4 z 6,45).

## Tests

Ciblés : asset-kit, kit-geometry, kit-pack, rotation, orientation, terminal-framing, complexe*,
mini-games (la face d'écran est maintenant au-dessus du pupitre, à mi-hauteur), zia-screens,
colliders, contact-shadows, finishes, collision-bake ; build. Pas de suite e2e (demande de greg).
