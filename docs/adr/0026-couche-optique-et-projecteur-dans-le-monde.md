# ADR 0026 — Couche optique commune et projecteur dans le monde

Date : 2026-12-01. Statut : accepté. Lot O0 de [docs/27](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/27-moteur-optique-faisabilite.md).

## Contexte

Deux systèmes optiques coexistaient :
- les rayons (`runtime/optics.ts`), avec un spectre en masque de 3 bits ;
- le projecteur photo du robot.

L'état du projecteur (allumage, rapport, trapèze, emplacement) vivait dans `apps/session.ts`. La lecture d'un lecteur photo était donc poussée par l'interface (`read-photo`) : ni le monde, ni l'instantané, ni le rejeu ne la connaissaient.

## Décision

1. **Couche `runtime/optics/`**. Elle comprend :
   - `elements.ts` : les éléments analytiques (miroir, filtre, récepteur, obstacle) et les sources, dérivés des entités ;
   - `trace.ts` : le traçage pur, qui produit des segments avec une couleur RGB en flottants et une intensité, les récepteurs atteints et la fin de chaque chemin ;
   - `spectrum.ts` et `vec.ts`.

   Le rendu et la logique lisent le même `OpticalResult` (`World.opticalResult`). L'ancien traceur est déplacé dans `tests/legacy/beams.ts`. Il sert de référence au test de parité, qui couvre toutes les scènes du Lab et plus de 100 états.
2. **Projecteur dans le monde** (`runtime/robot-projector.ts`).
   - Le monde connaît : l'allumage, le rapport de projection, le trapèze, les miroirs, l'emplacement projeté et le **contenu logique** des deux emplacements.
   - Ce contenu logique est un `PhotoContent` : le code de l'indice visé, les images captées et leurs rectangles, le rapport 1:1, les proportions. Jamais de pixels.
   - Nouvelles actions de tick : `photo`, `memorize` et `projector`. Cette dernière a des champs relatifs, pour que deux appuis dans un même tick fassent deux pas.
   - Champ facultatif `projector` dans l'instantané. Les anciens instantanés restaurent un projecteur éteint et vide.
3. **Lecture par le monde.** À chaque tick où le projecteur est allumé, le monde cherche la surface visée par la tête. Si c'est un lecteur, il lit le code de la photo projetée. L'action `read-photo` reste acceptée pour les anciens rejeux.
4. **Photos du robot.** Elles appartiennent au robot. La session les fait adopter par le monde (`RobotProjector.adopt`) avant l'instantané initial. Un rejeu part donc avec elles.

## Conséquences

- La vue garde les pixels (`RobotPhoto`) et suit l'emplacement choisi par le monde. Elle peut avoir un tick de retard sur un clic.
- Pendant une pause du Lab, les réglages du projecteur attendent le tick suivant, comme les autres actions.
- Le spectre flottant accepte des transmissions partielles (filtres neutres, lot O4) sans changer le comportement actuel.
- Le libellé « Émetteur de rayon (laser) » distingue le mécanisme `projector` du projecteur photo. L'identifiant ne change pas.
