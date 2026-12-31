# ADR 0318 — Un robot mobile suit les pentes comme une ligne, sans réglage

Date : 30 décembre 2026. Statut : accepté. Lot ROBOTS-7 ([docs/217](../217-robots-qui-contournent.md)). Revoit un point de l'[ADR 0304](0304-robots-et-ascenseurs.md).

## Contexte

Un robot mobile restait à plat : son trajet traversait une rampe, et il ne changeait d'étage que par l'ascenseur. Sa recherche s'arrêtait à 6,4 m.

## Décision

- Une rampe ou un escalier devient une ligne du pied au sommet. Sur des marches, elle passe par leur nez.
- La hauteur se calcule à l'ouverture du niveau, pas dans les points du trajet.
- Pour suivre ou porter, une pente est un passage entre deux étages, au même titre qu'un ascenseur.
- Le modèle et sa caisse penchent à l'image. Les boîtes de collision restent droites.
- La recherche large (12,8 m) est à part, faite seulement quand la petite échoue.

## Raisons

- Pas de case à cocher : poser une rampe suffit, comme pour l'ascenseur.
- Écrire la hauteur dans les points laisserait le robot en l'air une fois la rampe retirée.
- Écarté : une recherche en trois dimensions, et des boîtes inclinées. Trop coûteux pour un vieux PC.

## Conséquences

Un robot dont le trajet passait à travers une rampe la monte maintenant. Un robot qui suit R-01 peut changer d'étage dans un niveau à rampe : l'ordre « Rester où il est » l'en empêche.
