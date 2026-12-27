# 191 — Points 3D : les mêmes gestes dans tous les outils

Demande de greg (2026-12-25) : finir les outils de Construire réglés par des points, dont le dédoublement des points quand on n'en déplace qu'un et l'affichage des axes. Lot POINTS-2, suite de POINTS-1. Décision technique : [ADR 0263](adr/0263-un-point-deplace-ne-cree-pas-de-point.md).

## Ce qui n'allait pas

- **Tuyaux, gaines** : un coin déplacé ajoutait deux points et laissait un bout qui dépassait ; la boule choisie passait à un autre point.
- **Marquage au sol** : même bout de ligne en trop ; un « + » tiré de côté revenait sur ses pas.
- **Conduits** : les flèches restaient au départ pendant le glisser ; une partie droite à plusieurs points se cassait.
- **Tapis** : ni flèches, ni « + », ni touches, et rien ne bougeait pendant le glisser. Un tronçon déplacé avec l'outil Déplacer quittait sa ligne.
- **Trajets** (plateformes, robots) : ni flèches, ni « + », ni touches.

## Les gestes, partout les mêmes

| Geste | Effet |
| --- | --- |
| Glisser une boule | Le point se déplace à sa hauteur |
| Glisser une flèche rouge, verte ou bleue | Le long de X, Y ou Z seulement |
| Maj en glissant | Monter ou descendre |
| X, Y ou Z en glissant | Tenir cet axe (encore : libre) |
| Tirer un « + » bleu | Ajouter un point |
| Touches fléchées, Page↑ Page↓ | 5 cm (Alt : 1 cm) |
| Suppr | Retirer le point |

## Règles

- Déplacer un point n'en ajoute pas : ses voisins suivent, pour que les angles restent droits, tout le long d'une partie droite. Les câbles et les trajets n'ont pas d'angles droits : leurs voisins ne bougent pas.
- Un voisin qui quitterait sa surface, son objet ou le tuyau auquel il est raccordé reste en place. Son côté seul reçoit alors un coin.
- Sur une partie droite, un point s'arrête 5 cm avant ses voisins : pas de demi-tour.
- Un coin retiré se replie sur le suivant.
- Un tronçon de tapis déplacé à la main emmène les points de sa ligne ; refusé, il revient à sa place.
- Un trajet garde au moins un point ; « Fixe » le retire en entier. Un nouveau point prend la vitesse de sa partie, sans arrêt.

## Limites

- Le marquage reste au sol : pas de flèche Y, comme la ronde d'un slime.
- Les conduits gardent leur propre façon d'ajouter un point (docs/110, docs/117).
- Les tapis restent à angles droits (docs/132).

## Tests

`tests/points-follow.test.ts`, `tests/e2e/points-3d-gestes.spec.ts`.
