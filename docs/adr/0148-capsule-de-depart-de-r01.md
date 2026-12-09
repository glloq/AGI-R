# ADR 0148 — Capsule atelier de R-01 : mécanisme `capsule`, départ, recharge et lumière

Date : 2026-12-09. Statut : appliqué (lot CA-1, [docs/66](../66-capsule-de-depart.md)). Référence de conception : `prototypes/capsule-atelier-v4/` (maquette V4 validée par le concepteur). Documents : `content/capsule.ts`, `runtime/capsules.ts`, `rendering/capsule-visual.ts`.

## Contexte

Le concepteur a fourni la capsule atelier compacte V4 (« ZINDUSTRIES · DOCK 04 ») : la caisse où R-01 attend au début de la partie, qui s'ouvre, éclaire et recharge le robot un nombre limité de fois selon sa propre réserve, très grande au départ. La branche de référence n'intégrait rien au moteur.

## Décision

1. **Schéma v74** (migration identité) : mécanisme `capsule` `{ start, opening: 'full' | 'facade', openSeconds, reserve, rechargeSeconds, light }`. Une seule capsule `start` par niveau (validation). Sortie oui/non : capsule ouverte. Un niveau sans capsule démarre exactement comme avant.
2. **Collisions** : la capsule devient des corps (`capsuleBodies`) dérivés de la géométrie V4 étirée à la taille de l'entité et tournée par quarts : deux flancs, le fond, le plancher surélevé (15 cm de la référence) et sa rampe intérieure (pente walkable du moteur), la façade et, en ouverture totale, le capot. Les parties qui s'ouvrent sont des corps de porte coulissante envoyés au loin tant que la sortie est active, comme les deux états d'une porte battante (`door-swing.ts`).
3. **Départ** : R-01 est posé sur les contacts, face à la sortie. Un mode trop haut cède la place au plus haut mode autorisé qui tient ; R-01 reprend le mode de départ du niveau une fois dehors, s'il a la place. Jamais un mode interdit. Tant que la capsule n'est pas ouverte, les commandes ne font que l'ouvrir (première avance ou clic, action `capsule-start` rejouable), aucune énergie n'est dépensée et les actions sont refusées (verrou `move`).
4. **Recharge** : sur les deux contacts, immobile, au sol de la capsule ouverte, R-01 reçoit `min(C − E, R, C·dt/rechargeSeconds)` sur l'horloge de simulation ; la réserve diminue d'autant, l'énergie est conservée, aucun débit négatif. Réserve par défaut 100 000 unités (le maximum d'une batterie) ; instantané : phase, ouverture, réserve.
5. **Présentation** : dessin V4 extra low-poly (~110 triangles, 4 appels de dessin, poses par groupes, jauge reconstruite par vingtième) chargé à la demande comme les lignes au sol. Caméra de face pendant l'attente et l'ouverture, jusqu'à ce que R-01 soit sorti, rapprochée si un mur la masque. Lumière : une lumière ponctuelle chaude sans ombre, dans le budget des lumières de la salle (chemin fixe compris), au tiers tant que la capsule attend fermée (elle se voit dans le noir), pleine une fois ouverte. Le monde ne la lit pas : aucune énigme de lumière ne la voit.

## Conséquences

- Poids du jeu : 412 → 415,1 ko gz (monde +1,1, session +0,8, géométrie partagée +1,1) ; le dessin (2,2 ko) reste à la demande. Plafond relevé à 416 ko par cet ADR. Le lot OP-1 (familles à la demande, PR #31) pourra y ranger la capsule.
- Pas encore : variante décor empilable de 30 triangles, vue robot à la sortie du mode façade, texte d'invite réglable, événements nommés `capsule.charged`/`reserve-empty` (la sortie « ouverte » et l'état de charge suffisent aux réactions pour l'instant), réserve gardée d'une salle à l'autre d'une campagne au-delà de l'instantané de la salle.
