# ADR 0100 — Fichier de niveau binaire `.agir` : images et modèles sans base64

Date : 2026-12-06. Statut : accepté, implémenté et testé (unitaire, navigateur en rendu logiciel). Non qualifié sur matériel. Complète l'ADR 0096 (un seul fichier par niveau) ; point ouvert de l'ADR 0098.

## Contexte

Le fichier unique d'un niveau à ressources importées était un JSON (`agi-r-room-bundle` v2) où images et modèles sont en base64 : +33 % d'octets, un encodage et un décodage complets, et une chaîne de plusieurs Mio à analyser d'un bloc.

## Décision

- **Une salle sans ressource importée** reste un `.json` lisible (inchangé).
- **Une salle qui emporte des images ou des modèles** s'écrit en **`.agir`**, conteneur binaire calqué sur GLB (`src/content/level-container.ts`) :
  - en-tête de 12 octets : `AGIR`, version (1), longueur totale (u32, petit-boutiste) ;
  - bloc `JSON` : `{ format: "agi-r-level", room, images: [{ id, label, offset, length }], models: [{ id, label, manifest, offset, length }] }`, complété d'espaces à 4 octets ;
  - bloc `BIN\0` (absent s'il est vide) : les octets des images puis des modèles, chacun aligné sur 4 octets.
- **Lecture** : en-tête, version, longueur, blocs et chaque plage vérifiés contre le fichier avant d'utiliser un octet ; puis exactement les mêmes contrôles que le bundle JSON (`checkLevelParts`, partagé) : salle validée par le schéma, image PNG/JPEG/WebP de 8 Mio au plus et utilisée par la salle, GLB de 25 Mio au plus avec manifeste valide et utilisé. 48 Mio au plus. Rien d'exécutable.
- **Écriture déterministe** : mêmes entrées, mêmes octets.
- « Ouvrir un fichier de niveau » accepte `.agir` et `.json` (salle seule, ou ancien bundle JSON toujours lu). Le type du fichier est reconnu par ses premiers octets, jamais par son nom.
- « Exporter le niveau » et « Exporter pour le jeu » écrivent `.agir` quand la salle emporte des ressources, `.json` sinon.

## Options écartées

- **GLB standard avec la salle dans `extras`** : un fichier ouvert par Blender laisserait croire qu'il est éditable là ; il faudrait des `bufferViews` et `images` glTF pour rien.
- **ZIP** : un décompresseur de plus pour des images déjà compressées ; gzip au transport suffit pour le JSON.
- **Garder le JSON en base64** : +33 %, et pas d'accès direct aux octets.

## Conséquences

- Mesuré sur les 11 images du corpus (998 155 o) dans une salle : bundle JSON 1 335 172 o → `.agir` 1 002 692 o (**−25 %**, 4,5 Kio au-dessus des images seules) ; lecture et contrôles (Node) 6,7 → 1,0 ms. `tests/level-container.test.ts` garde « moins de 80 % du JSON ».
- Les anciens bundles JSON restent lisibles ; ils ne sont plus écrits.
- Prochain ADR libre : 0101.
