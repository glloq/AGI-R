# Interface de la vue robot (1re personne) : PC et place du tactile

Date : 2026-12-09. Demande de greg : une petite icône qui montre comment la tête est tournée par rapport au corps ; l'appareil photo, le zoom et le projecteur n'apparaissent pas quand le niveau ne les permet pas ; un zoom stylisé et adaptatif (slider vertical) ; garder la place des commandes tactiles main gauche et main droite (le jeu sera jouable sur smartphone) tout en plaçant à l'écran les commandes PC.

Maquettes de l'étude (dossier du projet `vue-robot/`) : `maquette-pc-1366.png`, `maquette-smartphone.png`, `avant-1366.png`.

## Disposition

| Zone | PC (fait) | Smartphone (plus tard) |
|---|---|---|
| Haut gauche | barre des capacités et modes (inchangée, la lampe y reste) | idem |
| Haut centre | cadran de la tête : corps vu de dessus, cône de visée tourné comme la tête, course de la tête dans le mode, repère haut/bas ; dessous C, lecture « Rz 21° à droite » en grand (orange dès que la tête est tournée) puis « ↑ 8° » en petit, V | idem, sans touches |
| Haut droite | photos (dernière, disquette) | idem |
| À droite du cadre photo | colonne : déclencheur, zoom vertical (×0,8 à ×4), projecteur et ses réglages | idem, à portée du pouce droit |
| Bas gauche | touches de déplacement et de regard (ZQSD, A, M, 1/2, 3/4, C/V) | joystick, bouton vue |
| Bas droite | touches d'action permises (E photo, G, R/T, F, +/−, P, N) | zone de glisser pour la tête, gros bouton d'action, pince, saut |
| Bas centre | ligne d'état (déplacée du coin en vue robot) | idem |

## Règles décidées avec greg (réponses du 2026-12-09)

1. Une commande photo est **cachée** si le niveau interdit sa capacité ou ne l'a pas encore donnée, **grisée avec un cadenas** si le joueur la connaît sans pouvoir s'en servir (disquette à installer, panne, coupure), **utilisable** sinon. Une capacité laissée au défaut du moteur (aucun réglage du niveau ni de la campagne) reste utilisable et visible : les anciennes énigmes photo gardent leurs commandes (`controlPresence`, `RobotCapabilities.isDefault`).
2. Cadran de la tête en haut au centre.
3. La molette zoome partout en vue robot, sauf quand le zoom n'est pas accessible (elle ne fait alors rien).
4. Touches PC : affichables ou non par « Touches à l'écran en vue robot » dans Réglages (gardé par le navigateur, activé par défaut), sans estompage automatique.
5. La lampe et les capacités restent dans la barre en haut à gauche : pas de bouton en double.
6. Ordre : VR-1 (cadran, règles d'affichage, zoom), VR-2 (touches PC), puis un lot tactile à part.
7. Touches à l'écran seulement en vue robot pour l'instant.

## Lots

- **VR-1** (fait) : `robot-view-hud.ts` (cadran de la tête, zoom vertical, présence des commandes), molette sur la vue, ligne d'état sans « Photographier » quand il n'y a pas d'appareil.
- **Allègement** (fait) : colonne photo et cadran dans `robot-view-controls.ts`, chargé à la première vue robot (−2 ko au départ du jeu).
- **VR-2** (fait) : `key-hints-hud.ts`, chargé à la première vue robot (le poids initial du jeu a un plafond) ; réglage dans `layout.ts`.
- **VR-3** (devenu les lots TACTILE, docs/142) : commandes tactiles dans les deux coins (joystick, glisser, boutons), activées sur écran tactile (`pointer: coarse`), les touches PC cachées.

8. (Rappel du 2026-12-09 au soir) L'angle à lire d'abord est Rz, la rotation de la tête sur le châssis : il est écrit en grand sous le cadran.

## Limites

- Mode compact tête repliée (ADR 0150) : le cadran lit les limites du mode (course ±12°, `aim.down`) et cache C/V, la tête ne penchant pas.
- En vue robot, E ne sert qu'à la photo (comportement existant) : sans appareil, aucune touche E n'est listée.
