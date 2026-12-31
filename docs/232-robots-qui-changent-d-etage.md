# 232 · Robots mobiles qui changent d'étage (ROBOTS-4)

Demande de greg du 2026-12-29 (point 14) : un robot suit R-01 dans l'ascenseur, ou livre à un autre étage. Suite de [docs/229](229-robots-qui-suivent-et-portent.md). Décision : [ADR 0304](adr/0304-robots-et-ascenseurs.md).

## Pour l'auteur

Rien à régler. Un robot réglé sur « Suit R-01 », « Porte une caisse » ou « Sur demande » prend les ascenseurs du niveau quand ce qu'il cherche est à un autre étage : R-01, la caisse, l'endroit où la déposer ou sa propre place. Sa fiche et ses comportements dans Orchestrer disent lesquels il peut prendre, ou pourquoi il reste à son étage (pas d'ascenseur, ascenseur trop petit).

Deux événements de plus dans « Quand » : il **attend un ascenseur**, il **a changé d'étage**.

| Ascenseur | Ce que fait le robot |
| --- | --- |
| À la demande (plateforme ou cabine à portes) | l'appelle, attend les portes, monte, choisit l'étage, le garde le temps de sortir |
| Va-et-vient | l'attend à son étage et sort au bon |
| Commandé par un signal | l'attend ; à une réaction de l'envoyer (« attend un ascenseur » sert à ça) |

## Ce qu'il fait

- **Avec R-01** : si R-01 attend dans l'ascenseur et qu'il y a de la place, le robot monte à côté. L'ascenseur part quand R-01 choisit l'étage. Sans place, il attend dehors et le rappelle après. Une plateforme qui part dès que R-01 est dessus ne l'attend pas : il la rappelle.
- **Seul** : il va à l'ascenseur, l'appelle, monte, sort et continue. Il peut en prendre trois à la suite.
- Un ascenseur ne part pas tant qu'un robot est à cheval sur son bord. Le robot et sa caisse montent avec lui.
- **Drone** : il ne prend pas l'ascenseur. Il monte ou descend là où rien n'est au-dessus ni au-dessous de lui, au besoin à l'ouverture la plus proche (un balcon, une trémie).
- Sans ascenseur pour y aller, il le dit comme avant : « ne trouve plus de chemin vers R-01 » ou « ne peut pas aller où il doit ». S'il attend un ascenseur plus de 25 s, il le dit aussi et continue d'attendre.

## Limites

- Rampes et marches : depuis ROBOTS-7, il les prend aussi ([docs/217](217-robots-qui-contournent.md)).
- L'ascenseur doit être à moins de 12,8 m du robot, et l'endroit visé à moins de 12,8 m de la sortie. Pour suivre R-01, le robot va d'abord jusqu'où R-01 est passé.
- L'ascenseur doit être aussi large que le robot et sa caisse (0,6 m pour l'AGV seul). Pour monter avec R-01, compter 1,1 m au moins.

## Dans le code

`runtime/courier-lifts.ts` : paliers d'un ascenseur et suite d'ascenseurs la plus courte ; `runtime/couriers.ts` : `riding` (aller, attendre, monter, sortir), `climb` (drone), `cargo` et `lifted` (ce que l'ascenseur emporte). Le tout n'est chargé que si un robot du niveau suit ou porte. La sauvegarde garde l'ascenseur pris (`ride`) et l'étage d'un drone (`level`).

## Essayer

Complexe, grand hall : le bouton du mur nord. 1er appui, le robot suit R-01, y compris à l'étage de ZIA ; 2e, il monte la caisse sur la plaque de l'étage par la plateforme ; 3e, il la redescend ; 4e, il rentre. R-01 peut prendre la même plateforme (panneau d'étages à droite).
