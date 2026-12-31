# R-01 : ce qu'il sait faire

Valeurs lues dans `src/content/robot-modes.ts`, `src/content/level-settings.ts` et `src/runtime/`. Commandes : README et « Réglages › Aide » en jeu.

## Trois formes

| | Compact | Tank (au départ) | Humanoïde |
|---|---|---|---|
| Sert à | passer sous un obstacle, dans un conduit | tout faire | lever, porter |
| Soulève (kg) : une main, deux mains, au ras du sol et lentement | rien (garde ce qu'il tenait, s'il est léger) | 2, 6, 12 | 3, 10, 20 |
| Pousse ou traîne (kg, sur du béton) | 60 | 40 | 25 |
| Batterie | consomme moitié moins | normale | consomme 1,8 fois plus |

R-01 mesure 38 cm. Un objet pris d'une main fait au plus 24 cm, à deux mains 45 cm. Un meuble poussable qu'on soulève fait au plus 60 cm de large et 90 cm de haut. Porter, traîner ou pousser se règle objet par objet ([docs/193](../193-porter-trainer-pousser.md)).

## Capacités

Chacune est **donnée au départ**, **obtenue par une disquette** ou **interdite**, niveau par niveau. Elle peut aussi être cachée ou en panne au début. Une réaction peut la faire connaître, la cacher, la mettre en panne, la réparer, la couper, la rétablir ou l'installer.

| Id | Nom | Commande |
|---|---|---|
| `gripper` | Pince | R sort les bras, G saisit |
| `camera` | Appareil photo | A, puis E |
| `projector` | Projecteur | P |
| `zoom` | Zoom | + / − ou molette, en vue du robot |
| `lamp` | Lampe | F ou clic droit ; maintenu : boost |
| `laser` | Tir laser | X |
| `photoMemory` | Mémoire photo | garde une photo, en vue du robot |
| `jump` | Saut | Espace ; maintenu : plus haut, de 35 à 45 cm |
| `boost` | Boost moteur | Maj |

Le carnet (`notebook`) a été **retiré du jeu**. Son id reste lu dans les anciens fichiers et ne fait rien.

## Corps

- La tête tourne de 90° de chaque côté et se penche de 45°. Son cou monte et descend. Ce qu'elle vise compte pour les capteurs ([docs/26](../26-vue-robot.md)).
- Un bouton se presse à la main. Les mains bloquées (camisole) ou prises, c'est la tête, en tank debout seulement : le cou se penche et son vérin sort jusqu'au bouton, à 50 cm devant et 70 cm de haut au plus (lot TETE-1).
- Il roule, monte des marches et des pentes, vacille au bord et tombe. Matières, adhérence et caisses poussées : [docs/56](../56-physique-du-deplacement.md).
- Sa batterie se vide et se recharge à la capsule de départ ([docs/66](../66-capsule-de-depart.md)). Vide, c'est la fin de partie. C'est aussi sa barre de vie : un tir de slime ou le contact d'un chasseur en retire une part ([docs/147 § 10](../147-etude-slime.md)).
- Ses petites humeurs sont automatiques. L'auteur peut les régler et écrire ses propres gestes ([docs/36](../36-animations-robot.md), [docs/120](../120-rigging-robot-r01.md), [docs/202](../202-bras-mains-jambes-dans-les-gestes.md)). Debout, chacune a sa version de tout le corps, réglable à part ([docs/245](../245-humanoide-anime.md)).
