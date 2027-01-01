# 257 — Améliorer l'image du jeu sans coût

Demande de greg (2027-01-01) : chercher des améliorations graphiques côté joueur, en restant léger. Suite de [171](171-astuces-shader-a-faible-cout.md), qui a mesuré les effets de shader et écarté bloom, normal maps et passes plein écran.

## Ce qui se voyait

Dans Usine, Complexe et N2, à la hauteur de R-01 : sols flous au loin, tables et chaises qui semblent flotter, R-01 plat alors que les objets du kit ont un relief, grandes surfaces uniformes, lignes en escalier.

## Mesures

Rendu logiciel (SwiftShader), 1280 × 720, Normal, résolution fixe, pages alternées, médiane de 6 à 8 passages. Le bruit entre deux pages identiques est de 1,4 %. **NON QUALIFIÉ** : aucune carte graphique réelle, aucun essai sur le PC de greg.

| Piste | Coût par image | Verdict |
|---|---|---|
| Ombre plus dense sous les meubles à pieds | nul par construction (même dessin, une valeur par sommet) | **fait**, GRAPHISME-1 |
| Sols nets au loin (filtrage anisotrope × 4 sur les sols) | + 8 à 18 % (× 2 : + 5 à 12 %) | en essai, `?sols=nets` |
| Sols nets par décalage des mipmaps (− 0,6) | + 12 %, et le sol scintille plus en roulant | écarté |
| Relief précalculé de R-01 dans ses couleurs | nul par construction (+ 2,5 ko au modèle) | au choix de greg : c'est son modèle |
| Textures de 512 pixels | mémoire × 4, change la moquette validée | écarté |
| Anticrénelage matériel (MSAA) | + 18 % | écarté : pointillés clairs aux jonctions des murs |
| Reflet rasant sur les sols brillants | non mesuré | écarté : blanchit les carreaux noirs |
| Variations lentes de ton sur les murs et sols | nul par image | écarté : taches à peine visibles |

## GRAPHISME-1

- `legsShade` (`src/rendering/contact-shadows.ts`) : l'ombre sous la boîte d'un meuble à pieds passait à 20 % pour tous. Elle va de 45 % sous une table basse à 25 % environ sous un meuble de 3 m, toujours sous celle des pieds. Ni sommet, ni pixel, ni appel de dessin de plus.
- `?sols=nets` dans l'adresse du jeu : sols à motif en filtrage anisotrope × 4 (`src/rendering/surfaces/library.ts`). Sans le mot, rien ne change. L'essai est à retirer, ou à rendre normal (coupé en Éco), quand greg aura comparé sur son PC.
