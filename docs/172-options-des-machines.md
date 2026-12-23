# 172 — Options, capteurs et branchements des machines (USINE-3)

Demande de greg (2026-12-23) : des machines de production pour les cubes, une armoire électrique fermée, des capteurs sur les pièces en mouvement, et des points précis pour brancher l'électricité, l'extraction, le gaz, l'eau, l'air. « L'objectif n'est pas de simuler tout ça mais de rendre le branchement global de tous les outils plus simple d'utilisation (…) sans gros coûts si on ne les utilise pas. » Décision : [ADR 0244](adr/0244-options-dans-le-mesh-des-machines.md).

## Options sur le mesh

- Champ facultatif `fittings` d'une machine (`part-station`, `part-source`) : `cabinet`, `power`, `extract`, `gas`, `water`, `air`, chacun avec un côté (`back`, `front`, `top`). Pas de migration.
- Dessin : `rendering/kit/fittings.ts`, ajouté à la géométrie de la machine (`machine-rig.ts`). Aucun appel de dessin en plus, environ 330 triangles pour tout, rien si aucune option.
- L'armoire est fermée : son intérieur reste à faire. Elle arrête R-01 (`fitting-place.ts`, `fittingBodies`).
- Inspecteur, « Options et branchements » : une case et un côté par option, puis, pour chaque point, la liste des objets qui ont le même (le plus proche d'abord) et « Brancher » / « Débrancher ». Un choix « par le haut » ou « par le sol ».

## Branchements

- `content/fittings.ts`, pur : `portsOf` dit où sont les points d'un objet, `plug` pose un câble ou un tuyau ordinaire (les mêmes que l'outil Tracés, modifiables ensuite), en une étape d'annulation.
- Le tracé suit sa machine : déplacée, tournée, agrandie, ou point changé de côté (`followPlug`, appelé par `tube-follow.ts`). Une option retirée emporte son tracé.
- Sources : la **borne de branchement** (`utility-post`) a les cinq points. Le tableau de disjoncteurs, le compresseur, la bouteille de gaz, la cuve, la citerne, la pompe et le ventilateur centrifuge ont chacun le leur.
- Rien ne circule dedans : la marche des machines reste dans les fils d'Orchestrer.
- Un niveau peut avoir 64 tracés au lieu de 32 ; ils restent dessinés en un seul mesh.

## Capteurs de pièces

- Une zone de détection peut surveiller les pièces de la ligne : champ `part` (`any` ou une forme) et `partColor` (à peu près cette couleur). Elle est active tant qu'une telle pièce est dans son volume, même en partie.
- `part-sensor` : deux têtes de part et d'autre d'un tapis et leur faisceau, qui s'allument quand une pièce passe. Visible en jeu, contrairement à une zone nue.
- Sur une machine, « + Capteur à l'entrée » et « à la sortie » le posent à sa place (`content/part-sensors.ts`). Orchestrer l'affiche dans « Zones et portes », avec ce qu'il commande ou qu'il ne commande encore rien.

## Usine

Trois bornes contre le mur nord, dix branchements, deux armoires (broyeur et four), et un capteur à la sortie du refroidissement qui allume le voyant « Palettisation » du terminal.

## Limites

- Les bras, les palettes et les véhicules n'ont pas d'options.
- Une machine tournée d'un angle libre garde ses points, mais l'outil Tracés ne retrouve pas leur face si on modifie ensuite le tuyau à la main.
- Une source supprimée laisse son tuyau en place, comme pour les autres tracés.
