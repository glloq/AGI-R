# 225 — Images d'un modèle Blender ouvert dans Meshs

Demande de greg (2026-12-28) : un modèle de Blender ouvert pour être modifié garde ses textures. Décision : [ADR 0297](adr/0297-images-d-un-glb-dans-les-images-du-lab.md). Avant, seuls ses UV restaient, à l'envers de ceux du Lab.

## Ce qu'on fait

Meshs › « Importer GLB », ou « Ouvrir dans Meshs » sur un modèle importé. Les images rejoignent les images du Lab et chaque zone montre la sienne. Tout se règle ensuite dans Apparence › Zones, comme un panneau image :

| Réglage | Effet |
| --- | --- |
| Netteté en jeu | « Fine » à l'import ; jamais plus de pixels que l'image d'origine, 1 024 au plus par côté |
| Motif répété | L'image recommence où les UV dépassent ses bords. Mis tout seul si le fichier le fait |
| Trous de l'image | Les parties transparentes sont des trous (grille, feuille). Mis tout seul si l'image en a |
| Changer…, Retirer | Autre image aux mêmes UV, ou couleur unie (la couleur moyenne de l'image) |

« Publier » écrit les images dans le modèle, à leur taille en jeu. « Exporter GLB » les donne entières à Blender. Un niveau ne charge que les modèles qu'il pose, donc que leurs images.

## Ce qui est repris du fichier

- L'image de couleur (PNG, JPEG, WebP), telle quelle ; réduite à 2 048 px si elle est plus grande ; teintée si le fichier la multiplie par une couleur.
- Son jeu d'UV, avec le décalage, l'échelle et la rotation du nœud Mapping (`KHR_texture_transform`).
- Une image qui ne sert qu'à l'émission (écran) devient l'image de la zone.
- L'image de rugosité et de métal : seulement sa moyenne, pour Rugosité et Reflectivity.
- Deux triangles qui forment un rectangle redeviennent une face, si l'image y est à plat.

Un modèle publié, rouvert dans un navigateur qui n'a plus ses images, les reprend du modèle à leur taille en jeu.

## Code

`src/rendering/mesh-asset/glb-pictures.ts` lit le fichier, `src/apps/mesh-editor/imported-pictures.ts` range les images, `editableFromGlb` les relie. Champs facultatifs `repeat` et `cutout` de `picture`, sans montée de version. La taille en jeu d'une image (`pictureExtents`) se mesure par triangle et laisse de côté 2 % de la surface : un éclat écrasé dans les UV ne la décide plus.

## Limites

- Relief (normal map), occlusion et émission partielle ne sont pas reprises : le message d'import le dit.
- Une image à demi transparente partout (verre) reste opaque.
- Une couleur peinte sous une image ne la teinte pas.
- 64 images au plus dans le navigateur, 16 zones par modèle. Au-delà, la zone est unie et le message le dit.
- Modèles à squelette ou à morph targets : toujours refusés dans Meshs.

## Tests

`tests/mesh-glb-pictures.test.ts`, `tests/e2e/meshs-textures-blender.spec.ts`, sur un fichier fait par Blender 5.3 (`tests/fixtures/models/caisse-blender.py`).
