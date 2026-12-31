# 229 · Robots mobiles qui suivent R-01 ou portent une caisse (ROBOTS-3)

Demande de greg du 2026-12-28 : un robot qui accompagne R-01, ou qui livre une caisse sur un bouton, pour les énigmes et pour l'histoire. Décision : [ADR 0301](adr/0301-robots-conduits-et-caisse-portee.md). Les robots et leur trajet : [docs/133](133-robots-mobiles.md) ; leurs détours : [docs/217](217-robots-qui-contournent.md).

## Pour l'auteur

Fiche d'un robot mobile › **« Suivre et porter »**, avec ou sans trajet :

| Choix | Au début du niveau |
| --- | --- |
| Rien | il fait son trajet, ou reste en place |
| Suit R-01 | il part vers R-01 et l'accompagne |
| Porte une caisse | il va chercher la caisse choisie et la dépose |
| Sur demande | il attend qu'une réaction lui donne un ordre |

Réglages : « S'arrête à » (0,3 à 3 m de R-01), « Vitesse », « Caisse », « La dépose » (à sa place de départ, sur une plaque de poids, sur un objet plein, au pied d'un autre, ou nulle part : il la garde sur lui).

Dans **Orchestrer** :

- « Faire » : suivre R-01, rester où il est, retourner à sa place ou à son trajet, porter une caisse (la caisse et l'endroit de sa fiche, ou d'autres), poser ce qu'il porte ;
- « Quand » : il rejoint R-01, ne trouve plus de chemin vers R-01, prend la caisse, la dépose, ne peut pas aller où il doit, est revenu à sa place ;
- ce qu'il fait de lui-même est écrit avec les autres comportements des objets.

| Robot | Caisse la plus large | La plus lourde |
| --- | --- | --- |
| AGV | 0,8 m | 80 kg |
| AGV à palettes, transpalette | 1,3 m | 300 kg |
| Quadrupède | 0,6 m | 12 kg |
| Drone (la tient dessous) | 0,6 m | 8 kg |
| Aspirateur | aucune | |

La masse n'est comptée que si la caisse en a une dans sa fiche.

## Ce qu'il fait

- **Suivre** : il contourne murs, meubles et caisses, s'arrête à la distance voulue et repart quand R-01 s'éloigne. S'il ne trouve plus R-01, il repasse où R-01 est passé. Si R-01 vient sur lui, il recule pour ne pas l'enfermer.
- **S'orienter** : il n'avance que droit devant lui, jamais de biais. À plus de 25° de son chemin, il tourne d'abord sur place ; à moins, il ralentit et prend le virage.
- **Porter** : il se met à côté de la caisse, la fait monter sur lui, la porte, puis la pose droite. Après la livraison il reprend ce qu'il faisait : suivre R-01, son trajet ou sa place.
- Une caisse portée reste une caisse du niveau. Posée sur une plaque, elle l'enfonce. Sur le robot, R-01 ne peut ni la pousser ni la prendre.
- Endroit occupé ou inaccessible, caisse dans les bras de R-01 : il attend, le dit une fois (« ne peut pas aller où il doit ») et réessaie.
- Son trajet, quitté pour un ordre, reprend où il l'a laissé.

## Dans le code

Champ facultatif `courier` d'un objet ; déclencheur et action `courier` des réactions. `content/couriers.ts` (réglages et mots), `runtime/couriers.ts` (conduite, chargé seulement si un robot a le réglage), `PushBlocks.seat` (caisse posée sur un robot). La recherche de chemin est celle des slimes. L'état est sauvegardé (`couriers`).

## Limites

- Il change d'étage par l'ascenseur, une rampe ou un escalier assez larges ([docs/217](217-robots-qui-contournent.md)), ou en volant pour un drone ([docs/232](232-robots-qui-changent-d-etage.md)).
- Il cherche jusqu'à 12,8 m autour de lui. Au-delà, il suit la trace de R-01 ; une caisse ou un endroit plus loin doit être rapproché, ou desservi par un trajet.
- Il ne passe que si sa boîte et sa caisse passent (0,6 m pour l'AGV). Sa boîte de collision ne tourne pas.
- Il ne prend pas une caisse qui en porte une autre, ni une caisse à plus de 1 m au-dessus de lui.
- Un drone garde sa caisse au-dessus de sa place : il ne se pose et ne reprend un trajet qui part du sol qu'une fois la caisse déposée.
- Un véhicule d'une chaîne de production garde sa file et n'écoute pas ces ordres.

## Essayer

Complexe, grand hall (par le passage au sud de l'accueil) : le bouton du mur nord donne, à chaque appui, l'ordre suivant au robot porteur : suivre R-01, livrer la caisse sur la plaque (à l'étage de ZIA depuis ROBOTS-4), la ranger, retourner à sa place.
