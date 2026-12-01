# ADR 0016 — Ombres par créneaux : lampes ponctuelles, lampe du robot, éco à deux lumières

Date : 2026-12-01. Statut : accepté. Révise les budgets de lumière de [docs/03](../03-performance.md) et l’[ADR 0009](0009-lumiere-economique.md).

## Contexte

Seul un spot pouvait projeter une ombre, et un seul par salle : son ombre servait d’indice garanti. Les lampes ponctuelles, la lampe du robot et une salle éclairée par une seule ampoule n’avaient donc aucune ombre portée. En profil économique, le budget d’une lumière dynamique revenait à la lampe du robot : une salle éclairée par une seule lampe devenait noire, ce qui retire un élément nécessaire au jeu.

## Décision

1. **Créneaux d’ombre par profil** : 1 en économique, 2 en normal, 3 en fluidité (contre 1, 1 et 2 auparavant). Ils sont attribués dans cet ordre (`planLights`, pur et testé) :
   - le spot à ombre de la salle, qui reste un indice garanti dans tous les profils (au plus un par salle) ;
   - les lumières qui demandent une ombre, lampes ponctuelles comprises, dans l’ordre du document ;
   - la lumière principale (soleil), si la salle l’a ;
   - la lampe du robot.
2. **Lumières dynamiques** : 2 en économique au lieu d’1, soit la lampe du robot et une lumière de salle. Le normal (3) et la fluidité (6) ne changent pas.
3. **Coût contenu** :
   - Une lampe ponctuelle rend six faces d’ombre, chacune avec deux fois moins de texels par côté. Les cartes ne sont recalculées que quand un objet bouge ou qu’une lumière change : le rendu à la demande et les ombres sur invalidation restent la règle.
   - La carte de la lampe du robot (512²) n’est redessinée que si la lampe est allumée et que le robot a bougé, tourné ou levé la tête.
   - Changer de profil ou allumer le soleil réattribue les créneaux. Cela recompile les shaders une fois, sur une action explicite, jamais pendant le jeu.
4. **Ombre douce du robot** : le robot reste hors des cartes mises en cache, pour ne pas les redessiner à chaque pas. Sans soleil, son ombre de contact s’étire à l’opposé de la lampe allumée la plus proche.

## Mesures (rendu logiciel, Chromium SwiftShader, 1280 × 720)

Dans « Une seule lampe », la luminance moyenne de la vue passe de 0,016 (salle noire) à 0,391 (lampe allumée). La lampe centrale garde son ombre en économique, en normal et en fluidité ; la lampe du robot reçoit un créneau en normal et en fluidité. Ces mesures montrent le fonctionnement, pas le coût sur matériel : B02 et B06 restent à passer sur les machines de référence, et les budgets s’ajusteront par un nouvel ADR si besoin.

## Conséquences

Les salles sombres ont des ombres nettes à partir de leur lampe et de celle du robot. Un créateur règle chaque lumière dans le panneau « Éclairage » du Studio, qui indique, profil par profil, qui projette une ombre. Le schéma accepte des lampes ponctuelles à ombre, mais toujours un seul spot à ombre par salle.
