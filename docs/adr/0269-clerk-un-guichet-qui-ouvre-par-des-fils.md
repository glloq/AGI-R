# ADR 0269 — CLERK : un guichet qui ouvre par des fils

Date : 2026-12-26. Lot CLERK-1 (docs/197).

## Décision

- `clerk` est un mécanisme de plus, avec des champs facultatifs : sans montée de schéma ni migration.
- Ses sorties sont des liens du niveau (`links`), dans l'ordre A à D. Le mécanisme ne garde que les conditions (`exits: [{ door, when }]`).
- Une sortie à condition reçoit une source à elle (`Clerks.wires`), calculée au chargement et jamais enregistrée.
- La logique (`runtime/clerks.ts`) décide et l'image suit : l'animation lit la phase, elle n'ouvre rien.
- Le modèle est un objet du kit (`clerk-station`, lot 40), un seul appel de dessin, posé sur le processeur comme les robots du kit.
- Budget nommé de 2 000 triangles (`ENSEMBLE_BUDGETS`) au lieu de 600.

## Pourquoi

- Des fils ordinaires se voient dans Liens et Orchestrer, et marchent avec toutes les portes déjà là.
- Le guichet remplace un robot, un bureau, un clavier, un écran et une bibliothèque : cinq objets du kit au plafond feraient 3 000 triangles. Il en fait 1 738, faces cachées retirées.
- Un niveau sans CLERK ne charge ni son modèle ni ses animations.

## Limites

- Quatre sorties, douze caractères.
- Une porte déjà commandée par autre chose n'est pas proposée comme sortie.

## Complément CLERK-2 (2026-12-26)

- Ses articulations passent par la piste `model.part` déjà là, ouverte aux objets du kit qui en déclarent (`content/kit-joints.ts`). Pas de second système d'animation, pas de montée de schéma.
- Chaque articulation animée remplace celle du geste en cours, les autres continuent. La cinématique inverse ne sert qu'aux gestes tout faits, convertis en clés à la pose dans Animer.
- Les gestes choisis dans sa fiche sont des réactions du niveau, pas des champs du mécanisme : aucune logique cachée.

## Complément CLERK-3 (2026-12-26)

- Une copie faite dans Meshs est reconnue par les noms de ses pièces (`content/clerk-parts.ts`), pas par un type à part : la publication reste celle de tout asset.
- Le jeu garde un seul animateur (`ClerkRig`). Avec une copie, il pose les pièces du modèle publié au lieu de sommets.
- Limite des pièces mobiles : 24 au lieu de 8, pour tous les assets. Champ facultatif `rest` d'une pièce, sans montée de schéma.
