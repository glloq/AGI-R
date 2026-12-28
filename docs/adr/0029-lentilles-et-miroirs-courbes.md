# ADR 0029 — Lentilles minces et miroirs sphériques (paraxial)

Date : 2026-12-01. Statut : accepté. Lot O3 de [docs/27](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/27-moteur-optique-faisabilite.md).

## Décision

1. **Schéma v11.**
   - Nouveau mécanisme `lens` : axe de rotation, focale signée (|f| ≥ 5 cm), forme sphérique ou cylindrique, axe de puissance, transmission. Il n'est jamais solide.
   - `mirror` gagne :
     - `curvature` : rayon, positif concave, négatif convexe, 0 plan ;
     - `reflectance`.
   - `receiver` gagne `threshold`, un seuil de concentration.
   - Toute l'optique est analytique : le maillage low poly (assets `lens`, `mirror-concave`, `mirror-convex`) ne change aucun résultat.
2. **Lasers** (`optics/trace.ts`).
   - Le rayon central est dévié par la règle de la lentille mince : pente − hauteur / focale, sur chaque axe de puissance.
   - Le miroir sphérique réfléchit selon une normale inclinée de hauteur / rayon. Son foyer est à R/2.
   - Une enveloppe paraxiale par axe (demi-largeur, divergence) donne la **concentration** relative au faisceau d'origine (1 cm). Elle est bornée à 16 par un col minimal de 2,5 mm, sans singularité au foyer.
   - Un détecteur avec `threshold` exige cette concentration. Sinon, la fin du chemin est `too-weak`.
3. **Photo** (`optics/photo-path.ts`, `throughElement`).
   - Le projecteur sténopé vu à travers une lentille ou un miroir courbe est un **nouveau projecteur sténopé** placé à l'image de la source (1/s + 1/s′ = 1/f) :
     - réelle au-delà de la lentille : image renversée ;
     - virtuelle avant la lentille : image agrandie.
   - Ses axes, son rapport et ses proportions sont **ajustés sur les rayons réels** : centre et deux voisins.
   - Le flux est conservé : un cône plus étroit est plus lumineux, 16 fois au plus.
   - Une lentille cylindrique a deux images. Son repère garde la source et étire l'image sur l'axe de puissance à la distance de la surface visée : exact là, approché ailleurs.
4. **Pas de mise au point pour la photo.** Le projecteur du robot est un sténopé, et un sténopé suivi d'une lentille reste un sténopé : l'image est nette partout. Le cahier des charges demandait un flou. Il n'est pas simulé, et ce n'est pas un indice.
5. **Rendu.**
   - Les lentilles sont sur un calque à part (`OPTIC_LAYER`), dessiné par la vue et vu **seulement** par la carte d'ombre du projecteur direct. La lentille arrête la lumière non déviée ; son image passe.
   - La lumière de l'image n'existe qu'après le plan de la lentille (même découpe que pour les miroirs).
   - Entre une lentille convergente et son image réelle, la zone n'est pas éclairée (le spot est placé au point image).
6. **Scènes.**
   - « Optique : lentilles » : `lens-convergent`, `lens-divergent`, `lens-cylinder`.
   - « Optique : miroirs courbes et combinaisons » : `mirror-concave`, `mirror-convex`, `lens-combination`.
   - Les réglages se font par levier à crans, sans précision excessive.

## Conséquences

- Une seconde lentille sur le trajet d'une image n'arrête pas sa lumière non déviée : un seul calque optique. C'est rare dans les scènes, et c'est documenté.
- Le test de parité ignore les scènes à lentilles, miroirs courbes ou seuils : le traceur historique ne les connaît pas.
