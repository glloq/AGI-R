# 209 : autant de lampes que l'auteur veut dans un niveau

État : **implémenté et testé** (unitaire et navigateur). Coût mesuré en rendu logiciel seulement, **pas sur un vieux PC ni sur un téléphone**. Décision : [ADR 0281](adr/0281-lampes-rangees-par-piece.md). Remplace la limite de 16 lampes de [docs/170](170-lumieres-par-piece.md) et de [docs/engine/22](engine/22-lampes-fixes-au-sommet.md).

## Le problème
Les lampes de pièce sans ombre partageaient 16 places. Les lampes de l'auteur passaient d'abord, dans l'ordre du document : la 17e et les suivantes gardaient leur luminaire allumé sans rien éclairer, même quand R-01 était dessous. Les dernières pièces d'un grand niveau restaient noires.

## Ce qui change
- **En jeu, plus de limite.** Toutes les lampes sans ombre éclairent, tout le temps. Rien ne suit R-01 : aucune lampe ne s'allume ni ne s'éteint au passage d'une porte.
- **Le calcul suit la pièce.** Les lampes allumées sont rangées par pièce dans une petite table. Chaque point du décor ne lit que les lampes de sa pièce, au lieu de parcourir les 16 du niveau. Ce qui compte pour la vitesse est donc le nombre de lampes **par pièce**.
- **Dans la vue d'édition du Lab**, les lampes restent calculées par pixel, quelques-unes à la fois (`LIGHT_BUDGET`) ; les lampes de l'auteur suivent maintenant la vue comme celles du plan, au lieu de rester aux premières du document. « Tester » montre le vrai rendu.
- L'avertissement « lampes gardant leur seul luminaire » disparaît de l'onglet Moteur et de la validation.

Inchangé : les lampes **à ombre** et les spots restent dans le budget par pixel de docs/03 ; au-delà, ils éclairent sans ombre ni reflet. Leurs créneaux restent dans l'ordre du document.

## Mesures (rendu logiciel, 960 × 540, R-01 qui tourne, durée moyenne d'une image)
| Scène | Profil | Avant | Après |
|---|---|---|---|
| Enfilade, 16 lampes | Normal | 20,0 et 23,6 ms | 20,5 et 18,6 ms |
| Enfilade, 48 lampes | Normal | 25,8 et 21,8 ms (16 éclairent) | 24,0 et 25,3 ms (48 éclairent) |
| Enfilade, 48 lampes | Éco | 9,2 ms (16 éclairent) | 9,9 ms (48 éclairent) |
| Complexe, accueil (7 lampes) | Normal | 50,1 ms | 52,2 et 50,0 ms |
| Complexe, grand hall et guirlande (25 lampes) | Normal | 50,3 et 50,7 ms (16 éclairent) | 49,4 et 48,9 ms (25 éclairent) |
| Niveau 2 (18 lampes) | Normal | 44,5 et 44,8 ms (16 éclairent) | 45,6 et 43,4 ms (18 éclairent) |

Les écarts sont dans le bruit. L'image de l'enfilade à 16 lampes et celle du départ du niveau 2 sont identiques au pixel près. Poids du jeu : 436,6 → 436,7 ko.

## Où regarder
- Complexe, grand hall (au sud de l'accueil) : guirlande de 18 lampes de couleur au bas des murs. *(Sorti de Complexe, validé : [docs/178](178-complexe-a-juger.md).)*
- `tests/e2e/fixtures/salles/enfilade-48-lampes.json` : douze pièces de quatre lampes, à charger dans le Lab.
