# 225 — Images, relief et squelette d'un modèle Blender ouvert dans Meshs

Demande de greg (2026-12-28) : un modèle de Blender ouvert pour être modifié garde ses textures. Décision : [ADR 0297](adr/0297-images-d-un-glb-dans-les-images-du-lab.md). Le relief et le squelette ont suivi le 2026-12-30 : [ADR 0321](adr/0321-squelette-garde-a-cote-de-la-forme.md).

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

## Relief

Une image de relief (normal map) creuse la surface sans un triangle de plus. Elle est reprise avec sa force et se règle dans Apparence › Zones › « Relief » : Force (0 à 4), Netteté en jeu (« Normale » à l'import), Motif répété, Changer, Retirer. « Image de relief… » en met une sur n'importe quelle zone. Le vert de l'image va vers le haut, comme dans Blender.

Une zone n'a qu'un jeu d'UV : un relief posé par d'autres UV ou une autre échelle que son image est laissé de côté, et le message le dit. Une zone avec relief n'a pas de grain.

## Squelette

Le modèle s'ouvre dans sa pose de repos, sous un groupe « Squelette ». Sa forme se modifie comme une autre : couper, extruder, peindre, ajouter une pièce. À « Publier » et « Exporter GLB », chaque point suit les os de la surface d'origine la plus proche. Un point jamais touché retrouve exactement les siens. Déplacer le groupe déplace le tout ; une pièce hors du groupe est portée aussi.

Mouvement › « Squelette » liste les animations. Chacune a sa commande : entrée oui/non, valeur (avec ses crans) ou boucle. Posé dans un niveau, l'objet se relie comme tout modèle articulé ([docs/37](37-modeles-importes.md)). « Retirer le squelette » garde la forme au repos.

Blender écrit tous les os dans toutes les animations. Un os qui reste au repos est retiré de l'animation : deux animations jouées ensemble ne se freinent plus.

## Ce que le jeu ne charge pas

Un modèle publié porte son document Meshs, pour être modifié ailleurs. Le jeu et le niveau exportés pour jouer n'en ont plus la copie (`src/content/model-source.ts`) ; le niveau de travail la garde.

## Code

`src/rendering/mesh-asset/glb-pictures.ts` lit le fichier, `src/apps/mesh-editor/imported-pictures.ts` range les images, `editableFromGlb` les relie. Champs facultatifs `repeat` et `cutout` de `picture`, sans montée de version. La taille en jeu d'une image (`pictureExtents`) se mesure par triangle et laisse de côté 2 % de la surface : un éclat écrasé dans les UV ne la décide plus.

Relief : champ facultatif `relief` d'une zone. Squelette : champ facultatif `skin` du document (`src/content/mesh-asset.ts`), lu et relié par `src/rendering/mesh-asset/skeleton.ts` ; poids par `src/geometry/skin-weights.ts`.

## Limites

- Occlusion et émission partielle ne sont pas reprises : le message d'import le dit.
- Une image à demi transparente partout (verre) reste opaque.
- Une couleur peinte sous une image ne la teinte pas.
- 64 images au plus dans le navigateur, 16 zones par modèle. Au-delà, la zone est unie et le message le dit.
- Modèles à morph targets : refusés dans Meshs.
- 64 os, 8 animations et 60 s par animation au plus, comme tout modèle importé.
- Les animations d'un squelette ne se voient pas dans Meshs, seulement en jeu. Ses os ne se déplacent pas : cela se fait dans Blender.
- Une pièce agrandie très loin de l'original suit l'os le plus proche, pas forcément celui voulu.
- Deux animations qui bougent le même os en même temps se partagent son mouvement.

## Tests

`tests/mesh-glb-pictures.test.ts`, `tests/mesh-glb-skeleton.test.ts`, `tests/e2e/meshs-textures-blender.spec.ts`, `tests/e2e/meshs-squelette-blender.spec.ts`, sur deux fichiers faits par Blender 5.3 (`tests/fixtures/models/caisse-blender.py`, `bras-blender.py`).
