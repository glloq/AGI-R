# ADR 0028 — Projection photo par miroirs plans : images du projecteur

Date : 2026-12-01. Statut : accepté. Lot O2 de [docs/27](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/27-moteur-optique-faisabilite.md).

## Contexte

La photo projetée doit passer par des miroirs plans en gardant son cadrage, ses proportions et l'inversion géométrique. Le cahier des charges demande aussi de tenir compte du contour du miroir, et pas seulement de rediriger l'axe. Le rendu et la logique des capteurs doivent rester cohérents. Il n'y a pas de lancer de rayons de la scène.

## Décision

1. **Image du projecteur** (`runtime/optics/photo-path.ts`). Un projecteur sténopé vu dans un miroir plan est un autre projecteur sténopé, symétrique par rapport au plan.
   - `photoProjections` renvoie le projecteur, puis ses images. Chaque image porte :
     - son repère : origine, axe, haut ;
     - l'indicateur `mirrored`, l'image étant retournée après un nombre impair de réflexions ;
     - le **contour du miroir dans la diapositive** (`clip`, découpé par Sutherland–Hodgman) ;
     - le **plan du miroir** : la lumière n'existe que devant lui ;
     - l'atténuation : réflectance 0,9.
   - **Plafond fixe** : 2 réflexions, soit 3 projections au plus, dans **tous les profils**. Les profils ne font varier que la taille des cartes d'ombre.
   - Exploration au meilleur d'abord : un miroir proche du centre de l'image passe avant un miroir accroché au bord de la lumière, quelle que soit la profondeur. La chaîne visée par le joueur gagne.
2. **Rendu** (`rendering/robot-photo.ts`).
   - Un pool fixe de 3 spots à carte et à ombre. Chaque diapositive est peinte une fois par changement :
     - tournée du haut de son projecteur (`slideTurn`, qui vaut le roulis pour le robot) ;
     - retournée si l'image est inversée ;
     - découpée au contour du miroir.
   - Le plan proche de la carte d'ombre est placé au miroir : rien derrière lui ne porte d'ombre.
   - Le préchauffage compile la lampe avec 0 à 3 spots.
3. **Lumière seulement devant le miroir** (`rendering/projection-clip.ts`). Un seul correctif de la boucle des spots de Three.js, installé avant toute compilation :
   - les spots qui ont à la fois une ombre et une carte (seules les projections photo en ont, et Three.js les place en premier) sont multipliés par un échelon sur un plan donné en espace vue ;
   - les plans sont partagés entre matériaux par l'uniforme `projectionClip`, recopié superficiellement par Three.js.
4. **Logique**.
   - Le lecteur photo lit au bout du rayon central après les miroirs (`followRay`).
   - Un `light-sensor` avec `projector: true` (schéma v11) s'allume si une projection éclaire :
     - son centre ou le milieu d'une de ses faces, une cellule ayant une surface ;
     - dans l'image et le contour, devant le miroir, sans obstacle depuis le point de sortie du miroir.
   - Le résultat est mis en cache sur la pose de la tête, le projecteur et l'état optique.
5. **Calage automatique.**
   - Il suit le haut du projecteur : roulis, écrans au sol ou au plafond.
   - À travers un miroir, il ne s'applique qu'aux écrans qui le demandent (`match.through`, schéma v11, faux par défaut). Il ne résout donc jamais seul une énigme à miroir.

## Conséquences

- Une occultation partielle entre le projecteur et le miroir ne se propage pas à l'image : seule la visibilité du centre du miroir est testée.
- Les miroirs sont à deux faces, comme pour les rayons.
- Photographier une image vue dans un miroir n'est pas possible : il faudrait un reflet planaire, prévu en option au lot O7.
- Le coût GPU de 3 cartes d'ombre pendant une projection n'est mesuré qu'en rendu logiciel. Il reste **non qualifié** sur anciens PC (B04).
