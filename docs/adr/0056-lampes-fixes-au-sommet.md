# ADR 0056 — Lampes sans ombre éclairées au sommet

Date : 2026-12-03. Statut : **implémenté et testé** ; cadence inchangée en rendu logiciel, économie par pixel non mesurée sur matériel. Détail et mesures : [docs/engine/22](../engine/22-lampes-fixes-au-sommet.md). Applique le § 4 de l'ADR [0045](0045-budget-lumiere-complet-et-lumieres-fixes.md) ; s'appuie sur les ADR [0016](0016-ombres-par-creneaux.md) (créneaux), [0024](0024-lumieres-du-plan-qui-suivent-le-robot.md) (lampes qui suivent le robot) et [0022](0022-lampes-limitees-a-leur-piece.md) (lampes limitées à leur pièce).

## Contexte

Le budget de docs/03 limite les lumières par pixel (2, 3 et 6 selon le profil, lampe du robot comprise). Les lampes en trop étaient éteintes : la scène `lumieres` ouvrait dans le noir en « Économique ». L'ADR 0045 § 4 avait décidé que le moteur déduirait quelles lampes sont « fixes » et les sortirait du budget, par une lumière cuite au chargement (B5) et une sonde par pièce pour les objets mobiles (B6). Rien n'était implémenté.

## Décision

- Une lampe **sans ombre** est éclairée **au sommet** : sa lumière diffuse est calculée dans le shader de sommet de chaque matériau éclairé, avec les formules du moteur de rendu, et interpolée. Ni reflet, ni ombre.
- **8 lampes au sommet** à la fois (`FIXED_LIGHTS`), dans tous les profils, hors du budget par pixel. Les places suivent le robot ; au-delà, une lampe garde son seul luminaire.
- « Économique » et « Normal » : toute lampe sans ombre va au sommet. « Qualité » : par pixel dans son budget, au sommet au-delà. Une lampe à ombre qui ne trouve plus de créneau va au sommet au lieu d'être éteinte. Le spot d'indice ne change pas.
- La table des lampes est un jeu d'uniformes partagé ; seules les lampes allumées y sont écrites. **Aucun shader n'est compilé** quand une lampe s'allume, s'éteint ou cède sa place.
- Les grandes faces du décor statique sont **découpées à 0,5 m**, seulement celles qu'une lampe regarde et atteint, seulement dans un profil qui a des lampes au sommet.
- Dans une salle à plan, la pièce d'un sommet du décor est lue **au centre de sa cellule** (attribut de sommet), pour qu'une lampe ne traverse pas un mur mitoyen.
- La **vue d'édition** garde le plan d'avant (budget par pixel) : ses objets sont séparés et non découpés.
- Le manifeste du niveau passe en **version 2** (`fixedLights` par profil). Le schéma des salles ne change pas.

## Écarté

- **Lumière cuite dans un attribut** (B5). Demande un calcul au chargement, une invalidation à chaque changement de lampe, et un attribut par lampe commutable. Le calcul au sommet à chaque image donne la même image sans donnée de plus ; son coût est mesuré.
- **Sonde par pièce** (B6). Inutile : les objets mobiles sont éclairés par les mêmes lampes à leurs propres sommets.
- **Diffus par pixel sans reflet.** Mesuré : −31 à −38 % en « Normal » (rendu logiciel).
- **Aucune découpe.** +10 à +18 % en « Normal », mais les sols et les murs perdent leurs taches de lumière.
- **Découpe de tout le décor.** Jusqu'à huit fois plus de triangles par image ; le gain disparaît.
- **Pièce lue au sommet.** Une lampe éclairait la première cellule du mur de la pièce voisine.
- **Chemin au sommet dans l'éditeur.** Il faudrait découper chaque objet séparé, ou accepter une image fausse sur les grands murs.

## Conséquences

- Toutes les lampes des scènes livrées éclairent dans tous les profils (avant : jusqu'à 6 lampes éteintes sur 7 en « Économique »).
- Cadence en rendu logiciel : aucun changement établi (−6 à +11 % en « Normal » ; −8 et −9 % en « Qualité » dans la salle à sept lampes, pour −3 à −4 % de bruit sur les scènes dont le plan n'a pas changé). Triangles par image multipliés par 2 à 5 dans les scènes à lampes, loin du budget de docs/03.
- Une lampe au sommet n'a ni reflet ni ombre et éclaire peu les métaux : l'auteur qui veut l'un ou l'autre coche `shadows`, comme avant.
- L'image de l'éditeur peut différer du jeu quand la salle dépasse le budget par pixel ; le panneau « Sources lumineuses » et l'onglet « Moteur » décrivent le plan du jeu.
- Une salle sombre dont les lampes étaient éteintes par le budget est maintenant éclairée en « Économique » et « Normal », comme en « Qualité » : le contraste mesuré de ses marquages baisse d'environ 20 % (8 à 11 pour un seuil de 3) et devient le même dans les deux profils.
- Dans une salle sans plan d'étage, davantage de lampes éclairent à travers les cloisons (aucun masque de pièce : H3 de docs/38).
- À qualifier sur HD 4400 / HD 520 : économie par pixel, coût des sommets, aspect du dégradé.
