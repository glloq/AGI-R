# ADR 0025 — La visée de la tête fait partie de l’état du monde

Date : 2026-12-01. Statut : accepté. Conception : [docs/26](../26-vue-robot.md).

## Contexte

Jusqu’ici, la direction de la vue robot (lacet, tangage) était un état de l’interface. La lampe frontale gardait un axe fixe, légèrement vers le bas. Le projecteur suivait la vue, mais la logique du jeu (marquages révélés par la lampe, capteurs de lumière) ignorait où regardait le robot. On demande désormais :
- que la lampe, le projecteur et la vue robot soient sur le même axe ;
- que la tête suive la caméra en vue 3e personne ;
- que la tête penche.

## Décision

- **Visée dans le robot** : `RobotBody.aim = [lacet, tangage, roulis]`, bornée à ±90°, ±45° et ±45°, arrondie au milliradian et enregistrée dans l’instantané (champ optionnel : un ancien instantané reprend la visée de repos).
- **Changements** : l’action rejouable `aim` les porte. L’interface ne fait que demander une visée ; la tête la rejoint pas à pas (lissage), et chaque pas qui change est une action du journal de rejeu. Elle ne consomme pas de batterie.
- **Un seul calcul** : `headSight(position, cap, cou, visée)` donne l’œil, la direction et le haut de la tête. Le même calcul sert à la caméra de la vue robot, à la lampe (logique et rendu) et au projecteur.
- **Lampe** : son cône passe à 30° de demi-angle. Tête droite, elle éclaire encore le sol à 60 cm, comme avant avec son axe incliné.

## Conséquences

- Tourner la caméra en 3e personne tourne la tête, donc la lampe : un marquage révélé par la lampe se cherche en regardant.
- Le rejeu reste exact : la visée est dans le journal, pas dans l’écran.
- Les salles existantes restent jouables. Le test de lisibilité, l’optique et les secrets visuels passent sans changement de contenu.
- Coût : un calcul trigonométrique par lampe et par pas.
