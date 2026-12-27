# ADR 0273 — Le robot chien : des gestes demandés par des réactions

Date : 2026-12-27. Lot CHIEN-1 (docs/201).

## Décision

- Le quadrupède passe par la voie de CLERK : piste `model.part`, `pose` / `release` de son animation, courses dans `content/kit-joints.ts`.
- Ce qui le rend attentif à R-01 est un champ facultatif de l'objet (`companion: { range, watch, wait }`), pas un mécanisme : il garde son trajet et ses autres réglages. Pas de montée de schéma.
- Ses gestes par moment sont des réactions du niveau (`on: 'companion'`, `do: 'companion'`), pas des champs.
- La logique (`runtime/companions.ts`) dit s'il voit R-01 et quel geste court ; l'image suit. Elle l'arrête sur son trajet pendant un geste qui demande ses pattes.
- Une patte est posée par cinématique inverse, sauf si une animation la prend.

## Pourquoi

- Un second système de gestes aurait caché de la logique hors d'Orchestrer.
- Un mécanisme aurait interdit d'en mettre un autre sur le robot, et le trajet passe déjà par l'animation des plateformes.
- Le jeu lit une liste courte des modèles articulés (`content/jointed-models.ts`) : les courses et les noms ne sont chargés que par les ateliers et le modèle lui-même.

## Limites

- Réservé au modèle `quadruped` du kit.
- Une sauvegarde plus ancienne se recharge : le robot chien repart attentif, sans geste en cours.

## Suite (JOINTS-1, 2026-12-27)

- Les autres modèles qui bougent passent par la même piste `model.part`. Une seule liste de données (`content/machine-joints.ts`) remplace celle que Meshs tenait pour lui.
- `rendering/kit/joint-drive.ts` recouvre la pose habituelle, pièce par pièce, sans la connaître : une machine nouvelle n'a que sa liste à écrire.
- Contrepartie : le schéma connaît ces articulations, donc +2,0 ko au chargement du jeu (`tools/budget-notes/joints-1.md`).

## Suite (CHIEN-2, 2026-12-27)

- L'écart de chaque patte devient une vraie articulation : sans elle, une copie ne pouvait pas garder ses pieds au sol quand le corps penche ou tourne.
- Une copie se reconnaît à sa pièce `corps-cabre`. Une copie d'avant ne l'a pas : la bouger par ses seules pattes aurait donné une marche fausse.
- La vue de R-01 passe par le même rayon que le slime (`World.obstruction`), lancé seulement à portée.
